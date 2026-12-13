/* =========================================================
   Scene 10 · The development timeline
   ---------------------------------------------------------
   One idea: nine dated milestones took the product from its first
   prototype to completion, on a true time scale.

   The 84 stitches lie on one straight axis, a stitch a day, right to
   left, evenly spaced: the scale never changes. Two lanes share that
   axis: product development on the line itself, and the advertising
   campaign one lane above it (its single day is lifted there).

   Step 0 is the overview: every milestone's days are marked.
   Steps 1 to 9 walk the milestones in order: the days of the one in
   focus grow and turn mint, the ones already passed stay sage, the
   rest recede. On the last milestone the whole thread is lit: the
   phase is complete. Days without a milestone are left as they are,
   unlabelled, exactly as the report leaves them.

   The detail block below the axis keeps its place; only its content
   swaps. Markers and index entries are buttons that jump to a step;
   under them a small date ruler gives the day each milestone begins.
   ========================================================= */
import { rowLayout } from '../stage/thread.js';
import { esc, rich, kicker, lines, pad2 } from '../lib/util.js';
import { icon } from '../icons.js';

/* A milestone's day span along the axis, in percent of its length (from the right end). */
const spanStyle = (item, days) => `--from:${(item.from / days * 100).toFixed(3)}%;--span:${((item.to - item.from + 1) / days * 100).toFixed(3)}%`;

