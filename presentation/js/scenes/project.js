/* =========================================================
   Scene 02 · The project
   ---------------------------------------------------------
   One idea: WAFFR is a personal-finance app designed for daily life
   in Syria.

   Four beats on a pinned stage, told by the wallet itself. In the app
   the wallet mascot's mouth reflects the user's financial health, so
   here the wallet acts the story out (`mood`, the app's own poses):

     0  what it is      the wallet turns to the text, smiling
     1  the problem     it turns away and its mouth turns into the app's
                        sad frown, the light drops and its stitching
                        comes undone (control over spending is being lost)
     2  how, and value  re-sewn, the widest smile, the card rises:
                        clarity and control
     3  who it is for   it faces the reader, still smiling

   The 84-stitch thread is the wallet's own stitched outline. A tight
   seam stands for control; the loose seam of beat 1 for losing it.
   ========================================================= */
import { ringLayout } from '../stage/thread.js';
import { esc, lines, rich } from '../lib/util.js';
import { icon } from '../icons.js';

const AUDIENCE_ICONS = ['users', 'map-pin', 'smartphone'];
const FACT_ICONS = ['wifi-off', 'banknote', 'hard-drive'];

/* The wallet's state on each beat. `scale` and `lift` are relative to the
   size the layout gives it; `light` is the strength of the spot behind it. */
const MOODS = [
    { mood: .85, card: 0, ry: .4, rx: .05, rz: -.02, scale: 1, lift: 0, light: .5, intensity: 1, vignette: .55, tone: 'sage', alpha: .42 },
    { mood: 0, card: -.3, ry: -.36, rx: .15, rz: .05, scale: .92, lift: -.05, light: .14, intensity: .45, vignette: .85, tone: 'sage', alpha: .34 },
    { mood: 1, card: 1, ry: .34, rx: -.03, rz: -.03, scale: 1.03, lift: .02, light: .62, intensity: 1.05, vignette: .5, tone: 'mint', alpha: .72 },
    { mood: .9, card: .45, ry: .14, rx: .02, rz: 0, scale: .98, lift: 0, light: .5, intensity: .95, vignette: .55, tone: 'mint', alpha: .56 },
];

/* A repeatable 0..1 value per stitch (no randomness between renders). */
const noise = (i, salt) => { const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };

/* The wallet's stitched outline, centred on the origin (the thread group is
   moved and turned with the wallet). When `loose`, the seam comes undone
   along its length: the first stitches still hold, the rest slip, turn and
   drop out of line. */
function seam(size, mood, loose) {
    const ring = ringLayout({ x: 0, y: 0, w: size * 1.38, h: size * 1.38 }, { radius: size * .35, tone: mood.tone, alpha: mood.alpha, thick: size * .011, gap: .5 });
    if (!loose) return ring;
    return (i, n) => {
        const s = ring(i, n);
        const undone = Math.min(1, Math.max(0, (i / n - .08) / .5));
        const k = undone * undone * (3 - 2 * undone);
        const out = 1 + (noise(i, 1) - .35) * .22 * k;
        return {
            ...s,
            x: s.x * out + (noise(i, 2) - .5) * size * .1 * k,
            y: s.y * out - noise(i, 3) * noise(i, 3) * size * .2 * k,
            z: (noise(i, 4) - .5) * size * .24 * k,
            rot: s.rot + (noise(i, 5) - .5) * 2.4 * k,
            alpha: s.alpha * (1 - .62 * k * noise(i, 6)),
        };
    };
}

/* What follows a paragraph's first sentence. The three facts of beat 2 say
   what the first sentence of `how` says; only the rest is shown beside them. */
const afterFirstSentence = (text) => { const cut = text.indexOf('. '); return cut < 0 ? text : text.slice(cut + 2); };

/* "fade" and "lines" items whose exit was cut short by a new reveal are left
   a few pixels off by the shared reveals: put them back after every change. */
const settle = (ctx) => ctx.gsap.set(ctx.$$('[data-in="fade"], [data-in="lines"]'), { clearProps: 'transform' });

const kickerRow = (k, steps) => `<p class="kicker" data-in="fade" data-only="${steps}"><span>${esc(k.ar)}</span><span class="en">${esc(k.en)}</span></p>`;

const row = (name, item) => `
    <li data-in="rise">
        ${icon(name)}
        <p><b>${rich(item.label)}</b>${item.note ? `<span>${rich(item.note)}</span>` : ''}</p>
    </li>`;

