/* =========================================================
   Scene 09 · Architecture & security
   ---------------------------------------------------------
   One idea: an organised technical foundation. Data is written on the
   device first, WAFFR's server syncs it to the database, and
   protection exists at every layer.

   The diagram is the report's own: phone app ⇄ server ⇄ database,
   laid right to left. The phone is the real app, the server and the
   database are two small signature slabs, and the two links between
   them are sewn from the thread in teal (teal = travels over the
   network): two lanes of stitches per link, one for each direction.

     step 0  the three nodes, their technology and the stack table;
             stitches flow gently both ways along both links
     step 1  offline-first: the phone stays lit, the first link is cut
             and goes quiet, the server and the database dim. Three
             stitches wait at the phone (what changed on the device);
             every few seconds a sync carries only those across
     step 2  the eight security and privacy measures as an editorial
             list; the diagram shrinks into a strip beside the title

   Layout lives in CSS. Each step has its own layer with an empty
   "hole"; the diagram box is moved onto the hole of the current step,
   and the 3D objects and stitches are fitted to the boxes inside it,
   which double as the diagram itself when WebGL is unavailable.
   ========================================================= */
import { TONES } from '../stage/thread.js';
import { clamp, esc, kicker, lines, rich, smoothstep } from '../lib/util.js';
import { icon } from '../icons.js';

const SCREEN = 'assets/screens/dark-home.jpg';
const CARD_ASPECT = .6;        // height / width, the stage's own card proportion
const GLYPHS = { server: 'server', db: 'database' };
const AFTER_PHONE = .4;        // s: text waits while the phone crosses the place it will take

/* The thread: four lanes (link 0 out and back, link 1 out and back), each with
   up to SLOTS stitches. "Out" runs from the phone toward the database. */
const LANES = 4;
const SLOTS = 10;
const STITCH_PITCH = 17;         // px of lane per stitch (clamped to 3..SLOTS stitches a lane)
const STITCH_PITCH_QUIET = 11.5; // ... on the offline step, where single stitches matter
const FLOW_SPEED = .42;        // stitch pitches per second (steps 0 and 2)

/* Step 1: one sync every CYCLE seconds. A packet of up to PENDING stitches
   leaves each lane's start during its trip window [from, to] (seconds into
   the cycle). */
const CYCLE = 8;
const PENDING = 3;
const TRIPS = [[4, 5.6], [5.5, 6.9], [5.2, 6.6], null];   // phone → server, server → phone, server → database
const SYNC_WINDOW = [3.8, 7.1];                              // while the link's sign reads "syncing"

const hasArabic = (text) => /[؀-ۿ]/.test(text);
/* A technology name: Latin names are one left-to-right run in Outfit. */
const tech = (text) => (hasArabic(text) ? rich(text) : `<span class="en">${esc(text)}</span>`);

const node = (n) => `
    <div class="architecture-node architecture-node--${n.key}">
        <div class="architecture-slot">
            ${n.key === 'app'
                ? `<div class="architecture-obj architecture-phone"><img class="no-webgl-only" src="${SCREEN}" alt="" width="640" height="1385"></div>`
                : `<div class="architecture-obj architecture-card"><span data-in="pop">${icon(GLYPHS[n.key])}</span></div>`}
        </div>
        <div class="architecture-label">
            <h3 class="architecture-node-title" data-in="rise">${rich(n.title)}</h3>
            <p class="architecture-node-tech" data-in="rise">${tech(n.tech)}${n.techNote ? `<span class="architecture-node-note">${esc(n.techNote)}</span>` : ''}</p>
            <p class="architecture-node-body" data-in="fade"><span>${rich(n.body)}</span></p>
        </div>
    </div>`;

/* A link: two lanes the stitches are sewn along, an arrowhead for each
   direction, and (first link only) the sign that shows on the offline step. */
const link = (i) => `
    <div class="architecture-link architecture-link--${i}" aria-hidden="true">
        <span class="architecture-lane" data-in="fade"><i class="architecture-run"></i>${icon('chevron-left')}</span>
        <span class="architecture-lane" data-in="fade">${icon('chevron-right')}<i class="architecture-run"></i></span>
        ${i === 0 ? `<span class="architecture-cut" data-only="1" data-in="pop">${icon('wifi-off')}${icon('refresh-cw')}</span>` : ''}
    </div>`;

