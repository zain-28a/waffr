/* =========================================================
   Scene 6 · The application
   ---------------------------------------------------------
   One idea: the application is real, and these are its screens.

   The report's own screenshots (demo data) ride on six phones laid on
   an arc. The phone in focus stands face-on, so its interface is sharp
   and undistorted; its neighbours recede, turn towards it and dim. The
   row runs right to left: each step brings the next screen in from the
   left.

   The showcase is dark, and only dark, until the other theme has been
   introduced. Screenshots are never made up, so the screens that have a
   genuine dark capture lead the row (in the report's order); a screen
   without one stays off stage. Then one step answers with light mode:
   three of the screens just seen wipe to their light captures and line
   up, home in front. Only after that do the screens that exist in light
   alone take their turn, in a row that is light throughout. Each title
   says which mode it shows.

   The thread is the floor. Its 84 stitches split into six equal
   lengths, one under each screen, and travel with the phones; the
   length under the screen in focus is the bright one.

   Steps, with D screens that have a dark capture (five today):
   0 .. D-1 the dark row, D light mode, D+1 .. the light-only screens.
   ========================================================= */
import * as THREE from '../../vendor/three.min.js';
import { esc, kicker, ord } from '../lib/util.js';
import { icon } from '../icons.js';

const TRIO_KEYS = ['home', 'reports', 'analysis'];   // the three that answer in light when every screen has a dark capture
const MIN_SPREAD = .7;                  // below this the neighbours crowd the phone in focus
const PHONE_ASPECT = .478;              // a phone body's width / height
const RAIL_WIDTH = .4;                  // the stitched length under a phone, in phone heights
const POOL_DEPTH = .62;                 // the light pool lies this far behind the row, in phone heights
const POOL_ALPHA = .2;

/* The line-up, from the data alone.
   `order`: the screen each phone carries: those with a dark capture first, the
   report's order kept inside each group (six dark captures give the report's order).
   `light`: the light-mode step, which follows the last dark screen.
   `trio`: the phones of that step, left to right with the first in front.
   `stepOf(phone)` / `focusOf(step)`: a phone's own step, and the phone a step is about. */
let lineupMemo = null;
function lineup(app) {
    if (lineupMemo?.app === app) return lineupMemo;
    const order = [...app.screens.filter((s) => s.dark), ...app.screens.filter((s) => !s.dark)];
    const dark = order.filter((s) => s.dark), light = dark.length;
    const picked = dark.length > 3 ? TRIO_KEYS.map((key) => dark.find((s) => s.key === key)).filter(Boolean) : dark;
    const three = [...new Set([...picked, ...order])].slice(0, 3).map((s) => order.indexOf(s));
    const trio = [three[2], three[0], three[1]];
    return (lineupMemo = {
        app, order, light, trio,
        stepOf: (phone) => (phone < light ? phone : phone + 1),
        focusOf: (step) => (step < light ? step : step === light ? trio[1] : step - 1),
    });
}

/* Where a screen stands on the arc. d = its distance from the screen in
   focus, counted in screens (positive = later = to the left). Offsets are
   in phone widths, depth in phone heights. */
function arc(d) {
    const a = Math.abs(d);
    return {
        dx: -1.75 * Math.tanh(d * .46),
        scale: .56 + .44 / (1 + (a / 1.15) ** 2),
        z: -.42 * (1 - 1 / (1 + d * d * .5)),
        ry: .62 * Math.tanh(d * 1.1),
        dim: a < .5 ? 0 : Math.min(.78, .42 + a * .14),
    };
}

/* The row as designed on the picture plane, turned into stage poses.
   Offsets and sizes are what the viewer should see; a phone that stands
   deeper is moved and enlarged so it still lands there, which keeps the
   composition true to the slot even though the slot is off the camera's
   axis. Returns the six phone poses, which screen is in focus and where
   (for the light), and which screens' floor stitches are lit. */
