/* =========================================================
   Reveals: how a scene's DOM appears, steps and leaves
   ---------------------------------------------------------
   Scenes mark up what they show; this module animates it, so every
   scene shares one motion language.

   Attributes (on any element inside a scene):
     data-in="rise|fade|lines|scale|pop|start|end|none"
                     how it appears (default "rise")
     data-step="2"   visible from step 2 on
     data-until="1"  visible up to step 1
     data-only="1,3" visible only on these steps
     data-delay=".3" extra delay in seconds
     data-count      the element's number counts up when revealed
                     (use only for achieved facts, never for targets)

   An element is shown when its own condition and those of all its
   marked ancestors hold. Entering a scene reveals in DOM order with a
   stagger; changing step reveals or hides only what changed.

   Durations and curves follow the identity's motion table
   (emphasized entrance 450 ms and up for large type, fast exits).
   ========================================================= */
import { gsap } from '../vendor/gsap.min.js';

const SELECTOR = '[data-in],[data-step],[data-until],[data-only]';
const STAGGER = .07;
const MAX_STAGGER = .9;

function condition(el, step) {
    const d = el.dataset;
    if (d.only !== undefined) return d.only.split(',').map(Number).includes(step);
    const from = d.step !== undefined ? +d.step : 0;
    const until = d.until !== undefined ? +d.until : Infinity;
    return step >= from && step <= until;
}

const lineSpans = (el) => el.querySelectorAll('.line > span');

/* The target is read once: an interrupted count leaves a partial number in the element. */
const countTargets = new WeakMap(), countTweens = new WeakMap();

function countUp(el, delay) {
    if (!countTargets.has(el)) countTargets.set(el, parseFloat(String(el.dataset.count || el.textContent).replace(/[^\d.]/g, '')));
    const target = countTargets.get(el);
    if (!Number.isFinite(target)) return;
    const final = Math.round(target).toLocaleString('en-US');
    countTweens.get(el)?.kill();
    const o = { v: 0 };
    el.textContent = '0';
    countTweens.set(el, gsap.to(o, { v: target, duration: .65, delay, ease: 'power2.out', onUpdate: () => (el.textContent = Math.round(o.v).toLocaleString('en-US')), onComplete: () => (el.textContent = final) }));
}

export class Revealer {
    constructor(root, { reduced = false } = {}) {
        this.root = root;
        this.reduced = reduced;
        this.items = [...root.querySelectorAll(SELECTOR)];
        this.parents = new Map(this.items.map((el) => [el, el.parentElement?.closest(SELECTOR) || null]));
        this.shown = new Set();
        this.items.forEach((el) => this.#reset(el));
    }

    /* Elements added after setup (a scene that renders lists later). */
    refresh() {
        const fresh = [...this.root.querySelectorAll(SELECTOR)];
        fresh.filter((el) => !this.parents.has(el)).forEach((el) => { this.parents.set(el, el.parentElement?.closest(SELECTOR) || null); this.#reset(el); });
        this.items = fresh;
    }

    #visible(el, step) {
        for (let node = el; node; node = this.parents.get(node)) if (!condition(node, step)) return false;
        return true;
    }

    #reset(el) {
        gsap.killTweensOf(el);
        gsap.set(el, { autoAlpha: 0, clearProps: 'transform,x,y,scale' });
        if ((el.dataset.in || 'rise') === 'lines') { const spans = lineSpans(el); gsap.killTweensOf(spans); gsap.set(spans, { yPercent: 110 }); }
    }

    #play(el, delay) {
        const kind = el.dataset.in || 'rise';
        delay += parseFloat(el.dataset.delay || 0);
        gsap.killTweensOf(el);
        if (el.dataset.count !== undefined && !this.reduced) countUp(el, delay);
        if (this.reduced || kind === 'none') {
            const spans = lineSpans(el);
            if (spans.length) gsap.set(spans, { yPercent: 0 });
            gsap.set(el, { clearProps: 'transform,x,y,scale' });
            return gsap.to(el, { autoAlpha: 1, duration: kind === 'none' ? .01 : .2, delay: this.reduced ? Math.min(delay, .15) : delay, overwrite: true });
        }
        switch (kind) {
            case 'fade':
                return gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: .6, delay, ease: 'power2.out', overwrite: true });
            case 'lines': {
                const spans = lineSpans(el);
                gsap.killTweensOf(spans);
                gsap.set(el, { autoAlpha: 1, delay });
                gsap.set(spans, { yPercent: 110 });
                return gsap.to(spans, { yPercent: 0, duration: .9, delay, ease: 'power4.out', stagger: .09 });
            }
            case 'scale':
                return gsap.fromTo(el, { autoAlpha: 0, scale: .92 }, { autoAlpha: 1, scale: 1, duration: .7, delay, ease: 'power3.out', overwrite: true });
            case 'pop':
                return gsap.fromTo(el, { autoAlpha: 0, scale: .7 }, { autoAlpha: 1, scale: 1, duration: .55, delay, ease: 'back.out(1.7)', overwrite: true });
            case 'start':   // from the inline start (the right, in RTL)
                return gsap.fromTo(el, { autoAlpha: 0, x: 36 }, { autoAlpha: 1, x: 0, duration: .7, delay, ease: 'power3.out', overwrite: true });
            case 'end':
                return gsap.fromTo(el, { autoAlpha: 0, x: -36 }, { autoAlpha: 1, x: 0, duration: .7, delay, ease: 'power3.out', overwrite: true });
            default:
                return gsap.fromTo(el, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: .7, delay, ease: 'power3.out', overwrite: true });
        }
    }

    #hide(el, dir, immediate) {
        gsap.killTweensOf(el);
        if ((el.dataset.in || 'rise') === 'lines') gsap.killTweensOf(lineSpans(el));
        if (immediate || this.reduced) { this.#reset(el); return null; }
        return gsap.to(el, { autoAlpha: 0, y: -12 * dir, duration: .26, ease: 'power2.in', overwrite: true, onComplete: () => this.#reset(el) });
    }

    /* Show the scene at `step`. `fresh`: everything animates in (scene entry);
       otherwise only what changed. Returns when the last reveal starts. */
    show(step, { fresh = false, delay = 0, dir = 1, immediate = false } = {}) {
        let d = delay, total = 0;
        for (const el of this.items) {
            const want = this.#visible(el, step);
            const has = this.shown.has(el);
            if (want && (!has || fresh)) {
                this.shown.add(el);
                if (immediate) {
                    gsap.killTweensOf(el);
                    const spans = lineSpans(el);
                    if (spans.length) { gsap.killTweensOf(spans); gsap.set(spans, { yPercent: 0 }); }
                    gsap.set(el, { autoAlpha: 1, clearProps: 'transform,x,y,scale' });
                    continue;
                }
                this.#play(el, d);
                if (el.dataset.stagger !== '0' && total < MAX_STAGGER) { d += STAGGER; total += STAGGER; }
            } else if (!want && has) {
                this.shown.delete(el);
                this.#hide(el, dir, immediate);
            }
        }
        return d;
    }

    /* Hide everything (leaving the scene). Resolves when it is gone. */
    leave(dir = 1, immediate = false) {
        const tweens = [];
        for (const el of this.shown) { const t = this.#hide(el, dir, immediate); if (t) tweens.push(t); }
        this.shown.clear();
        return tweens.length ? Promise.all(tweens.map((t) => t.then())) : Promise.resolve();
    }
}