export default {
    id: 'architecture',
    steps: 3,
    enterDelay: .6,

    render(c) {
        const a = c.architecture;
        const [app, server, db] = a.nodes;

        /* The offline paragraph, unchanged, set as a headline (its first
           sentence, one clause per line) and the sentence that follows. */
        const [first, ...rest] = a.offline.body.split('. ');
        const clauses = first.replace(/\.$/, '').split('، ');
        const headline = clauses.map((clause, i) => clause + (i < clauses.length - 1 ? '،' : '.'));

        return `
        <div class="architecture-frame">
            <div class="architecture-layer architecture-layer--0" data-only="0" data-in="none">
                <header class="architecture-intro">
                    ${kicker(a.kicker)}
                    <h2 class="h1" data-in="lines">${lines(a.headline)}</h2>
                </header>
                <div class="architecture-hole"></div>
                <div class="architecture-stack" data-in="rise">
                    <p class="architecture-stack-label">${esc(a.stackLabel.ar)}<span class="en">${esc(a.stackLabel.en)}</span></p>
                    <dl class="architecture-stack-rows">
                        ${a.stack.map((s) => `<div><dt>${esc(s.role)}</dt><dd>${tech(s.tech)}${s.note ? `<small>(${esc(s.note)})</small>` : ''}</dd></div>`).join('')}
                    </dl>
                </div>
            </div>

            <div class="architecture-layer architecture-layer--1" data-only="1" data-in="none">
                <div class="architecture-offline">
                    <p class="kicker" data-in="fade" data-delay="${AFTER_PHONE}"><span>${esc(a.offline.title)}</span><span class="en">${esc(a.offline.en)}</span></p>
                    <h2 class="architecture-offline-headline" data-in="lines" data-delay="${AFTER_PHONE}">${lines(headline)}</h2>
                    ${rest.length ? `<p class="architecture-offline-body" data-in="rise" data-delay="${AFTER_PHONE}">${rich(rest.join('. '))}</p>` : ''}
                    <div class="architecture-external" data-in="rise" data-delay="${AFTER_PHONE}">
                        <h3>${esc(a.external.title)}<span class="en">${esc(a.external.en)}</span></h3>
                        <p>${rich(a.external.body)}</p>
                    </div>
                </div>
                <div class="architecture-hole"></div>
                <ol class="architecture-rules">
                    ${a.offline.points.map((point) => `<li data-in="rise">${rich(point)}</li>`).join('')}
                </ol>
            </div>

            <div class="architecture-layer architecture-layer--2" data-only="2" data-in="none">
                <header class="architecture-security-head">
                    <p class="kicker" data-in="fade"><span class="en">${esc(a.securityLabel.en)}</span></p>
                    <h2 class="h2" data-in="lines">${lines(a.securityLabel.ar)}</h2>
                </header>
                <div class="architecture-hole"></div>
                <ol class="architecture-measures">
                    ${a.security.map((m) => `
                    <li data-in="rise" data-delay="${AFTER_PHONE}">
                        <span class="num">${esc(m.n)}</span>
                        <h3>${rich(m.title)}</h3>
                        <p>${rich(m.body)}</p>
                    </li>`).join('')}
                </ol>
            </div>

            <div class="architecture-diagram">
                ${node(app)}${link(0)}${node(server)}${link(1)}${node(db)}
            </div>
        </div>`;
    },

    setup(ctx) {
        ctx.frame = ctx.$('.architecture-frame');
        ctx.diagram = ctx.$('.architecture-diagram');
        ctx.holes = ctx.$$('.architecture-hole');            // in step order
        ctx.objs = ctx.$$('.architecture-obj');              // phone, server, database
        ctx.labels = ctx.$$('.architecture-label');
        ctx.links = ctx.$$('.architecture-link');
        ctx.runs = ctx.$$('.architecture-run');              // in lane order
        ctx.cut = ctx.$('.architecture-cut');
        ctx.movers = [...ctx.objs, ...ctx.labels, ...ctx.links];
        ctx.live = { rects: null, before: null, lanes: [], since: 0, syncing: false };
    },

    /* Move the diagram box onto the current step's hole, and remember where
       its parts were on screen and where they now belong (for travel()). */
    place(ctx, step) {
        const { gsap, live, movers } = ctx;
        live.before = live.rects && new Map(movers.map((el) => {
            const r = live.rects.get(el), scale = +gsap.getProperty(el, 'scale') || 1;
            return [el, { x: r.x + +gsap.getProperty(el, 'x'), y: r.y + +gsap.getProperty(el, 'y'), w: r.w * scale }];
        }));
        gsap.killTweensOf(movers);
        gsap.set(movers, { clearProps: 'transform,opacity,visibility' });

        const frame = ctx.frame.getBoundingClientRect(), hole = ctx.holes[step].getBoundingClientRect();
        Object.assign(ctx.diagram.style, { left: `${hole.left - frame.left}px`, top: `${hole.top - frame.top}px`, width: `${hole.width}px`, height: `${hole.height}px` });
        live.rects = new Map(movers.map((el) => {
            const r = el.getBoundingClientRect();
            return [el, { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }];
        }));
    },

    /* The DOM parts of the diagram follow the 3D objects to their new place.
       Labels change wording and size with the strip, so there they fade in on arrival. */
    travel(ctx, { step, prev }) {
        const { gsap, live } = ctx;
        if (!live.before) return;
        const move = { duration: .95, ease: 'power3.inOut', overwrite: true, clearProps: 'transform' };
        const viaStrip = step === 2 || prev === 2;
        ctx.movers.forEach((el) => {
            const a = live.before.get(el), b = live.rects.get(el);
            if (viaStrip && ctx.labels.includes(el)) {
                gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: .5, delay: .5, ease: 'power2.out', overwrite: true, clearProps: 'opacity,visibility' });
            } else {
                const scale = ctx.objs.includes(el) && b.w ? a.w / b.w : 1;
                gsap.fromTo(el, { x: a.x - b.x, y: a.y - b.y, scale }, { x: 0, y: 0, scale: 1, ...move });
            }
        });
    },

    pose(ctx, step) {
        this.place(ctx, step);
        const view = ctx.stage.view();
        const offline = step === 1, strip = step === 2;
        const [app, server, db] = ctx.objs.map((el) => ctx.fit(el));

        /* The lanes, in world units: where each starts, which way it runs, how many stitches it holds. */
        const lanes = ctx.runs.map((el, lane) => {
            const run = ctx.fit(el), dir = lane % 2 ? 1 : -1;        // out lanes run right to left
            const count = clamp(Math.round(el.getBoundingClientRect().width / (offline ? STITCH_PITCH_QUIET : STITCH_PITCH)), 3, SLOTS);
            return { start: run.x - dir * run.w / 2, y: run.y, dir, count, packet: Math.min(PENDING, count - 2), pitch: run.w / count, thick: run.h };
        });
        ctx.live.lanes = lanes;

        /* Offline: the stitches behind the sign on the first link are taken out. */
        const px = view.h / window.innerHeight;
        const cut = offline ? { x: ctx.fit(ctx.links[0]).x, half: (ctx.cut.offsetWidth / 2 + 5) * px } : null;

        const layout = (i) => {
            const lane = lanes[Math.floor(i / SLOTS) % LANES], first = Math.floor(i / SLOTS) < 2;
            /* Along the lane, slot 0 is where it starts. The stitches that
               travel on a sync are the last ones drawn, so they pass over the rest. */
            const slot = lane.count - 1 - Math.min(i % SLOTS, lane.count - 1);
            const x = lane.start + lane.dir * (slot + .5) * lane.pitch;
            const stitch = { x, y: lane.y, len: lane.pitch * .6, thick: lane.thick, tone: 'teal', alpha: 0 };
            if (i >= LANES * SLOTS || i % SLOTS >= lane.count) return stitch;                    // the rest of the thread waits, unseen
            if (!offline) return { ...stitch, alpha: strip ? .75 : .92 };
            if (first && Math.abs(x - cut.x) < cut.half) return stitch;
            if (i < SLOTS && slot < lane.packet) return { ...stitch, alpha: 1 };                 // what changed on the device
            return { ...stitch, tone: 'dim', alpha: first ? .95 : .7 };
        };

        const focus = offline ? app : server;
        const calm = offline ? (ctx.compact ? {} : ctx.quiet('.architecture-offline', .6)) : strip ? ctx.quiet('.architecture-measures', .6) : {};
        const turn = strip ? .5 : 1;       // the objects face the viewer as they shrink
        return {
            backdrop: {
                spotX: .5 + focus.x / view.w, spotY: .5 - focus.y / view.h,
                spotR: strip ? .3 : offline ? .36 : .5, spotA: strip ? .2 : offline ? .46 : .34, vignette: .58, ...calm,
            },
            phones: [{ x: app.x, y: app.y, s: app.h, ry: -.2 * turn, rx: .03, show: 1, tex: SCREEN }],
            cards: [
                { x: server.x, y: server.y, s: server.w, aspect: CARD_ASPECT, ry: -.06 * turn, rx: .07 * turn, show: 1, dim: offline ? .62 : 0 },
                { x: db.x, y: db.y, s: db.w, aspect: CARD_ASPECT, ry: .16 * turn, rx: .07 * turn, show: 1, dim: offline ? .62 : 0 },
            ],
            thread: {
                key: `architecture-${step}-${lanes.map((l) => l.count).join('')}`,
                layout, sew: { duration: 1.3, spread: .5, order: 'start' },
            },
            cam: { parallax: .2 },         // DOM glyphs sit on the 3D slabs: keep them registered
        };
    },

    /* Steps 0 and 2: every lane is a slow conveyor in its own direction. */
    flow(ctx, i, stitch, time) {
        if (i >= LANES * SLOTS) return;
        const index = Math.floor(i / SLOTS), lane = ctx.live.lanes[index], k = i % SLOTS;
        if (!lane || k >= lane.count) return;
        const p = (time * FLOW_SPEED + index * .37) % 1;
        stitch.x += lane.dir * (p - .5) * lane.pitch;
        if (k === lane.count - 1) stitch.alpha *= p;           // enters at the lane's start
        if (k === 0) stitch.alpha *= 1 - p;                    // leaves at its end
    },

    /* Step 1: the links are quiet; on each sync only a few stitches travel.
       The phone's packet is written stitch by stitch, crosses, and is gone until
       the next cycle; the other packets light up to travel, then return to rest. */
    sync(ctx, i, stitch, time) {
        if (i >= LANES * SLOTS) return;
        const index = Math.floor(i / SLOTS), lane = ctx.live.lanes[index], trip = TRIPS[index];
        const slot = lane ? lane.count - 1 - i % SLOTS : -1;
        if (!trip || slot < 0 || slot >= lane.packet) return;
        const t = (time - ctx.live.since) % CYCLE;
        const fromPhone = index === 0;
        const back = !fromPhone && t >= trip[1] + .4;                              // delivered: at rest again
        const lit = fromPhone ? 1 : back ? 0 : smoothstep(trip[0] - .3, trip[0], t);
        const travelled = back ? 0 : smoothstep(trip[0], trip[1], t);
        const delivered = 1 - smoothstep(trip[1], trip[1] + .35, t);
        const shown = fromPhone ? smoothstep(slot * .22, slot * .22 + .5, t) * delivered
            : back ? smoothstep(trip[1] + .4, trip[1] + .9, t) : delivered;
        stitch.x += lane.dir * travelled * (lane.count - lane.packet) * lane.pitch;
        stitch.r += (TONES.teal[0] - stitch.r) * lit;
        stitch.g += (TONES.teal[1] - stitch.g) * lit;
        stitch.b += (TONES.teal[2] - stitch.b) * lit;
        stitch.alpha = (stitch.alpha + (1 - stitch.alpha) * lit) * shown;
    },

    /* Start the motion that belongs to the step. */
    run(ctx, step) {
        ctx.live.syncing = false;
        ctx.el.classList.remove('is-syncing');
        if (!ctx.stage || ctx.reduced) return;
        ctx.live.since = ctx.stage.time;
        ctx.stage.thread.animate = step === 1
            ? (i, stitch, time) => this.sync(ctx, i, stitch, time)
            : (i, stitch, time) => this.flow(ctx, i, stitch, time);
    },

    enter(ctx, { step }) {
        if (!ctx.stage) this.place(ctx, step);
        this.run(ctx, step);
    },

    onStep(ctx, { step, prev, immediate }) {
        if (!ctx.stage) this.place(ctx, step);
        if (!immediate && !ctx.reduced) this.travel(ctx, { step, prev });
        this.run(ctx, step);
    },

    /* The sign on the first link follows the sync cycle. */
    tick(ctx, time) {
        if (ctx.reduced || ctx.director.step !== 1) return;
        const t = (time - ctx.live.since) % CYCLE;
        const syncing = t > SYNC_WINDOW[0] && t < SYNC_WINDOW[1];
        if (syncing === ctx.live.syncing) return;
        ctx.live.syncing = syncing;
        ctx.el.classList.toggle('is-syncing', syncing);
    },

    resize(ctx) {
        if (!ctx.stage) this.place(ctx, ctx.director.step);
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
        ctx.live.syncing = false;
        ctx.el.classList.remove('is-syncing');
    },
};
