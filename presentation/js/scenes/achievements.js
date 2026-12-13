/* =========================================================
   Scene 04 · The achievements
   ---------------------------------------------------------
   One idea: the development phase ended with three things that exist.

   So the stage shows them as three real objects, standing in reading
   order (01 on the right) on a diagonal that runs back into depth:

     01  the product     a phone running the genuine home screen
     02  the campaign    a genuine campaign post from the repository
     03  the study       a document: the signature card in portrait

   Step 0 lights all three equally. Steps 1 to 3 bring one forward and
   turn it to the viewer while the other two step back and dim; the
   copy then gives that achievement's title, date and paragraph.

   The thread is the study's text: its 84 stitches are sewn onto the
   document as four paragraphs, one per assessed facet (the facets
   themselves are named in the copy, as real text). They are filled,
   like everything here: all three achievements are delivered.

   Each object carries a small numeral pin (a real button) that follows
   it on screen, so objects and text are tied together and any
   achievement can be opened directly.
   ========================================================= */
import { esc, lines, rich, kicker, clamp } from '../lib/util.js';
import { icon } from '../icons.js';

const SCREEN = 'assets/screens/dark-home.jpg';
const POST = { src: 'assets/campaign/post-2-3.jpg', width: 720, height: 1149 };

/* Width / height of each object as seen from the front. */
const PHONE_RATIO = .479;
const POST_ASPECT = POST.height / POST.width;     // card aspect = height / width
const DOC_ASPECT = 1.35;
const RATIOS = [PHONE_RATIO, 1 / POST_ASPECT, 1 / DOC_ASPECT];

/* The proportion the stage builds its cards with; they are handed back in it. */
const CARD_DEFAULT_ASPECT = .6;

/* Height in CSS pixels kept free above the objects for their numeral pins. */
const PIN_ROOM = 40;

/* Apparent heights, as a share of the composition's height. */
const HEIGHT = {
    overview: [.62, .45, .37],
    focus: [.86, .78, .69],
    back: [.44, .35, .29],
};

/* The study's text: four paragraphs of three stitched lines (8 + 8 + 5
   stitches, the last line short like the end of a paragraph), written
   right to left in the card's own units (1 wide, DOC_ASPECT tall). */
const PARAGRAPH = [8, 8, 5];
const LINE_WIDTH = .66, LINE_PITCH = .066, PARAGRAPH_PITCH = .25;
function documentLines(i, n) {
    const perParagraph = n / 4;
    const paragraph = Math.floor(i / perParagraph);
    let line = 0, col = i % perParagraph;
    while (col >= PARAGRAPH[line]) col -= PARAGRAPH[line++];
    const step = LINE_WIDTH / PARAGRAPH[0];
    const top = (3 * PARAGRAPH_PITCH + 2 * LINE_PITCH) / 2;
    return {
        x: LINE_WIDTH / 2 - (col + .5) * step,
        y: top - paragraph * PARAGRAPH_PITCH - line * LINE_PITCH,
        z: .014, len: step * .7, thick: .017,
        tone: line === 0 ? 'white' : 'mint', alpha: line === 0 ? .78 : .5,
    };
}

/* Where the three objects stand on a step: apparent centre and height in
   composition units (height 1, origin at the centre), plus depth, turn and
   dimming. The row always keeps its reading order (01 rightmost) and is
   centred as a whole; `room` is the width it may take. */
function arrange(step, room) {
    const focus = step - 1;
    const overview = focus < 0;
    // The overview never hides one object behind another: a narrow stage gets a smaller row.
    const natural = RATIOS.reduce((sum, ratio, i) => sum + HEIGHT.overview[i] * ratio, 0);
    const shrink = overview ? Math.min(1, room / (natural + .03)) : 1;
    const items = RATIOS.map((ratio, i) => {
        const away = Math.abs(i - focus);
        const h = (overview ? HEIGHT.overview[i] : away ? HEIGHT.back[i] : HEIGHT.focus[i]) * shrink;
        if (overview) return { h, w: h * ratio, y: -.06 + i * .085, z: .9 - i * .9, ry: .34, rx: .03, dim: 0 };
        if (!away) return { h, w: h * ratio, y: -.03, z: 1.2, ry: .12, rx: .02, dim: 0 };
        return { h, w: h * ratio, y: .02 + away * .07, z: -1.2 * away, ry: i > focus ? .58 : -.58, rx: .03, dim: .62 };
    });
    const total = items.reduce((sum, item) => sum + item.w, 0);
    // With one in focus, the other two tuck a little behind it when the row is wider than its room.
    const gap = clamp((room - total) / 2, overview ? .01 : -.1, overview ? .07 : .04);
    let edge = (total + gap * 2) / 2;
    for (const item of items) { item.x = edge - item.w / 2; edge -= item.w + gap; }
    return items;
}

