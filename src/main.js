import { gsap } from 'gsap';
import { events, text } from './event-config.js';
import { countdown, bnDigits, googleCalendarUrl } from './lib.js';
import { spreadRice } from './rice.js';
import procession from './procession.svg?raw';
import rickshaw from './rickshaw.svg?raw';

const $ = (s) => document.querySelector(s);
const solo = !events.holud; // the Wedding-Reception-only site (`npm run build:reception`): no Holud card at all
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Every visit plays the full animation (Skip › is always offered). ?skip = straight to the open Holud card, for testing.
const repeat = new URLSearchParams(location.search).has('skip');
const buzz = () => { try { navigator.vibrate?.(12); } catch {} };

// ── fonts: only the characters the site actually uses ──
const chars = [...new Set(JSON.stringify(text) + '০১২৩৪৫৬৭৮৯0123456789‹›')].join('');
const font = document.createElement('link');
font.rel = 'stylesheet';
font.href = `https://fonts.googleapis.com/css2?family=Galada&family=Cormorant+Garamond:ital,wght@1,500&display=swap&text=${encodeURIComponent(chars)}`;
document.head.append(font);

// ── image sizes: smaller masks are plenty on small, low-density screens ──
const big = innerWidth * devicePixelRatio > 820;
const A = '/assets/';
const masks = { '--m-mono': `cover-monogram-${big ? 900 : 500}` };
if (!solo) Object.assign(masks, { '--m-shape': `holud-shape-${big ? 1200 : 700}`, '--m-ink': `holud-ink-${big ? 1200 : 700}` });
for (const [k, f] of Object.entries(masks)) document.documentElement.style.setProperty(k, `url(${A}${f}.webp)`);
// what the first card needs before the loader goes away (reception-only opens on the sealed cover)
const coverPieces = [...document.querySelectorAll('[data-src]')].map((img) => img.dataset.src);
const firstScreen = solo
  ? [`${A}${masks['--m-mono']}.webp`, ...coverPieces]
  : [...Object.values(masks), 'holud-title-700', 'holud-shadow-300'].map((f) => `${A}${f}.webp`);
const load = (src) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = src; });

// ── fill in content ──
$('.procession').innerHTML = procession;
$('#rotate').textContent = text.rotate;
$('#skip').textContent = text.skip;
if (!solo) {
  $('#map-holud .ic').innerHTML = rickshaw;
  $('#hint').textContent = text.holud.tap;
  $('#holud-spot').href = events.holud.map;
}
const apple = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent); // Apple Calendar opens .ics; everyone else gets Google Calendar
const sections = [['holud', events.holud, text.holud, true], ['wedding', events.reception, text.reception, false]].filter(([, ev]) => ev);
for (const [key, ev, t, bn] of sections) {
  $(`#map-${key}`).href = ev.map;
  $(`#map-${key} .cap`).textContent = t.map;
  const cal = $(`#cal-${key}`);
  cal.href = apple ? `/${ev.id}.ics` : googleCalendarUrl(ev);
  if (!apple) Object.assign(cal, { target: '_blank', rel: 'noopener' });
  $(`#cal-${key} .cap`).textContent = t.calendar;
  const day = +ev.start.slice(8, 10);
  $(`#cal-${key} text`).textContent = bn ? bnDigits(day) : day;
  if (!solo) $(`#label-${key}`).textContent = key === 'holud' ? `‹ ${t.side}` : `${t.side} ›`;
}
for (let i = 0; i < 16; i++) {
  const d = document.createElement('i');
  d.style.left = `${gsap.utils.random(4, 96)}%`;
  d.style.top = `${gsap.utils.random(4, 80)}%`;
  $('.dust').append(d);
}

// ── countdowns ──
function renderCount(el, ev, t, bn) {
  const c = countdown(ev);
  if (c.state !== 'before') {
    el.innerHTML = `<p class="msg">${t[c.state]}</p>`;
    return;
  }
  const fmt = (n) => (bn ? bnDigits : String)(String(n).padStart(2, '0'));
  el.innerHTML = c.parts.map((n, i) => `<span class="u"><b>${fmt(n)}</b><small>${t.units[i]}</small></span>`).join('');
  el.setAttribute('aria-label', c.parts.map((n, i) => `${fmt(n)} ${t.units[i]}`).join(', '));
}
const tick = () => sections.forEach(([key, ev, t, bn]) => renderCount($(`#count-${key}`), ev, t, bn));
tick();
setInterval(tick, 1000);

