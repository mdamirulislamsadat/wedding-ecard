// One-time: turn the reference photos into clean, layered web assets.
// Cards are rebuilt as flat paper colour (CSS) + ink/foil alpha masks lifted from the scans,
// which removes the camera's uneven light and colour cast without redrawing anything.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const REF = 'References/';
const OUT = 'public/assets/';
mkdirSync(OUT, { recursive: true });

const load = async (f) => {
  const { data, info } = await sharp(REF + f).raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, c: info.channels };
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Flood fill over pixels where ok(i) is true, starting from seeds. Returns Uint8Array mask.
function fill(w, h, ok, seeds) {
  const m = new Uint8Array(w * h);
  const stack = [];
  for (const s of seeds) if (ok(s) && !m[s]) { m[s] = 1; stack.push(s); }
  while (stack.length) {
    const i = stack.pop(), x = i % w;
    for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (n >= 0 && n < w * h && !m[n] && ok(n)) { m[n] = 1; stack.push(n); }
    }
  }
  return m;
}

function bbox(m, w, h) {
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < m.length; i++) if (m[i]) {
    const x = i % w, y = (i / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}

// Alpha-only (white) image -> WebP mask, in each requested width.
async function saveMask(alpha, w, h, name, widths, box = { x0: 0, y0: 0, x1: w - 1, y1: h - 1 }, alphaQuality = 70) {
  const cw = box.x1 - box.x0 + 1, ch = box.y1 - box.y0 + 1;
  const rgba = Buffer.alloc(cw * ch * 4, 255);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const v = alpha[(y + box.y0) * w + x + box.x0];
    rgba[(y * cw + x) * 4 + 3] = v < 20 ? 0 : v > 240 ? 255 : v; // snap near-empty/near-full: halves the file
  }
  for (const W of widths) {
    await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } })
      .resize({ width: W }).webp({ quality: 50, alphaQuality }).toFile(`${OUT}${name}-${W}.webp`);
  }
  return { cw, ch };
}

// Skew angle (degrees) that makes text lines most horizontal: maximise row-histogram variance.
function skew(alpha, w, box) {
  let best = 0, bestVar = -1;
  for (let a = -4; a <= 4; a += 0.1) {
    const t = (a * Math.PI) / 180, s = Math.sin(t), co = Math.cos(t), hist = new Float64Array(8000);
    for (let y = box.y0; y <= box.y1; y += 2) for (let x = box.x0; x <= box.x1; x += 2) {
      if (alpha[y * w + x] > 128) hist[Math.round((y * co + x * s - box.y0 + 3000) / 3)]++; // 3px bins: no even-row aliasing at 0°
    }
    let sum = 0, sq = 0;
    for (const v of hist) { sum += v; sq += v * v; }
    const v = sq / hist.length - (sum / hist.length) ** 2;
    if (v > bestVar) { bestVar = v; best = a; }
  }
  return +best.toFixed(1);
}

const gray = (img) => img.extractChannel(0).raw().toBuffer({ resolveWithObject: true });

