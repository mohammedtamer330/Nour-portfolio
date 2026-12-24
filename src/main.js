import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource-variable/alexandria';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { videos } from './data.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover)').matches;
const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* smooth scroll */
let lenis;
if (!reduced) {
  lenis = new Lenis({ anchors: true, lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const onScroll = () => $('.top').classList.toggle('scrolled', scrollY > innerHeight * 0.6);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* grid */
const cats = [['all', 'Everything'], ['courses', 'Courses'], ['brands', 'Brands'], ['motion', 'Motion graphics']];
const grid = $('#grid');
grid.innerHTML = videos.map((v, i) => {
  const vertical = v.h > v.w;
  return `<li class="item" data-cat="${v.cat}" ${vertical ? '' : 'data-wide'} style="--ar:${vertical ? 0.5625 : 1.7778}">
    <button type="button" data-i="${i}">
      <span class="shot"><img src="/media/poster/${v.n}.webp" alt="" loading="lazy" width="${v.w}" height="${v.h}"><i>${time(v.dur)}</i></span>
      <strong>${v.title}</strong><small>${v.note}</small>
    </button></li>`;
}).join('');

let list = videos;
$('#filters').innerHTML = cats.map(([k, label]) => {
  const n = k === 'all' ? videos.length : videos.filter((v) => v.cat === k).length;
  return `<button type="button" data-cat="${k}" aria-pressed="${k === 'all'}">${label}<sup>${n}</sup></button>`;
}).join('');
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const cat = b.dataset.cat;
  [...$('#filters').children].forEach((c) => c.setAttribute('aria-pressed', c === b));
  list = videos.filter((v) => cat === 'all' || v.cat === cat);
  [...grid.children].forEach((li) => { li.hidden = cat !== 'all' && li.dataset.cat !== cat; });
  if (!reduced) gsap.fromTo([...grid.children].filter((li) => !li.hidden).slice(0, 10), { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.03 });
  ScrollTrigger.refresh();
});

/* moving previews: hover on desktop, centred item on touch */
function preview(btn, on) {
  const shot = btn.querySelector('.shot');
  let v = shot.querySelector('video');
  if (on) {
    if (!v) {
      v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, src: `/media/loop/${videos[btn.dataset.i].n}.mp4` });
      v.setAttribute('aria-hidden', 'true');
      v.addEventListener('playing', () => v.classList.add('on'));
      shot.insertBefore(v, shot.querySelector('i'));
    }
    v.play().catch(() => {});
  } else if (v) { v.pause(); v.remove(); }
}
grid.querySelectorAll('button').forEach((b) => {
  if (canHover) {
    b.addEventListener('pointerenter', () => preview(b, true));
    b.addEventListener('pointerleave', () => preview(b, false));
    b.addEventListener('focus', () => preview(b, true));
    b.addEventListener('blur', () => preview(b, false));
  }
});
if (!canHover && !reduced) {
  const io = new IntersectionObserver((es) => es.forEach((e) => preview(e.target, e.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });
  grid.querySelectorAll('button').forEach((b) => io.observe(b));
}

/* player */
const dlg = $('#player'), video = $('#p-video'), status = $('#p-status');
let current = 0, set = videos, ring;
function show(i) {
  current = (i + set.length) % set.length;
  const v = set[current];
  dlg.classList.toggle('wide', v.w > v.h);
  $('#p-title').textContent = v.title;
  $('#p-note').textContent = `${v.note}. ${time(v.dur)}`;
  $('#p-drive').href = `https://drive.google.com/file/d/${v.drive}/view`;
  status.textContent = 'Loading video';
  video.poster = `/media/poster/${v.n}.webp`;
  video.src = `/media/full/${v.n}.mp4`;
  video.play().catch(() => {});
}
video.addEventListener('loadeddata', () => { status.textContent = ''; });
video.addEventListener('waiting', () => { status.textContent = 'Loading video'; });
video.addEventListener('playing', () => { status.textContent = ''; });
video.addEventListener('error', () => {
  if (video.getAttribute('src')) status.textContent = 'This video did not load. Use the original link to watch it on Drive.';
});
function open(item, from = videos) {
  set = from;
  dlg.showModal();
  lenis?.stop();
  ring?.hold(true);
  $('#reelVideo').pause();
  show(set.indexOf(item));
}
dlg.addEventListener('close', () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
  lenis?.start();
  ring?.hold(scrollY > innerHeight);
});
$('#p-close').onclick = () => dlg.close();
$('#p-prev').onclick = () => show(current - 1);
$('#p-next').onclick = () => show(current + 1);
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
grid.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) open(videos[b.dataset.i], list);
});

