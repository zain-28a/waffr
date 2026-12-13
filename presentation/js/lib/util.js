/* Small shared helpers. */

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ord = (n) => String(n);      // numbering is plain: 1 2 3

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* Escape text that goes into an HTML template. */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Wrap Latin words and numbers found in Arabic copy so they use Outfit and
   are isolated from the surrounding right-to-left run (dates, figures, names
   such as FastAPI or AES-256-GCM keep their own left-to-right order).
   Returns HTML: the input is escaped first. */
const LATIN_RUN = /[A-Za-z0-9][A-Za-z0-9+#.,:%·/()–-]*(?:[ ][A-Za-z0-9+#(][A-Za-z0-9+#.,:%·/()–-]*)*/g;
export function rich(text) {
    return esc(text).replace(LATIN_RUN, (m) => {
        // Keep trailing punctuation that belongs to the Arabic sentence outside the run.
        const tail = m.match(/[.,:(–-]+$/);
        const core = tail ? m.slice(0, -tail[0].length) : m;
        if (!core) return m;
        const cls = /^[0-9+][0-9.,:%–-]*$/.test(core) ? 'num' : 'en';
        return `<span class="${cls}">${core}</span>${tail ? tail[0] : ''}`;
    });
}

/* Authored lines of a headline -> rows that can be revealed one by one. */
export const lines = (arr) => (Array.isArray(arr) ? arr : [arr]).map((l) => `<span class="line"><span>${rich(l)}</span></span>`).join('');

/* "● لمحة عن المشروع  PROJECT OVERVIEW" */
export const kicker = (k, n) => `<p class="kicker" data-in="fade">${n ? `<span class="num">${n}</span>` : ''}<span>${esc(k.ar)}</span>${k.en ? `<span class="en">${esc(k.en)}</span>` : ''}</p>`;

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Narrow or portrait viewport: the 3D stage sits above the text. */
export const isCompact = () => window.matchMedia('(max-width: 820px), (max-aspect-ratio: 4/5)').matches;

export function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Could not load ${src}`));
        img.src = src;
    });
}

/* Tiny event emitter. */
export class Emitter {
    #l = new Map();
    on(type, fn) { (this.#l.get(type) ?? this.#l.set(type, new Set()).get(type)).add(fn); return () => this.#l.get(type)?.delete(fn); }
    emit(type, detail) { this.#l.get(type)?.forEach((fn) => fn(detail)); }
}

/* Shrink `el` until it ends inside `bound` (its track), by lowering the CSS variable
   `name` on it from 1 toward `min`. The element's own rules multiply their type by
   that variable. Layouts are tuned for common screens; this catches the ones between. */
export function fitInside(el, bound, name, { min = .68, pad = 2 } = {}) {
    if (!el || !bound) return 1;
    el.style.removeProperty(name);
    const over = () => el.getBoundingClientRect().bottom - (bound.getBoundingClientRect().bottom - pad);
    if (over() <= 0) return 1;
    let lo = min, hi = 1;
    for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        el.style.setProperty(name, mid.toFixed(3));
        if (over() <= 0) lo = mid; else hi = mid;
    }
    el.style.setProperty(name, lo.toFixed(3));
    return lo;
}
