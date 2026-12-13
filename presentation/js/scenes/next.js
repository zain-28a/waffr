/* =========================================================
   Scene 11 · The next chapter
   ---------------------------------------------------------
   One idea: the 2027 public launch is a plan. Nothing here has been
   carried out yet, and nothing here may look as if it had.

   The thread changes state. The days of the development phase pack
   tightly into a short, solid run (filled = done), and from its end
   the thread goes on as loose HOLLOW stitches (outline = planned),
   rising gently toward an outlined "2027" (the last stage's own phase
   label, there from the first step). Three dashed rings on the way
   carry the plan's three stages; each step brings the next stage's
   text and lights the path up to its ring. Hollow stitches are never
   filled: only their light changes.

   CSS places the past run and the three rings (a rising line on wide
   screens, a column on narrow ones); the pose reads those positions
   back and routes the stitches through them.

   The outlined 2027 is drawn by a small SVG filter (the glyph minus
   its eroded core) instead of a text stroke: Outfit's variable glyphs
   have overlapping contours, which a stroke would trace inside the
   digits.
   ========================================================= */
import { esc, rich, kicker, lines } from '../lib/util.js';
import { icon } from '../icons.js';

const TOTAL = 84;
const SAMPLES = 24;                     // curve samples between two anchors
const STAGE_ICONS = ['megaphone', 'eye', 'rocket'];

/* Viewport positions (px) of what the thread connects. */
function anchors(ctx) {
    const line = ctx.pastLine.getBoundingClientRect();
    const horizontal = line.width >= line.height;
    const midX = line.left + line.width / 2, midY = line.top + line.height / 2;
    return {
        horizontal,
        /* The past run goes right to left on wide screens, top to bottom on narrow ones. */
        past: horizontal
            ? { from: { x: line.right, y: midY }, to: { x: line.left, y: midY }, across: line.height }
            : { from: { x: midX, y: line.top }, to: { x: midX, y: line.bottom }, across: line.width },
        rings: ctx.rings.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }),
    };
}

/* A smooth route (Catmull-Rom) through `points`, leaving `lead` in its direction.
   Returns its length, the distance at which each point is reached, and at(s). */
function route(lead, points) {
    const samples = [{ ...points[0], s: 0 }];
    const reached = [0];
    for (let k = 0; k < points.length - 1; k++) {
        const p0 = points[k - 1] || lead, p1 = points[k], p2 = points[k + 1], p3 = points[k + 2] || p2;
        for (let j = 1; j <= SAMPLES; j++) {
            const t = j / SAMPLES, t2 = t * t, t3 = t2 * t;
            const cr = (a, b, c, d) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
            const x = cr(p0.x, p1.x, p2.x, p3.x), y = cr(p0.y, p1.y, p2.y, p3.y);
            const last = samples[samples.length - 1];
            samples.push({ x, y, s: last.s + Math.hypot(x - last.x, y - last.y) });
        }
        reached.push(samples[samples.length - 1].s);
    }
    const at = (s) => {
        let i = 1;
        while (i < samples.length - 1 && samples[i].s < s) i++;
        const a = samples[i - 1], b = samples[i];
        const t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    };
    return { length: reached[reached.length - 1], reached, at };
}

/* The stretches of the route that carry stitches: everything except the rings. */
function openStretches(path, rings, margin) {
    const stretches = [];
    let from = margin;
    rings.forEach((ring, k) => {
        const s = path.reached[k + 1];
        stretches.push([from, s - ring.r - margin]);
        from = s + ring.r + margin;
    });
    return stretches.filter(([a, b]) => b > a);
}

