/* =========================================================
   Scene 10 · The development timeline
   ---------------------------------------------------------
   One idea: nine dated milestones took the product from its first
   prototype to completion, on a true time scale.

   The 84 stitches stand on one straight axis, a stitch a day, right to
   left: the scale never changes. Every day of the product track belongs
   to a milestone: a milestone's span runs from the day after the previous
   product milestone ends up to its own last day (the first starts on day
   0), so no day is left unassigned. Each span lies on its own soft band,
   with a gap to its neighbours, a bracket and a number.
   The advertising campaign keeps its own day on its own lane, drawn in
   the page (the thread stays whole on the product axis).

   Step 0 is the timeline alone, drawn large. Steps 1 to 9 walk the
   milestones in order: the same timeline shrinks to its compact form at
   the top and the milestone in focus is described beneath it. Its days
   stand tall in mint, the ones already passed stay sage, the ones ahead
   are quieter but still assigned. On the last milestone the whole thread
   is lit: the phase is complete.

   Layout lives in CSS (css/scenes/timeline.css): `data-at` switches the
   chart between its two sizes at once, the stitches are fitted to the
   product lane, and the chart's own parts travel from where they were
   to where they now belong, in step with the thread.
   ========================================================= */
import { esc, rich, kicker, lines, ord } from '../lib/util.js';
import { icon } from '../icons.js';

const AHEAD = [.36, .47, .39];             // days still ahead: quieter than sage, clearly not empty
/* How tall a day stands, as a share of the product lane, and how far above the lane's floor. */
const TALL = { overview: .8, focus: .8, passed: .5, ahead: .34 };
const FLOOR = .1;
const MORPH = { duration: .95, ease: 'power3.inOut' };      // the chart changing size (the director's own step move)

const isCampaign = (item) => item.track === 'campaign';
/* The gap between two neighbouring spans, in days, taken from a span of n days (half at each end). */
const gapOf = (n) => Math.min(.8, n * .25);

/* The day span drawn for each milestone. The text of a milestone keeps the
   report's own date wording; only the drawing takes in the days before it. */
function spansOf(items) {
    let next = 0;
    return items.map((item) => {
        if (isCampaign(item)) return { from: item.from, to: item.to };
        const span = { from: Math.min(next, item.to), to: item.to };
        next = item.to + 1;
        return span;
    });
}