// ---------- Gaye Holud card (CamScanner scan: sharpest detail) ----------
async function holud(angle = 0) {
  const src = 'CamScanner 09-30-2026 23.48_3.jpg.jpeg';
  const { data, info } = await sharp(REF + src).rotate(angle, { background: '#ff00aa' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, c = info.channels;
  const px = (i) => [data[i * c], data[i * c + 1], data[i * c + 2]];
  const yellow = (i) => { const [r, g, b] = px(i); return r > 140 && g > 140 && b < 130 && (r + g) / 2 - b > 80; };

  // Outside = non-yellow pixels connected to the photo border (the fabric).
  const border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const outside = fill(w, h, (i) => !yellow(i), border);
  // Card = the region (yellow + enclosed ink) containing the card's centre.
  const seed = Math.round(0.6 * h) * w + Math.round(0.52 * w);
  const card = fill(w, h, (i) => !outside[i], [seed]);
  const box = bbox(card, w, h);

  const shape = new Uint8Array(w * h), ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!card[i]) continue;
    shape[i] = 255;
    const g = data[i * c + 1];
    ink[i] = Math.round(255 * clamp01((185 - g) / (185 - 60))); // yellow G≈230, ink G≈10; margin kills paper grain
  }
  if (angle === 0) {
    const a = skew(ink, w, box);
    if (Math.abs(a) >= 0.2) return holud(a);
  }
  // The die-cut is symmetric; camera perspective shifted the neck ~40px off the body's axis.
  // Rebuild each row centred on the body axis, keeping that row's measured width (and the gap between the neck tabs).
  const rows = [];
  for (let y = box.y0; y <= box.y1; y++) {
    const runs = [];
    let s = -1;
    for (let x = box.x0; x <= box.x1 + 1; x++) {
      const on = x <= box.x1 && shape[y * w + x];
      if (on && s < 0) s = x;
      if (!on && s >= 0) { if (x - s > 4) runs.push([s, x]); s = -1; }
    }
    rows.push(runs.length ? { W: runs.at(-1)[1] - runs[0][0], G: runs.length > 1 ? runs.at(-1)[0] - runs[0][1] : 0, c: (runs[0][0] + runs.at(-1)[1]) / 2 } : { W: 0, G: 0, c: 0 });
  }
  const body = rows.slice(Math.round(rows.length * 0.3), Math.round(rows.length * 0.9));
  const axis = body.reduce((a, r) => a + r.c, 0) / body.length;
  // 7-row median: removes single-row glitches at the tab/shoulder steps without rounding the corners.
  const median = (k) => rows.map((_, i) => rows.slice(Math.max(0, i - 3), i + 4).map((r) => r[k]).sort((a, b) => a - b)[3] ?? rows[i][k]);
  const W = median('W'), G = median('G');
  const lastGap = G.findLastIndex((g) => g > 6);
  for (let k = 0; k < lastGap; k++) if (G[k] <= 6) G[k] = G[lastGap]; // tab rows always keep the notch
  // Drop ink within ~6px of the photographed edge (fabric-tinted edge pixels read as ink).
  const { data: inner } = await gray(sharp(Buffer.from(shape), { raw: { width: w, height: h, channels: 1 } }).blur(4));
  for (let i = 0; i < w * h; i++) if (inner[i] < 250) ink[i] = 0;
  shape.fill(0);
  const cover = (x, a, b) => Math.max(0, Math.min(x + 1, b) - Math.max(x, a)); // pixel [x,x+1] ∩ [a,b]
  rows.forEach((_, k) => {
    const y = box.y0 + k, o = W[k] / 2, g = G[k] > 6 ? G[k] / 2 : 0;
    for (let x = Math.floor(axis - o); x <= Math.ceil(axis + o); x++) {
      shape[y * w + x] = Math.round(255 * Math.min(1, cover(x, axis - o, axis - g) + cover(x, axis + g, axis + o)));
    }
  });
  const half = Math.ceil(Math.max(...W) / 2) + 2;
  box.x0 = Math.floor(axis - half); box.x1 = Math.ceil(axis + half);
  const raw1 = (buf) => sharp(Buffer.from(buf), { raw: { width: w, height: h, channels: 1 } });
  const { data: soft } = await gray(raw1(shape).blur(0.8));
  const cw = box.x1 - box.x0 + 1, ch = box.y1 - box.y0 + 1;
  await saveMask(soft, w, h, 'holud-shape', [700, 1200], box);
  await saveMask(ink, w, h, 'holud-ink', [700, 1200], box);
  // Soft drop shadow, low-res is fine.
  const sh = await gray(raw1(shape).extract({ left: box.x0, top: box.y0, width: cw, height: ch }).resize({ width: 300 }).blur(8));
  await saveMask(sh.data, sh.info.width, sh.info.height, 'holud-shadow', [300]);
  console.log('holud deskew', angle);
  // "হলুদ সন্ধ্যা" lettering alone, for the intro titles.
  const t = { x0: box.x0 + Math.round(0.36 * cw), x1: box.x0 + Math.round(0.67 * cw), y0: box.y0 + Math.round(0.226 * ch), y1: box.y0 + Math.round(0.318 * ch) };
  // Erase strokes entering from above (the tail of "এর"): anything connected to the crop's top edge.
  const inCrop = (i) => { const x = i % w, y = (i / w) | 0; return x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1 && ink[i] > 40; };
  const top = [];
  for (let x = t.x0; x <= t.x1; x++) top.push(t.y0 * w + x);
  const tail = fill(w, h, inCrop, top);
  // Shown large in the intro, so tighten the soft scan edge (same letter shapes, crisper rim).
  const title = Uint8Array.from(ink, (v, i) => (tail[i] ? 0 : Math.round(255 * clamp01((v - 70) / 110))));
  const tm = await saveMask(title, w, h, 'holud-title', [700], t);
  return { card: +(cw / ch).toFixed(4), title: +(tm.cw / tm.ch).toFixed(4) };
}