function compose(ctx, step) {
    const stage = ctx.stage, compact = ctx.compact;
    const slot = ctx.fit('[data-slot]'), copy = ctx.fit('.app-copy');
    const view = stage.view();
    const perUnit = stage.view(-1).h / view.h - 1;          // growth of the view per unit of depth
    const depth = (z) => 1 - z * perUnit;
    const H = Math.min(slot.h * .9, slot.w * (compact ? 2 : 1.5));
    const W = H * PHONE_ASPECT;
    const cy = slot.y + H * .02;                            // leaves the floor stitches their room
    const put = (dx, z, size, dy = 0) => { const k = depth(z); return { x: (slot.x + dx) * k, y: (cy + dy) * k, z, s: size * k }; };
    const { order: screens, trio: TRIO, light: LIGHT, focusOf } = lineup(ctx.content.app);

    /* The room the row may use: the slot, a little of the gap before the text,
       and half of the page margin on the far side (on a phone, the screen's width
       less a small margin), so no phone is ever cut by the edge of the window. */
    const edge = view.w / 2;
    const room = compact
        ? { left: -edge * .92, right: edge * .92 }
        : { left: slot.x - slot.w / 2 - (slot.x - slot.w / 2 + edge) * .5, right: slot.x + slot.w / 2 + Math.max(0, copy.x - copy.w / 2 - slot.x - slot.w / 2) * .12 };

    /* What the viewer sees of a set of placed phones: their left and right edges. */
    const span = (phones) => phones.reduce((acc, p) => {
        if (!p.show) return acc;
        for (const side of [-1, 1]) {
            const reach = side * p.s * PHONE_ASPECT / 2;
            const x = (p.x + reach * Math.cos(p.ry)) / depth(p.z - reach * Math.sin(p.ry));
            acc.left = Math.min(acc.left, x); acc.right = Math.max(acc.right, x);
        }
        return acc;
    }, { left: Infinity, right: -Infinity });

    /* From the light step on, every phone carries its light capture, on stage or off:
       a phone that leaves or joins there never brings a dark screen beside a light one. */
    if (step === LIGHT) {
        const trio = (gap) => screens.map((sc, i) => {
            const place = TRIO.indexOf(i);
            if (place < 0) return { ...put(0, -H * .7, H * .5, -H * .12), ry: 0, show: 0, dim: .6, tex: sc.light, wipe: 1 };   // steps back and out
            const side = place - 1;                           // -1 left, 0 centre, 1 right
            return {
                ...put(side * gap, side ? -H * .13 : 0, H * (side ? .84 : .98)),
                ry: -side * .34, show: 1, dim: side ? .12 : 0, tex: sc.light, wipe: 1,
            };
        });
        let gap = W * .96;
        for (let n = 0; n < 3; n++) {
            const s = span(trio(gap));
            gap *= Math.min(1, (compact ? room.right - room.left : Math.min(room.right - slot.x, slot.x - room.left) * 2) / (s.right - s.left));
        }
        return { view, H, depth, phones: trio(gap), focus: TRIO[1], focusX: slot.x, cy, lit: TRIO };
    }

    /* In the dark row a screen that has no dark capture stays off stage, whatever its place. */
    const dark = step < LIGHT;
    const row = (ds, spread, shift, reach, cast = false) => ds.map((d, i) => {
        const p = arc(d);
        const on = Math.abs(d) <= reach && !(cast && dark && !screens[i].dark);
        return { ...put(shift + p.dx * W * spread, p.z * H, H * p.scale), ry: p.ry, dim: p.dim, show: on ? 1 : 0 };
    });
    /* One spacing for every step: the widest row must fit the room. Two neighbours
       stand on each side where there is room for them; where there is not (a phone,
       a tablet, a narrow window) the far pair stays out instead of being cut by the edge. */
    const fitted = (reach) => {
        const ds = []; for (let d = -reach; d <= reach; d++) ds.push(d);
        let spread = 1.05;
        for (let n = 0; n < 4; n++) {
            const full = span(row(ds, spread, 0, reach));
            spread *= Math.min(1, (room.right - room.left) / (full.right - full.left));
        }
        return spread;
    };
    let reach = 2, spread = fitted(2);
    if (spread < MIN_SPREAD) { reach = 1; spread = Math.max(MIN_SPREAD, fitted(1)); }
    // Keep the visible group near the middle of the slot, and always clear of the text.
    const focus = focusOf(step);
    const ds = screens.map((sc, i) => i - focus);
    const seen = span(row(ds, spread, 0, reach, true));
    let shift = (slot.x - (seen.left + seen.right) / 2) * .7;
    shift = Math.max(shift, room.left - seen.left);
    shift = Math.min(shift, room.right - seen.right);
    const phones = row(ds, spread, shift, reach, true).map((p, i) => ({ ...p, tex: (dark && screens[i].dark) || screens[i].light, wipe: 1 }));
    return { view, H, depth, phones, focus, focusX: slot.x + shift, cy, lit: [focus] };
}

/* The floor: 14 stitches under each phone, along its bottom edge in true
   depth, so each length turns and recedes with its phone. */
