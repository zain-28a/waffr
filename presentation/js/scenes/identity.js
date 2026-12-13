/* =========================================================
   Scene 08 · Visual identity
   ---------------------------------------------------------
   One idea: WAFFR looks calm and close to the user, and it stays
   itself while everything around it changes.

   The scene is a specimen sheet in four plates. One object never
   leaves the stage: the signature green balance card, framed by the
   thread's 84 stitches (the wallet stitching the identity is built
   on). Each step re-composes the sheet around that card, and each
   plate has one subject:

     0  colour      the card is the sample of the signature surface,
                    captioned with its three gradient stops; under it,
                    the palette as a colour chart
     1  modes       the only light moment of the deck: the page and the
                    stage turn light, two phones show the same home
                    screen in both modes, and the card behind them
                    bridges the two and does not change
     2  typography  Tajawal and Outfit as two large specimens; the card
                    carries the financial figure, as it does in the app
     3  materials   the solid card against one real liquid-glass pill,
                    the three corner radii, and the UX principles

   Every colour, name and sentence comes from content.identity (the two
   mode names from content.app).
   ========================================================= */
import { ringLayout } from '../stage/thread.js';
import { esc, kicker, lines, rich } from '../lib/util.js';
import { icon } from '../icons.js';
import { createLiquidGlass } from '../lib/liquid-glass.js';

const LIGHT_STEP = 1;
const FRAME_ALPHA = [.5, 0, .32, .32];   // per step: the stitched frame steps aside between the two phones
const SWAY = [1, .55, .3, .45];          // per step: how far the card may tilt (DOM lies on it on the last two)
const CARD_ASPECT = .6;          // the stage card's height / width
const CARD_RADIUS = .088;        // its corner radius, in card widths
const FRAME_MARGIN = .075;       // the stitched frame stands this far outside the card, in card widths
const PHONE_ASPECT = .479;       // a phone body's width / height
const PHONE_GAP = [.7, .44];     // the gap between the two phones, in phone widths: wide, compact (identity.css: --pair)
const PLATE_DELAY = .2;          // seconds a plate's content waits for the one before it to leave
const BAND = .255;               // the balance card's centre on a home screen, in phone heights above the middle

/* The card's idle sway: the pose it rests in on the current step, and how far
   the sway has eased in since it arrived there. */
let rest = null;
let swayGain = 0;

/* ---------- Markup helpers ---------- */

/* A reveal attribute. Plates replace each other in the same place, so a
   plate's content waits until the previous plate has cleared. */
const IN = (kind, extra = 0) => `data-in="${kind}" data-delay="${(PLATE_DELAY + extra).toFixed(2)}"`;

const swatch = (s) => `
    <li class="identity-swatch" style="--c:${esc(s.hex)}">
        <i></i><b class="en">${esc(s.name)}</b><span class="num">${esc(s.hex)}</span>
    </li>`;

const group = (name, items) => `
    <li class="identity-group identity-group--${name}" style="--n:${items.length}" ${IN('start')}>
        <ul>${items.map(swatch).join('')}</ul>
    </li>`;

const label = (l) => `<p class="identity-label"><b>${esc(l.ar)}</b>${l.en ? `<span class="en">${esc(l.en)}</span>` : ''}</p>`;

const modeName = (name, mode) => `<li>${icon(name)}<span>${esc(mode.title)}</span></li>`;

const gradient = (stops) => `linear-gradient(90deg, ${stops.map(esc).join(', ')})`;

/* Keeps a run of figures joined by "و" (30 و20 و14) on one line. */
const NUM = '<span class="num">[^<]*</span>';
const joined = (html) => html.replace(new RegExp(`${NUM}(?: و${NUM})+`, 'g'), '<span class="identity-nowrap">$&</span>');

/* ---------- Stage composition ---------- */

/* Where the card stands on each plate. */
function cardPose(ctx, step) {
    const slot = ctx.fit(`[data-slot="${step}"]`);
    if (step === 0) {
        // The stitched frame (card + 2 margins) and the card's turn must stay inside the slot.
        const s = Math.min(slot.w * (ctx.compact ? .6 : .78), slot.h * .76 / CARD_ASPECT);
        return { x: slot.x, y: slot.y, z: 0, s, rx: -.1, ry: .26, rz: -.025 };
    }
    if (step === LIGHT_STEP) {
        /* Behind both phones, on the line of their own balance cards, so it bridges
           the two screens without covering either. It stands off the picture plane,
           so it is placed and sized for what the viewer sees (the slot is off the camera's axis). */
        const { H, W, cx, cy } = modes(ctx, slot);
        const z = -H * .16, k = ctx.stage.view(z).h / ctx.stage.view().h;
        return { x: cx * k, y: (cy + H * BAND) * k, z, s: W * .94 * k, rx: -.04, ry: 0, rz: 0 };
    }
    // Plates 2 and 3 lay DOM over the card (the figure, the glass chip): it faces the viewer.
    return { x: slot.x, y: slot.y, z: 0, s: slot.w, rx: 0, ry: 0, rz: 0 };
}