const numeral = (item) => `<span class="num">${esc(item.n)}</span>`;

/* rich() isolates Latin runs; keep a bracketed one such as "(MVP)" whole so
   both brackets sit on the same side of the isolate. */
const title = (text) => rich(text).replace(/\((<span class="en">)([^<]*)\)<\/span>/g, '$1($2)</span>');

const entry = (item, i) => `
    <li data-in="rise">
        <button type="button" class="achievements-entry" data-goto="${i + 1}">
            <span class="achievements-entry-n num">${esc(item.n)}</span>
            <span class="achievements-entry-label">${rich(item.short)}</span>
            ${icon('arrow-left')}
        </button>
    </li>`;

const detail = (item, i) => `
    <article class="achievements-panel" data-only="${i + 1}" data-in="none" data-stagger="0">
        <p class="achievements-head" data-in="rise">
            <span class="achievements-n num">${esc(item.n)}</span>
            <span class="tag achievements-when">${icon('calendar-check')}<span>${esc(item.whenLabel)}</span><b>${rich(item.when)}</b></span>
        </p>
        <h3 class="h2 achievements-title" data-in="rise">${title(item.title)}</h3>
        <p class="body achievements-body" data-in="rise">${rich(item.body)}</p>
        ${item.facets ? `<ul class="achievements-facets" data-in="rise">${item.facets.map((facet) => `<li class="tag">${icon('check')}${esc(facet)}</li>`).join('')}</ul>` : ''}
    </article>`;

/* Without WebGL: the same three things as flat pictures. */
const standIns = (items) => `
    <button type="button" class="no-webgl-only achievements-standin achievements-standin--product" data-goto="1" aria-label="${esc(items[0].short)}">
        ${numeral(items[0])}<img src="${SCREEN}" alt="" width="640" height="1385">
    </button>
    <button type="button" class="no-webgl-only achievements-standin achievements-standin--campaign" data-goto="2" aria-label="${esc(items[1].short)}">
        ${numeral(items[1])}<img src="${POST.src}" alt="" width="${POST.width}" height="${POST.height}">
    </button>
    <button type="button" class="no-webgl-only achievements-standin achievements-standin--study" data-goto="3" aria-label="${esc(items[2].short)}">
        ${numeral(items[2])}<span class="signature achievements-document"><i></i><i></i><i></i><i></i></span>
    </button>`;

/* The three actors, in achievement order. */
const cast = (stage) => [stage.phones[0], stage.cards[0], stage.cards[1]];

/* Items whose exit was cut short by a new reveal can be left a few pixels
   off by the shared reveals: put them back after every change. */
const settle = (ctx) => ctx.gsap.set(ctx.$$('[data-in="fade"], [data-in="lines"]'), { clearProps: 'transform' });

