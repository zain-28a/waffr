/* =========================================================
   The thread: 84 stitches, one per day of the development phase
   ---------------------------------------------------------
   The wallet stitching from the logo and the balance card is the
   presentation's recurring object. Its 84 stitches re-form in every
   scene (the journey line, the timeline, the people, the plan), so the
   same thread carries the story from the first scene to the last.

   Visual grammar, used everywhere:
     filled  = done / delivered
     hollow  = planned, targeted, not carried out yet

   Each stitch is one instanced quad drawn as a rounded capsule in the
   fragment shader, so it stays crisp at any size and can be filled or
   hollow. A layout is a function (i, n) -> stitch; changing layout
   re-sews the thread with a stagger along its length.
   ========================================================= */
import * as THREE from '../../vendor/three.min.js';
import { gsap } from '../../vendor/gsap.min.js';
import { clamp } from '../lib/util.js';

export const TONES = {
    mint: [0x9F / 255, 0xD8 / 255, 0xA6 / 255],
    sage: [0x8C / 255, 0xB8 / 255, 0x8B / 255],
    forest: [0x2C / 255, 0x64 / 255, 0x38 / 255],
    deep: [0x25 / 255, 0x4A / 255, 0x23 / 255],
    white: [0xF3 / 255, 0xF5 / 255, 0xF4 / 255],
    teal: [0x63 / 255, 0xD6 / 255, 0xC6 / 255],
    dim: [0x3A / 255, 0x4A / 255, 0x40 / 255],
};

// x, y, z, rot, len, thick, r, g, b, alpha, hollow
const STRIDE = 11;
const DEFAULT = { x: 0, y: 0, z: 0, rot: 0, len: .22, thick: .05, tone: 'mint', alpha: 0, hollow: 0 };

const VERT = /* glsl */`
attribute vec4 aColor;
attribute vec3 aShape;   // len, thick, hollow
varying vec2 vP;
varying vec4 vColor;
varying vec3 vShape;
void main() {
    vColor = aColor;
    vShape = aShape;
    vP = position.xy * vec2(aShape.x + aShape.y, aShape.y * 2.);   // a little margin for the soft edge
    vec3 p = vec3(vP, 0.);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
}`;

const FRAG = /* glsl */`
precision highp float;
varying vec2 vP;
varying vec4 vColor;
varying vec3 vShape;
void main() {
    float r = vShape.y * .5;
    float half_ = max(vShape.x * .5 - r, 0.);
    float d = length(vec2(max(abs(vP.x) - half_, 0.), vP.y)) - r;
    float aa = max(fwidth(d), 1e-4);
    float fill = smoothstep(aa, -aa, d);
    float w = max(r * .34, aa * 1.2);
    float ring = smoothstep(aa, -aa, abs(d + w) - w);
    float a = mix(fill, ring, vShape.z) * vColor.a;
    if (a < .003) discard;
    gl_FragColor = vec4(vColor.rgb, a);
}`;

export class Thread {
    constructor(count = 84) {
        this.count = count;
        this.from = new Float32Array(count * STRIDE);
        this.to = new Float32Array(count * STRIDE);
        this.cur = new Float32Array(count * STRIDE);
        this.delay = new Float32Array(count);
        this.tween = { p: 1 };
        this.spread = .4;
        this.rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, alpha: 1 };
        this.state = { ...this.rest };

        const geo = new THREE.PlaneGeometry(1, 1);
        this.aColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
        this.aShape = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
        this.aColor.setUsage(THREE.DynamicDrawUsage);
        this.aShape.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('aColor', this.aColor);
        geo.setAttribute('aShape', this.aShape);
        const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
        this.mesh = new THREE.InstancedMesh(geo, mat, count);
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 10;
        this.group = new THREE.Group();
        this.group.add(this.mesh);