export default {
    id: 'timeline',
    steps: 10,
    enterDelay: .6,

    render(c) {
        const t = c.timeline, days = t.totalDays, count = t.items.length;
        const isCampaign = (item) => item.track === 'campaign';

        const trackTag = (item) => isCampaign(item)
            ? `<span class="tag timeline-track">${icon('megaphone')}${esc(t.tracks.campaign)}</span>`
            : `<span class="tag tag--ghost timeline-track">${esc(t.tracks.product)}</span>`;

        const markers = t.items.map((item, k) => `
            <li class="timeline-marker${isCampaign(item) ? ' timeline-marker--campaign' : ''}" style="${spanStyle(item, days)}">
                <button type="button" data-go="${k + 1}" aria-label="${esc(`${item.date}: ${item.title}`)}"><span class="num">${pad2(k + 1)}</span></button>
            </li>`).join('');

        /* A date ruler under the axis: the day of the month each milestone begins on,
           read from the milestone's own date text. */
        const dayTicks = t.items.map((item, k) => `<li class="timeline-day" style="--at:${((item.from + .5) / days * 100).toFixed(3)}%"><span class="num">${parseInt(item.date, 10)}</span></li>`).join('');

        const months = c.journey.months.map((m, i) => {
            const end = c.journey.months[i + 1]?.from ?? days;
            return `<span class="timeline-month" data-in="fade" style="--from:${(m.from / days * 100).toFixed(3)}%;--span:${((end - m.from) / days * 100).toFixed(3)}%">${esc(m.name)}</span>`;
        }).join('');

        /* DOM stand-in for the stitches when WebGL is unavailable. */
        const span = (item, k) => `<i class="timeline-span" data-span="${k}" style="${spanStyle(item, days)};--n:${item.to - item.from + 1}"></i>`;
        const spans = (campaign) => t.items.map((item, k) => (isCampaign(item) === campaign ? span(item, k) : '')).join('');

        const index = t.items.map((item, k) => `
            <li>
                <button type="button" class="timeline-entry${isCampaign(item) ? ' timeline-entry--campaign' : ''}" data-go="${k + 1}">
                    <span class="num timeline-entry-n">${pad2(k + 1)}</span>
                    <span class="timeline-entry-date"><span>${rich(item.date)}</span>${isCampaign(item) ? icon('megaphone') : ''}</span>
                    <b class="timeline-entry-title">${esc(item.title)}</b>
                </button>
            </li>`).join('');

        const details = t.items.map((item, k) => `
            <article class="timeline-item${item.final ? ' timeline-item--final' : ''}" data-only="${k + 1}" data-in="none">
                <div class="timeline-item-meta">
                    <p class="timeline-item-count" data-in="fade"><span class="num"><b>${pad2(k + 1)}</b> / ${pad2(count)}</span>${trackTag(item)}</p>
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
            <div class="timeline-lane timeline-lane--campaign">
                <span class="timeline-lane-label" data-in="fade"><i></i>${esc(t.tracks.campaign)}</span>
                <div class="timeline-fallback no-webgl-only">${spans(true)}</div>
            </div>
            <div class="timeline-lane timeline-lane--product" data-axis>
                <span class="timeline-lane-label" data-in="fade"><i></i>${esc(t.tracks.product)}</span>
                <div class="timeline-fallback no-webgl-only">${spans(false)}</div>
            </div>
            <ol class="timeline-markers" data-in="fade">${markers}</ol>
            <ol class="timeline-days" data-in="fade" aria-hidden="true">${dayTicks}</ol>
            <div class="timeline-months">${months}</div>
        </div>
        <div class="timeline-detail">
            <ol class="timeline-index" data-only="0" data-in="fade">${index}</ol>
            ${details}
        </div>`;
    },

    setup(ctx) {
        const { items, totalDays } = ctx.content.timeline;
        /* Which milestone (if any) each day belongs to. */
        ctx.owner = new Int8Array(totalDays).fill(-1);
        items.forEach((item, k) => { for (let d = item.from; d <= item.to; d++) ctx.owner[d] = k; });
        ctx.markers = ctx.$$('.timeline-marker');
        ctx.days = ctx.$$('.timeline-day');
        ctx.spans = ctx.$$('.timeline-span');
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
            li.firstElementChild.setAttribute('aria-current', k === focus ? 'step' : 'false');
        });
        ctx.days.forEach(mark);
        ctx.spans.forEach((el) => mark(el, +el.dataset.span));
    },

    pose(ctx, step) {
        const { items, totalDays } = ctx.content.timeline;
        const axis = ctx.fit('[data-axis]'), lane = ctx.fit('.timeline-lane--campaign');
        const pitch = axis.w / totalDays;
        const focus = step - 1;
        const current = items[focus];
        const done = !!current?.final;
        const compact = ctx.compact;
        /* On narrow screens a day is only a few pixels wide: the stitches stand
           upright, like the marks of a ruler, so they stay readable. */
        const px = ctx.stage.view().h / window.innerHeight;
        const shape = compact
            ? { quiet: { rot: Math.PI / 2, len: 7 * px, thick: pitch * .46 }, plain: { rot: Math.PI / 2, len: 11 * px, thick: pitch * .5 }, strong: { rot: Math.PI / 2, len: 19 * px, thick: pitch * .62 } }
            : { quiet: { len: pitch * .5, thick: pitch * .22 }, plain: { len: pitch * .74, thick: pitch * .4 }, strong: { len: pitch * .9, thick: pitch * .5 } };

        const style = (i) => {
            const k = ctx.owner[i];
            const campaign = k >= 0 && items[k].track === 'campaign';
            const y = campaign ? lane.y : axis.y;
            if (k >= 0 && k === focus) return { y, ...shape.strong, tone: 'mint', alpha: 1 };
            if (step === 0) return k >= 0 ? { y, ...shape.plain, tone: campaign ? 'mint' : 'sage', alpha: .95 } : { y, ...shape.quiet, tone: 'dim', alpha: .8 };
            if (done) return { y, ...shape.plain, tone: 'mint', alpha: .95 };      // the phase is complete: every day is lit
            if (k >= 0 && k < focus) return { y, ...shape.plain, tone: 'sage', alpha: .62 };
            return { y, ...shape.quiet, tone: 'dim', alpha: i <= current.to ? .8 : .5 };
        };

        const lit = current && !done;      // one milestone in the light; the overview and the completed phase light the whole axis
        const at = lit ? 1 - (current.from + current.to + 1) / 2 / totalDays : .5;
        const view = ctx.stage.view();
        return {
            backdrop: {
                spotX: .5 + (axis.x - axis.w / 2 + axis.w * at) / view.w,
                spotY: .5 - axis.y / view.h,
                spotR: lit ? .3 : .52, spotA: lit ? .36 : done ? .34 : .24, vignette: .55,
                ...ctx.quiet('.timeline-detail', .45),
            },
            thread: {
                key: `timeline-${step}`,
                layout: rowLayout(axis, { gap: .3, style }),
                sew: { duration: 1.1, spread: .45, order: 'start' },
            },
            cam: { parallax: .2 },
        };
    },

    enter(ctx, { step }) {
        this.sync(ctx, step);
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

    onStep(ctx, { step }) {
        this.sync(ctx, step);
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
