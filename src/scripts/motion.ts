import Lenis from 'lenis';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Evens out mouse-wheel notches. Touch keeps the device's own scrolling. */
function smoothScroll() {
  if (calm || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  new Lenis({ lerp: 0.14, autoRaf: true, prevent: (node) => !!node.closest('dialog') });
}

/** The intro brightens word by word as it scrolls into place. */
function manifesto() {
  const text = document.querySelector<HTMLElement>('[data-words]');
  if (!text || calm) return;
  text.innerHTML = text
    .textContent!.trim()
    .split(/\s+/)
    .map((word) => `<span>${word}</span>`)
    .join(' ');
  const words = [...text.children] as HTMLElement[];
  let queued = false;

  const update = () => {
    queued = false;
    const box = text.getBoundingClientRect();
    const distance = innerHeight * 0.24 + box.height;
    const progress = Math.min(1, Math.max(0, (innerHeight * 0.82 - box.top) / distance));
    words.forEach((word, index) => {
      const lit = Math.min(1, Math.max(0, progress * words.length - index));
      word.style.opacity = String(0.16 + 0.84 * lit);
    });
  };
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request, { passive: true });
  update();
}

function hero() {
  const root = document.querySelector<HTMLElement>('[data-hero]');
  if (!root) return;
  const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  const pause = root.querySelector<HTMLButtonElement>('[data-pause]');
  let index = 0;
  let layer = 1;

  const mark = () => {
    tabs.forEach((tab, i) => tab.setAttribute('aria-current', String(i === index)));
    slides[(index + 1) % slides.length].querySelector('img')?.decode().catch(() => undefined);
  };

  const show = (next: number, direction: number) => {
    const target = (next + slides.length) % slides.length;
    if (target === index) return;
    index = target;
    mark();
    const slide = slides[index];
    const clearOthers = () => {
      if (slides[index] !== slide) return;
      slides.forEach((item) => item !== slide && item.classList.remove('on'));
    };
    layer += 1;
    slide.style.zIndex = String(layer);
    slide.classList.add('on');
    if (calm) {
      clearOthers();
      return;
    }
    slide
      .animate([{ clipPath: direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
        duration: 800,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      })
      .finished.then(clearOthers)
      .catch(() => undefined);
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(i, i > index ? 1 : -1));
    tab.querySelector('[data-fill]')?.addEventListener('animationend', () => {
      if (i === index) show(index + 1, 1);
    });
  });

  if (pause && calm) pause.hidden = true;
  pause?.addEventListener('click', () => {
    const paused = pause.dataset.state !== 'paused';
    root.style.setProperty('--slideshow', paused ? 'paused' : 'running');
    pause.dataset.state = paused ? 'paused' : 'playing';
    pause.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
  });
  mark();
}

function counters() {
  if (calm || !('IntersectionObserver' in window)) return;
  document.querySelectorAll<HTMLElement>('[data-count]').forEach((element) => {
    const end = Number(element.dataset.count);
    const suffix = element.dataset.suffix ?? '';
    const start = end > 1000 ? end - 30 : 0;
    element.textContent = `${start}${suffix}`;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const began = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - began) / 1400);
          const eased = 1 - Math.pow(1 - progress, 4);
          element.textContent = `${Math.round(start + (end - start) * eased)}${suffix}`;
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
  });
}

function slider() {
  const root = document.querySelector<HTMLElement>('[data-slider]');
  if (!root) return;
  const track = root.querySelector<HTMLElement>('[data-slider-track]')!;
  const previous = root.querySelector<HTMLButtonElement>('[data-slider-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-slider-next]')!;

  const step = (direction: number) => {
    const card = track.querySelector('li')!;
    const distance = (card.getBoundingClientRect().width + 16) * Math.max(1, Math.floor(track.clientWidth / 340));
    track.scrollBy({ left: direction * distance, behavior: calm ? 'auto' : 'smooth' });
  };
  const sync = () => {
    previous.disabled = track.scrollLeft < 8;
    next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
  };

  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  track.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync, { passive: true });
  sync();
}

/** Headings and large photos ease in once. Body text is simply there when you reach it. */
function reveals() {
  if (calm || !('IntersectionObserver' in window)) return;
  const items = [...document.querySelectorAll<HTMLElement>('.section h2.d2, .rv, .drift:not(.page-hero), .chair-photo')].filter(
    (item) => !item.closest('[data-tab-panel]') && item.getBoundingClientRect().top > innerHeight,
  );
  const observer = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry, position) => {
          const item = entry.target as HTMLElement;
          item.style.transitionDelay = `${position * 60}ms`;
          item.classList.remove('pre');
          observer.unobserve(item);
        });
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  items.forEach((item) => {
    item.classList.add('reveal', 'pre');
    observer.observe(item);
  });
}

smoothScroll();
hero();
manifesto();
counters();
slider();
reveals();