export default {
    id: 'next',
    steps: 3,
    enterDelay: .6,

    render(c) {
        const f = c.future, end = c.journey.end;
        const stops = f.stages.map((stage, k) => `
            <li class="next-stop${stage.highlight ? ' next-stop--launch' : ''}" data-stop="${k}">
                <span class="next-anchor"><span class="next-ring" data-in="pop">${icon(STAGE_ICONS[k] || 'circle-dashed')}</span></span>
                ${stage.highlight ? `<span class="next-year figure" data-in="fade">${esc(stage.phase)}</span>` : ''}
                <div class="next-stop-text" data-step="${k}">
                    ${stage.highlight ? '' : `<span class="next-phase">${rich(stage.phase)}</span>`}
                    <h3 class="next-stop-title">${esc(stage.title)}</h3>
                    <p class="next-stop-body">${rich(stage.body)}</p>
                </div>
            </li>`).join('');

        return `
        <svg class="next-defs" width="0" height="0" aria-hidden="true" focusable="false">
            <filter id="next-outline" color-interpolation-filters="sRGB">
                <feMorphology in="SourceAlpha" operator="erode" radius="2" result="core"/>
                <feComposite in="SourceGraphic" in2="core" operator="out"/>
            </filter>
            <filter id="next-outline-small" color-interpolation-filters="sRGB">
                <feMorphology in="SourceAlpha" operator="erode" radius="1" result="core"/>
                <feComposite in="SourceGraphic" in2="core" operator="out"/>
            </filter>
        </svg>
        <div class="copy next-copy">
            ${kicker(f.kicker)}
            <h2 class="h1" data-in="lines">${lines(f.headline)}</h2>
            <p class="lead next-lead" data-in="rise">${rich(f.lead)}</p>
            <p class="tag tag--future next-badge" data-in="fade">${icon('circle-dashed')}${esc(f.badge)}</p>
        </div>
        <div class="next-field">
            <svg class="next-fallback no-webgl-only" aria-hidden="true"><path class="next-fallback-past"/><path class="next-fallback-plan"/></svg>
            <div class="next-past">
                <span class="next-past-line"></span>
                <p class="next-past-label" data-in="fade"><b>${esc(end.note)}</b><span>${rich(`${end.day} ${end.month} ${end.year}`)}</span></p>
            </div>
            <ol class="next-stops">${stops}</ol>
        </div>`;
    },

    setup(ctx) {
        ctx.done = TOTAL;
        ctx.pastLine = ctx.$('.next-past-line');
        ctx.rings = ctx.$$('.next-anchor');
    },

    pose(ctx, step) {
        const { past, rings, horizontal } = anchors(ctx);
        const view = ctx.stage.view();
        const unit = view.h / window.innerHeight;                      // world units per CSS pixel
        const world = (p) => ({ x: (p.x / window.innerWidth - .5) * view.w, y: (.5 - p.y / window.innerHeight) * view.h });

        /* Fewer, longer hollow stitches on narrow screens, so their outline stays open. */
        const planned = ctx.compact ? 6 : 24;
        const done = ctx.done = TOTAL - planned;
        const path = route(past.from, [past.to, ...rings]);
        const stretches = openStretches(path, rings, 7);
        const open = stretches.reduce((sum, [a, b]) => sum + b - a, 0);
        const pitch = open / planned;
        const frontier = path.reached[step + 1];                       // the plan is lit up to this step's ring

        const layout = (i) => {
            if (i < done) {
                /* Done: the days of the phase, packed side by side into one solid run. */
                const t = (i + .5) / done;
                const p = world({ x: past.from.x + (past.to.x - past.from.x) * t, y: past.from.y + (past.to.y - past.from.y) * t });
                const run = Math.hypot(past.to.x - past.from.x, past.to.y - past.from.y) / done;
                return { ...p, rot: horizontal ? Math.PI / 2 : 0, len: past.across * unit, thick: Math.max(run * .56, .7) * unit, tone: 'sage', alpha: 1 };
            }
            /* Planned: outline stitches along the route, skipping the rings. Never filled. */
            let s = (i - done + .5) * pitch;
            for (const [a, b] of stretches) { if (s <= b - a) { s += a; break; } s -= b - a; }
            const q = path.at(s);
            return { ...world(q), rot: -q.angle, len: pitch * .66 * unit, thick: Math.max(pitch * .34, ctx.compact ? 6.5 : 8.5) * unit, tone: 'mint', hollow: 1, alpha: s <= frontier ? .95 : .34 };
        };

        const ring = rings[step];
        const year = step === rings.length - 1 && !ctx.compact ? ctx.$('.next-year').getBoundingClientRect() : null;
        const light = year ? { x: year.left + year.width / 2, y: year.top + year.height / 2 } : ring;
        return {
            backdrop: {
                spotX: light.x / window.innerWidth, spotY: light.y / window.innerHeight,
                spotR: year ? .38 : .3, spotA: year ? .38 : .28, vignette: .6,
                ...ctx.quiet('.next-copy', .5),
            },
            thread: { key: `next-${step}-${planned}`, layout, sew: { duration: 1.4, spread: .6, order: 'start' } },
            cam: { parallax: .2 },
        };
    },

    /* Without WebGL the same route is drawn as an SVG: a solid run, then a dashed line. */
    drawFallback(ctx) {
        const svg = ctx.$('.next-fallback');
        const box = svg.getBoundingClientRect();
        const { past, rings } = anchors(ctx);
        const local = (p) => `${(p.x - box.left).toFixed(1)} ${(p.y - box.top).toFixed(1)}`;
        const path = route(past.from, [past.to, ...rings]);
        const plan = openStretches(path, rings, 7).map(([a, b]) => {
            const steps = Math.max(2, Math.round((b - a) / 12));
            return Array.from({ length: steps + 1 }, (_, j) => `${j ? 'L' : 'M'}${local(path.at(a + (b - a) * j / steps))}`).join('');
        }).join('');
        svg.querySelector('.next-fallback-past').setAttribute('d', `M${local(past.from)}L${local(past.to)}`);
        svg.querySelector('.next-fallback-plan').setAttribute('d', plan);
    },

    enter(ctx) {
        if (!ctx.stage) { this.drawFallback(ctx); return; }
        if (ctx.reduced) return;
        /* A soft light runs along the plan toward 2027. Only brightness moves:
           the stitches stay hollow. */
        ctx.stage.thread.animate = (i, stitch, time, n) => {
            if (i < ctx.done) return;
            const head = (time * .22 % 1.6) * (n - ctx.done + 10) - 5;
            const k = Math.max(0, 1 - Math.abs(i - ctx.done - head) / 4);
            if (k) stitch.alpha = Math.min(1, stitch.alpha + k * .5);
        };
    },

    resize(ctx) {
        if (!ctx.stage) this.drawFallback(ctx);
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
