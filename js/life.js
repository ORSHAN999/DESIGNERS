// ---------- Sketch to photograph ----------
// Continues js/sketch.js: the camera moves into the finished sketch until the
// paper margins and pencil frame leave the picture, the drawing settles exactly
// over the photograph, and then each material turns real in its own time.
// All of it depends only on progress u (0 to 1), so it runs backwards too.
window.createLife = (section) => {
  const data = window.LIFE;
  const box = section.querySelector('.vision-life');
  const sheet = section.querySelector('.vision-sheet');
  if (!data || !box || !sheet) return null;

  const W = 1122, H = 1402;
  const final = box.querySelector('img');
  const drawing = sheet.querySelector('img');
  const make = () => document.createElement('canvas');
  const canvas = make(), flat = make(), real = make(), pencil = make(), mask = make();
  canvas.setAttribute('aria-hidden', 'true');
  box.prepend(canvas);
  const load = (src) => { const i = new Image(); i.src = src; return i; };
  const lines = load('images/life-lines.webp');
  const mapImg = load(data.map);

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const soft = (v) => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  const [ax, bx, ay, by] = data.cam;   // sketch point -> photo point, without the fine alignment
  const { nx, ny, nodes } = data;

  let geo = null, map = null, out = null, last = -1, flatReady = false;
  const measure = () => {
    const w = box.offsetWidth, h = box.offsetHeight;
    geo = { w, h, from: sheet.offsetWidth / w };
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = Math.min(1400, Math.round(w * dpr));
    if (canvas.width !== cw) {
      canvas.width = cw; canvas.height = Math.round(cw * H / W);
      real.width = pencil.width = Math.min(W, cw);
      real.height = pencil.height = Math.round(real.width * H / W);
      flatReady = false;
    }
    last = -1;
  };

  // The sketch, bent by a fine mesh. m: 0 = as drawn, 1 = lined up with the photo.
  // k, ox, oy place photo pixels on the target canvas.
  const drawSketch = (ctx, m, k, ox, oy) => {
    const at = (i, j) => {
      const n = (j * (nx + 1) + i) * 2, sx = W * i / nx, sy = H * j / ny;
      return [sx, sy, mix(ax * sx + bx, nodes[n], m) * k + ox, mix(ay * sy + by, nodes[n + 1], m) * k + oy];
    };
    const tri = (a, b, c) => {
      const xs = [a[2], b[2], c[2]], ys = [a[3], b[3], c[3]];
      if (Math.max(...xs) < 0 || Math.max(...ys) < 0 || Math.min(...xs) > ctx.canvas.width || Math.min(...ys) > ctx.canvas.height) return;
      const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      const f = (q) => {
        const u = ((b[q] - a[q]) * (c[1] - a[1]) - (c[q] - a[q]) * (b[1] - a[1])) / d;
        const v = ((c[q] - a[q]) * (b[0] - a[0]) - (b[q] - a[q]) * (c[0] - a[0])) / d;
        return [u, v, a[q] - u * a[0] - v * a[1]];
      };
      const X = f(2), Y = f(3);
      // Grown by a pixel so that no seams show between neighbours.
      const cx = (a[2] + b[2] + c[2]) / 3, cy = (a[3] + b[3] + c[3]) / 3;
      ctx.save();
      ctx.beginPath();
      [a, b, c].forEach((p, i) => {
        const l = Math.hypot(p[2] - cx, p[3] - cy) || 1, g = 1 + 2 / l;
        ctx[i ? 'lineTo' : 'moveTo'](cx + (p[2] - cx) * g, cy + (p[3] - cy) * g);
      });
      ctx.clip();
      ctx.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]);
      const x0 = Math.max(0, Math.min(a[0], b[0], c[0]) - 4), y0 = Math.max(0, Math.min(a[1], b[1], c[1]) - 4);
      const x1 = Math.min(W, Math.max(a[0], b[0], c[0]) + 4), y1 = Math.min(H, Math.max(a[1], b[1], c[1]) + 4);
      ctx.drawImage(drawing, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      ctx.restore();
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      tri(a, b, d); tri(b, c, d);
    }
  };

  const readMap = () => {
    mask.width = mapImg.naturalWidth; mask.height = mapImg.naturalHeight;
    const c = mask.getContext('2d', { willReadFrequently: true });
    c.drawImage(mapImg, 0, 0);
    map = c.getImageData(0, 0, mask.width, mask.height).data;
    out = c.createImageData(mask.width, mask.height);
  };
  // An image seen only where alpha(time of that point) allows it.
  const masked = (target, img, alpha) => {
    const table = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) table[i] = 255 * alpha(mix(data.t0, data.t1, i / 255));
    for (let i = 0; i < map.length; i += 4) out.data[i + 3] = table[map[i]];
    mask.getContext('2d').putImageData(out, 0, 0);
    const c = target.getContext('2d');
    c.globalCompositeOperation = 'copy';
    c.drawImage(mask, 0, 0, target.width, target.height);
    c.globalCompositeOperation = 'source-in';
    c.drawImage(img, 0, 0, target.width, target.height);
    return target;
  };

  // Lamps: x, y, reach (photo pixels), strength.
  const lamps = [[564, 150, 620, 0.5], [264, 555, 230, 0.42], [872, 555, 230, 0.42]];

  const render = (u) => {
    if (!geo || !map || u === last) return;
    last = u;
    const on = u > 0;
    box.style.visibility = on ? 'visible' : 'hidden';
    if (!on) { sheet.style.transform = 'translate3d(0,0,0)'; return; }

    // The window on the page grows a little; the sheet under it keeps the shadow.
    const zoom = soft((u - 0.05) / 0.57);
    const size = mix(geo.from, 1, zoom);
    sheet.style.transform = `scale(${(size / geo.from).toFixed(5)})`;
    const inset = (1 - size) * 50;
    box.style.clipPath = `inset(${inset.toFixed(3)}%)`;
    canvas.style.opacity = smooth(u / 0.03);
    final.style.opacity = u >= 0.93 ? 1 : 0;
    if (u >= 0.93) return;

    // Camera: photo pixels to canvas pixels, from the whole sheet to the photo.
    const cw = canvas.width, ch = canvas.height, ctx = canvas.getContext('2d');
    const k0x = cw * geo.from / W / ax, k0y = ch * geo.from / H / ay;
    const kx = k0x * Math.pow(cw / W / k0x, zoom), ky = k0y * Math.pow(ch / H / k0y, zoom);
    // Zoom towards one fixed point, so the picture never slides sideways.
    const travel = (a, z0, z1, z) => (Math.abs(z1 - z0) < 1e-9 ? zoom : (z - z0) / (z1 - z0)) * -a + a;
    const ox = travel(cw * (1 - geo.from) / 2 - bx * k0x, k0x, cw / W, kx);
    const oy = travel(ch * (1 - geo.from) / 2 - by * k0y, k0y, ch / H, ky);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const ratio = ky / kx;
    ctx.setTransform(1, 0, 0, ratio, 0, 0);
    const m = smooth((u - 0.06) / 0.33);
    if (m < 1) {
      drawSketch(ctx, m, kx, ox, oy / ratio);
    } else {
      // Lined up: from here on one flat picture is enough.
      const x0 = -260, y0 = -300, fw = W + 520, fh = H + 600, s = cw / W;
      if (!flatReady) {
        flat.width = Math.round(fw * s); flat.height = Math.round(fh * s);
        drawSketch(flat.getContext('2d'), 1, s, -x0 * s, -y0 * s);
        flatReady = true;
      }
      ctx.drawImage(flat, x0 * kx + ox, y0 * kx + oy / ratio, fw * kx, fh * kx);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (u > data.t0) {
      const put = (img) => ctx.drawImage(img, ox, oy, W * kx, H * ky);
      put(masked(real, final, (t) => smooth((u - t) / 0.19)));
      // The pencil outlives the colour for a moment, then dissolves.
      if (u < 0.9) {
        ctx.globalAlpha = 0.6;
        put(masked(pencil, lines, (t) => smooth((u - t) / 0.07) * (1 - smooth((u - t - 0.05) / 0.15))));
        ctx.globalAlpha = 1;
      }
      // Evening falls a little while the materials appear; then the lamps come on.
      const dusk = smooth((u - 0.44) / 0.2) * (1 - smooth((u - 0.74) / 0.16));
      if (dusk > 0) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgba(176,140,108,${(0.24 * dusk).toFixed(4)})`;
        ctx.fillRect(0, 0, cw, ch);
      }
      const glow = smooth((u - 0.71) / 0.08) * (1 - smooth((u - 0.8) / 0.12));
      if (glow > 0) {
        ctx.globalCompositeOperation = 'screen';
        lamps.forEach(([x, y, r, a]) => {
          const X = x * kx + ox, Y = y * ky + oy, R = r * kx, g = ctx.createRadialGradient(X, Y, 0, X, Y, R);
          g.addColorStop(0, `rgba(255,206,140,${(a * glow).toFixed(4)})`);
          g.addColorStop(0.35, `rgba(255,190,120,${(a * 0.38 * glow).toFixed(4)})`);
          g.addColorStop(1, 'rgba(255,180,110,0)');
          ctx.fillStyle = g;
          ctx.fillRect(X - R, Y - R, R * 2, R * 2);
        });
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  const ready = Promise.all([lines, mapImg, final, drawing].map((i) => i.decode().catch(() => {}))).then(readMap);
  return { ready, measure, render };
};