        this._m = new THREE.Matrix4();
        this._q = new THREE.Quaternion();
        this._e = new THREE.Euler();
        this._v = new THREE.Vector3();
        this._one = new THREE.Vector3(1, 1, 1);
        this.layout = null;
        /* Optional per-frame hook for living layouts (data flowing along a link, a
           slow shimmer): animate(i, stitch, time, n) may change the stitch's x, y, z,
           rot, len, thick, alpha, hollow, r, g, b for this frame only. A scene sets
           it on entry and must clear it (thread.animate = null) on leave. */
        this.animate = null;
        this._live = {};
        this.easeFn = gsap.parseEase('power3.inOut');
        this.#write(this.to, () => null);
        this.cur.set(this.to);
        this.from.set(this.to);
    }

    #write(target, fn) {
        const n = this.count;
        for (let i = 0; i < n; i++) {
            const s = { ...DEFAULT, ...(fn(i, n) || {}) };
            const c = Array.isArray(s.tone) ? s.tone : (TONES[s.tone] || TONES.mint);
            const o = i * STRIDE;
            target[o] = s.x; target[o + 1] = s.y; target[o + 2] = s.z; target[o + 3] = s.rot;
            target[o + 4] = s.len; target[o + 5] = s.thick;
            target[o + 6] = c[0]; target[o + 7] = c[1]; target[o + 8] = c[2];
            target[o + 9] = s.alpha; target[o + 10] = s.hollow;
        }
    }

    /* Re-sew the thread into a new layout.
       layout: (i, n) -> { x, y, z, rot, len, thick, tone, alpha, hollow } | null (hidden)
       order:  'start' | 'end' | 'center' | 'edges' | 'random' : where the change begins
       spread: 0..1, how much of the duration is stagger */
    sew(layout, { duration = 1.2, ease = 'power3.inOut', spread = .45, order = 'start', delay = 0 } = {}) {
        this.layout = layout;
        this.from.set(this.cur);
        this.#write(this.to, layout || (() => null));
        const n = this.count;
        for (let i = 0; i < n; i++) {
            const t = n > 1 ? i / (n - 1) : 0;
            this.delay[i] = order === 'end' ? 1 - t
                : order === 'center' ? Math.abs(t - .5) * 2
                : order === 'edges' ? 1 - Math.abs(t - .5) * 2
                : order === 'random' ? ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1
                : t;
        }
        this.spread = spread;
        this.easeFn = gsap.parseEase(ease);
        gsap.killTweensOf(this.tween);
        if (duration <= 0) { this.tween.p = 1; this.cur.set(this.to); return null; }
        this.tween.p = 0;
        return gsap.to(this.tween, { p: 1, duration, ease: 'none', delay });
    }

    update(time) {
        const { from, to, cur, count, spread } = this;
        const p = this.tween.p;
        const easeFn = this.easeFn;
        const st = this.state;
        const colors = this.aColor.array, shapes = this.aShape.array;
        let visible = false;
        for (let i = 0; i < count; i++) {
            const o = i * STRIDE;
            if (p < 1) {
                const local = easeFn(clamp((p - this.delay[i] * spread) / (1 - spread)));
                for (let k = 0; k < STRIDE; k++) cur[o + k] = from[o + k] + (to[o + k] - from[o + k]) * local;
            } else if (cur[o] !== to[o] || cur[o + 9] !== to[o + 9]) {
                for (let k = 0; k < STRIDE; k++) cur[o + k] = to[o + k];
            }
            const live = this._live;
            live.x = cur[o]; live.y = cur[o + 1]; live.z = cur[o + 2]; live.rot = cur[o + 3];
            live.len = cur[o + 4]; live.thick = cur[o + 5]; live.alpha = cur[o + 9]; live.hollow = cur[o + 10];
            live.r = cur[o + 6]; live.g = cur[o + 7]; live.b = cur[o + 8];
            if (this.animate && time !== undefined) this.animate(i, live, time, count);
            const a = live.alpha * st.alpha;
            if (a > .003) visible = true;
            this._e.set(0, 0, live.rot);
            this._q.setFromEuler(this._e);
            this._v.set(live.x, live.y, live.z);
            this._m.compose(this._v, this._q, this._one);
            this.mesh.setMatrixAt(i, this._m);
            colors[i * 4] = live.r; colors[i * 4 + 1] = live.g; colors[i * 4 + 2] = live.b; colors[i * 4 + 3] = a;
            shapes[i * 3] = live.len; shapes[i * 3 + 1] = live.thick; shapes[i * 3 + 2] = live.hollow;
        }
        this.mesh.instanceMatrix.needsUpdate = true;
        this.aColor.needsUpdate = true;
        this.aShape.needsUpdate = true;
        this.group.visible = visible;
        this.group.position.set(st.x, st.y, st.z);
        this.group.rotation.set(st.rx, st.ry, st.rz);
        this.group.scale.setScalar(st.s);
    }

    dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/* ---------- Layout helpers ----------
   All take world-space rectangles { x, y, w, h } (center + size), which
   scenes get from stage.fit(element). */