// ---------- Wedding cover: foil monogram ("Raisa weds Sudais", ring, leaf branch, date) ----------
async function coverMonogram() {
  const { data, w, c } = await load('CamScanner 09-30-2026 23.48_2.jpg.jpeg');
  const box = { x0: 480, y0: 1680, x1: 1545, y1: 2670 };
  const a = new Uint8Array(data.length / c);
  for (let i = 0; i < a.length; i++) {
    const L = 0.299 * data[i * c] + 0.587 * data[i * c + 1] + 0.114 * data[i * c + 2];
    a[i] = Math.round(255 * clamp01((L - 150) / (225 - 150))); // paper L≈100, foil L≈245
  }
  const m = await saveMask(a, w, 0, 'cover-monogram', [500, 900], box);
  return { ratio: +(m.cw / m.ch).toFixed(4) };
}

// ---------- Wedding cover: the real things on it (seal, baby's breath, gold cord), cut out in their own colours ----------
async function coverPieces() {
  const { data, w, h, c } = await load('CamScanner 09-30-2026 23.48_2.jpg.jpeg');
  const seal = { x: 512, y: 1020, r: 180 };
  const inSeal = (x, y, pad = 0) => Math.hypot(x - seal.x, y - seal.y) < seal.r + pad;
  const pct = (v) => +(v * 100).toFixed(2);
  async function cut(name, box, width, alpha) {
    const cw = box.x1 - box.x0 + 1, ch = box.y1 - box.y0 + 1, buf = Buffer.alloc(cw * ch * 4);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const X = x + box.x0, Y = y + box.y0, i = (Y * w + X) * c, o = (y * cw + x) * 4;
      buf[o] = data[i]; buf[o + 1] = data[i + 1]; buf[o + 2] = data[i + 2];
      const a = alpha(data[i], data[i + 1], data[i + 2], X, Y);
      buf[o + 3] = a < 20 ? 0 : a;
    }
    await sharp(buf, { raw: { width: cw, height: ch, channels: 4 } }).resize({ width }).webp({ quality: 80, alphaQuality: 80 }).toFile(`${OUT}${name}.webp`);
    return { left: pct(box.x0 / w), top: pct(box.y0 / h), width: pct(cw / w) }; // CSS position, % of the cover
  }
  const L = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  return {
    seal: await cut('seal', { x0: seal.x - seal.r, y0: seal.y - seal.r, x1: seal.x + seal.r, y1: seal.y + seal.r }, 260,
      (r, g, b, x, y) => 255 * clamp01(seal.r - Math.hypot(x - seal.x, y - seal.y))),
    // magenta paper has low green; the cream flowers and their stems have high green
    flowers: await cut('flowers', { x0: 300, y0: 520, x1: 800, y1: 880 }, 300,
      (r, g, b, x, y) => (inSeal(x, y, 4) ? 0 : 255 * clamp01((g - 105) / 55))),
    // gold = green above blue (paper is magenta, flowers are white, seal is grey); keeps the darker twists too
    cords: await cut('cords', { x0: 0, y0: 790, x1: w - 1, y1: 1300 }, 1000,
      (r, g, b, x, y) => (inSeal(x, y, -6) || r < 100 ? 0 : 255 * clamp01((g - b - 5) / 35))),
  };
}

// ---------- Inner wedding card: the gold foil (frame, leaves, Bismillah, all text) ----------
async function innerFoil() {
  const { data, w, h, c } = await load('CamScanner 09-30-2026 23.48_1.jpg.jpeg');
  const a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) {
    const L = 0.299 * data[i * c] + 0.587 * data[i * c + 1] + 0.114 * data[i * c + 2];
    a[i] = Math.round(255 * clamp01((L - 140) / 75)); // paper L≈80, foil L≈245
  }
  console.log('inner card skew', skew(a, w, { x0: 0, y0: 0, x1: w - 1, y1: h - 1 }));
  await saveMask(a, w, h, 'inner-foil', [700, 1200]);
  return +(w / h).toFixed(4);
}