/* The two phones of the light step: their height, width and centre. They share
   the slot with the row of mode names under them, so they stand in what is left
   above it (identity.css places the names with the same arithmetic). */
function modes(ctx, slot) {
    const el = ctx.$('[data-slot="1"]'), names = ctx.$('.identity-mode-names');
    const cap = el.clientHeight ? slot.h * names.offsetHeight / el.clientHeight : 0;
    const gap = PHONE_GAP[ctx.compact ? 1 : 0];
    const H = Math.min((slot.h - cap) * .98, slot.w * .98 / ((2 + gap) * PHONE_ASPECT));
    return { H, W: H * PHONE_ASPECT, gap, cx: slot.x, cy: slot.y + cap / 2 };
}

/* The thread as the card's stitched frame; it travels and turns with the card. */
function frame(card, alpha) {
    return {
        key: 'identity-frame',
        layout: ringLayout(
            { x: 0, y: 0, w: 1 + FRAME_MARGIN * 2, h: CARD_ASPECT + FRAME_MARGIN * 2 },
            { radius: CARD_RADIUS + FRAME_MARGIN, thick: .0072, tone: 'sage', gap: .5 },
        ),
        sew: { duration: 1.5, spread: .6, order: 'start' },
        ...card, alpha,
    };
}

export default {
    id: 'identity',
    steps: 4,

    render(c) {
        const id = c.identity;
        const [arabic, latin] = id.type;
        return `
        <header class="identity-head">${kicker(id.kicker)}</header>
        <div class="identity-plates">

            <article class="identity-plate identity-colour" data-only="0" data-in="none">
                <div class="identity-copy">
                    <h2 class="h1" ${IN('lines')}>${lines(id.headline)}</h2>
                    <p class="identity-lead" ${IN('rise')}>${rich(id.lead)}</p>
                </div>
                <div class="identity-surface">
                    <div class="identity-slot stage-slot" data-slot="0">
                        <div class="signature no-webgl-only identity-standin"></div>
                    </div>
                    <div class="identity-signature" ${IN('rise')}>
                        <p class="identity-caption">${esc(id.signature.ar)}</p>
                        <div class="identity-gradient" style="background:${gradient(id.signature.stops)}">
                            ${id.signature.stops.map((hex) => `<span class="num">${esc(hex)}</span>`).join('')}
                        </div>
                    </div>
                </div>
                <section class="identity-palette">
                    <div ${IN('fade')}>${label(id.colorsLabel)}</div>
                    <ul class="identity-chart">
                        ${group('light', id.light)}
                        ${group('dark', id.dark)}
                        ${group('semantic', id.semantic)}
                    </ul>
                </section>
            </article>

            <article class="identity-plate identity-modes" data-only="1" data-in="none">
                <div class="identity-copy">
                    <h3 class="h1" ${IN('lines')}>${lines(id.modes.title)}</h3>
                    <p class="identity-lead" ${IN('rise')}>${rich(id.modes.body)}</p>
                </div>
                <div class="identity-slot identity-pair stage-slot" data-slot="1">
                    <div class="no-webgl-only identity-standin-modes">
                        <img src="${esc(c.app.screens[0].light)}" alt="" width="640" height="1385" loading="lazy">
                        <span class="signature"></span>
                        <img src="${esc(c.app.screens[0].dark)}" alt="" width="640" height="1385" loading="lazy">
                    </div>
                    <ul class="identity-mode-names" ${IN('fade', .3)}>
                        ${modeName('sun', c.app.light)}
                        ${modeName('moon', c.app.dark)}
                    </ul>
                </div>
            </article>

            <article class="identity-plate identity-type" data-only="2" data-in="none">
                <h3 class="h1 identity-title" ${IN('lines')}>
                    <span class="line"><span>${esc(id.typeLabel.ar)}<span class="en">${esc(id.typeLabel.en)}</span></span></span>
                </h3>
                <div class="identity-specimens">
                    <figure class="identity-specimen">
                        <figcaption ${IN('fade')}><b>${esc(arabic.label)}</b><span class="en">${esc(arabic.family)}</span></figcaption>
                        <p class="identity-sample identity-sample--arabic" ${IN('rise')}>${esc(arabic.sample)}</p>
                        <p class="identity-note" ${IN('rise')}>${rich(arabic.note)}</p>
                    </figure>
                    <figure class="identity-specimen">
                        <figcaption ${IN('fade')}><b>${esc(latin.label)}</b><span class="en">${esc(latin.family)}</span></figcaption>
                        <div class="identity-sample identity-balance" data-slot="2">
                            <div class="signature no-webgl-only identity-standin-fill"></div>
                            <span class="num" ${IN('fade', .35)}>${esc(latin.sample)}</span>
                        </div>
                        <p class="identity-note" ${IN('rise')}>${rich(latin.note)}</p>
                    </figure>
                </div>
            </article>

            <article class="identity-plate identity-materials" data-only="3" data-in="none">
                <div class="identity-copy">
                    <h3 class="h1" ${IN('lines')}>${lines(id.materials.title)}</h3>
                    <p class="identity-lead" ${IN('rise')}>${joined(rich(id.materials.body))}</p>
                </div>
                <div class="identity-samples">
                    <div class="identity-solid" data-slot="3">
                        <div class="signature no-webgl-only identity-standin-fill"></div>
                        <div class="identity-chip" ${IN('fade', .45)} aria-hidden="true">
                            <div class="identity-glass"></div>
                        </div>
                    </div>
                    <div class="identity-radii" ${IN('rise')} role="img" aria-label="${id.materials.radii.join(' / ')}">
                        ${id.materials.radii.reduceRight((inner, r) => `<div class="identity-radius" style="--r:${r}"><span class="num">${r}</span>${inner}</div>`, '')}
                    </div>
                </div>
                <section class="identity-ux">
                    <div ${IN('fade')}>${label(id.uxLabel)}</div>
                    <ol>${id.ux.map((text, i) => `<li ${IN('rise')}><span class="num">${i + 1}</span><span>${rich(text)}</span></li>`).join('')}</ol>
                </section>
            </article>
        </div>`;
    },

    setup(ctx) {
        // The one glass surface of the scene: a small floating pill, the material of the app's bars.
        const chip = ctx.$('.identity-glass');
        if (chip) createLiquidGlass(chip, { preset: 'liquid', tint: '28 30 29', opacity: .3, blur: 2.4, refraction: 32, thickness: 16, specular: .5, saturation: 1.4, chroma: .05, lift: false });
    },

    theme: (ctx, step) => (step === LIGHT_STEP ? 'light' : 'dark'),

    pose(ctx, step) {
        const view = ctx.stage.view();
        const light = step === LIGHT_STEP;
        const card = cardPose(ctx, step);
        const pose = {
            backdrop: {
                theme: light ? 1 : 0,
                spotX: .5 + card.x / view.w, spotY: .5 - card.y / view.h,
                spotR: .42, spotA: light ? 0 : step === 0 ? .5 : .34,   // no green pool on the light page
                vignette: .55,
                ...(ctx.compact ? {} : ctx.quiet(`[data-only="${step}"] .identity-copy`, .6)),
            },
            cards: [{ ...card, show: 1 }],
            thread: frame(card, FRAME_ALPHA[step]),
            cam: { parallax: step === 0 ? 1 : .5 },
        };
        if (light) {
            const { H, W, gap, cx, cy } = modes(ctx, ctx.fit('[data-slot="1"]'));
            const dx = W * (1 + gap) / 2;
            const [home] = ctx.content.app.screens;
            pose.phones = [
                { x: cx + dx, y: cy, z: 0, s: H, ry: -.2, show: 1, tex: home.light },
                { x: cx - dx, y: cy, z: 0, s: H, ry: .2, show: 1, tex: home.dark },
            ];
        }
        return pose;
    },

    enter(ctx, { step }) { this.settle(ctx, step); },
    onStep(ctx, { step }) { this.settle(ctx, step); },
    resize(ctx) { this.settle(ctx, ctx.director.step); },

    /* Remember where the card rests on this step; the sway restarts from still. */
    settle(ctx, step) {
        rest = ctx.stage ? cardPose(ctx, step) : null;
        swayGain = 0;
    },

    /* The card tilts gently around its pose once it has arrived, and its
       stitched frame turns with it. */
    tick(ctx, time, dt) {
        const stage = ctx.stage;
        if (!stage || ctx.reduced || !rest) return;
        const card = stage.cards[0].state, ring = stage.thread.state;
        if (ctx.gsap.isTweening(card)) { swayGain = 0; return; }
        swayGain = Math.min(1, swayGain + dt / 1.8);
        const k = swayGain * swayGain * (3 - 2 * swayGain) * SWAY[ctx.director.step];
        card.ry = ring.ry = rest.ry + Math.sin(time * .55) * .075 * k;
        card.rx = ring.rx = rest.rx + Math.cos(time * .41) * .04 * k;
    },
};