export default {
    id: 'project',
    steps: 4,
    enterDelay: .6,

    render: (c) => {
        const p = c.project;
        const [age, ...audience] = p.audience.items;
        return `
        <div class="copy project-copy">
            <div class="project-kickers">
                ${kickerRow(p.kicker, '0,1,2')}
                ${kickerRow(p.audience.kicker, '3')}
            </div>
            <div class="project-beats">
                <div class="project-beat" data-only="0" data-in="none" data-stagger="0">
                    <h2 class="project-title" data-in="lines">${lines(p.headline)}</h2>
                    <span class="bar" data-in="scale"></span>
                    <p class="lead project-lead" data-in="rise">${rich(p.short.what)}</p>
                    <p class="body project-detail" data-in="rise">${rich(p.what)}</p>
                </div>

                <div class="project-beat" data-only="1" data-in="none" data-stagger="0">
                    <p class="project-statement" data-in="lines">${lines(p.short.problem.split('، ').map((part, i, all) => (i < all.length - 1 ? `${part}،` : part)))}</p>
                    <p class="body project-detail" data-in="rise">${rich(p.problem)}</p>
                </div>

                <div class="project-beat" data-only="2" data-in="none" data-stagger="0">
                    <ul class="project-rows">${p.facts.map((item, i) => row(FACT_ICONS[i], item)).join('')}</ul>
                    <p class="body project-detail" data-in="rise">${rich(afterFirstSentence(p.how))}</p>
                    <p class="project-statement project-value" data-in="lines">${lines(p.short.value)}</p>
                </div>

                <div class="project-beat" data-only="3" data-in="none" data-stagger="0">
                    <p class="project-age" data-in="rise">
                        <span class="figure project-age-figure">${esc(age.value)}</span>
                        <span class="project-age-text"><b>${esc(age.unit)}</b><span>${esc(age.label)}</span></span>
                    </p>
                    <ul class="project-rows">${audience.map((item, i) => row(AUDIENCE_ICONS[i], item)).join('')}</ul>
                </div>
            </div>
        </div>
        <div class="stage-slot project-stage" data-slot>
            <img class="no-webgl-only project-logo" src="assets/brand/waffr_logo.png" alt="" width="360" height="360">
        </div>`;
    },

    /* Copy at the inline start, the stage beside it (shared split layout). */
    setup(ctx) { ctx.el.classList.add('layout-split'); },

    pose(ctx, step) {
        const slot = ctx.fit('[data-slot]');
        const mood = MOODS[step];
        const base = ctx.compact ? Math.min(slot.h * .7, slot.w * .5) : Math.min(slot.h * .6, slot.w * .68);
        const view = ctx.stage.view();
        const x = slot.x, y = slot.y + base * mood.lift;
        const turn = { rx: mood.rx, ry: mood.ry, rz: mood.rz };
        return {
            backdrop: {
                spotX: .5 + x / view.w, spotY: .5 - y / view.h, spotR: .46, spotA: mood.light,
                intensity: mood.intensity, vignette: mood.vignette,
                ...ctx.quiet('.project-copy', .6),
            },
            wallet: { x, y, s: base * mood.scale, show: 1, stitch: 1, smile: 1, mood: mood.mood, card: mood.card, ...turn },
            thread: {
                key: `project-seam-${step}`,
                layout: seam(base, mood, step === 1),
                sew: step === 1 ? { duration: 1.5, spread: .55, order: 'start' } : { duration: 1.3, spread: .5, order: 'end' },
                x, y, ...turn,
            },
        };
    },

    enter: settle,

    /* The wallet moves first; when its mood lifts, the smile arrives a moment
       later with a small settle (the mouth stays whole: only its pose changes).
       A falling mood simply follows the pose. */
    onStep(ctx, { step, prev, immediate }) {
        settle(ctx);
        const stage = ctx.stage;
        if (!stage || immediate || ctx.reduced) return;
        const { mood, card } = MOODS[step];
        if (mood > MOODS[prev].mood) ctx.gsap.to(stage.wallet.state, { mood, duration: .8, delay: .35, ease: 'back.out(1.8)', overwrite: 'auto' });
        if (card > MOODS[prev].card) ctx.gsap.to(stage.wallet.state, { card, duration: .9, delay: .2, ease: 'back.out(1.6)', overwrite: 'auto' });
    },
};
