/* =========================================================
   Director: scenes, steps and every way of moving between them
   ---------------------------------------------------------
   The presentation is a sequence of full-screen scenes. A scene may
   have steps (its own beats of progressive disclosure). "Next" plays
   the remaining steps of a scene before moving on, "previous" lands on
   the last step of the scene before, and a direct jump lands on a
   scene's first step.

   Input:
     wheel / trackpad     next or previous, once per gesture
     keyboard             Space, Enter, arrows, PageUp/Down, Home/End
                          (Left = forward: the deck reads right to left)
                          Shift + arrow or PageDown/Up skips whole scenes
     touch                vertical swipe
     dock, index, hash    direct navigation

   One input never produces two moves: a move locks navigation for a
   short time, and a trackpad's inertia tail (events that keep arriving
   while their size decays) is ignored until a new gesture starts.
   Transitions themselves are interruptible, because scene looks are
   states (stage.to) rather than fixed sequences.
   ========================================================= */
import { gsap } from '../vendor/gsap.min.js';
import { Revealer } from './reveal.js';
import { Emitter, clamp } from './lib/util.js';

const SCENE_LOCK = 720;      // ms before another move is accepted after a scene change
const STEP_LOCK = 380;       // ... after a step change
const WHEEL_GAP = 160;       // ms of silence that ends a wheel gesture
const SWIPE_MIN = 48;        // px

export class Director extends Emitter {
    constructor({ deck, scenes, meta, stage, content, reduced, compact }) {
        super();
        this.deck = deck;
        this.defs = scenes;
        this.meta = meta;
        this.stage = stage;
        this.content = content;
        this.reduced = reduced;
        this.compact = compact;
        this.index = -1;
        this.step = 0;
        this.lockUntil = 0;
        this.enabled = false;
        this.scenes = [];
        this.wheel = { last: 0, prev: 0, fired: false };
    }

    get current() { return this.scenes[this.index]; }
    get count() { return this.scenes.length; }

    /* Build every scene's DOM and let each scene set itself up. */
    mount() {
        this.scenes = this.defs.map((def, i) => {
            const el = document.createElement('section');
            el.className = `scene scene--${def.id}`;
            el.id = `scene-${def.id}`;
            el.dataset.scene = def.id;
            el.setAttribute('aria-roledescription', 'شريحة');
            el.setAttribute('aria-label', `${i + 1} من ${this.defs.length}: ${this.meta[i].title}`);
            el.setAttribute('aria-hidden', 'true');
            el.inert = true;
            try { el.innerHTML = def.render(this.content); } catch (err) { console.error(`[waffr] scene "${def.id}" render failed`, err); }
            this.deck.appendChild(el);
            const ctx = {
                el, index: i, stage: this.stage, gsap, content: this.content, director: this,
                reduced: this.reduced,
                get compact() { return this.director.compact(); },
                $: (sel) => el.querySelector(sel),
                $$: (sel) => [...el.querySelectorAll(sel)],
                /* World rectangle of an element (or selector) for placing 3D objects. */
                fit: (target, z = 0) => this.stage?.fit(typeof target === 'string' ? el.querySelector(target) : target, z),
                /* Backdrop values that keep the light fields calm behind an element (the text column). */
                quiet: (target, strength = .7) => {
                    const node = typeof target === 'string' ? el.querySelector(target) : target;
                    if (!node) return {};
                    const r = node.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
                    return { quietX: (r.left + r.width / 2) / W, quietY: (r.top + r.height / 2) / H, quietR: Math.max(r.width, r.height) / Math.min(W, H) * .95, quietA: strength };
                },
                /* Re-apply this scene's pose (after its own layout changed). */
                repose: (opts) => this.#pose(i, opts),
                /* Go to one of this scene's steps (for clickable items). */
                setStep: (n) => this.go(i, n),
            };
            const scene = { def, el, ctx, steps: def.steps || 1, revealer: null, token: 0 };
            try { def.setup?.(ctx); } catch (err) { console.error(`[waffr] scene "${def.id}" setup failed`, err); }
            scene.revealer = new Revealer(el, { reduced: this.reduced });
            ctx.revealer = scene.revealer;
            return scene;
        });
        // The active scene may animate its own things every frame.
        this.stage?.onTick((time, dt) => { const s = this.current; s?.def.tick?.(s.ctx, time, dt); });
    }

