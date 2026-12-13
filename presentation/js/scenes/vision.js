/* =========================================================
   Scene 05 · Vision and mission
   ---------------------------------------------------------
   One idea: the vision, in its official wording.

   The quietest scene of the deck: a centred sentence, a lot of air and
   almost no 3D. The 84 stitches lie down as one wide, shallow arc under
   the sentence (the wallet's smile, seen as a horizon) and a soft light
   rises from below it.

     0  the vision, as the largest Arabic type in the deck
     1  the same sentence shrinks and travels, word by word, to the top
        of the four mission statements; the arc lifts and flattens into
        the seam that joins them

   There is ONE sentence in the page. Between the steps its block moves
   from the hero to the head of the mission column (two CSS layouts of
   the same words) and every word is flown from where it was drawn to
   where it now lies (FLIP). Stepping back flies them home.

   The vision and the mission statements are official wording: they are
   laid out here, never edited.
   ========================================================= */
import { esc, ord, rich } from '../lib/util.js';

/* The brand name inside the official sentence, with whatever marks it carries. */
const NAME = /و[ً-ْ]*ف[ً-ْ]*ر/;
const withName = (text) => esc(text).replace(NAME, (name) => `<b class="vision-name">${name}</b>`);

/* A display line of the sentence as whole words (never split further), each
   one a box that can travel on its own. The spaces stay ordinary text. */
const wordsOf = (line) => line.split(' ').map((word) => `<span class="vision-word">${withName(word)}</span>`).join(' ');

/* The flight: all the words leave together and take `duration`. Its three
   parts overlap rather than coincide, each lasting `part` of the time: going
   small, a word shrinks and slides along its own line first and changes line
   last; going large it changes line first, then slides and grows. Lines are
   far apart only in the large layout, and words of one line keep their
   spacing in step with their size, so nothing piles up on the way. */
const FLIGHT = { duration: .92, ease: 'power3.inOut', part: .76 };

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

/* Where every travelling piece is drawn right now (transforms included, so
   a flight that is cut short is continued from where it visibly is). */
const snapshot = (ctx) => ctx.movers.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });

/* End any motion of the sentence and leave it in its plain CSS layout. */
function rest(ctx) {
    ctx.entrance?.kill();
    ctx.flight?.kill();
    ctx.entrance = ctx.flight = null;
    ctx.quote.classList.remove('is-masked');
    ctx.gsap.set(ctx.rows, { clearProps: 'transform,opacity' });
    ctx.gsap.set(ctx.movers, { clearProps: 'transform' });
}

/* Make the page match `step`: the statement sits in the hero (large) or at
   the head of the mission column (small). When it has to move, where its
   pieces were drawn is kept in ctx.departed for fly(). Safe to call at any
   time; it does nothing when the layout is already right. */
function place(ctx, step) {
    const small = step > 0;
    if (ctx.small === small) return;
    ctx.departed = snapshot(ctx);
    rest(ctx);
    ctx.small = small;
    ctx.statement.classList.toggle('is-small', small);
    ctx.$(small ? '.vision-slot--mission' : '.vision-slot--hero').append(ctx.statement);
}

/* Fly every piece from where it was drawn to where it now lies. */
function fly(ctx) {
    const from = ctx.departed;
    ctx.departed = null;
    if (!from) return;
    const to = snapshot(ctx);
    const flight = ctx.gsap.timeline({ onComplete: () => { if (ctx.flight === flight) rest(ctx); } });
    const length = FLIGHT.duration * FLIGHT.part, late = FLIGHT.duration - length;
    ctx.movers.forEach((el, i) => {
        const a = from[i], b = to[i];
        if (!a.w || !b.w) return;
        const leg = (prop, from, at) => flight.fromTo(el, { [prop]: from }, { [prop]: prop === 'scale' ? 1 : 0, duration: length, ease: FLIGHT.ease, force3D: false, immediateRender: true }, at);
        leg('x', a.x - b.x, ctx.small ? 0 : late);
        leg('y', a.y - b.y, ctx.small ? late : 0);
        if (Math.abs(a.w / b.w - 1) > .01) leg('scale', a.w / b.w, ctx.small ? 0 : late);
    });
    ctx.flight = flight;
}

/* "fade" items whose exit was cut short by a new reveal are left a few
   pixels off by the shared reveals: put them back. */
const tidy = (ctx) => ctx.gsap.set(ctx.$$('[data-in="fade"]:not(.vision-label--vision)'), { clearProps: 'transform' });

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
            <div class="vision-slot vision-slot--hero">
                <div class="vision-statement">
                    <p class="vision-label vision-label--vision" data-in="fade">${label(v.visionLabel)}</p>
                    <blockquote class="vision-quote" data-in="none">
                        ${v.visionLines.map((line) => `<span class="vision-line"><span class="vision-row">${wordsOf(line)}</span></span>`).join(' ')}
                    </blockquote>
                </div>
            </div>
            <div class="vision-horizon" data-arc="0">
                <svg class="no-webgl-only vision-arc" data-in="fade" data-until="0" data-stagger="0" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M4 4 Q500 150 996 4"/></svg>
            </div>
        </div>

        <div class="vision-mission">
            <div class="vision-slot vision-slot--mission"></div>
            <div class="vision-seam" data-arc="1"><hr class="no-webgl-only stitch-rule" data-in="fade" data-step="1" data-stagger="0"></div>
            <p class="vision-label vision-label--mission" data-in="fade" data-step="1" data-delay=".55">${label(v.missionLabel)}</p>
            <ol class="vision-list">
                ${v.mission.map((statement, i) => `
                <li data-in="rise" data-step="1" data-delay=".55">
                    <span class="num">${ord(i + 1)}</span>
                    <p>${rich(statement)}</p>
                </li>`).join('')}
            </ol>
        </div>`;
    },

    setup(ctx) {
        ctx.statement = ctx.$('.vision-statement');
        ctx.quote = ctx.$('.vision-quote');
        ctx.rows = ctx.$$('.vision-row');
        ctx.movers = [ctx.$('.vision-label--vision'), ...ctx.$$('.vision-word')];
        ctx.small = false;
    },

    pose(ctx, step) {
        place(ctx, step);      // the arc's slot is read from the layout of this step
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

    /* The sentence arrives in its own way: line by line from behind a mask
       when it is large, as one quiet fade when it is small. */
    enter(ctx, { step, immediate, delay }) {
        place(ctx, step);
        ctx.departed = null;
        rest(ctx);
        tidy(ctx);
        if (!immediate && !ctx.reduced) {
            const at = delay + .07;
            if (step === 0) {
                ctx.quote.classList.add('is-masked');
                ctx.entrance = ctx.gsap.fromTo(ctx.rows, { yPercent: 110 }, { yPercent: 0, duration: .9, delay: at, ease: 'power4.out', stagger: .09, onComplete: () => rest(ctx) });
            } else {
                ctx.entrance = ctx.gsap.fromTo(ctx.rows, { opacity: 0 }, { opacity: 1, duration: .6, delay: at, ease: 'power2.out', onComplete: () => rest(ctx) });
            }
        }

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

    /* The statement has changed place (in pose, or here without WebGL):
       its words travel there. With reduced motion they are simply there. */
    onStep(ctx, { step, immediate }) {
        place(ctx, step);
        tidy(ctx);
        if (immediate || ctx.reduced) { ctx.departed = null; return; }
        fly(ctx);
    },

    /* A flight measured for the old size would land in the wrong place. */
    resize(ctx) {
        ctx.departed = null;
        rest(ctx);
    },

    leave(ctx) {
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
