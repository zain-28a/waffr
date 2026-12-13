/* =========================================================
   Scene 01 · The opening
   ---------------------------------------------------------
   One idea: this is WAFFR.
   The wallet arrives as an object: its stitching is sewn dash by
   dash, the card rises behind it, and the smile comes last. Around it
   the thread of 84 stitches (one per day of the phase this report
   covers) closes into the wallet's own rounded outline, quietly
   introducing the object that will carry the rest of the story.
   ========================================================= */
import { ringLayout } from '../stage/thread.js';
import { esc } from '../lib/util.js';

export default {
    id: 'opening',
    steps: 1,
    introDelay: 2.1,       // text follows the wallet on first load
    enterDelay: .7,

    render: (c) => `
        <div class="opening-stage stage-slot" data-slot>
            <img class="no-webgl-only opening-logo" src="assets/brand/waffr_logo.png" alt="" width="360" height="360">
        </div>
        <div class="opening-title">
            <h1 class="opening-name" data-in="lines" aria-label="WAFFR · وفّر">
                <span class="line"><span class="opening-latin">WAFFR</span></span>
                <span class="line"><span class="opening-arabic">${esc(c.brand.nameAr)}</span></span>
            </h1>
            <span class="bar" data-in="scale"></span>
            <p class="opening-slogan" data-in="rise">${esc(c.brand.slogan)}</p>
        </div>
        <p class="opening-meta" data-in="fade" data-delay=".35">
            <b>${esc(c.brand.report)}</b>
            <span>مرحلة التطوير · من <span class="num">6</span> أيلول إلى <span class="num">28</span> تشرين الثاني <span class="num">2026</span></span>
        </p>`,

    pose(ctx) {
        const slot = ctx.fit('[data-slot]');
        const size = Math.min(slot.h * .72, slot.w * .56);
        const view = ctx.stage.view();
        return {
            backdrop: { spotX: .5, spotY: .5 - slot.y / view.h, spotR: .42, spotA: .5, vignette: .6 },
            wallet: { x: slot.x, y: slot.y, s: size, show: 1, smile: 1, stitch: 1, card: 0, ry: -.12, rx: .04 },
            thread: {
                key: 'opening-halo',
                layout: ringLayout({ x: slot.x, y: slot.y, w: size * 1.36, h: size * 1.36 }, { radius: size * .34, tone: 'sage', alpha: .42, thick: size * .011, gap: .5 }),
                sew: { duration: 2.2, spread: .7, order: 'start' },
            },
        };
    },

    enter(ctx, { from, immediate }) {
        const stage = ctx.stage;
        if (!stage || immediate || ctx.reduced) return;
        const w = stage.wallet.state;
        const first = from < 0;
        // The wallet turns in from the side while its stitching is sewn; the smile arrives last.
        const target = { ...this.pose(ctx).wallet };
        ctx.gsap.killTweensOf(w);
        Object.assign(w, { ...target, show: first ? 0 : w.show, ry: first ? -1.5 : target.ry + .5, rx: .28, stitch: 0, smile: 0, card: -.35 });
        const tl = ctx.gsap.timeline({ delay: first ? .25 : .1 });
        tl.to(w, { show: 1, duration: 1.1, ease: 'power3.out' }, 0)
            .to(w, { ry: target.ry, rx: target.rx, duration: 2.1, ease: 'power3.out' }, 0)
            .to(w, { stitch: 1, duration: 1.5, ease: 'power1.inOut' }, .35)
            .to(w, { card: 0, duration: .9, ease: 'back.out(1.6)' }, 1.15)
            .to(w, { smile: 1, duration: .7, ease: 'back.out(2.2)' }, 1.75);
        stage.invalidate(4);
    },
};