export default {
    id: 'timeline',
    steps: 10,
    enterDelay: .6,

    render(c) {
        const t = c.timeline, days = t.totalDays, count = t.items.length;
        const spans = spansOf(t.items);
        const pct = (v) => `${(v / days * 100).toFixed(3)}%`;
        const spanStyle = (k) => `--from:${pct(spans[k].from)};--span:${pct(spans[k].to - spans[k].from + 1)}`;
        /* On narrow screens the numbers of neighbouring product spans alternate between two rows. */
        let order = 0;
        const alt = t.items.map((item) => (isCampaign(item) ? false : order++ % 2 === 1));

        const trackTag = (item) => isCampaign(item)
            ? `<span class="tag timeline-track">${icon('megaphone')}${esc(t.tracks.campaign)}</span>`
            : `<span class="tag tag--ghost timeline-track">${esc(t.tracks.product)}</span>`;

        /* Under each span: a bracket as wide as its days, and its number.
           A number at the very end of the axis stays inside it. */
        const markers = t.items.map((item, k) => {
            const centre = (spans[k].from + spans[k].to + 1) / 2 / days;
            const classes = ['timeline-marker', isCampaign(item) && 'timeline-marker--campaign', alt[k] && 'timeline-marker--low',
                centre > .96 && 'timeline-marker--end', centre < .04 && 'timeline-marker--start'].filter(Boolean).join(' ');
            return `
            <li class="${classes}" style="${spanStyle(k)}">
                ${isCampaign(item) ? '' : '<i class="timeline-bracket" data-move></i>'}
                <button type="button" data-move data-go="${k + 1}" aria-label="${esc(`${item.date}: ${item.title}`)}"><span class="num">${ord(k + 1)}</span></button>
            </li>`;
        }).join('');

        const months = c.journey.months.map((m, i) => {
            const end = c.journey.months[i + 1]?.from ?? days;
            return `<div class="timeline-month" data-in="fade" style="--from:${pct(m.from)};--span:${pct(end - m.from)}"><i data-move></i><span data-move>${esc(m.name)}</span></div>`;
        }).join('');

        const campaignDays = t.items.map((item, k) => (isCampaign(item) ? `<i class="timeline-campaign-day" data-span="${k}" data-move style="${spanStyle(k)}"></i>` : '')).join('');
        /* The band each product span lies on. Without WebGL it also draws the span's days. */
        const bands = t.items.map((item, k) => {
            if (isCampaign(item)) return '';
            const n = spans[k].to - spans[k].from + 1;
            return `<i class="timeline-band" data-span="${k}" data-move style="${spanStyle(k)};--inset:${pct(gapOf(n) / 2)};--n:${n}"></i>`;
        }).join('');

        const details = t.items.map((item, k) => `
            <article class="timeline-item${item.final ? ' timeline-item--final' : ''}" data-only="${k + 1}" data-in="none">
                <div class="timeline-item-meta">
                    <p class="timeline-item-count" data-in="fade"><span class="num"><b>${ord(k + 1)}</b> / ${ord(count)}</span>${trackTag(item)}</p>
                    <p class="timeline-item-date" data-in="rise">${rich(item.date)}</p>
                    <h3 class="timeline-item-title" data-in="rise">${item.final ? icon('circle-check') : ''}<span>${esc(item.title)}</span></h3>
                </div>
                <p class="timeline-item-body" data-in="rise">${rich(item.body)}</p>
            </article>`).join('');

        return `
        <header class="timeline-head">
            ${kicker(t.kicker)}
            <h2 class="timeline-title" data-in="lines">${lines(t.headline)}</h2>
        </header>
        <div class="timeline-chart">
            <p class="timeline-legend" data-in="fade">
                <span data-move><i></i>${esc(t.tracks.product)}</span>
                <span class="timeline-legend-campaign" data-move><i></i>${esc(t.tracks.campaign)}</span>
            </p>
            <div class="timeline-lane timeline-lane--campaign" data-in="fade">
                <i class="timeline-guide" data-move></i>
                ${campaignDays}
            </div>
            <div class="timeline-lane timeline-lane--product" data-axis data-in="fade">${bands}</div>
            <ol class="timeline-markers" data-in="fade">${markers}</ol>
            <div class="timeline-months">${months}</div>
        </div>
        <div class="timeline-detail">
            ${details}
        </div>`;
    },

    setup(ctx) {
        const { items, totalDays } = ctx.content.timeline;
        ctx.spans = spansOf(items);
        /* Which product milestone each day belongs to. */
        ctx.owner = new Int8Array(totalDays).fill(-1);
        items.forEach((item, k) => {
            if (!isCampaign(item)) for (let d = ctx.spans[k].from; d <= ctx.spans[k].to; d++) ctx.owner[d] = k;
        });
        ctx.markers = ctx.$$('.timeline-marker');
        ctx.marks = ctx.$$('[data-span]');               // the bands of the product spans, and the campaign's day
        ctx.movers = ctx.$$('[data-move]');              // leaves only: none of them contains another
        ctx.detail = ctx.$('.timeline-detail');
        ctx.live = { rects: null, before: null, step: null };
        ctx.focus = -1;
        ctx.el.addEventListener('click', (e) => {
            const go = e.target.closest('[data-go]');
            if (go) ctx.setStep(+go.dataset.go);
        });
    },

    /* DOM state that follows the step: which marker is current, which are passed. */
    sync(ctx, step) {
        const focus = step - 1;
        const done = focus >= 0 && !!ctx.content.timeline.items[focus].final;
        ctx.focus = focus;
        ctx.el.classList.toggle('is-complete', done);
        const mark = (el, k) => {
            el.classList.toggle('is-current', k === focus);
            el.classList.toggle('is-passed', focus >= 0 && (k < focus || done));
        };
        ctx.markers.forEach((li, k) => {
            mark(li, k);
            li.querySelector('button').setAttribute('aria-current', k === focus ? 'step' : 'false');
        });
        ctx.marks.forEach((el) => mark(el, +el.dataset.span));
    },

    /* The chart has just taken the size of the current step (CSS, at once).
       Remember where its parts were on screen and where they now belong. */
    place(ctx) {
        const { gsap, live, movers } = ctx;
        live.before = live.rects && new Map(movers.map((el) => {
            const r = live.rects.get(el);
            return [el, {
                x: r.x + +gsap.getProperty(el, 'x'), y: r.y + +gsap.getProperty(el, 'y'),
                w: r.w * (+gsap.getProperty(el, 'scaleX') || 1), h: r.h * (+gsap.getProperty(el, 'scaleY') || 1),
            }];
        }));
        gsap.killTweensOf(movers, 'x,y,scaleX,scaleY');
        gsap.set(movers, { clearProps: 'transform' });
        live.rects = new Map(movers.map((el) => {
            const r = el.getBoundingClientRect();
            return [el, { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }];
        }));
    },

    /* ... and let them travel there, growing or shrinking on the way, as the stitches do. */
    travel(ctx) {
        const { gsap, live } = ctx;
        if (!live.before) return;
        ctx.movers.forEach((el) => {
            const a = live.before.get(el), b = live.rects.get(el);
            if (!a.w || !a.h || !b.w || !b.h) return;
            const from = { x: a.x - b.x, y: a.y - b.y, scaleX: a.w / b.w, scaleY: a.h / b.h };
            if (Math.abs(from.x) + Math.abs(from.y) < .5 && Math.abs(from.scaleX - 1) + Math.abs(from.scaleY - 1) < .01) return;
            gsap.fromTo(el, from, { x: 0, y: 0, scaleX: 1, scaleY: 1, ...MORPH, overwrite: true, clearProps: 'transform' });
        });
    },

    pose(ctx, step) {
        this.place(ctx);
        const { items, totalDays } = ctx.content.timeline;
        const view = ctx.stage.view();
        const axis = ctx.fit('[data-axis]');
        const pitch = axis.w / totalDays;
        const focus = step - 1;
        const current = items[focus];
        const done = !!current?.final;
        const right = axis.x + axis.w / 2, floor = axis.y - axis.h / 2 + axis.h * FLOOR;
        const width = pitch * (ctx.compact ? .5 : .4);

        /* A day stands upright on its span's band. The days of a span close up a
           little, which leaves the gap between the band and its neighbours. */
        const layout = (i) => {
            const k = ctx.owner[i];
            if (k < 0) return null;
            const span = ctx.spans[k], n = span.to - span.from + 1;
            const slot = pitch * (1 - gapOf(n) / n);
            const x = right - (span.from + n / 2) * pitch + ((n - 1) / 2 - (i - span.from)) * slot;
            const look = k === focus ? { tall: TALL.focus, tone: 'mint', alpha: 1 }
                : step === 0 ? { tall: TALL.overview, tone: 'sage', alpha: .96 }
                : done ? { tall: TALL.passed, tone: 'mint', alpha: .92 }        // the phase is complete: every day is lit
                : k < focus ? { tall: TALL.passed, tone: 'sage', alpha: .88 }
                : { tall: TALL.ahead, tone: AHEAD, alpha: .95 };
            const thick = Math.min(width, slot * .74);
            const len = Math.max(axis.h * look.tall, thick);
            return { x, y: floor + len / 2, rot: Math.PI / 2, len, thick, tone: look.tone, alpha: look.alpha };
        };

        /* Between the overview and the first milestone the chart changes size: the
           stitches move as one, in step with the chart's own parts. Otherwise the change runs along the thread. */
        const morph = ctx.live.step !== null && (ctx.live.step === 0) !== (step === 0);
        ctx.live.step = step;

        const lit = current && !done;      // one milestone in the light; the overview and the completed phase light the whole axis
        const span = lit ? ctx.spans[focus] : null;
        const at = lit ? 1 - (span.from + span.to + 1) / 2 / totalDays : .5;
        return {
            backdrop: {
                spotX: .5 + (axis.x - axis.w / 2 + axis.w * at) / view.w,
                spotY: .5 - axis.y / view.h,
                spotR: lit ? .3 : .52, spotA: lit ? .36 : done ? .34 : .26, vignette: .55,
                ...(step ? ctx.quiet('.timeline-detail', .45) : {}),
            },
            thread: {
                key: `timeline-${step}`,
                layout,
                sew: morph ? { ...MORPH, spread: 0 } : { duration: 1.1, spread: .45, order: 'start' },
            },
            cam: { parallax: .2 },
        };
    },

    enter(ctx, { step }) {
        this.sync(ctx, step);
        if (!ctx.stage) this.place(ctx);
        if (!ctx.stage || ctx.reduced) return;
        /* The days in focus breathe a little, so the eye finds them first. */
        ctx.stage.thread.animate = (i, stitch, time) => {
            if (ctx.focus < 0 || ctx.owner[i] !== ctx.focus) return;
            const k = .5 + .5 * Math.sin(time * 2.4 - i * .7);
            stitch.thick *= 1 + k * .16;
            stitch.r += (1 - stitch.r) * k * .3;
            stitch.g += (1 - stitch.g) * k * .3;
            stitch.b += (1 - stitch.b) * k * .3;
        };
    },

    onStep(ctx, { step, prev, immediate }) {
        this.sync(ctx, step);
        if (!ctx.stage) this.place(ctx);
        this.settle(ctx);
        if (immediate || ctx.reduced) return;
        this.travel(ctx);
        /* Leaving the overview, the text waits until the chart has made room for it. */
        if (prev === 0) ctx.gsap.fromTo(ctx.detail, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .5, delay: .55, ease: 'power3.out', clearProps: 'opacity,visibility,transform' });
    },

    /* The detail block as it rests: no entrance of its own in flight. */
    settle(ctx) {
        ctx.gsap.killTweensOf(ctx.detail);
        ctx.gsap.set(ctx.detail, { clearProps: 'opacity,visibility,transform' });
    },

    resize(ctx) {
        if (!ctx.stage) this.place(ctx);
    },

    leave(ctx) {
        this.settle(ctx);
        if (ctx.stage) ctx.stage.thread.animate = null;
        ctx.live.step = null;      // coming back, the thread is sewn afresh
    },
};
