/* =========================================================
   Scene 03 · The journey
   ---------------------------------------------------------
   One idea: the development phase lasted 84 days, which is exactly
   twelve full weeks (Sunday 6 Sep 2026 to Saturday 28 Nov 2026).

   The period is laid out as it is spoken: three named months, each
   holding its weeks, each week a small tile labelled in words
   ("الأسبوع 1" … "الأسبوع 12"). Side by side on wide screens (the first
   month on the right, like the calendar it stands for), stacked on
   narrow ones. A week is listed under the month in which it begins.

   The thread is the days: its 84 stitches are sewn seven to a tile,
   right to left, all of them filled because these days are done.
   The tiles are laid out by CSS; the pose reads each tile's slot back,
   so the stitches always sit in the week they belong to.
   ========================================================= */
import { esc, kicker } from '../lib/util.js';

const WEEK = 7;

const dateBlock = (d, side) => `
    <div class="journey-date journey-date--${side}" data-in="${side}">
        <span class="journey-date-label">${esc(d.label)}</span>
        <time class="journey-date-day" datetime="${esc(d.iso)}"><span class="num">${d.day}</span> ${esc(d.month)} <span class="num">${d.year}</span></time>
        <span class="journey-date-note">${esc(d.note)}</span>
    </div>`;

export default {
    id: 'journey',
    steps: 1,
    enterDelay: .7,

    render(c) {
        const j = c.journey;
        const { days, weeks } = j.duration;
        /* The month a day falls in (index into j.months). */
        const monthOf = (day) => j.months.reduce((found, m, i) => (m.from <= day ? i : found), 0);
        const groups = j.months.map(() => []);
        for (let w = 0; w < weeks; w++) groups[monthOf(w * WEEK)].push(w);

        const weekTile = (w) => `
            <li class="journey-week${w === weeks - 1 ? ' is-last' : ''}">
                <i class="journey-slot"></i>
                <span class="journey-week-label">الأسبوع <span class="num">${w + 1}</span></span>
            </li>`;

        const months = j.months.map((m, i) => `
            <li class="journey-month" data-in="fade" style="--weeks:${groups[i].length}">
                <h3 class="journey-month-name">${esc(m.name)}</h3>
                <ol class="journey-weeks">${groups[i].map(weekTile).join('')}</ol>
            </li>`).join('');

        return `
        <header class="journey-head">${kicker(j.kicker)}</header>
        ${dateBlock(j.start, 'start')}
        <div class="journey-total">
            <h2 class="journey-figure" aria-label="${days} ${esc(j.duration.daysUnit)}">
                <span class="figure" data-in="scale" data-count>${days}</span><span class="unit" data-in="fade">${esc(j.duration.daysUnit)}</span>
            </h2>
            <p class="journey-sub" data-in="rise">
                <span class="journey-sub-weeks"><span class="num">${weeks}</span> ${esc(j.duration.weeksUnit)}</span>
                <span class="journey-sub-label">${esc(j.duration.label)}</span>
            </p>
        </div>
        ${dateBlock(j.end, 'end')}
        <ol class="journey-track" aria-label="${weeks} ${esc(j.duration.weeksUnit)}">${months}</ol>`;
    },

    setup(ctx) {
        ctx.slots = ctx.$$('.journey-slot');
    },

    /* Seven stitches in every week's slot, right to left. (The tiles only
       fade in, so their rectangles are final when the pose is read.) */
    pose(ctx) {
        const rects = ctx.slots.map((slot) => ctx.fit(slot));
        const figure = ctx.$('.journey-figure').getBoundingClientRect();
        const layout = (i) => {
            const r = rects[Math.floor(i / WEEK)];
            const col = r.w / WEEK;
            return {
                x: r.x + r.w / 2 - (i % WEEK + .5) * col, y: r.y,
                len: col * .68, thick: Math.min(r.h * .7, col * .42), tone: 'mint', alpha: 1,
            };
        };
        return {
            backdrop: {
                spotX: (figure.left + figure.width / 2) / window.innerWidth,
                spotY: (figure.top + figure.height / 2) / window.innerHeight,
                spotR: .46, spotA: .34, vignette: .55,
            },
            thread: { key: ctx.compact ? 'journey-months-stacked' : 'journey-months', layout, sew: { duration: 2.3, spread: .78, order: 'start' } },
            cam: { parallax: .2 },
        };
    },

    enter(ctx) {
        if (!ctx.stage || ctx.reduced) return;
        /* A glint travels along the days in reading order, now and then. */
        ctx.stage.thread.animate = (i, stitch, time, n) => {
            const head = (time * .16 % 1.5) * (n + 16) - 8;
            const k = Math.max(0, 1 - Math.abs(i - head) / 6);
            if (!k) return;
            stitch.thick *= 1 + k * .3;
            stitch.r += (1 - stitch.r) * k * .55;
            stitch.g += (1 - stitch.g) * k * .55;
            stitch.b += (1 - stitch.b) * k * .55;
        };
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