// ---------- WhatsApp link preview (1200×630) and icons, built from the card artwork above ----------
const hex = (h) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });
async function tint(file, width, colour) { // alpha mask -> solid colour layer
  const { data, info } = await sharp(OUT + file).resize({ width }).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  return sharp({ create: { width: info.width, height: info.height, channels: 3, background: hex(colour) } })
    .joinChannel(data, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
}
const sized = async (file, width) => sharp(OUT + file).resize({ width }).toBuffer();
async function shadowed(png, angle) { // rotate a card and give it a soft shadow underneath
  const card = await sharp(png).rotate(angle, { background: '#0000' }).png().toBuffer();
  const m = await sharp(card).metadata();
  const shade = await sharp({ create: { width: m.width, height: m.height, channels: 3, background: '#0a0004' } })
    .joinChannel(await sharp(card).extractChannel(3).linear(0.7).toBuffer()).blur(14).png().toBuffer();
  return sharp({ create: { width: m.width + 40, height: m.height + 50, channels: 4, background: '#0000' } })
    .composite([{ input: shade, left: 26, top: 34 }, { input: card, left: 10, top: 10 }]).png().toBuffer();
}
async function preview() {
  const CH = 540, CW = Math.round(CH * 0.657); // cover, with its real seal, flowers and cord
  const at = (l, t) => ({ left: Math.round((l / 100) * CW), top: Math.round((t / 100) * CH) });
  const cover = await sharp({ create: { width: CW, height: CH, channels: 4, background: '#7a2c4a' } }).composite([
    { input: await tint('cover-monogram-900.webp', Math.round(0.54 * CW), '#e3c88f'), ...at(24.4, 56) },
    { input: await sized('cords.webp', CW), ...at(0, 26.33) },
    { input: await sized('flowers.webp', Math.round(0.2542 * CW)), ...at(15.22, 17.33) },
    { input: await sized('seal.webp', Math.round(0.1832 * CW)), ...at(16.84, 28) },
  ]).png().toBuffer();
  const HH = 500, HW = Math.round(HH * 0.7052); // Gaye Holud card
  const holudCard = await sharp(await tint('holud-shape-1200.webp', HW, '#f3dc1b'))
    .composite([{ input: await tint('holud-ink-1200.webp', HW, '#7e1631') }]).png().toBuffer();
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><radialGradient id="g" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#4a1631"/><stop offset=".55" stop-color="#3a1226"/><stop offset="1" stop-color="#22081a"/></radialGradient></defs><rect width="1200" height="630" fill="url(#g)"/></svg>`);
  await sharp(bg).composite([
    { input: await shadowed(cover, -5), left: 255, top: 22 },
    { input: await shadowed(holudCard, 5), left: 575, top: 40 },
  ]).flatten().jpeg({ quality: 84, mozjpeg: true }).toFile('public/og.jpg');
  // reception-only site: the sealed cover and the opened reception card (no Gaye Holud)
  const IH = 520, IW = Math.round(IH * 0.6236);
  const innerCard = await sharp({ create: { width: IW, height: IH, channels: 4, background: '#7a2c4a' } })
    .composite([{ input: await tint('inner-foil-1200.webp', IW, '#e3c88f') }]).png().toBuffer();
  await sharp(bg).composite([
    { input: await shadowed(cover, -5), left: 255, top: 22 },
    { input: await shadowed(innerCard, 5), left: 590, top: 40 },
  ]).flatten().jpeg({ quality: 84, mozjpeg: true }).toFile('public/og-reception.jpg');
  // browser tab + home-screen icon: the wax seal
  await sharp(OUT + 'seal.webp').resize(64).png().toFile('public/favicon.png');
  await sharp({ create: { width: 180, height: 180, channels: 3, background: '#3a1226' } })
    .composite([{ input: await sized('seal.webp', 136), left: 22, top: 22 }]).png().toFile('public/apple-touch-icon.png');
}

// Width/height ratios and positions: these are the values used in style.css.
console.log('aspect ratios', { holud: await holud(), monogram: await coverMonogram(), inner: await innerFoil() });
console.log('cover pieces (% of cover)', await coverPieces());
await preview();
