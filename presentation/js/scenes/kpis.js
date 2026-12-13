/* =========================================================
   Scene 12 · KPIs and the team
   ---------------------------------------------------------
   Two beats on one board of four quadrants.

   Step 0, the targets. Four performance targets for the launch, none
   of them a result yet, so everything is drawn in the "planned"
   grammar: the 84 stitches part into four HOLLOW rounded frames
   (21 each) and each frame holds one figure drawn as an outline.
   Nothing counts up and nothing fills.

   Step 1, the team. Each frame gathers into the people of the same
   quadrant: one FILLED stitch a person (1, 1, 18 and 2), the other
   stitches fold away. Hollow turns to filled because these are
   people who did the work, not goals.

   CSS lays out the frames and the people slots; the pose reads their
   rectangles back, so the stitches always sit where the text is.

   The outline figures are drawn by a small SVG filter (the glyph
   minus its eroded core): a text stroke would also trace the
   overlapping contours inside Outfit's variable glyphs.
   ========================================================= */
import { ringLayout } from '../stage/thread.js';
import { esc, rich } from '../lib/util.js';

const TOTAL = 84;
const PER_FRAME = TOTAL / 4;            // 21 stitches frame each target

const kickerRow = (k, attrs) => `
    <p class="kicker" data-in="fade" ${attrs}><span>${esc(k.ar)}</span><span class="en">${esc(k.en)}</span></p>`;

const target = (item) => `
    <li class="kpis-target">
        <p class="kpis-value" data-in="fade" data-until="0" data-delay=".25">
            <span class="figure kpis-figure">${esc(item.value)}</span>${item.suffix ? `<span class="kpis-suffix">${esc(item.suffix)}</span>` : ''}
        </p>
        <p class="kpis-label" data-in="rise" data-until="0" data-delay=".25">${rich(item.label)}</p>
    </li>`;

/* A group of the team: its count, a slot the people stitches are sewn into, and its name. */
const group = (count, name, logo) => `
    <li class="kpis-group">
        <p class="kpis-count figure" data-in="fade" data-step="1" data-delay=".3" data-count>${count}</p>
        <div class="kpis-people" data-people="${count}" style="--kpis-n:${count}">
            <div class="no-webgl-only"><span class="kpis-people-dom">${'<i></i>'.repeat(count)}</span></div>
        </div>
        <p class="kpis-role" data-in="rise" data-step="1" data-delay=".3">
            ${logo ? `<span class="kpis-plate"><img src="${esc(logo)}" alt="" loading="lazy" decoding="async"></span>` : ''}
            <span class="en">${esc(name)}</span>
        </p>
    </li>`;

