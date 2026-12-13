/* =========================================================
   Scene 13 · The closing
   ---------------------------------------------------------
   One idea: every lira counts. The answer to the opening.

   The opening showed the wallet inside a faint, open outline of the
   84 stitches and put the name first. Here the picture is complete:
   the wallet settles, its smile springs to its widest, and the thread
   is sewn around it dash after dash until it closes as one full ring,
   every one of the 84 days filled, in the fullest light of the deck. The slogan now leads
   and the name signs it.

   Below, a quiet credits row: the partners, the author, the rights
   line, and the way back to the first scene.
   ========================================================= */
import { ringLayout } from '../stage/thread.js';
import { esc } from '../lib/util.js';
import { icon } from '../icons.js';

const RING_DELAY = .8;                                                              // the wallet arrives first
const RING_SEW = { duration: 2.5, spread: .8, order: 'start', ease: 'back.out(1.6)' };   // the last stitch lands after the smile

export default {
    id: 'closing',
    steps: 1,
    enterDelay: 1.5,       // the slogan follows the wallet and its smile
    poseDuration: 1.5,

    render: (c) => `
        <div class="closing-stage stage-slot" data-slot>
            <div class="no-webgl-only closing-standin"><div class="closing-standin-ring"><img src="assets/brand/waffr_logo.png" alt="" width="360" height="360"></div></div>
        </div>
        <div class="closing-title">
            <h2 class="display closing-slogan" data-in="lines"><span class="line"><span>${esc(c.brand.slogan)}</span></span></h2>
            <p class="closing-names" data-in="rise" aria-label="${esc(c.brand.name)} · ${esc(c.brand.nameAr)}">
                <span class="closing-latin">${esc(c.brand.name)}</span><i aria-hidden="true"></i><span class="closing-arabic">${esc(c.brand.nameAr)}</span>
            </p>
        </div>
        <footer class="closing-credits" data-in="fade">
            <img class="closing-partners" data-in="fade" src="${esc(c.team.partnersStrip)}" alt="Guide+ · Youth Guide دليل الشباب" width="900" height="247" decoding="async">
            <button class="btn btn--quiet closing-restart" type="button" data-in="fade">${icon('rotate-ccw')}<span>العودة إلى البداية</span></button>
            <p class="closing-legal" data-in="fade">
                <span class="en closing-credit">${esc(c.team.credit)}</span>
                <span class="en closing-rights">${esc(c.brand.rights)}</span>
            </p>
        </footer>`,

    setup(ctx) {
        ctx.$('.closing-restart').addEventListener('click', () => ctx.director.go(0, 0));
    },

    pose(ctx) {
        const slot = ctx.fit('[data-slot]');
        const view = ctx.stage.view();
        /* The ring takes the slot; the wallet sits inside it with room to breathe. */
        const ring = Math.min(slot.h * .96, slot.w * .86);
        const size = ring * .7;
        return {
            backdrop: { spotX: .5 + slot.x / view.w, spotY: .5 - slot.y / view.h, spotR: .56, spotA: .9, intensity: 1.45, vignette: .5 },
            wallet: { x: slot.x, y: slot.y, s: size, show: 1, smile: 1.1, stitch: 1, card: 0, ry: -.08, rx: .03 },
            thread: {
                key: 'closing-ring',
                layout: ringLayout({ x: slot.x, y: slot.y, w: ring, h: ring }, { radius: ring * .26, tone: 'mint', alpha: 1, thick: ring * .0145, gap: .36 }),
                sew: RING_SEW,
            },
        };
    },

    enter(ctx, { immediate }) {
        const stage = ctx.stage;
        if (!stage || ctx.reduced) return;

        /* Once the ring is whole, a soft light keeps travelling round it. */
        const whole = stage.time + (immediate ? 0 : RING_DELAY + RING_SEW.duration);
        stage.thread.animate = (i, stitch, time, n) => {
            if (time < whole) return;
            const head = (time - whole) * .11 % 1 * n;
            const away = Math.min(Math.abs(i - head), n - Math.abs(i - head));
            const k = Math.max(0, 1 - away / 7) * Math.min(1, (time - whole) / 1.2);
            if (!k) return;
            stitch.r += (1 - stitch.r) * k * .7; stitch.g += (1 - stitch.g) * k * .7; stitch.b += (1 - stitch.b) * k * .7;
            stitch.thick *= 1 + k * .22;
        };
        if (immediate) return;

        /* The wallet turns in and settles; then the smile springs to its widest. */
        const w = stage.wallet.state;
        const target = this.pose(ctx).wallet;
        ctx.gsap.killTweensOf(w);
        Object.assign(w, { ...target, show: w.show, ry: target.ry + .95, rx: .24, smile: .7 });
        ctx.gsap.timeline({ delay: .1 })
            .to(w, { show: 1, duration: 1, ease: 'power3.out' }, 0)
            .to(w, { ry: target.ry, rx: target.rx, duration: 1.6, ease: 'power3.out' }, 0)
            .to(w, { smile: target.smile, duration: .8, ease: 'back.out(3)' }, 1.3);

        /* The ring is sewn in place, dash after dash, and closes last. Whatever
           the thread was before is first put away along the ring's own path. */
        const { layout } = this.pose(ctx).thread;
        stage.thread.sew((i, n) => ({ ...layout(i, n), alpha: 0, len: 0 }), { duration: .45, spread: 0, ease: 'power2.out' });
        ctx.sewing = ctx.gsap.delayedCall(RING_DELAY, () => stage.thread.sew(this.pose(ctx).thread.layout, RING_SEW));
    },

    leave(ctx) {
        ctx.sewing?.kill();
        if (ctx.stage) ctx.stage.thread.animate = null;
    },
};
