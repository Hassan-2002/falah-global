// Builds site-content.txt, the facts the chatbot answers from. Runs after `astro build`.
// Sectors and services come from content.json, which keeps their slugs. About, Careers
// and Contact are written inside their pages, so their text is read from the built HTML.
// The output must not vary between runs: it sits in the cached part of every Gemini request.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const content = JSON.parse(read('src/data/content.json'));

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (match, name) => entities[name] ?? match);

/** Visible text of a built page's <main>. Parses only this site's own build output. */
function pageText(path) {
  const html = read(path);
  const start = html.indexOf('<main');
  const end = html.indexOf('</main>');
  if (start < 0 || end < 0) throw new Error(`No <main> in ${path}. Run astro build first.`);

  const text = html
    .slice(start, end)
    .replace(/<!--[\s\S]*?-->/g, '')
    // Form dropdowns list job titles, which would read as open vacancies.
    .replace(/<(script|style|svg|form|iframe|nav|button)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<address\b[\s\S]*?<\/address>/g, (block) => block.replace(/<\/span>/g, '\n'))
    .replace(/<\/dt>/g, ' ')
    .replace(/<h([1-3])\b[^>]*>/g, (_, level) => `\n\n${'#'.repeat(Number(level) + 2)} `)
    .replace(/<\/(h[1-6]|p|li|div|dd|address|section|a)>/g, '\n')
    .replace(/<[^>]+>/g, '');

  return decode(text)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .replace(/\n(#+ )/g, '\n\n$1');
}

const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const label = (item) => {
  if (typeof item === 'string') return item;
  const name = [item.name ?? item.title, item.note].filter(Boolean).join(' ');
  const text = [item.desc, ...list(item.body)].filter(Boolean).join(' ');
  return text ? `${name}: ${text}` : name;
};
const bullets = (items) => list(items).map((item) => `- ${label(item)}`).join('\n');
const section = (title, items) => (list(items).length ? `${title}:\n${bullets(items)}` : '');
const join = (parts) => parts.filter(Boolean).join('\n\n');

const sectors = content.sectors.map((sector) =>
  join([
    `### Sector: ${sector.title} (slug: ${sector.slug})\n${sector.strap}`,
    section('Project types offered', sector.projects),
    section('Services in this sector', sector.services),
  ]),
);

const services = content.services.map((service) => {
  const detail = content.details[service.slug];
  if (!detail) throw new Error(`No details for service: ${service.slug}`);
  return join([
    `### Service: ${service.title} (slug: ${service.slug})\n${service.tagline ?? detail.tagline}\n${service.desc}\nEmail: ${detail.email}`,
    section('Capabilities', service.capabilities),
    detail.intro,
    list(detail.why).join('\n'),
    section(detail.frameworkIntro || 'What is included', detail.framework),
    section('Approach', detail.approach),
    section('Why choose FALAH GLOBAL CO.', detail.whyUs),
    section('Benefits', detail.benefits),
    label(detail.close),
  ]);
});

const output = join([
  '## About (page: /about)\n' + pageText('dist/about.html'),
  '## Contact (page: /contact)\n' + pageText('dist/contact.html'),
  '## Careers (page: /careers)\n' + pageText('dist/careers.html'),
  '## Sectors (page: /sectors)',
  ...sectors,
  '## Services (page: /services)',
  ...services,
]);

writeFileSync(new URL('src/chat-bot/site-content.txt', root), `${output}\n`);
console.log(`site-content.txt: ${output.length} characters, roughly ${Math.round(output.length / 4)} tokens`);
