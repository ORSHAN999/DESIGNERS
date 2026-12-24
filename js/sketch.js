// ---------- Vision Board to sketch ----------
// Continues js/vision.js: the finished board comes apart, each product falls,
// changes shape and turns into its drawn version, while the pencil lines draw
// themselves and colour spreads from every product that lands.
// All of it depends only on progress p (0 to 1), so it runs backwards too.
window.createSketch = (section, board, items) => {
  const data = window.SKETCH;
  const sheet = section.querySelector('.vision-sheet');
  if (!data || !sheet) return null;

  const W = 1122, H = 1402;
  const final = sheet.querySelector('img');
  const canvas = document.createElement('canvas');
  const colour = document.createElement('canvas');
  const mask = document.createElement('canvas');
  const layer = document.createElement('div');
  layer.className = 'vision-fall';
  layer.setAttribute('aria-hidden', 'true');
  sheet.prepend(canvas);
  section.append(layer);

  const load = (src) => { const i = new Image(); i.src = src; return i; };
  const paper = load('images/sketch-paper.webp');
  const lines = load('images/sketch-lines.webp');
  const mapImg = load(data.map);

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;

  // One moving piece per target. A product that covers several places (four
  // cupboard doors, four wall panels) is made of several copies.
  const seen = {};
  const parts = data.targets.map((t, i) => {
    const item = items.find((el) => el.dataset.item === t.item);
    const photo = load(item.getAttribute('src'));
    const drawn = load(`images/sketch-${t.n}.webp`);
    layer.append(photo, drawn);
    const copy = seen[t.item] || 0;
    seen[t.item] = copy + 1;
    const q = [0, 1, 2, 3].map((k) => [t.q[k * 2], t.q[k * 2 + 1]]);
    // Which target corner each product corner goes to.
    const order = t.turn ? [1, 2, 3, 0] : t.flip ? [1, 0, 3, 2] : [0, 1, 2, 3];
    return { ...t, item, photo, drawn, copy, to: order.map((k) => q[k]), spin: (i % 2 ? 1 : -1) * (7 + (i * 5) % 9), drop: 0.3 + ((i * 7) % 5) * 0.045, first: Math.min(...data.targets.filter((o) => o.item === t.item).map((o) => o.s)) };
  });
  // Sideways drift while falling, so the products spread out instead of piling up.
  const drift = { oak: -0.05, marble: 0.3, darkwood: -0.34, molding: 0.05, bathtub: 0.34, faucet: 0.12, stool: -0.3, light: 0.42, handle1: -0.42, handle2: -0.3 };

  // Matrix that carries four source corners to four destination corners.
  const square = (p) => {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const d = dx1 * dy2 - dx2 * dy1;
    const g = (dx3 * dy2 - dx2 * dy3) / d, h = (dx1 * dy3 - dx3 * dy1) / d;
    return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  };
  const inverse = ([a, b, c, d, e, f, g, h, i]) => [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  const multiply = (m, n) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => m[r * 3] * n[c] + m[r * 3 + 1] * n[c + 3] + m[r * 3 + 2] * n[c + 6]));
  const place = (el, inv, quad) => {
    const m = multiply(square(quad), inv);
    const k = m[8];
    if (!m.every(Number.isFinite) || Math.abs(k) < 1e-9) { el.style.visibility = 'hidden'; return; }
    const v = m.map((n) => (n / k).toFixed(7));
    el.style.transform = `matrix3d(${v[0]},${v[3]},0,${v[6]},${v[1]},${v[4]},0,${v[7]},0,0,1,0,${v[2]},${v[5]},0,1)`;
  };

  // Sizes, measured again whenever the layout changes.
  let geo = null;
  const measure = () => {
    const k = sheet.offsetWidth / W;
    geo = { k, x: sheet.offsetLeft, y: sheet.offsetTop, h: section.clientHeight };
    parts.forEach((p) => {
      const w = p.item.offsetWidth, h = p.item.offsetHeight;
      const [px, py] = data.pads[p.item.dataset.item];
      const x = board.offsetLeft + p.item.offsetLeft, y = board.offsetTop + p.item.offsetTop;
      p.photo.style.width = `${w}px`;
      p.photo.style.height = `${h}px`;
      p.inv = inverse(square([[px * w, py * h], [(1 - px) * w, py * h], [(1 - px) * w, (1 - py) * h], [px * w, (1 - py) * h]]));
      p.c0 = [x + w / 2, y + h / 2];
      const hw = w * (0.5 - px), hh = h * (0.5 - py);
      p.r0 = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
      p.drawn.style.width = `${p.box[2] * k}px`;
      p.drawn.style.height = `${p.box[3] * k}px`;
      p.dinv = inverse(square(p.to.map(([a, b]) => [(a - p.box[0]) * k, (b - p.box[1]) * k])));
      const cx = p.to.reduce((s, c) => s + c[0], 0) / 4, cy = p.to.reduce((s, c) => s + c[1], 0) / 4;
      p.c1 = [geo.x + cx * k, geo.y + cy * k];
      // A piece that lands turned keeps its shape and rotates on the way.
      p.r1 = p.to.map(([a, b]) => { const u = (a - cx) * k, v = (b - cy) * k; return p.turn ? [v, -u] : [u, v]; });
    });
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 641 ? 2 : 3);
    const cw = Math.min(W, Math.round(sheet.offsetWidth * dpr));
    if (canvas.width !== cw) {
      canvas.width = colour.width = cw;
      canvas.height = colour.height = Math.round(cw * H / W);
    }
    last = -1;
  };

  // The map says when each point is drawn (red) and coloured (green).
  let map = null, out = null;
  const readMap = () => {
    mask.width = mapImg.naturalWidth; mask.height = mapImg.naturalHeight;
    const c = mask.getContext('2d', { willReadFrequently: true });
    c.drawImage(mapImg, 0, 0);
    map = c.getImageData(0, 0, mask.width, mask.height).data;
    out = c.createImageData(mask.width, mask.height);
  };
  const reveal = (ctx, img, channel, p, soft) => {
    const table = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) table[i] = 255 * smooth((p - i / 255) / soft);
    for (let i = 0; i < map.length; i += 4) out.data[i + 3] = table[map[i + channel]];
    mask.getContext('2d').putImageData(out, 0, 0);
    const c = colour.getContext('2d');
    c.globalCompositeOperation = 'copy';
    c.drawImage(mask, 0, 0, colour.width, colour.height);
    c.globalCompositeOperation = 'source-in';
    c.drawImage(img, 0, 0, colour.width, colour.height);
    ctx.drawImage(colour, 0, 0);
  };

  let last = -1;
  const render = (p) => {
    if (!geo || !map || p === last) return;
    last = p;
    const on = p > 0;
    board.style.visibility = on ? 'hidden' : '';
    layer.style.visibility = on ? 'visible' : 'hidden';
    sheet.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;

    // The sheet rises to meet the falling products.
    const rise = (1 - smooth((p - 0.02) / 0.5)) * geo.h * 0.42;
    sheet.style.transform = `translate3d(0,${rise.toFixed(2)}px,0)`;
    sheet.style.opacity = smooth((p - 0.03) / 0.2);
    final.style.opacity = p >= 0.96 ? 1 : 0;
    if (p < 0.96) {
      const ctx = canvas.getContext('2d');
      ctx.drawImage(paper, 0, 0, canvas.width, canvas.height);
      reveal(ctx, lines, 0, p, 0.03);
      if (p > 0.44) reveal(ctx, final, 1, p, 0.07);
    }

    parts.forEach((o) => {
      const t = clamp((p - o.s) / o.d);
      const landed = smooth((t - 0.72) / 0.26);
      // Copies appear under the original the moment the product starts to move.
      const show = o.copy ? smooth((p - o.first) / 0.008) : 1;
      o.photo.style.visibility = landed < 1 && show > 0 ? 'inherit' : 'hidden';
      o.drawn.style.visibility = landed > 0 && p < 0.96 ? 'inherit' : 'hidden';
      o.photo.style.opacity = show * (1 - smooth((landed - 0.35) / 0.65));
      o.drawn.style.opacity = smooth(landed / 0.75);
      const e = smooth(t), shape = smooth((t - 0.12) / 0.88);
      // Path: a curve that drops first, then settles at the target.
      const tx = o.c1[0], ty = o.c1[1] + rise;
      const bx = mix(o.c0[0], tx, 0.4) + drift[o.item.dataset.item] * geo.k * W, by = Math.max(o.c0[1], ty) + geo.h * o.drop;
      const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e;
      const x = a * o.c0[0] + b * bx + c * tx, y = a * o.c0[1] + b * by + c * ty;
      const angle = (o.spin * Math.sin(Math.PI * e) * (1 - e * 0.4) + (o.turn ? 90 * shape : 0)) * Math.PI / 180;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const quad = o.r0.map((r, i) => {
        const u = mix(r[0], o.r1[i][0], shape), v = mix(r[1], o.r1[i][1], shape);
        return [x + u * cos - v * sin, y + u * sin + v * cos];
      });
      if (o.photo.style.visibility !== 'hidden') place(o.photo, o.inv, quad);
      if (o.drawn.style.visibility !== 'hidden') place(o.drawn, o.dinv, quad);
    });
  };

  const all = [paper, lines, mapImg, final, ...parts.flatMap((p) => [p.photo, p.drawn])];
  const ready = Promise.all(all.map((i) => i.decode().catch(() => {}))).then(readMap);
  return { ready, measure, render };
};