    #pose(i, opts) {
        const scene = this.scenes[i];
        if (i !== this.index) return;
        // A scene may ask for the light theme on some steps (the identity scene's light moment).
        const theme = scene.def.theme?.(scene.ctx, this.step) === 'light' ? 'light' : 'dark';
        if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
        if (!this.stage || !scene.def.pose) return;
        let pose = null;
        try { pose = scene.def.pose(scene.ctx, this.step); } catch (err) { console.error(`[waffr] scene "${scene.def.id}" pose failed`, err); }
        if (pose) this.stage.to(pose, opts);
    }

    /* ---------- Navigation ---------- */

    go(index, step = 0, { immediate = false, dir } = {}) {
        index = clamp(index, 0, this.count - 1);
        const target = this.scenes[index];
        step = clamp(step, 0, target.steps - 1);
        if (index === this.index && step === this.step) return false;
        const from = this.index, fromStep = this.step;
        dir ??= index === from ? Math.sign(step - fromStep) : Math.sign(index - from);
        const now = performance.now();

        if (index !== from) {
            const leaving = this.scenes[from];
            if (leaving) this.#leave(leaving, { to: index, dir, immediate });
            this.index = index; this.step = step;
            this.#enter(target, { from, dir, step, immediate });
            this.lockUntil = now + (immediate ? 0 : SCENE_LOCK);
        } else {
            this.step = step;
            target.el.dataset.at = step;
            target.revealer.show(step, { dir, immediate });
            this.#pose(index, { duration: immediate ? 0 : .95, ease: 'power3.inOut' });
            target.def.onStep?.(target.ctx, { step, prev: fromStep, dir, immediate });
            this.lockUntil = now + (immediate ? 0 : STEP_LOCK);
        }
        this.emit('change', { index, step, from, fromStep, dir, scene: target, steps: target.steps });
        return true;
    }

    #enter(scene, { from, dir, step, immediate }) {
        const { el, def, ctx } = scene;
        scene.token++;
        el.classList.remove('is-leaving');
        el.classList.add('is-active');
        el.dataset.at = step;
        el.inert = false;
        el.setAttribute('aria-hidden', 'false');
        // 3D leads; text follows once the old scene's text has left.
        const delay = immediate ? 0 : this.reduced ? .12 : from < 0 ? (def.introDelay ?? .2) : (def.enterDelay ?? .5);
        scene.revealer.show(step, { fresh: true, delay, dir, immediate });
        this.#pose(scene.ctx.index, { duration: immediate ? 0 : (def.poseDuration ?? 1.3), ease: 'power3.inOut' });
        def.enter?.(ctx, { from, dir, step, immediate, delay });
    }

    #leave(scene, { to, dir, immediate }) {
        const { el, def, ctx } = scene;
        const token = ++scene.token;
        el.classList.remove('is-active');
        el.classList.add('is-leaving');
        el.inert = true;
        el.setAttribute('aria-hidden', 'true');
        def.leave?.(ctx, { to, dir, immediate });
        scene.revealer.leave(dir, immediate).then(() => { if (scene.token === token) el.classList.remove('is-leaving'); });
    }

    next({ skip = false } = {}) {
        if (this.index < 0) return false;
        const s = this.current;
        if (!skip && this.step < s.steps - 1) return this.go(this.index, this.step + 1);
        if (this.index < this.count - 1) return this.go(this.index + 1, 0);
        return false;
    }

    prev({ skip = false } = {}) {
        if (this.index < 0) return false;
        if (!skip && this.step > 0) return this.go(this.index, this.step - 1);
        if (this.index > 0) {
            // Stepping back lands on the previous scene as it was left: fully revealed.
            const p = this.scenes[this.index - 1];
            return this.go(this.index - 1, skip ? 0 : p.steps - 1);
        }
        if (skip && this.step > 0) return this.go(this.index, 0);
        return false;
    }

    goToId(id, step = 0, opts) {
        const i = this.meta.findIndex((m) => m.id === id);
        return i >= 0 ? this.go(i, step, opts) : false;
    }

    get locked() { return performance.now() < this.lockUntil; }

    /* ---------- Input ---------- */

    bind() {
        this.enabled = true;
        window.addEventListener('wheel', (e) => this.#onWheel(e), { passive: false });
        window.addEventListener('keydown', (e) => this.#onKey(e));
        this.deck.addEventListener('touchstart', (e) => this.#touchStart(e), { passive: true });
        this.deck.addEventListener('touchend', (e) => this.#touchEnd(e), { passive: true });
        window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== this.meta[this.index]?.id) this.goToId(id); });
        let raf = 0;
        window.addEventListener('resize', () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                this.stage?.resize();
                const s = this.current;
                if (!s) return;
                s.def.resize?.(s.ctx);
                this.#pose(this.index, { duration: 0 });
            });
        });
    }

    #blocked(target) {
        return !this.enabled || !!document.querySelector('dialog[open]') || !!target?.closest?.('[data-no-nav]');
    }

    #onWheel(e) {
        if (e.ctrlKey) return;                       // pinch-zoom / browser zoom
        if (this.#blocked(e.target)) return;
        e.preventDefault();
        // The event's own timestamp, not the time the handler ran: a busy frame must not split one gesture in two.
        const w = this.wheel, now = e.timeStamp || performance.now();
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        const size = Math.abs(delta) * (e.deltaMode === 1 ? 32 : 1);
        const fresh = now - w.last > WHEEL_GAP;       // a new gesture
        if (fresh) w.fired = false;
        // Inside one gesture, a second move needs the wheel to be clearly speeding
        // up again (a deliberate new flick), not the decaying tail of the first.
        const rising = size > w.prev * 1.6 && size > 60;
        w.last = now;
        const prev = w.prev; w.prev = size;
        if (size < 6 || this.locked) return;
        if (w.fired && !(rising && prev > 0)) return;
        w.fired = true;
        if (delta > 0) this.next(); else this.prev();
    }

    #onKey(e) {
        if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
        const t = e.target;
        const typing = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
        if (typing || document.querySelector('dialog[open]')) return;
        const onControl = t instanceof HTMLElement && !!t.closest('button, a, [role="button"], [role="tab"], summary');
        const skip = e.shiftKey;
        let handled = true;
        switch (e.key) {
            case 'ArrowDown': case 'ArrowLeft': this.locked || this.next({ skip }); break;
            case 'ArrowUp': case 'ArrowRight': this.locked || this.prev({ skip }); break;
            case 'PageDown': this.locked || this.next({ skip: true }); break;
            case 'PageUp': this.locked || this.prev({ skip: true }); break;
            case ' ': case 'Spacebar':
                if (onControl) return;
                this.locked || (e.shiftKey ? this.prev() : this.next()); break;
            case 'Enter':
                if (onControl) return;
                this.locked || this.next(); break;
            case 'Home': this.go(0, 0); break;
            case 'End': this.go(this.count - 1, 0); break;
            default: handled = false;
        }
        if (handled) e.preventDefault(); else this.emit('key', e);
    }

    #touchStart(e) {
        if (e.touches.length !== 1 || this.#blocked(e.target)) { this.touch = null; return; }
        const p = e.touches[0];
        this.touch = { x: p.clientX, y: p.clientY, t: performance.now() };
    }

    #touchEnd(e) {
        const s = this.touch; this.touch = null;
        if (!s || this.locked) return;
        const p = e.changedTouches[0];
        const dx = p.clientX - s.x, dy = p.clientY - s.y;
        if (Math.abs(dy) < SWIPE_MIN || Math.abs(dy) < Math.abs(dx) * 1.2 || performance.now() - s.t > 900) return;
        if (dy < 0) this.next(); else this.prev();
    }
}
