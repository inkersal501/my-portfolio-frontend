import { useEffect } from 'react';

const clamp = (value) => Math.min(1, Math.max(0, value));

// Drives every scroll and pointer effect on the home page from one place:
//   .reveal          fades in once, when it enters the screen
//   [data-scrub]     receives --p (0 to 1) as it travels up the screen
//   [data-count]     counts up to its number once
//   [data-tilt]      tilts toward a mouse pointer
//   [data-magnetic]  drifts slightly toward a mouse pointer
export function useHomeMotion(onSection) {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const cleanups = [];
    const listen = (target, type, handler, options) => {
      target.addEventListener(type, handler, options);
      cleanups.push(() => target.removeEventListener(type, handler, options));
    };

    const countFrames = new Set();
    const countUp = (element) => {
      const total = Number(element.dataset.count);
      if (reduced) return;
      const start = performance.now();
      const step = (now) => {
        const progress = clamp((now - start) / 1400);
        element.textContent = String(Math.round(total * (1 - (1 - progress) ** 4)));
        if (progress < 1) countFrames.add(requestAnimationFrame(step));
      };
      countFrames.add(requestAnimationFrame(step));
    };
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      if (entry.target.dataset.count) countUp(entry.target);
      observer.unobserve(entry.target);
    }), { threshold: 0.16 });
    document.querySelectorAll('.reveal, [data-count]').forEach((element) => observer.observe(element));

    // Decorative loops only run while their section is on screen.
    const loopObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
      entry.target.classList.toggle('is-playing', entry.isIntersecting);
    }));
    document.querySelectorAll('[data-loop]').forEach((element) => loopObserver.observe(element));

    const scrubbed = [...document.querySelectorAll('[data-scrub]')];
    const sections = [...document.querySelectorAll('section[id]')];
    let frame;
    let activeSection = '';
    const update = () => {
      frame = undefined;
      const height = window.innerHeight;
      const max = root.scrollHeight - height;
      root.style.setProperty('--scroll', String(max > 0 ? clamp(window.scrollY / max) : 0));
      scrubbed.forEach((element) => {
        const box = element.getBoundingClientRect();
        const progress = reduced ? 1 : clamp((height * 0.88 - box.top) / (box.height + height * 0.42));
        element.style.setProperty('--p', progress.toFixed(4));
      });
      const current = sections.filter((section) => section.getBoundingClientRect().top < height * 0.45).at(-1)?.id || '';
      if (current !== activeSection) { activeSection = current; onSection(current); }
    };
    const requestUpdate = () => { frame ??= requestAnimationFrame(update); };
    listen(window, 'scroll', requestUpdate, { passive: true });
    listen(window, 'resize', requestUpdate, { passive: true });
    update();

    if (finePointer && !reduced) {
      listen(window, 'pointermove', (event) => {
        root.style.setProperty('--pointer-x', String((event.clientX / window.innerWidth - 0.5) * 2));
        root.style.setProperty('--pointer-y', String((event.clientY / window.innerHeight - 0.5) * 2));
        root.style.setProperty('--cursor-x', `${event.clientX}px`);
        root.style.setProperty('--cursor-y', `${event.clientY}px`);
      }, { passive: true });
      document.querySelectorAll('[data-tilt], [data-magnetic]').forEach((element) => {
        listen(element, 'pointermove', (event) => {
          const box = element.getBoundingClientRect();
          element.style.setProperty('--tx', String((event.clientX - box.left) / box.width - 0.5));
          element.style.setProperty('--ty', String((event.clientY - box.top) / box.height - 0.5));
        }, { passive: true });
        listen(element, 'pointerleave', () => {
          element.style.setProperty('--tx', '0');
          element.style.setProperty('--ty', '0');
        });
      });
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      observer.disconnect();
      loopObserver.disconnect();
      cancelAnimationFrame(frame);
      countFrames.forEach((id) => cancelAnimationFrame(id));
    };
  }, [onSection]);
}