// ── timelines ──
let current; // the timeline "Skip" fast-forwards
const skip = $('#skip');
function play(tl) {
  current = tl;
  skip.hidden = false;
  tl.then(() => { if (current === tl) skip.hidden = true; }); // keeps the timeline's own onComplete
  return tl;
}
skip.addEventListener('click', () => current?.progress(1));

function intro() {
  const proc = $('.procession');
  const bob = gsap.to('.procession svg', { y: -2.5, duration: 0.32, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  const twinkle = gsap.to('.dust i', { opacity: () => gsap.utils.random(0.3, 0.9), duration: 1.4, repeat: -1, yoyo: true, stagger: { each: 0.15, from: 'random' } });
  const tl = gsap.timeline({ onComplete: () => { bob.kill(); twinkle.kill(); scene(); } })
    // ~2.9s in total: names, then হলুদ সন্ধ্যা, while the procession crosses (reception-only: just the names)
    .set('#intro', { autoAlpha: 1 })
    .fromTo('.mono', { autoAlpha: 0, y: 12, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power2.out' }, 0)
    .fromTo('.mono .sheen', { xPercent: -100, autoAlpha: 1 }, { xPercent: 100, duration: 0.8, ease: 'power1.inOut' }, 0.35)
    .fromTo('.ground', { scaleX: 0, autoAlpha: 0 }, { scaleX: 1, autoAlpha: 0.55, duration: 0.7, ease: 'power2.out' }, 0)
    .fromTo(proc, { x: () => -proc.offsetWidth }, { x: () => innerWidth, duration: 3, ease: 'none' }, 0);
  if (solo) return tl.to('.mono', { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in' }, 2.1).to('#intro', { autoAlpha: 0, duration: 0.35 }, 2.4);
  return tl
    .to('.mono', { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in' }, 1.2)
    .fromTo('.htitle', { autoAlpha: 0, y: 12, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, ease: 'power2.out' }, 1.45)
    .to('.htitle', { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in' }, 2.35)
    .to('#intro', { autoAlpha: 0, duration: 0.35 }, 2.55);
}

// ── two cards, one spot: the card in front is big; the other is parked small at its screen edge ──
const cards = { holud: $('#holud'), wedding: $('#wedding') };
const labels = { holud: $('#label-holud'), wedding: $('#label-wedding') };
const infos = { holud: $('#info-holud'), wedding: $('#info-wedding') };
const edge = { holud: -1, wedding: 1 }; // Holud parks on the left, the wedding card on the right
let front = solo ? 'wedding' : 'holud';
let nudge;

const hint = $('#hint');
let wedOpened = false, sealPulse;
const pulseSeal = () => { sealPulse = gsap.to('.w-seal', { scale: 1.07, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut' }); };

// Width of a card when it's big in front (the opened wedding card is the inner card, a bit narrower than its cover).
const frontWidth = (key) => cards[key].offsetWidth * (key === 'wedding' && wedOpened ? 0.9112 / 0.96 : 1);
// Phones: the parked card overlaps the edge of the card in front by the same amount on both sides.
// Wider screens (lots of room beside the card): it sits at the screen edge (EDGE), next to its label.
// Before the wedding cover is opened, the parked Holud card shows only its tip (TIP); HIDDEN = fully off-screen.
const OVERLAP = 36, EDGE = 60, TIP = 22, HIDDEN = -20;
const holudTip = () => front === 'wedding' && !wedOpened;
function parked(key, peek) {
  const w = 100, s = edge[key], vw = document.documentElement.clientWidth;
  const margin = (vw - frontWidth(key === 'holud' ? 'wedding' : 'holud')) / 2; // free space beside the card in front
  peek ??= key === 'holud' && holudTip() ? TIP : margin < 90 ? margin + OVERLAP : EDGE;
  const cx = s < 0 ? peek - w / 2 : vw - peek + w / 2;
  return { x: cx - vw / 2, y: 0, scale: w / cards[key].offsetWidth, rotation: s * -7 };
}

function focus(key) {
  if (key === front || current?.isActive()) return;
  buzz();
  nudge?.kill();
  sealPulse?.kill();
  const other = front;
  front = key;
  scrollTo(0, 0);
  cards[key].classList.remove('is-side');
  cards[other].classList.add('is-side');
  const sealed = key === 'wedding' && !wedOpened; // unopened cover: show "tap the seal", not the countdown & icons
  play(gsap.timeline()
    .to([infos[other], hint, labels[key]], { autoAlpha: 0, duration: 0.25 }, 0)
    .call(() => { hint.textContent = sealed ? text.reception.tap : ''; hint.classList.toggle('en', sealed); }, null, 0.25)
    .to('#leaves', { autoAlpha: key === 'holud' ? 1 : 0, duration: 0.6 }, 0)
    .to('#florets', { autoAlpha: key === 'wedding' ? 1 : 0, duration: 0.6 }, 0)
    .set(cards[key], { zIndex: 3 }, 0)
    .set(cards[other], { zIndex: 2 }, 0)
    .to(cards[other], { ...parked(other), duration: 0.85, ease: 'power3.inOut' }, 0.1)
    .to(cards[key], { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.85, ease: 'power3.inOut' }, 0.1)
    .set(cards[key], { zIndex: 1 })
    .set(cards[other], { zIndex: 3 })
    // only the tip of the Holud card while the wedding cover is still sealed: no label yet
    .fromTo(labels[other], { autoAlpha: 0, y: 6 }, { autoAlpha: sealed ? 0 : 1, y: 0, duration: 0.35 }, 0.75)
    .fromTo(sealed ? hint : infos[key], { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.7)
    .call(() => { if (sealed) pulseSeal(); }));
}

// Tap the seal: seal and flowers lift off, the cord slips away, the tuck flap opens, the inner card is
// drawn up out of the pocket, then the cover drops off-screen and the card settles in front.
function openWedding(instant) {
  if (wedOpened) return;
  wedOpened = true;
  sealPulse?.kill();
  if (!instant) current?.progress(1); // same: let the hint finish arriving before it's faded out
  const w = cards.wedding;
  w.removeAttribute('role');
  w.removeAttribute('tabindex');
  w.removeAttribute('aria-label');
  const clear = () => document.querySelectorAll('.w-part').forEach((e) => e.remove());
  if (instant) {
    clear();
    gsap.set('.w-inner', { scale: 1 / 0.96 });
    if (front === 'wedding') {
      gsap.to(hint, { autoAlpha: 0, duration: 0.3 });
      gsap.fromTo(infos.wedding, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 });
      if (!solo) {
        gsap.set(cards.holud, parked('holud'));
        gsap.to(labels.holud, { autoAlpha: 1, duration: 0.6 });
      }
    }
    return;
  }
  buzz();
  const H = w.offsetHeight, cover = ['#wedding .cover', '.w-flap-back'];
  const tl = gsap.timeline({ onComplete: () => { clear(); florets(); } })
    .to(hint, { autoAlpha: 0, duration: 0.25 }, 0)
    .to(w, { y: H * 0.16, duration: 0.7, ease: 'power2.inOut' }, 0) // make room above for the card
    .to('.w-seal', { scale: 1.18, y: -18, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0)
    .to('.w-flowers', { y: -34, rotation: -10, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 0.05)
    .to('.w-cords', { xPercent: 40, autoAlpha: 0, duration: 0.65, ease: 'power2.in' }, 0.12)
    .to('.w-flap', { scaleY: 0, duration: 0.28, ease: 'power2.in' }, 0.75)
    .to('.w-flap-back', { scaleY: 1, duration: 0.32, ease: 'power2.out' }, 1.03)
    .to('.w-inner', { y: -H * 0.22, duration: 0.95, ease: 'power2.inOut' }, 1.3)
    .to(cover, { y: H * 0.5, duration: 0.95, ease: 'power2.inOut' }, 1.3)
    .to(cover, { y: H * 1.8, autoAlpha: 0, duration: 0.8, ease: 'power2.in' }, 2.3)
    .to(w, { y: 0, duration: 0.9, ease: 'power3.inOut' }, 2.3)
    .to('.w-inner', { y: 0, scale: 1 / 0.96, duration: 0.9, ease: 'power3.inOut' }, 2.3)
    .add(florets, 3.0) // florets start drifting as the card settles
    .fromTo('.w-inner .sheen', { xPercent: -100, autoAlpha: 1 }, { xPercent: 100, autoAlpha: 0, duration: 1.3, ease: 'power1.inOut' }, 3.0)
    .fromTo(infos.wedding, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 3.3);
  // the Holud card's tip slips fully away during the reveal, and comes back once the card has settled
  if (!solo) tl
    .to(cards.holud, { ...parked('holud', HIDDEN), duration: 0.45, ease: 'power2.in' }, 0)
    .to(cards.holud, { ...parked('holud'), duration: 0.7, ease: 'power3.out' }, 3.4)
    .fromTo(labels.holud, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.35 }, 3.9);
  play(tl);
}

// After the Holud card is read, the wedding card slides in at the right edge and nudges now and then.
function arriveWedding() {
  const p = parked('wedding');
  return gsap.timeline()
    .set(cards.wedding, { zIndex: 3 })
    .fromTo(cards.wedding, { ...p, x: p.x + 140, autoAlpha: 1 }, { ...p, duration: 0.8, ease: 'power3.out' })
    .fromTo(labels.wedding, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4 }, '-=0.3')
    .add(() => {
      if (front !== 'holud') return;
      nudge = gsap.timeline({ repeat: -1, repeatDelay: 2.6, delay: 1.5 })
        .to(cards.wedding, { x: p.x - 14, duration: 0.28, ease: 'power1.out' })
        .to(cards.wedding, { x: p.x, duration: 0.5, ease: 'power2.out' });
    });
}

let breathe, rice;
async function scene() {
  gsap.set('#scene', { autoAlpha: 1 });
  if (solo) { // reception-only: the sealed wedding cover arrives in front, waiting for its seal to be tapped
    hint.textContent = text.reception.tap;
    hint.classList.add('en');
    if (reduced) return gsap.set(hint, { autoAlpha: 1 });
    play(gsap.timeline()
      .fromTo(cards.wedding, { autoAlpha: 0, y: -40, scale: 1.06 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1, ease: 'power3.out' })
      .fromTo(hint, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.8)
      .call(pulseSeal));
    return;
  }
  gsap.set(cards.wedding, { ...parked('wedding'), autoAlpha: 0 });
  cards.wedding.classList.add('is-side');
  if (repeat || reduced) return open(true);
  gsap.set(cards.holud, { autoAlpha: 0 }); // stay hidden until the rice is on it
  try { rice = await spreadRice($('.rice'), cards.holud, `${A}${masks['--m-shape']}.webp`); } catch { rice = null; }
  play(gsap.timeline()
    .fromTo(cards.holud, { autoAlpha: 0, y: -40, scale: 1.06 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1, ease: 'power3.out' })
    .fromTo('#hint', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.8));
  breathe = gsap.to(cards.holud, { scale: 1.012, duration: 1.8, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 1.1 });
}

let opened = false;
function open(instant) {
  if (opened) return;
  opened = true;
  breathe?.kill();
  current?.progress(1); // finish the card's arrival first, or its "tap" hint keeps fading in after the reveal
  const card = cards.holud;
  card.classList.add('opened');
  card.removeAttribute('role');
  card.removeAttribute('tabindex');
  card.removeAttribute('aria-label');
  const pour = rice && !instant;
  if (!pour) $('.rice')?.remove();
  const done = pour ? 0.25 + rice.clearAt(1) : 0.3; // when the card is fully uncovered
  const after = pour ? 0.25 + rice.goneAt() : 0.3; // when the last grain has gone: only then the countdown & icons
  const tl = gsap.timeline({ onComplete: leaves }) // (also called at `done` below; it only ever starts once)
    .to('#hint', { autoAlpha: 0, duration: 0.3 }, 0)
    .to(card, { scale: 1, duration: 0.2 }, 0);
  if (pour) {
    buzz();
    // a quick shake, like loosening rice on a kula, then it pours over the bottom edge
    tl.to(card, { keyframes: { rotation: [0, -1.6, 1.4, -0.8, 0] }, duration: 0.4, ease: 'none' }, 0)
      .add(() => rice.pour(), 0.25);
  }
  tl.add(leaves, done) // leaves start drifting as soon as the card is uncovered
    .fromTo('.holud .front .sheen', { xPercent: -100, autoAlpha: 1 }, { xPercent: 100, autoAlpha: 0, duration: 1.2, ease: 'power1.inOut' }, done - 0.4)
    .fromTo(infos.holud, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, after)
    .add(arriveWedding(), after + 0.5);
  if (instant) {
    tl.progress(1);
    if (reduced) gsap.from('#scene', { autoAlpha: 0, duration: 0.6 });
  } else play(tl);
}

cards.wedding.addEventListener('click', () => (front === 'wedding' ? openWedding(reduced) : focus('wedding')));
cards.wedding.addEventListener('keydown', (e) => { if (front === 'wedding' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openWedding(reduced); } });
if (!solo) {
  cards.holud.addEventListener('click', () => (front === 'holud' ? open(false) : focus('holud')));
  cards.holud.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(false); } });
  labels.holud.addEventListener('click', () => focus('holud'));
  labels.wedding.addEventListener('click', () => focus('wedding'));
  addEventListener('resize', () => {
    nudge?.kill();
    for (const k of ['holud', 'wedding']) if (k !== front && gsap.getProperty(cards[k], 'opacity') > 0) gsap.set(cards[k], parked(k));
  });
}

// ── two-finger zoom on the card in front; it springs back when the fingers lift ──
const stack = $('.stack');
const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
const span = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
let pinch = null, pinchedAt = 0;
stack.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 2 || current?.isActive() || (front === 'holud' && !opened)) return;
  const card = cards[front], r = card.getBoundingClientRect();
  pinch = { card, d0: span(e.touches), m0: mid(e.touches), cx: r.left + r.width / 2, cy: r.top + r.height / 2, x0: 0 };
  gsap.set(card, { zIndex: 5 });
}, { passive: true });
stack.addEventListener('touchmove', (e) => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  const p = pinch, s = gsap.utils.clamp(1, 4, span(e.touches) / p.d0), m = mid(e.touches);
  // keep the spot that was between the fingers under the fingers
  gsap.set(p.card, { scale: s, x: p.x0 + m.x - p.cx - s * (p.m0.x - p.cx), y: m.y - p.cy - s * (p.m0.y - p.cy) });
}, { passive: false });
const release = (e) => {
  if (!pinch || e.touches.length >= 2) return;
  gsap.to(pinch.card, { scale: 1, x: pinch.x0, y: 0, duration: 0.45, ease: 'power3.out', onComplete: (c) => gsap.set(c, { zIndex: 1 }), onCompleteParams: [pinch.card] });
  pinch = null;
  pinchedAt = performance.now();
};
stack.addEventListener('touchend', release);
stack.addEventListener('touchcancel', release);
stack.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS: our zoom, not the page's
// the finger lifted last after a zoom must not count as a tap on a card
stack.addEventListener('click', (e) => { if (performance.now() - pinchedAt < 500) e.stopPropagation(); }, true);

// ── drifting particles: turmeric-yellow leaves (from the "হলুদ" flourish) / baby's-breath florets (from the cover) ──
// Each layer starts once, when its card is uncovered; focus() shows only the layer of the card in front.
const leaves = () => drift('#leaves', 'leaf', 9);
const florets = () => drift('#florets', 'floret', 12);
function drift(box, cls, n) {
  if (reduced || $(box).childElementCount) return;
  const R = gsap.utils.random;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = cls;
    $(box).append(el);
    const o = R(0.25, 0.6);
    // fade in where it already is: the screen is filled from the first second, not one by one from the top
    gsap.fromTo(el, { opacity: 0 }, { opacity: o, duration: 1.2, ease: 'power1.out' });
    const fall = (first) => {
      const t = gsap.fromTo(el,
        { x: R(0, innerWidth), y: -30, rotation: R(0, 360), scale: R(0.7, 1.2) },
        { y: innerHeight + 40, x: `+=${R(-70, 70)}`, rotation: `+=${R(120, 320)}`, duration: R(10, 17), ease: 'none', onComplete: () => fall(false) });
      if (first) t.progress(Math.random());
    };
    fall(true);
  }
}

// ── boot ──
Promise.race([Promise.all(firstScreen.map(load)), new Promise((r) => setTimeout(r, 6000))]).then(() => {
  gsap.to('#loader', { autoAlpha: 0, duration: 0.5, onComplete: () => {
    $('#loader').remove();
    // the wedding pieces load in the background once the first card is on screen (not competing with it)
    document.querySelectorAll('[data-src]').forEach((img) => { img.src = img.dataset.src; });
    document.documentElement.style.setProperty('--m-inner', `url(${A}inner-foil-${big ? 1200 : 700}.webp)`);
  } });
  if (repeat || reduced) scene();
  else play(intro());
});