/* Stitches along a rounded rectangle, like the wallet's stitching. */
export function ringLayout(rect, { radius = .3, len, thick = .045, tone = 'mint', alpha = 1, hollow = 0, gap = .42, z = 0, start = 0 } = {}) {
    const w = rect.w, h = rect.h, r = Math.min(radius, w / 2, h / 2);
    const straightW = w - 2 * r, straightH = h - 2 * r, arc = Math.PI * r / 2;
    const perimeter = 2 * (straightW + straightH) + 4 * arc;
    return (i, n) => {
        const step = perimeter / n;
        let d = ((i + start) % n) * step + step / 2;
        // Walk clockwise from the top-right corner's end (RTL: the thread starts at the right).
        let x, y, rot;
        const segs = [
            [straightW, (t) => [w / 2 - r - t, h / 2, Math.PI]],
            [arc, (t) => { const a = Math.PI / 2 + t / r; return [-w / 2 + r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r, a + Math.PI / 2]; }],
            [straightH, (t) => [-w / 2, h / 2 - r - t, -Math.PI / 2]],
            [arc, (t) => { const a = Math.PI + t / r; return [-w / 2 + r + Math.cos(a) * r, -h / 2 + r + Math.sin(a) * r, a + Math.PI / 2]; }],
            [straightW, (t) => [-w / 2 + r + t, -h / 2, 0]],
            [arc, (t) => { const a = -Math.PI / 2 + t / r; return [w / 2 - r + Math.cos(a) * r, -h / 2 + r + Math.sin(a) * r, a + Math.PI / 2]; }],
            [straightH, (t) => [w / 2, -h / 2 + r + t, Math.PI / 2]],
            [arc, (t) => { const a = t / r; return [w / 2 - r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r, a + Math.PI / 2]; }],
        ];
        for (const [length, at] of segs) {
            if (d <= length) { [x, y, rot] = at(d); break; }
            d -= length;
        }
        if (x === undefined) [x, y, rot] = segs[0][1](0);
        return { x: rect.x + x, y: rect.y + y, z, rot, len: len ?? step * (1 - gap), thick, tone, alpha, hollow };
    };
}

/* One straight row, running right to left (the Arabic reading direction):
   stitch 0 is at the right end. `groups` adds a wider gap every N stitches. */
export function rowLayout(rect, { groups = 0, groupGap = 1.4, thick = .05, gap = .4, tone = 'mint', alpha = 1, hollow = 0, z = 0, style } = {}) {
    return (i, n) => {
        const nGroups = groups ? Math.ceil(n / groups) : 1;
        const units = n + (groups ? (nGroups - 1) * groupGap : 0);
        const step = rect.w / units;
        const g = groups ? Math.floor(i / groups) : 0;
        const pos = (i + g * groupGap + .5) * step;
        const base = { x: rect.x + rect.w / 2 - pos, y: rect.y, z, rot: 0, len: step * (1 - gap), thick, tone, alpha, hollow };
        return style ? { ...base, ...style(i, n, base) } : base;
    };
}