export default {
    id: 'achievements',
    steps: 4,
    enterDelay: .75,

    render: (c) => {
        const a = c.achievements;
        return `
        <div class="copy achievements-copy">
            ${kicker(a.kicker)}
            <div class="achievements-panels">
                <div class="achievements-panel" data-only="0" data-in="none" data-stagger="0">
                    <h2 class="h1" data-in="lines">${lines(a.headline)}</h2>
                    <p class="lead achievements-lead" data-in="rise">${rich(a.lead)}</p>
                    <ol class="achievements-list">${a.items.map(entry).join('')}</ol>
                </div>
                ${a.items.map(detail).join('')}
            </div>
        </div>
        <div class="stage-slot achievements-stage" data-slot>${standIns(a.items)}</div>
        <div class="achievements-pins">
            ${a.items.map((item, i) => `
            <span class="achievements-pin-anchor">
                <button type="button" class="achievements-pin num" data-goto="${i + 1}" data-in="pop" data-delay="${(.5 + i * .12).toFixed(2)}" data-stagger="0" aria-label="${esc(item.n)} ${esc(item.short)}">${esc(item.n)}</button>
            </span>`).join('')}
        </div>`;
    },

    setup(ctx) {
        ctx.el.classList.add('layout-split');
        ctx.anchors = ctx.$$('.achievements-pin-anchor');
        // Have both pictures ready before the objects first turn up.
        [SCREEN, POST.src].forEach((src) => ctx.stage?.texture(src).catch(() => {}));
        // A numeral opens its achievement; the open one's numeral returns to the overview.
        ctx.el.addEventListener('click', (e) => {
            const target = e.target.closest('[data-goto]');
            if (!target) return;
            const step = +target.dataset.goto;
            ctx.setStep(step === +ctx.el.dataset.at ? 0 : step);
            if (e.detail) target.blur();   // a pointer click leaves no focus ring behind
        });
    },

    pose(ctx, step) {
        const stage = ctx.stage;
        const slot = ctx.fit('[data-slot]');
        const view = stage.view();
        // The composition: a frame of comfortable proportions centred in the slot,
        // below a strip kept free for the numeral pins.
        const pinRoom = PIN_ROOM * view.h / stage.size.h;
        const frame = { x: slot.x, y: slot.y - pinRoom / 2, w: slot.w, h: slot.h - pinRoom };
        const aspect = clamp(frame.w / frame.h, .8, 1.3);
        const unit = Math.min(frame.h, frame.w / aspect);
        const items = arrange(step, aspect);

        const place = (item, i) => {
            const k = stage.view(item.z).h / view.h;      // keeps the apparent size and place at any depth
            const apparent = i === 0 ? item.h : item.w;   // a phone is sized by height, a card by width
            return {
                x: (frame.x + item.x * unit) * k, y: (frame.y + item.y * unit) * k, z: item.z,
                s: apparent * unit * k, rx: item.rx, ry: item.ry, show: 1, dim: item.dim,
            };
        };
        const [product, campaign, study] = items.map(place);

        const lit = step ? items[step - 1] : { x: 0, y: 0 };
        return {
            backdrop: {
                spotX: .5 + (frame.x + lit.x * unit) / view.w, spotY: .5 - (frame.y + lit.y * unit) / view.h,
                spotR: step ? .36 : .46, spotA: step ? .5 : .4, vignette: .58,
                ...ctx.quiet('.achievements-copy', .62),
            },
            phones: [{ ...product, tex: SCREEN }],
            cards: [
                { ...campaign, tex: POST.src, aspect: POST_ASPECT, face: 1, stitch: 0 },
                { ...study, aspect: DOC_ASPECT, face: 0, stitch: 1 },
            ],
            thread: {
                key: 'achievements-document', layout: documentLines,
                sew: { duration: 1.5, spread: .6, order: 'start' },
                x: study.x, y: study.y, z: study.z, rx: study.rx, ry: study.ry, s: study.s,
                alpha: 1 - study.dim * .8,
            },
        };
    },

    /* The three arrive one after another, in their order. */
    enter(ctx, { step, immediate }) {
        settle(ctx);
        ctx.handBack?.kill();
        const stage = ctx.stage;
        if (!stage || immediate || ctx.reduced) return;
        const actors = cast(stage);
        if (actors.some((actor) => actor.state.show > .05)) return;   // already on stage: the pose tween carries them
        const pose = this.pose(ctx, step);
        const targets = [pose.phones[0], pose.cards[0], pose.cards[1]];
        actors.forEach((actor, i) => {
            const { tex, aspect, ...to } = targets[i];
            ctx.gsap.killTweensOf(actor.state);
            Object.assign(actor.state, { ...actor.rest, ...to, show: 0, y: to.y - to.s * .16, ry: to.ry + .8 });
            ctx.gsap.to(actor.state, { show: 1, y: to.y, ry: to.ry, duration: 1.15, delay: .12 + i * .17, ease: 'power3.out' });
        });
        stage.invalidate(3);
    },

    onStep: settle,

    /* Both cards were reshaped for this scene: once they are off stage, give them
       back in the default proportion, so a later scene finds them as built. */
    leave(ctx) {
        const stage = ctx.stage;
        if (!stage) return;
        ctx.handBack?.kill();
        ctx.handBack = ctx.gsap.delayedCall(ctx.reduced ? .1 : 1.8, () => {
            [stage.cards[0], stage.cards[1]].forEach((card) => { if (card.state.show < .01) card.setAspect(CARD_DEFAULT_ASPECT); });
        });
    },

    /* Each numeral pin rides just above its object. */
    tick(ctx) {
        const stage = ctx.stage;
        cast(stage).forEach((actor, i) => {
            const s = actor.state;
            const height = i === 0 ? s.s : s.s * actor.aspect;
            const p = stage.toScreen(s.x, s.y + height / 2 * clamp(s.show), s.z);
            ctx.anchors[i].style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        });
    },
};