export default {
    id: 'kpis',
    steps: 2,
    enterDelay: .5,        // the frames are sewn first; the figures have their own short delay

    render(c) {
        const k = c.kpis, t = c.team;
        return `
        <svg class="kpis-defs" width="0" height="0" aria-hidden="true" focusable="false">
            <filter id="kpis-outline" color-interpolation-filters="sRGB">
                <feMorphology in="SourceAlpha" operator="erode" radius="2" result="core"/>
                <feComposite in="SourceGraphic" in2="core" operator="out"/>
            </filter>
            <filter id="kpis-outline-small" color-interpolation-filters="sRGB">
                <feMorphology in="SourceAlpha" operator="erode" radius="1" result="core"/>
                <feComposite in="SourceGraphic" in2="core" operator="out"/>
            </filter>
        </svg>
        <header class="kpis-head">
            <div class="kpis-head-title">
                ${kickerRow(k.kicker, 'data-until="0"')}
                ${kickerRow(t.kicker, 'data-step="1"')}
            </div>
            <div class="kpis-head-note">
                <p class="tag tag--future kpis-badge" data-in="fade" data-until="0">${esc(k.badge)}</p>
                <p class="kpis-key" data-in="fade" data-step="1"><i></i>غرزة واحدة = شخص واحد</p>
            </div>
        </header>
        <ol class="kpis-targets">${k.items.map(target).join('')}</ol>
        <div class="kpis-team">
            <ul class="kpis-groups">${t.roles.map((r) => group(r.count, r.role)).join('')}</ul>
            <h3 class="kpis-social en" data-in="fade" data-step="1" data-delay=".3">${esc(t.social.label)}</h3>
            <ul class="kpis-groups">${t.social.groups.map((g) => group(g.count, g.name, g.logo)).join('')}</ul>
        </div>`;
    },

    setup(ctx) {
        ctx.frames = ctx.$$('.kpis-target');
        ctx.slots = ctx.$$('.kpis-people');
        ctx.step = 0;
    },

    pose(ctx, step) {
        const view = ctx.stage.view();
        const unit = view.h / window.innerHeight;                 // world units per CSS pixel
        const compact = ctx.compact;

        /* Step 0: a hollow frame of 21 stitches around each target. The frame is a
           capsule (the shape of a stitch), sewn so that it mirrors left to right:
           one stitch sits on the middle of its top edge. */
        const rings = ctx.frames.map((el) => {
            const rect = ctx.fit(el);
            const radius = Math.min(rect.w, rect.h) / 2;
            const pitch = (2 * (rect.w - 2 * radius) + 2 * (rect.h - 2 * radius) + 2 * Math.PI * radius) / PER_FRAME;
            const start = (rect.w / 2 - radius) / pitch % 1 - .5;
            return ringLayout(rect, { radius, start, thick: (compact ? 6.5 : 8) * unit, tone: 'sage', alpha: .62, hollow: 1, gap: .46 });
        });

        /* Step 1: the people of each group, a short run of stitches that fills from the right. */
        const slots = ctx.slots.map((el) => {
            const style = getComputedStyle(el);
            const read = (name) => +style.getPropertyValue(name) || 1;
            return { rect: ctx.fit(el), count: +el.dataset.people, cols: read('--kpis-cols'), rows: read('--kpis-rows'), slotRows: read('--kpis-slot-rows') };
        });
        const person = ({ rect, cols, rows, slotRows }, j) => {
            const cellW = rect.w / cols, cellH = rect.h / slotRows;
            const col = j % cols, row = Math.floor(j / cols);
            return {
                x: rect.x + rect.w / 2 - (col + .5) * cellW, y: rect.y + (rows / 2 - row - .5) * cellH,
                len: cellW * .64, thick: Math.min(cellH * .48, cellW * .3), tone: 'mint', alpha: 1,
            };
        };

        const layout = (i) => {
            const g = Math.floor(i / PER_FRAME), j = i % PER_FRAME;
            if (step === 0) return rings[g](j, PER_FRAME);
            const slot = slots[g];
            if (j < slot.count) return person(slot, j);
            /* The rest of the frame folds into the middle of its group and is gone. */
            return { x: slot.rect.x, y: slot.rect.y, len: 8 * unit, thick: 4 * unit, tone: 'mint', alpha: 0 };
        };

        const board = ctx.fit(step === 0 ? '.kpis-targets' : '.kpis-team');
        return {
            backdrop: {
                spotX: .5 + board.x / view.w, spotY: .5 - board.y / view.h,
                spotR: step === 0 ? .62 : .5, spotA: step === 0 ? .2 : .3, intensity: .85, vignette: .6,
            },
            thread: {
                key: `kpis-${step}-${compact ? 'compact' : 'wide'}`, layout,
                sew: { duration: step === 0 ? 1.4 : 1.1, spread: step === 0 ? .45 : .3, order: 'start' },
            },
            cam: { parallax: .2 },
        };
    },

    enter(ctx, { step }) {
        ctx.step = step;
        if (!ctx.stage || ctx.reduced) return;
        /* The open frames breathe, each in its own time; they never fill.
           The people stand still. */
        ctx.stage.thread.animate = (i, stitch, time) => {
            if (ctx.step !== 0 || !stitch.hollow) return;
            stitch.alpha *= .86 + .14 * Math.sin(time * .9 + Math.floor(i / PER_FRAME) * 1.7);
        };
    },

    onStep(ctx, { step }) {
        ctx.step = step;
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
