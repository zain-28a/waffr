/* =========================================================
   The stage: one persistent 3D world behind all thirteen scenes
   ---------------------------------------------------------
   A single WebGL canvas holds a small cast that every scene re-poses:

     backdrop  the app's aurora light fields
     wallet    the WAFFR wallet as an object
     thread    84 stitches, one per day of the development phase
     phones    genuine app screenshots on phone bodies
     cards     signature green card surfaces

   The stage is declarative. A scene describes a pose (where each actor
   is, how it looks) and stage.to(pose) tweens there from wherever
   things are now. Actors a pose leaves out go back to rest (hidden).
   Because the look is a function of (scene, step) and not of the path
   taken, moving forward, backward or jumping all land on the same
   picture, and a transition can be interrupted at any point.

   The camera stays at one position (plus a little pointer parallax),
   so stage.fit(element) can map any DOM rectangle to world space and
   CSS keeps control of layout on every screen size.
   ========================================================= */
import * as THREE from '../../vendor/three.min.js';
import { gsap } from '../../vendor/gsap.min.js';
import { Backdrop } from './backdrop.js';
import { Thread } from './thread.js';
import { Wallet } from './wallet.js';
import { Phone, Card } from './slabs.js';
import { clamp } from '../lib/util.js';

const CAM_Z = 14;
const FOV = 30;
const PHONE_COUNT = 6;
const CARD_COUNT = 3;

export class Stage {
    static supported() {
        try {
            const c = document.createElement('canvas');
            return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
        } catch { return false; }
    }

    constructor(canvas, { compact = false, reduced = false } = {}) {
        this.canvas = canvas;
        this.compact = compact;
        this.reduced = reduced;
        this.time = 0;
        this.running = false;
        this.dirtyUntil = 0;
        this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
        this.tickers = new Set();
        this.textures = new Map();
        this.size = { w: 1, h: 1 };

        const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 1;
        renderer.setClearColor(0x0F1010, 1);

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(FOV, 1, .1, 100);
        this.camera.position.set(0, 0, CAM_Z);
        this.cam = { rest: { x: 0, y: 0, z: CAM_Z, tx: 0, ty: 0, parallax: 1 }, state: { x: 0, y: 0, z: CAM_Z, tx: 0, ty: 0, parallax: 1 } };

        /* Light: a soft neutral room for reflections, a white key from the
           top-left (where the balance card's corner light sits), a low teal
           counter-light, and a green-tinted fill. No shadow maps. */
        const pmrem = new THREE.PMREMGenerator(renderer);
        const room = new THREE.RoomEnvironment();
        this.envTexture = pmrem.fromScene(room, .04).texture;
        this.scene.environment = this.envTexture;
        this.scene.environmentIntensity = .42;
        room.dispose?.(); pmrem.dispose();

        const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-4, 6, 9);
        const rim = new THREE.DirectionalLight(0x63D6C6, .55); rim.position.set(6, -4, -3);
        const fill = new THREE.HemisphereLight(0xE4F5E6, 0x0C1A14, .9);
        this.lights = { key, rim, fill };
        this.scene.add(key, rim, fill);

        /* A 1x1 dark texture for screens and faces that have no image yet. */
        this.blank = new THREE.DataTexture(new Uint8Array([14, 17, 16, 255]), 1, 1);
        this.blank.needsUpdate = true;

        this.backdrop = new Backdrop();
        this.thread = new Thread(84);
        this.wallet = new Wallet();
        this.phones = Array.from({ length: PHONE_COUNT }, () => new Phone(this.blank));
        this.cards = Array.from({ length: CARD_COUNT }, () => new Card(this.blank, .6));
        this.scene.add(this.backdrop.mesh, this.thread.group, this.wallet.root, ...this.phones.map((p) => p.group), ...this.cards.map((c) => c.group));

