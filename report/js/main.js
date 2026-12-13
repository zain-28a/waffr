/* =========================================================
   Waffr report page: motion and interaction.
   Scroll reveals, counters, timeline progress, section spy,
   features filter, screen showcase, gentle parallax/tilt and
   liquid glass on the floating controls. No dependencies.
   ========================================================= */
import { createLiquidGlass, detectEngine } from './liquid-glass.js';

const isEn = document.documentElement.lang === 'en';
const rtl = !isEn;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Liquid glass: only the floating control layer ---------- */
// Chromium refracts the live backdrop; Safari and Firefox get the module's
// fallback (blur + tint + rim + specular), so nothing ever renders empty.
const glass = [];
// Chromium refracts the live page through backdrop-filter. Safari, iOS and Firefox can't,
// so there the skill's 'dom' mode refracts a registered copy of the ambient light layer
// (the backdrop behind every floating control) instead of falling back to plain blur.
// ?glass=dom forces that path in Chromium for testing.
const forceDom = new URLSearchParams(location.search).get('glass') === 'dom';
const useDom = forceDom || detectEngine() !== 'chromium';
const domOpts = useDom ? { mode: 'dom', source: '.ambient' } : {};
function mountGlass() {
    const dark = '28 30 29';
    const nav = $('.nav');
    // Liquid preset: refraction carries the effect; a thin dark tint keeps the links readable
    if (nav) glass.push(createLiquidGlass(nav, { ...domOpts, preset: 'liquid', tint: dark, opacity: 0.24, blur: 1.2, refraction: 64, thickness: 24, specular: 1, chroma: 0.08, saturation: 1.6, lift: false }));
    $$('.seg').forEach((seg) => glass.push(createLiquidGlass(seg, { ...domOpts, preset: 'liquid', tint: '255 255 255', opacity: 0.03, refraction: 50, thickness: 19, specular: 1, chroma: 0.08, saturation: 1.6, lift: false })));
}
try { mountGlass(); } catch (err) { console.warn('[report] glass unavailable, CSS fallback kept', err); }

/* ---------- Scroll reveals ---------- */
const revealIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        revealIO.unobserve(e.target);
        $$('[data-count]', e.target).forEach(countUp);
    }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
$$('.reveal').forEach((el) => revealIO.observe(el));
$$('.weeks i').forEach((el, n) => el.style.setProperty('--n', n));

/* ---------- Counters ---------- */
const fmt = (el, n) => ('sep' in el.dataset ? n.toLocaleString('en-US') : String(n));
function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    const end = Number(el.dataset.count);
    if (reduceMotion.matches || !Number.isFinite(end)) { el.textContent = fmt(el, end); return; }
    const dur = 650; // financial count-up (VISUAL_IDENTITY section 11)
    const t0 = performance.now();
    const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = fmt(el, Math.round(end * eased));
        if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
}

/* ---------- Navigation: section spy, progress, mobile menu ---------- */
const nav = $('.nav');
const toggle = $('.nav-toggle');
const links = $$('.nav-links a');
const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
const spyTargets = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);

toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
});
links.forEach((a) => a.addEventListener('click', () => {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
}));
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); }
});


/* ---------- Timeline progress ---------- */
const timeline = $('[data-timeline]');
const tlItems = $$('.tl', timeline);
const tlFill = $('.tl-fill', timeline);

/* ---------- Ambient parallax ---------- */
const ambs = $$('.amb');
const parallaxEls = $$('[data-parallax]');

let ticking = false;
function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
        ticking = false;
        const y = scrollY;
        const vh = innerHeight;

        // Active section: the last one whose top has passed 35% of the viewport
        let active = null;
        for (const s of spyTargets) if (s.getBoundingClientRect().top < vh * 0.35) active = s.id;
        links.forEach((a) => {
            const on = a.getAttribute('href') === `#${active}`;
            a.classList.toggle('is-active', on);
            if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });

        // Timeline: fill to the item crossing 60% of the viewport
        const r = timeline.getBoundingClientRect();
        const mark = vh * 0.6;
        const p = Math.min(1, Math.max(0, (mark - r.top) / r.height));
        tlFill.style.setProperty('--tl', p.toFixed(4));
        let current = -1;
        tlItems.forEach((li, i) => { if (li.getBoundingClientRect().top < mark) current = i; });
        tlItems.forEach((li, i) => {
            li.classList.toggle('is-past', i < current);
            li.classList.toggle('is-current', i === current);
        });

        if (!reduceMotion.matches) {
            ambs.forEach((a, i) => {
                const t = y / vh;
                const ph = i * 1.9;
                a.style.setProperty('--ax', `${(Math.sin(t * 0.9 + ph) * 16).toFixed(2)}vw`);
                a.style.setProperty('--ay', `${(Math.cos(t * 0.7 + ph) * 18).toFixed(2)}vh`);
                a.style.setProperty('--as', (1 + Math.sin(t * 1.3 + ph) * 0.18).toFixed(3));
            });
            if (useDom) glass.forEach((g) => {
                if (g.mode !== 'dom' || !g.clone) return;
                [...g.clone.children].forEach((c, i) => { if (ambs[i]) c.style.cssText = ambs[i].style.cssText; });
            });
            parallaxEls.forEach((el) => {
                const k = Number(el.dataset.parallax) || 0.05;
                const br = el.getBoundingClientRect();
                const off = (br.top + br.height / 2 - vh / 2) * -k;
                el.style.translate = `0 ${off.toFixed(1)}px`;
            });
        }
    });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll, { passive: true });
onScroll();

