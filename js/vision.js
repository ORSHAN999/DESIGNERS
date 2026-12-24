// ---------- Vision Board ----------
// The section is pinned while the visitor scrolls. Products enter from all
// sides, oversized, then shrink into place; the finished board scales down
// and the title slides in. Without GSAP, or with reduced motion, the finished
// board is simply shown.
(() => {
  const section = document.querySelector('.vision');
  if (!section || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const board = section.querySelector('.vision-board');
  const title = section.querySelector('.vision-title');
  const items = [...section.querySelectorAll('.vision-item')];

  // from: side it enters from. x, y: where it floats first, as a share of the
  // screen measured from the centre. s: size there. r: rotation. at: start.
  const moves = {
    oak:      { from: 'top',    x: -0.06, y: -0.16, s: 1.35, r: -5, at: 0 },
    marble:   { from: 'right',  x: 0.33,  y: 0.2,   s: 1.45, r: 6,  at: 0.25 },
    darkwood: { from: 'left',   x: -0.35, y: 0.06,  s: 1.45, r: -7, at: 0.5 },
    bathtub:  { from: 'right',  x: 0.3,   y: -0.27, s: 1.4,  r: 7,  at: 0.95 },
    molding:  { from: 'top',    x: -0.25, y: -0.3, s: 1.35, r: -4, at: 1.2 },
    stool:    { from: 'bottom', x: -0.24, y: 0.36,  s: 1.55, r: 8,  at: 1.45 },
    faucet:   { from: 'bottom', x: 0.07,  y: 0.24,  s: 1.6,  r: -8, at: 1.75 },
    light:    { from: 'top',    x: 0.11,  y: -0.25, s: 1.6,  r: 6,  at: 2 },
    handle1:  { from: 'left',   x: -0.43, y: -0.3,  s: 1.7,  r: -14, at: 2.2 },
    handle2:  { from: 'left',   x: -0.39, y: -0.24, s: 1.7,  r: 12, at: 2.35 },
  };

  // Final centre of an item relative to the centre of the screen.
  const home = (el) => ({
    x: board.offsetLeft + el.offsetLeft + el.offsetWidth / 2 - section.clientWidth / 2,
    y: board.offsetTop + el.offsetTop + el.offsetHeight / 2 - section.clientHeight / 2,
  });
  const floatX = (el, m) => m.x * section.clientWidth - home(el).x;
  const floatY = (el, m) => m.y * section.clientHeight - home(el).y;
  const startX = (el, m) => {
    const out = section.clientWidth / 2 + el.offsetWidth * m.s * 0.62;
    if (m.from === 'left') return -out - home(el).x;
    if (m.from === 'right') return out - home(el).x;
    return floatX(el, m);
  };
  const startY = (el, m) => {
    const out = section.clientHeight / 2 + el.offsetHeight * m.s * 0.62;
    if (m.from === 'top') return -out - home(el).y;
    if (m.from === 'bottom') return out - home(el).y;
    return floatY(el, m);
  };

  const build = () => {
    section.classList.add('is-live');
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: section, start: 'top top', end: () => '+=' + window.innerHeight * 2.6, pin: true, scrub: 1.2, invalidateOnRefresh: true, anticipatePin: 1 },
    });
    items.forEach((el) => {
      const m = moves[el.dataset.item];
      const at = m.at * 0.55;
      tl.fromTo(el,
        { x: () => startX(el, m), y: () => startY(el, m), scale: m.s * 1.12, rotation: m.r * 1.8 },
        { x: () => floatX(el, m), y: () => floatY(el, m), scale: m.s, rotation: m.r, duration: 1.6, immediateRender: true }, at);
      // No pause: each product heads for its place as soon as it has entered.
      tl.to(el, { x: 0, y: 0, scale: 1, rotation: 0, duration: 2.4, ease: 'power1.out' }, at + 1.6);
    });
    tl.fromTo(board, { scale: () => (window.innerWidth < 641 ? 1.06 : 1.14) }, { scale: 1, duration: 1.1, ease: 'power1.inOut' }, 5);
    tl.fromTo(title, { yPercent: -120, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.2, ease: 'power2.out' }, 5.6);
    tl.to({}, { duration: 1.3 });   // hold the finished board
    return () => section.classList.remove('is-live');
  };

  const ready = Promise.all(items.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
  ready.then(() => {
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', build);
    ScrollTrigger.refresh();
  });
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