        this.threadKey = null;
        this._tick = this.#tick.bind(this);
        this._pointer = (e) => { this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1; this.pointer.ty = (e.clientY / window.innerHeight) * 2 - 1; };
        this._visibility = () => (document.hidden ? this.stop() : this.start());
        this._lost = () => this.stop();
        this._restored = () => { this.invalidate(2); this.start(); };
        if (!reduced && window.matchMedia('(pointer: fine)').matches) window.addEventListener('pointermove', this._pointer, { passive: true });
        document.addEventListener('visibilitychange', this._visibility);
        canvas.addEventListener('webglcontextlost', this._lost);
        canvas.addEventListener('webglcontextrestored', this._restored);

        this.resize();
    }

    /* ---------- Assets ---------- */

    /* Load an image as a texture (cached). Sampled as display values. A failed
       request is tried again (a phone on a weak connection), and a final failure
       is not cached, so the next pose that asks for the image starts afresh. */
    texture(url) {
        if (!this.textures.has(url)) {
            const load = (attempt) => new Promise((resolve, reject) => {
                new THREE.TextureLoader().load(url, (t) => {
                    t.colorSpace = THREE.NoColorSpace;
                    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
                    t.minFilter = THREE.LinearMipmapLinearFilter;
                    t.generateMipmaps = true;
                    this.renderer.initTexture(t);
                    this.invalidate();
                    resolve(t);
                }, undefined, () => {
                    if (attempt >= 3) { this.textures.delete(url); reject(new Error(`Could not load ${url}`)); return; }
                    setTimeout(() => load(attempt + 1).then(resolve, reject), 600 * attempt);
                });
            });
            this.textures.set(url, load(1));
        }
        return this.textures.get(url);
    }

    /* ---------- Layout bridge ---------- */

    /* World size of the view at depth z (default: the z = 0 plane). */
    view(z = 0) {
        const h = 2 * (CAM_Z - z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        return { w: h * this.size.w / this.size.h, h };
    }

    /* A DOM element's rectangle in world units on the plane at depth z:
       { x, y } center, { w, h } size, s = the shorter side. */
    fit(el, z = 0) {
        const r = el.getBoundingClientRect ? el.getBoundingClientRect() : el;
        const v = this.view(z);
        const w = r.width / this.size.w * v.w, h = r.height / this.size.h * v.h;
        return {
            x: ((r.left + r.width / 2) / this.size.w - .5) * v.w,
            y: (.5 - (r.top + r.height / 2) / this.size.h) * v.h,
            w, h, s: Math.min(w, h),
        };
    }

    /* World point -> CSS pixels (for DOM labels attached to 3D objects). */
    toScreen(x, y, z = 0) {
        const v = new THREE.Vector3(x, y, z).project(this.camera);
        return { x: (v.x + 1) / 2 * this.size.w, y: (1 - v.y) / 2 * this.size.h };
    }

    /* ---------- Poses ---------- */

    /* Tween every actor to the pose. Options: duration (s), ease, delay. */
    to(pose = {}, { duration = 1.2, ease = 'power3.inOut', delay = 0 } = {}) {
        if (this.reduced) duration = Math.min(duration, .001);
        const tween = (actor, target) => {
            const vars = { ...actor.rest, ...target };
            if (duration <= .001) { gsap.killTweensOf(actor.state); Object.assign(actor.state, vars); return; }
            gsap.to(actor.state, { ...vars, duration, ease, delay, overwrite: true });
        };
        tween(this.backdrop, pose.backdrop);
        tween(this.cam, pose.cam);
        tween(this.wallet, pose.wallet);

        this.phones.forEach((phone, i) => {
            const { tex, wipe = 0, ...target } = pose.phones?.[i] || {};
            tween(phone, target);
            if (tex) this.#screen(phone, tex, wipe, duration);
        });
        this.cards.forEach((card, i) => {
            const { tex, aspect, ...target } = pose.cards?.[i] || {};
            if (aspect) card.setAspect(aspect);
            tween(card, target);
            if (tex) this.texture(tex).then((t) => card.setImage(t)).catch(() => {});
        });

        const { layout = null, key = null, sew = {}, ...threadTarget } = pose.thread || {};
        tween(this.thread, threadTarget);
        if (key !== this.threadKey || duration <= .001) {
            this.thread.sew(layout, duration <= .001 ? { duration: 0 } : { duration: Math.max(duration, .9), delay, ...sew });
            this.threadKey = key;
        }
        this.invalidate(duration + delay + 2.5);
    }

    /* Jump to a pose with no animation (first paint, resize). */
    set(pose) { this.to(pose, { duration: 0 }); }

    #screen(phone, url, wipe, duration) {
        if (phone.wanted === url) return;
        phone.wanted = url;
        this.texture(url).then((t) => {
            if (phone.wanted !== url) return;
            gsap.killTweensOf(phone.state, 'mix');
            if (phone.state.show < .05 || !phone.current || duration <= .001) { phone.settle(); phone.set(t); this.invalidate(); return; }
            phone.settle();
            phone.prepare(t, wipe);
            phone.state.mix = 0;
            gsap.to(phone.state, { mix: 1, duration: wipe ? .9 : .5, ease: 'power2.inOut', onComplete: () => phone.settle() });
            this.invalidate(1.5);
        }).catch(() => { if (phone.wanted === url) phone.wanted = null; });
    }

    /* ---------- Loop ---------- */

    onTick(fn) { this.tickers.add(fn); return () => this.tickers.delete(fn); }

    /* Keep rendering for at least `seconds` (used when motion is reduced
       and the loop otherwise only draws on change). */
    invalidate(seconds = .5) { this.dirtyUntil = Math.max(this.dirtyUntil, performance.now() / 1000 + seconds); }

    start() {
        if (this.running || document.hidden) return;
        this.running = true;
        gsap.ticker.add(this._tick);
    }

    stop() {
        if (!this.running) return;
        this.running = false;
        gsap.ticker.remove(this._tick);
    }

    #tick(_t, deltaMs) {
        const dt = Math.min(deltaMs / 1000, .05);
        const now = performance.now() / 1000;
        if (this.reduced) { if (now > this.dirtyUntil) return; } else this.time += dt;

        const p = this.pointer;
        p.x += (p.tx - p.x) * .05; p.y += (p.ty - p.y) * .05;

        this.tickers.forEach((fn) => fn(this.time, dt));
        this.backdrop.update(this.time);
        this.thread.update(this.reduced ? undefined : this.time);
        this.wallet.update(this.time, p, !this.reduced);
        this.phones.forEach((ph) => ph.update());
        this.cards.forEach((c) => c.update());

        const c = this.cam.state;
        this.camera.position.set(c.x + p.x * .22 * c.parallax, c.y - p.y * .14 * c.parallax, c.z);
        this.camera.lookAt(c.tx, c.ty, 0);
        this.renderer.render(this.scene, this.camera);
    }

    resize() {
        const w = window.innerWidth, h = window.innerHeight;
        this.size = { w, h };
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        const dpr = this.renderer.getPixelRatio();
        this.backdrop.resize(w * dpr, h * dpr);
        // The backdrop shader works in CSS-like proportions; only the ratio matters.
        this.invalidate(1);
    }

    /* Compile every shader before the first scene plays, so nothing hitches. */
    async warmup() {
        const actors = [this.wallet, ...this.phones, ...this.cards];
        const shown = actors.map((a) => [a, a.state.show]);
        actors.forEach((a) => { a.state.show = 1; a.update?.(0, this.pointer, false); });
        this.wallet.root.visible = true;
        this.phones.forEach((p) => (p.group.visible = true));
        this.cards.forEach((c) => (c.group.visible = true));
        this.thread.group.visible = true;
        try { await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((r) => setTimeout(r, 2500))]); } catch { /* compile on first use instead */ }
        shown.forEach(([a, v]) => (a.state.show = v));
    }

    dispose() {
        this.stop();
        window.removeEventListener('pointermove', this._pointer);
        document.removeEventListener('visibilitychange', this._visibility);
        this.canvas.removeEventListener('webglcontextlost', this._lost);
        this.canvas.removeEventListener('webglcontextrestored', this._restored);
        [this.backdrop, this.thread, this.wallet, ...this.phones, ...this.cards].forEach((a) => a.dispose());
        this.textures.forEach((p) => p.then((t) => t.dispose()).catch(() => {}));
        this.textures.clear();
        this.blank.dispose();
        this.envTexture.dispose();
        this.renderer.dispose();
    }
}

export { THREE, gsap, clamp };
