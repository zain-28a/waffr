/* =========================================================
   Scene 03 · The journey
   ---------------------------------------------------------
   One idea: the development phase lasted 84 days, which is exactly
   twelve full weeks (Sunday 6 Sep 2026 to Saturday 28 Nov 2026).

   The thread is sewn into one row of 84 stitches, a stitch a day,
   parted into twelve groups of seven, running right to left like the
   calendar it stands for. All of them are filled: these days are done.
   On narrow screens the same 84 stitches fold into a calendar, a row
   for each week.

   The week cells in the DOM are laid out by CSS with the proportions
   of rowLayout (seven units per week, GROUP_GAP units between weeks),
   and the pose reads their rectangle back, so the numbers, months and
   dates always sit under the stitches they name.
   ========================================================= */
import { rowLayout } from '../stage/thread.js';
import { esc, kicker } from '../lib/util.js';

const WEEK = 7;
const GROUP_GAP = 1.6;   // space between two weeks, in stitch steps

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
        const units = days + (weeks - 1) * GROUP_GAP;
        /* Where day `d` begins along the row, in percent from the right end. */
        const along = (d) => (d + Math.floor(d / WEEK) * GROUP_GAP) / units * 100;

        const weekCells = Array.from({ length: weeks }, (_, w) => `
            <li class="journey-week${w === weeks - 1 ? ' is-last' : ''}" data-in="fade">
                <i class="journey-slot"></i>
                <span class="num">${w + 1}</span>
            </li>`).join('');

        const months = j.months.map((m, i) => {
            const last = (j.months[i + 1]?.from ?? days) - 1;
            const from = along(m.from), to = along(last) + 100 / units;
            const firstWeek = Math.floor(m.from / WEEK), lastWeek = Math.floor(last / WEEK);
            return `<span class="journey-month" data-in="fade" style="--from:${from.toFixed(3)}%;--span:${(to - from).toFixed(3)}%;--week:${firstWeek};--weeks:${lastWeek - firstWeek + 1}">${esc(m.name)}</span>`;
        }).join('');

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
        <div class="journey-track" style="--journey-gap:${(GROUP_GAP / units * 100).toFixed(4)}%;--journey-weeks:${weeks}">
            <div class="journey-rows">
                <ol class="journey-weeks" aria-label="${weeks} ${esc(j.duration.weeksUnit)}">${weekCells}</ol>
                <div class="journey-months">${months}</div>
            </div>
            <p class="journey-key" data-in="fade"><i></i>غرزة واحدة = يوم واحد</p>
        </div>`;
    },

    setup(ctx) {
        ctx.slots = ctx.$$('.journey-slot');
    },

    /* The rectangle the stitches fill: from the first week's slot to the last one's. */
    field(ctx) {
        const a = ctx.slots[0].getBoundingClientRect(), b = ctx.slots[ctx.slots.length - 1].getBoundingClientRect();
        const left = Math.min(a.left, b.left), top = Math.min(a.top, b.top);
        return ctx.fit({ left, top, width: Math.max(a.right, b.right) - left, height: Math.max(a.bottom, b.bottom) - top });
    },

    pose(ctx) {
        const rect = this.field(ctx);
        const weeks = ctx.slots.length;
        const figure = ctx.$('.journey-figure').getBoundingClientRect();
        const backdrop = {
            spotX: (figure.left + figure.width / 2) / window.innerWidth,
            spotY: (figure.top + figure.height / 2) / window.innerHeight,
            spotR: .46, spotA: .34, vignette: .55,
        };
        const sew = { duration: 2.3, spread: .78, order: 'start' };

        if (ctx.compact) {
            /* A calendar: one row per week, seven stitches a row, right to left. */
            const col = rect.w / WEEK, row = rect.h / weeks;
            const layout = (i) => ({
                x: rect.x + rect.w / 2 - (i % WEEK + .5) * col,
                y: rect.y + rect.h / 2 - (Math.floor(i / WEEK) + .5) * row,
                len: col * .7, thick: Math.min(row * .4, col * .2), tone: 'mint', alpha: 1,
            });
            return { backdrop, thread: { key: 'journey-calendar', layout, sew }, cam: { parallax: .2 } };
        }

        const step = rect.w / (weeks * WEEK + (weeks - 1) * GROUP_GAP);
        return {
            backdrop,
            thread: {
                key: 'journey-row',
                layout: rowLayout(rect, { groups: WEEK, groupGap: GROUP_GAP, gap: .22, thick: step * .44, tone: 'mint' }),
                sew,
            },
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
