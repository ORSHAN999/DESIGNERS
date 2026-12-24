// ---------- Vision Board ----------
// Products start entering from all sides, oversized, as the section rises into
// view, then shrink into place while it is pinned; the finished board scales down
// and the title slides in. Without GSAP, or with reduced motion, the finished
// board is simply shown.
(() => {
  const section = document.querySelector('.vision');
  if (!section || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const board = section.querySelector('.vision-board');
  const title = section.querySelector('.vision-title');
  const items = [...section.querySelectorAll('.vision-item')];

  // Timeline time is measured in screen heights of scrolling. 0 = the section
  // is just about to appear at the bottom of the screen; 1 = it is pinned.
  const PINNED = 0.9;   // screen heights the finished part stays pinned
  const SKETCH = 2.4;   // then: the products fall and become the sketch
  const LIFE = 2.6;     // then: the sketch turns into the real room
  const HOLD = 0.35;    // and the finished room rests before the page moves on

  // from: side it enters from. x, y: where it floats first, as a share of the
  // screen measured from the centre. s: size there. r: rotation. at: start.
  // Products from the top wait until the steps above have scrolled away.
  const moves = {
    oak:      { from: 'bottom', x: -0.06, y: -0.1,  s: 1.35, r: -5, at: 0.02 },
    bathtub:  { from: 'right',  x: 0.3,   y: -0.27, s: 1.4,  r: 7,  at: 0.03 },
    darkwood: { from: 'left',   x: -0.33, y: 0,     s: 1.45, r: -7, at: 0.08 },
    handle1:  { from: 'left',   x: -0.41, y: -0.32, s: 1.7,  r: -14, at: 0.04 },
    handle2:  { from: 'left',   x: -0.37, y: -0.28, s: 1.7,  r: 12, at: 0.08 },
    marble:   { from: 'right',  x: 0.32,  y: 0.2,   s: 1.45, r: 6,  at: 0.2 },
    stool:    { from: 'bottom', x: -0.22, y: 0.32,  s: 1.55, r: 8,  at: 0.36 },
    faucet:   { from: 'bottom', x: 0.07,  y: 0.2,   s: 1.6,  r: -8, at: 0.42 },
    molding:  { from: 'top',    x: -0.2,  y: -0.3,  s: 1.35, r: -4, at: 0.6 },
    light:    { from: 'top',    x: 0.13,  y: -0.25, s: 1.6,  r: 6,  at: 0.68 },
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
    if (m.from === 'top') return -out - section.clientHeight * 0.35 - home(el).y;
    if (m.from === 'bottom') return out - home(el).y;
    return floatY(el, m);
  };

  const sketch = window.createSketch ? window.createSketch(section, board, items) : null;
  const life = sketch && window.createLife ? window.createLife(section) : null;
  const extra = (sketch ? SKETCH : 0) + (life ? LIFE + HOLD : 0);

  const build = () => {
    section.classList.add('is-live');
    // Pin only. The movement below starts earlier, while the section is still
    // rising into view, so there is no empty screen after the steps.
    ScrollTrigger.create({ trigger: section, start: 'top top', end: () => '+=' + window.innerHeight * (PINNED + extra), pin: true, anticipatePin: 1, invalidateOnRefresh: true });
    const state = { p: 0, u: 0 };
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: section, start: 'top bottom', end: () => '+=' + window.innerHeight * (1 + PINNED + extra), scrub: 0.8, invalidateOnRefresh: true, onRefresh: () => { if (sketch) { sketch.measure(); sketch.render(state.p); } if (life) { life.measure(); life.render(state.u); } } },
    });
    items.forEach((el) => {
      const m = moves[el.dataset.item];
      const enter = 0.38;
      const settled = 1.12 + m.at * 0.3;
      gsap.set(el, { autoAlpha: 0 });
      tl.set(el, { autoAlpha: 1 }, m.at + 0.001);
      tl.fromTo(el,
        { x: () => startX(el, m), y: () => startY(el, m), scale: m.s * 1.12, rotation: m.r * 1.8 },
        { x: () => floatX(el, m), y: () => floatY(el, m), scale: m.s, rotation: m.r, duration: enter, immediateRender: true }, m.at);
      // No pause: each product heads for its place as soon as it has entered.
      tl.to(el, { x: 0, y: 0, scale: 1, rotation: 0, duration: settled - m.at - enter, ease: 'power1.out' }, m.at + enter);
    });
    tl.fromTo(board, { scale: () => (window.innerWidth < 641 ? 1.06 : 1.14) }, { scale: 1, duration: 0.3, ease: 'power1.inOut' }, 1.22);
    tl.fromTo(title, { yPercent: -120, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.28, ease: 'power2.out' }, 1.32);
    tl.to({}, { duration: 1 + PINNED - 1.6 }, 1.6);   // hold the finished board
    if (sketch) {
      tl.to(title, { autoAlpha: 0, y: -24, duration: 0.24, ease: 'power1.in' }, 1 + PINNED);
      tl.to(state, { p: 1, duration: SKETCH, onUpdate: () => sketch.render(state.p) }, 1 + PINNED);
      sketch.measure();
      sketch.render(0);
    }
    if (life) {
      tl.to(state, { u: 1, duration: LIFE, onUpdate: () => life.render(state.u) }, 1 + PINNED + SKETCH);
      tl.to({}, { duration: HOLD }, 1 + PINNED + SKETCH + LIFE);
      life.measure();
      life.render(0);
    }
    return () => section.classList.remove('is-live');
  };

  const ready = Promise.all(items.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
  Promise.all([ready, sketch && sketch.ready, life && life.ready]).then(() => {
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', build);
    ScrollTrigger.refresh();
  });
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
