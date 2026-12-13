/* =========================================================
   Scene 06 · The application
   ---------------------------------------------------------
   One idea: the application is real, and these are its screens.

   The report's own screenshots (demo data) ride on six phones laid
   on an arc. The phone in focus faces the viewer so its interface is
   sharp and undistorted; its neighbours recede, turn and dim. Each
   step brings the next screen forward (the row runs right to left),
   and the last step answers with dark mode: three of the same
   screens wipe to their dark captures and line up side by side.

   Steps 0-5: the six main screens.  Step 6: dark mode.
   ========================================================= */
import { esc, kicker, pad2 } from '../lib/util.js';
import { icon } from '../icons.js';

const DARK_STEP = 6;
const DARK_TRIO = [1, 0, 4];           // reports, home, analysis: left to right, home in front

export default {
    id: 'app',
    steps: 7,
    enterDelay: .55,
    poseDuration: 1.5,

    render(c) {
        const s = c.app.screens;
        return `
        <div class="copy app-copy">
            <div class="app-kickers">
                <div data-until="5">${kicker(c.app.kicker)}</div>
                <div data-only="${DARK_STEP}">${kicker({ ar: c.app.dark.title, en: c.app.dark.en })}</div>
            </div>
            <div class="app-titles">
                ${s.map((x, i) => `
                <div class="app-title" data-only="${i}" data-in="none">
                    <p class="app-count num" data-in="fade"><b>${pad2(i + 1)}</b><i>/</i>${pad2(s.length)}</p>
                    <h2 class="h1" data-in="lines"><span class="line"><span>${esc(x.title)}</span></span></h2>
                    <p class="lead" data-in="rise">${esc(x.caption)}</p>
                </div>`).join('')}
                <div class="app-title" data-only="${DARK_STEP}" data-in="none">
                    <p class="app-count" data-in="fade">${icon('moon')}</p>
                    <h2 class="h1" data-in="lines"><span class="line"><span>${esc(c.app.dark.title)}</span></span></h2>
                    <p class="lead" data-in="rise">${esc(c.app.dark.caption)}</p>
                </div>
            </div>
            <ol class="app-list" data-in="fade" aria-label="الشاشات">
                ${s.map((x, i) => `<li><button type="button" data-go="${i}"><span class="num">${pad2(i + 1)}</span>${esc(x.title)}</button></li>`).join('')}
                <li><button type="button" data-go="${DARK_STEP}" class="app-list-dark">${icon('moon')}${esc(c.app.dark.title)}</button></li>
            </ol>
            <p class="tag tag--ghost app-note" data-in="fade">${esc(c.app.note)}</p>
        </div>
        <div class="stage-slot app-stage" data-slot>
            ${s.map((x, i) => `<img class="no-webgl-only app-shot" data-only="${i}" data-in="fade" src="${x.light}" alt="${esc(x.title)}" width="640" height="1385" loading="lazy">`).join('')}
            <img class="no-webgl-only app-shot" data-only="${DARK_STEP}" data-in="fade" src="${s[0].dark}" alt="${esc(c.app.dark.title)}" width="640" height="1385" loading="lazy">
        </div>`;
    },

    setup(ctx) {
        ctx.el.classList.add('layout-split');
        ctx.$('.app-list').addEventListener('click', (e) => {
            const b = e.target.closest('[data-go]');
            if (b) ctx.setStep(+b.dataset.go);
        });
        this.mark(ctx, 0);
    },

    mark(ctx, step) {
        ctx.$$('.app-list [data-go]').forEach((b) => b.setAttribute('aria-current', +b.dataset.go === step ? 'true' : 'false'));
    },

    enter(ctx, { step }) { this.mark(ctx, step); },
    onStep(ctx, { step }) { this.mark(ctx, step); },

    pose(ctx, step) {
        const slot = ctx.fit('[data-slot]');
        const screens = ctx.content.app.screens;
        const compact = ctx.compact;
        const view = ctx.stage.view();
        const height = Math.min(slot.h * (compact ? 1 : .94), slot.w * (compact ? 1.5 : 1.25));
        const spot = { spotX: .5 + slot.x / view.w, spotY: .5 - slot.y / view.h, spotR: compact ? .5 : .46, spotA: .6 };

        if (step === DARK_STEP) {
            // Three screens in dark mode, side by side; home in front.
            const gap = Math.min(height * .5, slot.w * .31);
            const phones = screens.map((sc, i) => {
                const place = DARK_TRIO.indexOf(i);
                if (place < 0) return { x: slot.x, y: slot.y - height * .2, z: -3, s: height * .6, show: 0, tex: sc.light };
                const side = place - 1;                       // -1 left, 0 centre, 1 right
                return {
                    x: slot.x + side * gap, y: slot.y, z: side === 0 ? .5 : -.45,
                    ry: -side * .3, s: height * (side === 0 ? .98 : .86), show: 1, dim: 0,
                    tex: sc.dark, wipe: 1,
                };
            });
            return { backdrop: { ...spot, spotA: .42, vignette: .7, ...ctx.quiet('.app-copy', .6) }, phones };
        }

        // The arc: focus in the middle, earlier screens to the right, later ones to the left.
        const spacing = Math.min(height * .4, slot.w * .27);
        const focusX = slot.x - (compact ? 0 : slot.w * .04);
        const phones = screens.map((sc, i) => {
            const d = i - step, a = Math.abs(d);
            const visible = d >= -1 && d <= 3;
            return {
                x: focusX - Math.sign(d) * (spacing * (a === 0 ? 0 : .78 + a * .5)),
                y: slot.y, z: -a * height * .2 + (a === 0 ? .3 : 0),
                ry: Math.max(-.9, Math.min(.9, d * .46)),
                s: height * (a === 0 ? 1 : Math.max(.62, .86 - a * .07)),
                show: visible ? 1 : 0,
                dim: a === 0 ? 0 : Math.min(.84, .5 + a * .12),
                tex: sc.light,
            };
        });
        return { backdrop: { ...spot, ...ctx.quiet('.app-copy', .6) }, phones };
    },
};
