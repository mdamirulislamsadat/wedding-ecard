// Raw white rice spread over the Holud card (like rice on a kula). On tap it slides off and
// pours over the bottom edge, uncovering the card. One canvas + pre-rendered grain sprites;
// frames are drawn only while pouring.
const R = (a, b) => a + Math.random() * (b - a);

function grainSprite(l, t, dpr) {
  const pad = 1.5, w = l + pad * 2, h = t + pad * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  const oval = (cx, cy) => { x.beginPath(); x.ellipse(cx, cy, l / 2, t / 2, 0, 0, 7); x.fill(); };
  x.fillStyle = 'rgba(70,40,0,.32)';
  oval(w / 2 + 0.4, h / 2 + 0.7); // contact shadow on the card
  const g = x.createLinearGradient(0, pad, 0, pad + t);
  g.addColorStop(0, '#fffdf7');
  g.addColorStop(0.5, '#f1ebdb');
  g.addColorStop(1, '#d4c8ab');
  x.fillStyle = g;
  oval(w / 2, h / 2);
  return { c, w, h };
}

export async function spreadRice(canvas, card, shapeSrc) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const cw = card.offsetWidth, ch = card.offsetHeight;
  const W = canvas.offsetWidth, H = canvas.offsetHeight;
  const ox = canvas.offsetLeft, oy = canvas.offsetTop; // canvas origin relative to the card (negative)
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');

  // "On the card" = inside the die-cut shape, sampled at low resolution.
  const img = new Image();
  img.src = shapeSrc;
  await img.decode();
  const sw = 64, sh = Math.round((sw * ch) / cw);
  const probe = document.createElement('canvas');
  probe.width = sw;
  probe.height = sh;
  const pctx = probe.getContext('2d');
  pctx.drawImage(img, 0, 0, sw, sh);
  const alpha = pctx.getImageData(0, 0, sw, sh).data;
  const inside = (x, y) => alpha[(Math.floor((y / ch) * sh) * sw + Math.floor((x / cw) * sw)) * 4 + 3] > 250;

  const L = cw * 0.034, T = L * 0.38;
  const sprites = [0.85, 1, 1.12].map((k) => grainSprite(L * k, T * k, dpr));
  // ponytail: grain count scales with card area; fewer on low-core phones to hold 60fps
  const n = Math.round(Math.min(4000, cw * ch * 0.022) * (navigator.hardwareConcurrency <= 4 ? 0.7 : 1));
  const grains = [];
  while (grains.length < n) {
    const x = Math.random() * cw, y = Math.random() * ch;
    if (!inside(x, y)) continue;
    const r = Math.hypot((x - cw / 2) / (cw / 2), (y - ch * 0.58) / (ch / 2));
    if (Math.random() > 0.5 + 0.5 * Math.max(0, 1 - r * r)) continue; // heaped in the middle
    grains.push({ x, y, a: R(0, Math.PI), s: sprites[(Math.random() * 3) | 0], g: R(0.8, 1.2), d: R(0, 0.15), vx: R(-14, 14), va: R(-3, 3) });
  }

  const G = ch * 1.15; // "gravity" in px/s², relative to card size so every phone pours in the same time
  const floor = oy + H - ch; // space below the card the rice falls through while fading
  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of grains) {
      const dt = Math.max(0, t - p.d);
      const y = p.y + 0.5 * G * p.g * dt * dt;
      const fade = y > ch ? 1 - (y - ch) / floor : 1;
      if (fade <= 0) continue;
      alive = true;
      const a = p.a + p.va * dt, c = Math.cos(a) * dpr, s = Math.sin(a) * dpr;
      ctx.globalAlpha = fade;
      ctx.setTransform(c, s, -s, c, (p.x + p.vx * dt - ox) * dpr, (y - oy) * dpr);
      ctx.drawImage(p.s.c, -p.s.w / 2, -p.s.h / 2, p.s.w, p.s.h);
    }
    return alive;
  }
  draw(0);

  const top = grains.reduce((m, p) => Math.min(m, p.y), ch);
  return {
    // seconds until the slowest rice has uncovered the card down to fraction f of its height
    clearAt: (f) => 0.15 + Math.sqrt(Math.max(0, (2 * (f * ch - top)) / (G * 0.8))),
    // seconds until the last grain has fallen away and faded
    goneAt: () => 0.15 + Math.sqrt((2 * (oy + H - top)) / (G * 0.8)),
    pour: () => new Promise((done) => {
      const t0 = performance.now();
      const frame = (now) => (draw((now - t0) / 1000) ? requestAnimationFrame(frame) : (canvas.remove(), done()));
      requestAnimationFrame(frame);
    }),
  };
}