function rail(phones, lit, depth) {
    return (i, n) => {
        const per = n / phones.length;
        const g = Math.min(phones.length - 1, Math.floor(i / per));
        const p = phones[g], ry = p.ry || 0;
        const half = RAIL_WIDTH * p.s / 2;
        const at = (t) => ({ x: p.x + t * half * Math.cos(ry), y: p.y - p.s * .538, z: p.z - t * half * Math.sin(ry) });
        const t = 1 - 2 * ((i - g * per + .5) / per);        // stitch 0 at the right end
        const here = at(t), a = at(-1), b = at(1);
        const on = lit.includes(g);
        return {
            ...here,
            rot: Math.atan2(b.y / depth(b.z) - a.y / depth(a.z), b.x / depth(b.z) - a.x / depth(a.z)),
            len: (half * 2 * Math.cos(ry) / per) * .56,
            thick: p.s * .0058,
            tone: on ? 'mint' : 'sage',
            alpha: p.show ? (on ? .95 : Math.max(.12, .46 - (p.dim || 0) * .4)) : 0,
        };
    };
}

/* A soft pool of light on the floor behind the phone in focus. */
function makePool() {
    const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
        uniforms: { uAlpha: { value: 0 } },
        vertexShader: /* glsl */`
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: /* glsl */`
            precision highp float;
            varying vec2 vUv;
            uniform float uAlpha;
            void main() {
                float a = smoothstep(1., 0., length(vUv * 2. - 1.));
                gl_FragColor = vec4(vec3(.62, .85, .65), a * a * uAlpha);
            }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    return mesh;
}

/* Adds a small live offset (float, pointer tilt) to a value the stage is
   tweening, without fighting the tween: the value underneath is recovered
   every frame, whether or not the tween wrote to it. */
function sway(memo, state, key, offset) {
    const m = memo[key] || (memo[key] = { wrote: NaN, offset: 0 });
    const base = state[key] === m.wrote ? m.wrote - m.offset : state[key];
    m.offset = offset;
    m.wrote = state[key] = base + offset;
}