/* title of the reel under the cursor follows the pointer */
const chip = $('#chip');
function onHover(item, e) {
  chip.classList.toggle('on', !!item);
  if (!item) return;
  chip.querySelector('b').textContent = item.title;
  const x = Math.min(e.clientX + 18, innerWidth - chip.offsetWidth - 20);
  gsap.to(chip, { x, y: e.clientY + scrollY + 18, duration: 0.25, ease: 'power3.out', overwrite: true });
}
$('#spinPrev').onclick = () => ring?.nudge(1);
$('#spinNext').onclick = () => ring?.nudge(-1);

/* 3D ring, loaded after first paint */
const ringItems = videos.filter((v) => v.h > v.w);
const host = $('#ring'), toggle = $('#motionToggle');
import('./ring.js').then(({ createRing }) => {
  ring = createRing(host, ringItems, { reduced, onOpen: (v) => open(v), onHover });
  if (reduced) { toggle.textContent = 'Play the ring'; toggle.setAttribute('aria-pressed', 'true'); }
}).catch(() => {
  host.classList.add('ready');
  host.innerHTML = `<div class="fallback">${ringItems.slice(0, 5).map((v) => `<img src="/media/poster/${v.n}.webp" alt="">`).join('')}</div>`;
  toggle.hidden = true;
  $('#hint').hidden = true;
});
let ringPaused = reduced;
toggle.onclick = () => {
  ringPaused = !ringPaused;
  ring?.setPaused(ringPaused);
  toggle.textContent = ringPaused ? 'Play the ring' : 'Pause the ring';
  toggle.setAttribute('aria-pressed', ringPaused);
};

/* showreel */
const reel = $('#reelVideo'), reelBtn = $('#reelToggle');
let reelStopped = reduced;
reel.addEventListener('play', () => { reelBtn.textContent = 'Pause'; });
reel.addEventListener('pause', () => { reelBtn.textContent = 'Play'; });
reelBtn.textContent = 'Play';
reelBtn.onclick = () => {
  reelStopped = !reel.paused;
  reel.paused ? reel.play() : reel.pause();
};
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !reelStopped) reel.play().catch(() => {});
  else reel.pause();
}, { threshold: 0.35 }).observe(reel);

/* letters lift, thin out and turn amber as the pointer passes */
function liveName(chars) {
  const set = chars.map((c) => {
    const s = { w: 800 };
    return {
      c,
      y: gsap.quickTo(c, 'y', { duration: 0.45, ease: 'power3' }),
      w: gsap.quickTo(s, 'w', { duration: 0.45, ease: 'power3', onUpdate: () => { c.style.fontWeight = Math.round(s.w); } }),
    };
  });
  addEventListener('pointermove', (e) => {
    if (scrollY > innerHeight) return;
    set.forEach(({ c, y, w }) => {
      const r = c.parentElement.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      const k = Math.max(0, 1 - d / (r.height * 1.3));
      y(-k * r.height * 0.14);
      w(800 - k * 520);
      c.style.color = k > 0.45 ? 'var(--amber)' : '';
    });
  }, { passive: true });
}

/* motion: one title entrance, the showreel opening up, the contact line */
if (!reduced) {
  document.fonts.ready.then(() => {
    const name = SplitText.create('#name span', { type: 'chars', mask: 'chars' });
    gsap.from(name.chars, {
      yPercent: 115, rotate: 12, duration: 1.2, ease: 'expo.out', stagger: 0.045,
      onComplete: () => { gsap.set(name.masks, { overflow: 'visible' }); if (canHover) liveName(name.chars); },
    });
    // the two halves of the name part as you scroll into the work
    const out = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to('#name > span:first-child', { x: '-9vw', ease: 'none', scrollTrigger: { ...out } });
    gsap.to('#name > span:last-child', { x: '9vw', ease: 'none', scrollTrigger: { ...out } });
    const c = SplitText.create('#contact-h', { type: 'words,lines', mask: 'lines' });
    gsap.from(c.words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '#contact', start: 'top 70%' } });
  });
  gsap.fromTo('.reel-frame', { clipPath: 'inset(12% 22% 12% 22% round 6px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 6px)', ease: 'none',
    scrollTrigger: { trigger: '.reel-frame', start: 'top 92%', end: 'top 18%', scrub: true },
  });
  gsap.fromTo('.portrait img', { yPercent: -5, scale: 1.12 }, {
    yPercent: 5, scale: 1.12, ease: 'none',
    scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true },
  });
}
