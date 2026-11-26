import { Buffer } from 'node:buffer';
import nodemailer from 'nodemailer';
import type Mail from 'nodemailer/lib/mailer';
import { handleChat, type ChatEnv } from './chat';
import { json } from './http';

interface Env extends ChatEnv {
  ASSETS: { fetch: typeof fetch };
  // Set these with `wrangler secret put <NAME>`. Never commit the values.
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  /** 'true' for implicit TLS (port 465), 'false' otherwise. */
  SMTP_SECURE?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  /** Sender address. Many mail servers require it to match SMTP_USER. */
  SMTP_FROM?: string;
  FORM_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const CONTACT_TO = 'contact@falah-global.com';
const CAREERS_TO = 'careers@falah-global.com';
const MAX_CV_BYTES = 5 * 1024 * 1024;
const CV_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field value with line breaks collapsed, so it is safe in a subject line. */
const line = (form: FormData, name: string, max = 200) =>
  String(form.get(name) ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

const block = (form: FormData, name: string, max = 8000) =>
  String(form.get(name) ?? '').trim().slice(0, max);

async function deliver(env: Env, message: Omit<Mail.Options, 'from'>, fallback: string) {
  const address = env.SMTP_FROM || env.SMTP_USER;
  if (!env.SMTP_HOST || !address) {
    console.error('Form email skipped: SMTP settings are missing');
    return json(503, { ok: false, message: `We could not send this just now. Please email ${fallback}.` });
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT ?? 465),
    secure: (env.SMTP_SECURE ?? 'true') === 'true',
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  try {
    await transporter.sendMail({ ...message, from: { name: 'FALAH GLOBAL CO. Website', address } });
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    console.error('Form email failed', code, responseCode);
    return json(502, { ok: false, message: `We could not send this just now. Please email ${fallback}.` });
  } finally {
    transporter.close();
  }
  return null;
}

async function handleContact(form: FormData, env: Env) {
  const name = line(form, 'name');
  const email = line(form, 'email');
  const sector = line(form, 'sector');
  const service = line(form, 'service');
  const message = block(form, 'message');

  if (!name || !EMAIL_RE.test(email) || !sector || !service || !message) {
    return json(400, { ok: false, message: 'Please complete the required fields and check your email address.' });
  }

  const failed = await deliver(
    env,
    {
      to: CONTACT_TO,
      replyTo: email,
      subject: `Website enquiry: ${service} (${name})`,
      text: [
        `Name: ${name}`,
        `Email: ${email}`,
        `Phone: ${line(form, 'phone') || 'Not provided'}`,
        `Company: ${line(form, 'company') || 'Not provided'}`,
        `Sector of interest: ${sector}`,
        `Service required: ${service}`,
        '',
        message,
      ].join('\n'),
    },
    CONTACT_TO,
  );
  return failed ?? json(200, { ok: true, message: 'Thank you. Your message has been sent and our team will be in touch.' });
}

async function handleCareers(form: FormData, env: Env) {
  const name = line(form, 'name');
  const email = line(form, 'email');
  const phone = line(form, 'phone');
  const position = line(form, 'position');
  const experience = line(form, 'experience');
  const sector = line(form, 'sector');
  const coreService = line(form, 'coreService');
  const resume = form.get('resume');

  if (!name || !EMAIL_RE.test(email) || !phone || !position || !experience || !sector || !coreService) {
    return json(400, { ok: false, message: 'Please complete the required fields and check your email address.' });
  }
  if (!(resume instanceof File) || resume.size === 0) {
    return json(400, { ok: false, message: 'Please attach your resume or CV.' });
  }
  const extension = resume.name.split('.').pop()?.toLowerCase() ?? '';
  if (!CV_TYPES[extension]) {
    return json(400, { ok: false, message: 'Your resume must be a PDF, DOC or DOCX file.' });
  }
  if (resume.size > MAX_CV_BYTES) {
    return json(400, { ok: false, message: 'Your resume must be 5MB or smaller.' });
  }

  const safeName = name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'applicant';
  const failed = await deliver(
    env,
    {
      to: CAREERS_TO,
      replyTo: email,
      subject: `Job application: ${position} (${name})`,
      text: [
        `Name: ${name}`,
        `Email: ${email}`,
        `Phone: ${phone}`,
        `Position applied for: ${position}`,
        `Experience level: ${experience}`,
        `Sector of interest: ${sector}`,
        `Service area of expertise: ${coreService}`,
        '',
        'Cover letter:',
        block(form, 'coverLetter') || 'Not provided',
      ].join('\n'),
      attachments: [
        {
          content: Buffer.from(await resume.arrayBuffer()),
          filename: `CV-${safeName}.${extension}`,
          contentType: CV_TYPES[extension],
        },
      ],
    },
    CAREERS_TO,
  );
  return failed ?? json(200, { ok: true, message: 'Thank you. Your application has been submitted.' });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const route = { '/api/contact': handleContact, '/api/careers': handleCareers }[url.pathname];
    const isChat = url.pathname === '/api/chat';

    if (!route && !isChat) {
      return url.pathname.startsWith('/api/')
        ? json(404, { ok: false, message: 'Not found.' })
        : env.ASSETS.fetch(request);
    }
    if (request.method !== 'POST') {
      return json(405, { ok: false, message: 'Method not allowed.' });
    }

    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).host !== url.host) {
      return json(403, { ok: false, message: 'This form can only be submitted from the website.' });
    }

    if (isChat) return handleChat(request, env);

    const limit = await env.FORM_LIMIT?.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
    if (limit && !limit.success) {
      return json(429, { ok: false, message: 'Too many attempts. Please wait a minute and try again.' });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return json(400, { ok: false, message: 'We could not read that submission. Please try again.' });
    }

    // Honeypot: real visitors never see this field, so report success and drop it.
    if (line(form, 'website')) {
      return json(200, { ok: true, message: 'Thank you.' });
    }

    return route!(form, env);
  },
};