export default {
    id: 'app',
    steps: 7,               // the six screens and the light-mode step
    introDelay: .9,
    enterDelay: .8,
    poseDuration: 1.5,

    render(c) {
        const { order: s, trio, light: LIGHT, stepOf } = lineup(c.app);
        const turns = s.map((x, i) => stepOf(i)).join(',');       // every step but the light one
        const key = (x, i) => `<li><button type="button" data-go="${stepOf(i)}" aria-label="${esc(x.title)}"><span class="num">${ord(i + 1)}</span><span class="app-list-name">${esc(x.title)}</span></button></li>`;
        const mode = (dark) => `<span class="app-mode">${icon(dark ? 'moon' : 'sun')}<span>${esc((dark ? c.app.dark : c.app.light).title)}</span></span>`;
        const shot = (src, alt) => `<img class="app-shot" src="${src}" alt="${esc(alt)}" width="${c.app.screenSize.w}" height="${c.app.screenSize.h}" loading="lazy">`;
        return `
        <div class="copy app-copy">
            ${kicker(c.app.kicker)}
            <div class="app-titles">
                ${s.map((x, i) => `
                <div class="app-title" data-only="${stepOf(i)}" data-in="none">
                    <p class="app-count" data-in="fade"><span class="num"><b>${ord(i + 1)}</b><span>/ ${ord(s.length)}</span></span>${mode(i < LIGHT)}</p>
                    <h2 class="h1" data-in="lines" data-delay=".08"><span class="line"><span>${esc(x.title)}</span></span></h2>
                    <p class="lead" data-in="rise" data-delay=".08">${esc(x.caption)}</p>
                </div>`).join('')}
                <div class="app-title app-title--light" data-only="${LIGHT}" data-in="none">
                    <p class="app-count app-count--mode" data-in="fade">${icon('sun')}<span class="en caps">${esc(c.app.light.en)}</span></p>
                    <h2 class="h1" data-in="lines" data-delay=".08"><span class="line"><span>${esc(c.app.light.title)}</span></span></h2>
                    <p class="lead" data-in="rise" data-delay=".08">${esc(c.app.light.caption)}</p>
                </div>
            </div>
            <ol class="app-list" data-in="fade" aria-label="${esc(c.app.kicker.ar)}">
                ${s.slice(0, LIGHT).map(key).join('')}
                <li class="app-list-rule" role="presentation"></li>
                <li class="app-list-mode"><button type="button" data-go="${LIGHT}" aria-label="${esc(c.app.light.title)}">${icon('sun')}<span class="app-list-name">${esc(c.app.light.title)}</span></button></li>
                ${s.slice(LIGHT).map((x, j) => key(x, LIGHT + j)).join('')}
            </ol>
            <p class="tag tag--ghost app-note" data-in="fade">${icon('smartphone')}<span>${esc(c.app.note)}</span></p>
        </div>
        <div class="stage-slot app-stage" data-slot>
            ${s.map((x, i) => `<div class="no-webgl-only app-standin" data-only="${stepOf(i)}" data-in="fade">${shot(i < LIGHT ? x.dark : x.light, `${x.title} · ${(i < LIGHT ? c.app.dark : c.app.light).title}`)}</div>`).join('')}
            <div class="no-webgl-only app-standin app-standin--trio" data-only="${LIGHT}" data-in="fade">
                ${trio.map((i) => shot(s[i].light, `${s[i].title} · ${c.app.light.title}`)).join('')}
            </div>
            <button type="button" class="app-turn app-turn--next" data-turn="1" data-only="${turns}" data-in="none" aria-label="الشاشة التالية"></button>
            <button type="button" class="app-turn app-turn--prev" data-turn="-1" data-only="${turns}" data-in="none" aria-label="الشاشة السابقة"></button>
        </div>`;
    },

    setup(ctx) {
        ctx.el.classList.add('layout-split');
        this.at = 0;
        this.memos = [];
        this.light = { on: 0 };
        ctx.el.addEventListener('click', (e) => {
            const go = e.target.closest('[data-go]'), turn = e.target.closest('[data-turn]');
            if (go) ctx.setStep(+go.dataset.go);
            else if (turn) ctx.setStep(Math.max(0, this.at + +turn.dataset.turn));
        });
        if (ctx.stage) {
            this.pool = makePool();
            ctx.stage.scene.add(this.pool);
        }
        this.mark(ctx, 0);
    },

    /* The list shows where we are. */
    mark(ctx, step) {
        this.at = step;
        ctx.$$('.app-list [data-go]').forEach((b) => b.setAttribute('aria-current', +b.dataset.go === step ? 'true' : 'false'));
    },

    pose(ctx, step) {
        const c = compose(ctx, step);
        const trio = step === lineup(ctx.content.app).light;
        const short = Math.min(c.view.w, c.view.h);
        return {
            backdrop: {
                spotX: .5 + c.focusX / c.view.w, spotY: .5 - c.cy / c.view.h,
                spotR: (trio ? .95 : .74) * c.H / short, spotA: trio ? .5 : .62,
                vignette: trio ? .7 : .55,
                ...ctx.quiet('.app-copy', .6),
            },
            phones: c.phones,
            thread: {
                key: `app-floor-${step}`,
                layout: rail(c.phones, c.lit, c.depth),
                sew: { spread: 0, ease: 'power3.inOut' },      // the floor travels with the phones
            },
        };
    },

    /* The phones arrive as one stack and fan out along the arc, and the floor with them. */
    enter(ctx, { step, immediate }) {
        this.mark(ctx, step);
        this.memos = [];
        const stage = ctx.stage;
        if (!stage) return;
        const still = immediate || ctx.reduced;
        ctx.gsap.killTweensOf(this.light);
        if (still) this.light.on = 1; else ctx.gsap.to(this.light, { on: 1, duration: 1.4, delay: .7, ease: 'power2.out' });
        if (still || stage.phones.some((p) => p.state.show > .05)) return;   // phones already on stage: the normal move is enough

        const c = compose(ctx, step);
        const lead = c.phones[c.focus];
        const cast = c.phones.map((p, i) => i).filter((i) => c.phones[i].show).sort((a, b) => Math.abs(a - c.focus) - Math.abs(b - c.focus));
        const tl = ctx.gsap.timeline({ delay: .15 });
        stage.phones.forEach((phone, i) => {
            const { tex, wipe, ...target } = c.phones[i];
            const rank = cast.indexOf(i);
            ctx.gsap.killTweensOf(phone.state);
            if (rank < 0) { Object.assign(phone.state, phone.rest, target); return; }
            Object.assign(phone.state, phone.rest, target, {
                x: lead.x, y: lead.y - lead.s * .07, z: lead.z - rank * lead.s * .035,
                rx: .22, ry: 0, rz: (rank % 2 ? -1 : 1) * rank * .035, s: lead.s * .84, show: 0,
            });
            // Rise as a stack, then travel to its place on the arc.
            tl.to(phone.state, { show: 1, rx: 0, duration: .7, ease: 'power3.out' }, rank * .05)
                .to(phone.state, { y: lead.y, duration: .42, ease: 'power2.out' }, rank * .05)
                .to(phone.state, { x: target.x, y: target.y, z: target.z, ry: target.ry, rz: 0, s: target.s, duration: 1.2, ease: 'power3.inOut' }, .42 + rank * .07);
        });
        // The floor fans out with them: from under the stack when the thread was at rest,
        // otherwise from wherever the scene before left it.
        if (!stage.thread.group.visible) {
            const stack = c.phones.map((p) => ({ ...p, x: lead.x, y: lead.y, z: lead.z, s: lead.s * .84, ry: 0, show: 0 }));
            stage.thread.sew(rail(stack, c.lit, c.depth), { duration: 0 });
        }
        stage.thread.sew(rail(c.phones, c.lit, c.depth), { duration: 1.35, delay: .5, spread: .16, order: 'start' });
        stage.invalidate(4);
    },

    onStep(ctx, { step, immediate }) {
        this.mark(ctx, step);
        if (step === lineup(ctx.content.app).light && !immediate) this.turn(ctx);
    },

    /* Light mode is an answer, so it must be seen to happen. A phone of the trio
       that was off stage would arrive already light (the stage swaps a hidden
       screen at once): it arrives as it was shown, dark, and wipes on the way in. */
    turn(ctx) {
        const stage = ctx.stage;
        if (!stage || ctx.reduced) return;
        const { order, trio, light: LIGHT } = lineup(ctx.content.app);
        trio.forEach((i) => {
            const phone = stage.phones[i], { dark, light } = order[i];
            if (!dark || phone.state.show > .05) return;        // on stage already: the stage wipes it
            Promise.all([stage.texture(dark), stage.texture(light)]).then(([from, to]) => {
                if (this.at !== LIGHT || phone.wanted !== light) return;
                ctx.gsap.killTweensOf(phone.state, 'mix');
                phone.settle();
                phone.set(from);
                phone.prepare(to, 1);
                ctx.gsap.to(phone.state, { mix: 1, duration: .9, delay: .5, ease: 'power2.inOut', onComplete: () => phone.settle() });
                stage.invalidate(2.5);
            }).catch(() => {});
        });
    },

    /* A resize re-poses the stage at once, which stops a wipe half way: finish it. */
    resize(ctx) {
        ctx.stage?.phones.forEach((phone) => {
            if (phone.next === undefined) return;
            ctx.gsap.killTweensOf(phone.state, 'mix');
            phone.settle();
        });
    },

    /* The scene's own light goes out with it (the stage only rests its own cast). */
    leave(ctx, { immediate }) {
        if (!this.pool) return;
        const alpha = this.pool.material.uniforms.uAlpha;
        const done = () => { this.light.on = 0; alpha.value = 0; this.pool.visible = false; };
        ctx.gsap.killTweensOf(this.light);
        if (immediate || ctx.reduced) done();
        else ctx.gsap.to(this.light, { on: 0, duration: .45, ease: 'power2.in', onUpdate: () => (alpha.value = this.light.on * POOL_ALPHA), onComplete: done });
    },

    /* Every frame: the pool follows the phone in focus; the phones float a
       little and the one in focus leans towards the pointer. */
    tick(ctx, time) {
        const stage = ctx.stage;
        const { light: LIGHT, focusOf } = lineup(ctx.content.app);
        const focus = focusOf(this.at);
        const f = stage.phones[focus].state;
        const perUnit = stage.view(-1).h / stage.view().h - 1;
        const deep = f.z - f.s * POOL_DEPTH;
        const k = (1 - deep * perUnit) / (1 - f.z * perUnit);
        const wide = this.at === LIGHT ? 3.4 : 2.5;
        this.pool.visible = f.show > .02 && this.light.on > .002;
        this.pool.position.set(f.x * k, (f.y - f.s * .53) * k, deep);
        this.pool.scale.set(f.s * PHONE_ASPECT * wide * k, f.s * .2 * k, 1);
        this.pool.material.uniforms.uAlpha.value = this.light.on * Math.min(f.show, 1) * POOL_ALPHA;

        if (ctx.reduced) return;
        const p = stage.pointer;
        stage.phones.forEach((phone, i) => {
            const s = phone.state, memo = this.memos[i] || (this.memos[i] = {});
            const lean = i === focus ? 1 : .35;
            sway(memo, s, 'y', Math.sin(time * .7 + i * 1.7) * s.s * .005);
            sway(memo, s, 'ry', p.x * .13 * lean + Math.sin(time * .43 + i * 2.1) * .012);
            sway(memo, s, 'rx', p.y * .07 * lean);
        });
    },
};
