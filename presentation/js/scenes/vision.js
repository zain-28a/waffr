/* =========================================================
   Scene 05 · Vision and mission
   ---------------------------------------------------------
   One idea: the vision, in its official wording.

   The quietest scene of the deck: a centred sentence, a lot of air and
   almost no 3D. The 84 stitches lie down as one wide, shallow arc under
   the sentence (the wallet's smile, seen as a horizon) and a soft light
   rises from below it.

     0  the vision, as the largest Arabic type in the deck
     1  the sentence withdraws to the top, the arc lifts and flattens
        into the seam that joins it to the four mission statements

   The vision and the mission statements are official wording: they are
   laid out here, never edited.
   ========================================================= */
import { esc, pad2, rich } from '../lib/util.js';

/* The brand name inside the official sentence, with whatever marks it carries. */
const NAME = /و[ً-ْ]*ف[ً-ْ]*ر/;
const withName = (text) => esc(text).replace(NAME, (name) => `<b class="vision-name">${name}</b>`);

const label = (l) => `<span>${esc(l.ar)}</span><span class="en">${esc(l.en)}</span>`;

/* The thread as one shallow arc across `rect`: the ends sit at its top, the
   middle at its bottom. Stitch 0 is at the right (the deck reads right to
   left). Like the wallet's smile, the line is fullest in the middle and
   thins out toward its ends. */
function arcLayout(rect, { alpha, thick }) {
    return (i, n) => {
        const t = (i + .5) / n * 2 - 1;
        const body = 1 - t * t;
        return {
            x: rect.x - t * rect.w / 2,
            y: rect.y - rect.h / 2 + rect.h * t * t,
            rot: Math.atan(-4 * rect.h * t / rect.w),
            len: rect.w / n * .56,
            thick: thick * (.5 + .5 * body),
            tone: 'sage',
            alpha: alpha * (.18 + .82 * body),
        };
    };
}

/* The scene's only idle motion: a slow glint that travels along the thread,
   right to left, then rests for a while (thread.animate hook). */
function glint(i, stitch, time, n) {
    const head = (time * .07) % 1.6 - .3;
    const d = (i / n - head) / .1;
    stitch.alpha *= 1 + .9 * Math.exp(-d * d);
}

/* The running 0 -> 1 choreography of the sentence, if any. */
let withdrawal = null;

/* Put text back in its own place: the large sentence after an interrupted
   withdrawal, and "fade" / "lines" items whose exit was cut short by a new
   reveal (the shared reveals leave those a few pixels off). */
function settle(ctx) {
    withdrawal?.kill();
    withdrawal = null;
    ctx.gsap.set(ctx.$$('[data-in="fade"], [data-in="lines"]'), { clearProps: 'transform' });
}

export default {
    id: 'vision',
    steps: 2,
    enterDelay: .7,
    poseDuration: 1.6,

    render: (c) => {
        const v = c.vision;
        return `
        <p class="kicker vision-kicker" data-in="fade"><span>${esc(v.kicker.ar)}</span><span class="en">${esc(v.kicker.en)}</span></p>

        <div class="vision-hero">
            <p class="vision-label" data-in="fade" data-until="0">${label(v.visionLabel)}</p>
            <blockquote class="vision-quote" data-in="lines" data-until="0">
                ${v.visionLines.map((line) => `<span class="line"><span>${withName(line)}</span></span>`).join('')}
            </blockquote>
            <div class="vision-horizon" data-arc="0">
                <svg class="no-webgl-only vision-arc" data-in="fade" data-until="0" data-stagger="0" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M4 4 Q500 150 996 4"/></svg>
            </div>
        </div>

        <div class="vision-mission">
            <div class="vision-recap" data-in="fade" data-step="1" data-delay=".5">
                <p class="vision-label">${label(v.visionLabel)}</p>
                <p class="vision-recap-text">${withName(v.vision)}</p>
            </div>
            <div class="vision-seam" data-arc="1"><hr class="no-webgl-only stitch-rule" data-in="fade" data-step="1" data-stagger="0"></div>
            <p class="vision-label vision-label--mission" data-in="fade" data-step="1" data-delay=".5">${label(v.missionLabel)}</p>
            <ol class="vision-list">
                ${v.mission.map((statement, i) => `
                <li data-in="rise" data-step="1" data-delay=".5">
                    <span class="num">${pad2(i + 1)}</span>
                    <p>${rich(statement)}</p>
                </li>`).join('')}
            </ol>
        </div>`;
    },

    pose(ctx, step) {
        const slot = ctx.$(`[data-arc="${step}"]`);
        const rect = ctx.fit(slot);
        const hero = step === 0;
        return {
            backdrop: {
                // One soft light, low behind the arc.
                spotX: .5, spotY: slot.getBoundingClientRect().bottom / window.innerHeight + (hero ? .12 : .3), spotR: hero ? .6 : .7, spotA: hero ? .62 : .3,
                intensity: hero ? .5 : .38, vignette: .7,
                ...(hero ? {} : ctx.quiet('.vision-list', .6)),
            },
            thread: {
                key: hero ? 'vision-horizon' : 'vision-seam',
                layout: arcLayout(rect, { alpha: hero ? .62 : .44, thick: Math.max(rect.w * .0028, .018) }),
                sew: { duration: hero ? 2 : .95, spread: hero ? .5 : .3, order: 'edges' },
            },
            cam: { parallax: .4 },
        };
    },

    enter(ctx, { step, immediate }) {
        settle(ctx);
        const stage = ctx.stage;
        if (!stage) return;
        stage.thread.animate = glint;
        if (immediate || ctx.reduced) return;

        /* The light rises from below the horizon (the pose only says where it ends up). */
        const light = stage.backdrop.state;
        const { spotX, spotY, spotR, spotA } = this.pose(ctx, step).backdrop;
        ctx.gsap.killTweensOf(light, 'spotX,spotY,spotR,spotA');
        ctx.gsap.timeline()
            .to(light, { spotA: 0, duration: .4, ease: 'power2.in' })
            .set(light, { spotX, spotR, spotY: spotY + .4 })
            .to(light, { spotA, spotY, duration: 2.6, ease: 'power2.out' });
        stage.invalidate(4);
    },

    /* 0 -> 1: the sentence itself withdraws to where its small form stands,
       instead of the standard exit. Every other change uses the shared reveals. */
    onStep(ctx, { step, prev, immediate }) {
        settle(ctx);
        if (step !== 1 || prev !== 0 || immediate || ctx.reduced) return;
        const quote = ctx.$('.vision-quote'), recap = ctx.$('.vision-recap-text');
        const from = quote.getBoundingClientRect(), to = recap.getBoundingClientRect();
        const scale = parseFloat(getComputedStyle(recap).fontSize) / parseFloat(getComputedStyle(quote).fontSize);
        ctx.gsap.killTweensOf(quote);
        ctx.gsap.set(quote, { autoAlpha: 1 });
        withdrawal = ctx.gsap.timeline({ onComplete: () => ctx.gsap.set(quote, { autoAlpha: 0, clearProps: 'transform,x,y,scale' }) })
            .to(quote, { x: to.left + to.width / 2 - (from.left + from.width / 2), y: to.top + to.height / 2 - (from.top + from.height / 2), scale, duration: .8, ease: 'power3.inOut' }, 0)
            .to(quote, { autoAlpha: 0, duration: .45, ease: 'power2.in' }, .2);
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