/* ---------- Pointer tilt for phones (fine pointers only) ---------- */
function tilt(el, strength) {
    if (!finePointer.matches) return;
    const area = el.closest('.hero, .showcase') || el;
    area.addEventListener('pointermove', (e) => {
        if (reduceMotion.matches) return;
        const r = area.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--ry', `${(x * strength).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${(-y * strength * 0.6).toFixed(2)}deg`);
    }, { passive: true });
    area.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
}
$$('[data-tilt]').forEach((el) => tilt(el, el.classList.contains('phone-show') ? 10 : 12));

/* ---------- Segmented controls (shared thumb) ---------- */
function placeThumb(seg) {
    const thumb = $('.seg-thumb', seg);
    const btn = $('[aria-selected="true"]', seg);
    if (!thumb || !btn) return;
    const sr = seg.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    thumb.style.width = `${br.width}px`;
    thumb.style.translate = rtl ? `${(br.right - sr.right).toFixed(1)}px 0` : `${(br.left - sr.left).toFixed(1)}px 0`;
}
function setupSeg(seg, onChange) {
    const tabs = $$('[role="tab"]', seg);
    const select = (btn, focus) => {
        tabs.forEach((t) => { const on = t === btn; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
        if (focus) btn.focus();
        placeThumb(seg);
        onChange(btn);
    };
    tabs.forEach((t, i) => {
        t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
        t.addEventListener('click', () => select(t));
        t.addEventListener('keydown', (e) => {
            // RTL: the right arrow moves to the previous tab
            const dir = (rtl ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowLeft: -1, ArrowRight: 1 })[e.key];
            if (!dir) return;
            e.preventDefault();
            select(tabs[(i + dir + tabs.length) % tabs.length], true);
        });
    });
    placeThumb(seg);
    new ResizeObserver(() => placeThumb(seg)).observe(seg);
}
document.fonts?.ready.then(() => $$('.seg').forEach(placeThumb));


/* ---------- Screen showcase ---------- */
const showcase = $('#showcase');
const modeSeg = $('[data-seg="mode"]', showcase);
const shots = $$('.shot', showcase);
const screenBtns = $$('[data-screen]', showcase);
const lightOnly = $$('[data-light-only]', showcase);
const note = $('.mode-note', showcase);
const dots = $('.show-dots', showcase);
const names = Object.fromEntries(screenBtns.map((b) => [b.dataset.screen, $('b', b).textContent]));
let mode = 'd';
let screen = 'home';
let front = 0;

function visibleButtons() { return screenBtns.filter((b) => !b.closest('li').hidden); }
function renderDots() {
    const vis = visibleButtons();
    dots.innerHTML = vis.map((b) => `<i class="${b.dataset.screen === screen ? 'on' : ''}"></i>`).join('');
}
function show() {
    const src = `img/screens/${mode}_${screen}.webp`;
    const cur = shots[front];
    if (cur.getAttribute('src') === src) return;
    const next = shots[1 - front];
    const label = isEn ? `${names[screen]} screen in ${mode === 'd' ? 'dark' : 'light'} mode` : `شاشة ${names[screen]} بالوضع ${mode === 'd' ? 'الداكن' : 'الفاتح'}`;
    const swap = () => {
        next.alt = label;
        next.removeAttribute('aria-hidden');
        cur.alt = '';
        cur.setAttribute('aria-hidden', 'true');
        next.classList.add('is-on');
        cur.classList.remove('is-on');
        front = 1 - front;
    };
    next.onload = null;
    next.src = src;
    if (next.complete && next.naturalWidth) swap(); else next.onload = swap;
    renderDots();
}
setupSeg(modeSeg, (btn) => {
    mode = btn.dataset.mode;
    showcase.classList.toggle('is-light', mode === 'l');
    lightOnly.forEach((li) => { li.hidden = mode === 'd'; });
    note.hidden = mode !== 'd';
    if (mode === 'd' && screen === 'expense') selectScreen('home');
    show();
});
function selectScreen(name) {
    screen = name;
    screenBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.screen === name)));
    show();
}
screenBtns.forEach((b) => b.addEventListener('click', () => selectScreen(b.dataset.screen)));
lightOnly.forEach((li) => { li.hidden = true; });
renderDots();

// Swipe on the phone to move between screens (touch)
let sx = null;
const stage = $('.show-stage', showcase);
stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sx = e.clientX; }, { passive: true });
stage.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx;
    sx = null;
    if (Math.abs(dx) < 40) return;
    const vis = visibleButtons().map((b) => b.dataset.screen);
    const i = vis.indexOf(screen);
    // RTL: swiping left reveals the next screen
    selectScreen(vis[(i + (dx < 0 ? 1 : -1) + vis.length) % vis.length]);
}, { passive: true });

// Preload the other screenshots once the page is idle
(window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => {
    screenBtns.forEach((b) => ['d', 'l'].forEach((m) => {
        if (m === 'd' && b.dataset.screen === 'expense') return;
        const img = new Image();
        img.src = `img/screens/${m}_${b.dataset.screen}.webp`;
    }));
});

/* ---------- Card hover: pointer-following light ---------- */
const hovSel = '.fact, .ach-card, .mission, .aud, .fgroup li, .fgroup header, .dcard, .type, .tcard, .node, .security li, .kpi, .role, .step, .ux li, .sw, .partner';
$$(hovSel).forEach((el) => el.classList.add('hov'));
if (finePointer.matches) {
    document.addEventListener('pointermove', (e) => {
        const el = e.target.closest?.('.hov');
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
        el.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
    }, { passive: true });
}

/* ---------- Language switch: keep the reader's place ---------- */
$$('[data-lang-switch]').forEach((a) => a.addEventListener('click', () => {
    const cur = $('.nav-links a.is-active');
    const base = a.getAttribute('href').split('#')[0];
    a.setAttribute('href', cur ? base + cur.getAttribute('href') : base);
}));
