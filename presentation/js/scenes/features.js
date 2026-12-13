/* =========================================================
   Scene 07 · Features
   ---------------------------------------------------------
   One idea: what WAFFR offers today, and that almost all of it works
   with no connection.

   The report lists twenty features in five categories; four categories
   carry the tag "دون إنترنت" and one "أونلاين". The scene is an
   explorable system instead of a wall of cards: one step per category
   (the report's order), each showing that category's features in full.

   The diagram on the stage says the rest without a sentence. Twenty of
   the thread's stitches stand for the twenty features, one each:

     inside the device outline   the four offline categories, beside
                                 the phone that runs them
     outside it, in teal         the connected features, reached over a
                                 thin dashed link that crosses the outline

   Every stitch is filled (all twenty are delivered). The category in
   focus is brighter and longer; on the last step the link wakes up and
   a pulse travels along it. Pointing at a feature (or selecting it)
   lights its own stitch, so the list is the diagram's legend.

   Layout lives in CSS: the stitches are placed on invisible DOM slots,
   which double as the diagram itself when WebGL is unavailable.

   Steps 0-4: the five categories.
   ========================================================= */
import { esc, kicker, lines, rich } from '../lib/util.js';
import { icon } from '../icons.js';

/* The report's screenshot that best shows each category. */
const SCREENS = {
    money: 'assets/screens/light-home.jpg',
    planning: 'assets/screens/light-savings.jpg',
    insight: 'assets/screens/light-reports.jpg',
    engagement: 'assets/screens/light-profile.jpg',
    connected: 'assets/screens/dark-home.jpg',
};

/* One Lucide outline icon per feature, in the order of content.features. */
const ICONS = {
    money: ['wallet', 'receipt-text', 'wand-sparkles', 'pencil', 'coins', 'shopping-cart'],
    planning: ['repeat', 'piggy-bank'],
    insight: ['chart-no-axes-column', 'sparkles', 'bell-ring', 'file-down'],
    engagement: ['flame', 'layout-dashboard', 'life-buoy', 'fingerprint'],
    connected: ['user-round-check', 'refresh-cw', 'newspaper', 'map-pin'],
};

const LINK = 5;                         // stitches that draw the link to the network
const REST = .62;                       // length of a stitch out of focus, relative to one in focus
const WHITE = [0xF3 / 255, 0xF5 / 255, 0xF4 / 255];

/* The categories with a running index for every feature (its stitch). */
function model(features) {
    let k = 0;
    return features.groups.map((group, index) => ({
        ...group,
        index,
        online: group.mode === 'online',
        items: group.items.map((item, i) => ({ ...item, k: k++, icon: ICONS[group.key]?.[i] || 'circle' })),
    }));
}

const stepsOf = (groups) => groups.map((g) => g.index).join(',');

const tab = (g) => `
    <button type="button" role="tab" class="features-tab${g.online ? ' features-tab--online' : ''}" id="features-tab-${g.index}" aria-controls="features-panel-${g.index}" aria-selected="false" data-go="${g.index}">
        <span class="features-tab-title">${g.online ? icon('cloud') : ''}${esc(g.title)}</span>
        <span class="features-tab-en en">${esc(g.en)}</span>
    </button>`;

const feature = (item) => `
    <li class="features-item" data-feature="${item.k}">
        <button type="button" class="features-head" aria-pressed="false" data-in="rise">${icon(item.icon)}<span>${rich(item.title)}</span></button>
        <p class="features-body" data-in="rise" data-stagger="0"><span>${rich(item.body)}</span></p>
    </li>`;

const panel = (g) => `
    <ul class="features-list${g.online ? ' features-list--online' : ''}" role="tabpanel" id="features-panel-${g.index}" aria-labelledby="features-tab-${g.index}"
        data-only="${g.index}" data-in="none" data-stagger="0" data-n="${g.items.length}" style="--features-rows: ${Math.ceil(g.items.length / 2)}">
        ${g.items.map(feature).join('')}
    </ul>`;

/* A category in the diagram: one slot per feature, and a way to jump to it. */
const cluster = (g) => `
    <button type="button" class="features-cluster${g.online ? ' features-cluster--online' : ''}" data-go="${g.index}" aria-label="${esc(g.title)}">
        ${g.items.map((item) => `<i class="features-stitch" data-stitch="${item.k}"></i>`).join('')}
    </button>`;

export default {
    id: 'features',
    steps: 5,                           // one per category
    enterDelay: .55,
    poseDuration: 1.4,

    render(c) {
        const f = c.features;
        const groups = this.groups = model(f);
        const offline = groups.filter((g) => !g.online), online = groups.filter((g) => g.online);
        return `
        <div class="copy features-copy">
            ${kicker(f.kicker)}
            <h2 class="h1 features-headline" data-in="lines">${lines(f.headline)}</h2>
            <div class="features-tabs" role="tablist" aria-label="${esc(f.kicker.ar)}" data-in="fade">
                ${groups.map(tab).join('')}
            </div>
            <div class="features-mode">
                <p class="features-mode-tags">
                    <span class="tag" data-only="${stepsOf(offline)}" data-in="fade">${icon('wifi-off')}${esc(f.tags.offline)}</span>
                    <span class="tag features-tag-online" data-only="${stepsOf(online)}" data-in="fade">${icon('wifi')}${esc(f.tags.online)}</span>
                </p>
                <p class="features-mode-en">
                    ${groups.map((g) => `<span class="en" data-only="${g.index}" data-in="fade">${esc(g.en)}</span>`).join('')}
                </p>
                <hr class="stitch-rule" data-in="fade">
            </div>
            <div class="features-panels">
                ${groups.map(panel).join('')}
            </div>
        </div>
        <div class="stage-slot features-stage">
            <div class="features-diagram" data-in="fade" data-delay="-.7" data-stagger="0">
                <div class="features-device">
                    <div class="features-rail">
                        <p class="features-zone features-zone--offline">${icon('smartphone')}<span>${esc(f.tags.offline)}</span></p>
                        <div class="features-clusters">${offline.map(cluster).join('')}</div>
                    </div>
                    <div class="features-phone" data-phone>
                        ${groups.map((g) => `<img class="no-webgl-only features-shot" data-only="${g.index}" data-in="fade" src="${SCREENS[g.key] || SCREENS.money}" alt="" width="640" height="1385" loading="lazy">`).join('')}
                    </div>
                </div>
                <span class="features-link" data-link aria-hidden="true"></span>
                <div class="features-net">
                    <div class="features-clusters" data-net>${online.map(cluster).join('')}</div>
                    <p class="features-zone features-zone--online">${icon('cloud')}<span>${esc(f.tags.online)}</span></p>
                </div>
            </div>
        </div>`;
    },

    setup(ctx) {
        ctx.el.classList.add('layout-split');
        this.total = this.groups.reduce((n, g) => n + g.items.length, 0);
        this.groupOf = this.groups.flatMap((g) => g.items.map(() => g));
        this.slots = ctx.$$('.features-stitch').sort((a, b) => a.dataset.stitch - b.dataset.stitch);
        this.items = ctx.$$('.features-item');
        /* What moves outside the poses: the pointed-at and the selected feature,
           and how awake the link is. `glow` and `flow` follow them every frame. */
        this.live = { online: false, hover: -1, selected: -1, flow: 0, glow: new Float32Array(this.total) };

        ctx.el.addEventListener('click', (e) => {
            const go = e.target.closest('[data-go]');
            if (go) { ctx.setStep(+go.dataset.go); return; }
            const item = e.target.closest('.features-head')?.closest('[data-feature]');
            if (!item) return;
            const k = +item.dataset.feature;
            // On a phone one feature is always open; on wide screens a second press clears the mark.
            this.select(ctx, k === this.live.selected && !ctx.compact ? -1 : k);
        });
        /* Pointing at a feature (or reaching it with the keyboard) lights its stitch. */
        const panels = ctx.$('.features-panels');
        const point = (target) => {
            const item = target?.closest('[data-feature]');
            this.live.hover = item ? +item.dataset.feature : -1;
        };
        panels.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') point(e.target); });
        panels.addEventListener('pointerleave', () => point(null));
        panels.addEventListener('focusin', (e) => point(e.target));
        panels.addEventListener('focusout', () => point(null));
        this.mark(ctx, 0);
    },

    /* The DOM state of a step: the current tab and cluster, the online look,
       and the feature that starts selected (the first one where only one body
       shows at a time, none where every body is visible). */
    mark(ctx, step) {
        const group = this.groups[step];
        this.live.online = group.online;
        this.live.hover = -1;
        ctx.el.classList.toggle('is-online', group.online);
        ctx.$$('.features-tab').forEach((t) => t.setAttribute('aria-selected', +t.dataset.go === step ? 'true' : 'false'));
        ctx.$$('.features-cluster').forEach((b) => b.setAttribute('aria-current', +b.dataset.go === step ? 'true' : 'false'));
        this.select(ctx, ctx.compact ? group.items[0].k : -1);
    },

    select(ctx, k) {
        this.live.selected = k;
        this.items.forEach((item) => {
            const on = +item.dataset.feature === k;
            item.classList.toggle('is-open', on);
            item.querySelector('.features-head').setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        ctx.stage?.invalidate(.6);
    },

    enter(ctx, { step }) {
        this.mark(ctx, step);
        if (ctx.stage) ctx.stage.thread.animate = (i, stitch, time) => this.shimmer(i, stitch, time);
    },

    onStep(ctx, { step }) { this.mark(ctx, step); },

    leave(ctx) {
        this.live.hover = -1;
        if (ctx.stage) ctx.stage.thread.animate = null;
    },

    resize(ctx) { this.mark(ctx, ctx.director.step); },

    pose(ctx, step) {
        const { groups, groupOf, total } = this;
        const active = groups[step];
        const compact = ctx.compact;
        const view = ctx.stage.view();
        const diagram = ctx.fit('.features-diagram');
        const phone = ctx.fit('[data-phone]');
        const link = ctx.fit('[data-link]');
        const net = ctx.fit('[data-net]');
        const slots = this.slots.map((el) => ctx.fit(el));

        /* The link runs from the device to the network along its longer side. */
        const vertical = link.h >= link.w;
        const span = vertical ? link.h : link.w, pitch = span / LINK;

        const layout = (i) => {
            if (i < total) {
                const r = slots[i], g = groupOf[i], on = g === active;
                const len = r.w * (on ? 1 : REST);
                return {
                    x: r.x + (r.w - len) / 2, y: r.y, rot: 0, len, thick: r.h * (on ? 1 : .8),   // kept flush at the right end
                    tone: g.online ? 'teal' : on ? 'mint' : 'sage',
                    alpha: on ? 1 : g.online ? .5 : active.online ? .26 : .36,
                    hollow: 0,
                };
            }
            if (i < total + LINK) {
                const along = (i - total + .5) * pitch - span / 2;
                return {
                    x: vertical ? link.x : link.x - along, y: vertical ? link.y - along : link.y,
                    rot: vertical ? Math.PI / 2 : 0, len: pitch * .64, thick: Math.min(pitch * .28, slots[0].h * .42),
                    tone: 'teal', alpha: active.online ? .78 : .3, hollow: 0,
                };
            }
            return { x: link.x, y: link.y, len: pitch * .5, thick: pitch * .2, tone: 'teal', alpha: 0 };   // the rest of the thread waits, unseen
        };

        const focusY = active.online ? diagram.y + (net.y - diagram.y) * .7 : diagram.y;
        return {
            backdrop: {
                spotX: .5 + diagram.x / view.w, spotY: .5 - focusY / view.h, spotR: compact ? .52 : .44, spotA: active.online ? .42 : .5,
                vignette: .6, ...ctx.quiet('.features-copy', .65),
            },
            phones: [{
                x: phone.x + phone.w * .012, y: phone.y, s: phone.h * .97, ry: compact ? .09 : .13, rx: .02,   // a slight turn toward the text
                show: 1, dim: active.online ? .14 : 0, tex: SCREENS[active.key] || SCREENS.money, wipe: 1,
            }],
            thread: { key: `features-${step}-${compact ? 'compact' : 'wide'}`, layout, sew: { duration: .9, spread: .3, order: 'start' } },
            cam: { parallax: .35 },     // the DOM outline is drawn around 3D objects: keep them registered
        };
    },

    /* Ease the two live values toward their targets. */
    tick(_ctx, _time, dt) {
        const live = this.live, ease = Math.min(1, dt * 9);
        live.flow += ((live.online ? 1 : 0) - live.flow) * ease;
        for (let k = 0; k < live.glow.length; k++) {
            const target = k === live.hover || k === live.selected ? 1 : 0;
            live.glow[k] += (target - live.glow[k]) * ease;
        }
    },

    /* Per-frame changes to the thread: the pointed-at feature's stitch lights
       up, and on the connected step a pulse runs along the link, out and back. */
    shimmer(i, stitch, time) {
        const { live, total } = this;
        if (i < total) {
            const w = live.glow[i];
            if (w < .004) return;
            const grow = stitch.len * .2 * w;
            stitch.len += grow;
            stitch.x -= grow / 2;
            stitch.thick *= 1 + .14 * w;
            stitch.r += (WHITE[0] - stitch.r) * w * .8;
            stitch.g += (WHITE[1] - stitch.g) * w * .8;
            stitch.b += (WHITE[2] - stitch.b) * w * .8;
            stitch.alpha += (1 - stitch.alpha) * w;
        } else if (i < total + LINK && live.flow > .004) {
            const at = (i - total + .5) / LINK;
            const cycle = time * .5, phase = cycle % 1;
            const head = (Math.floor(cycle) % 2 ? 1 - phase : phase) * 1.6 - .3;
            const d = (at - head) / .26, pulse = Math.exp(-d * d) * live.flow;
            stitch.alpha = Math.min(1, stitch.alpha * (1 - .35 * live.flow) + pulse * .6);
            stitch.thick *= 1 + .7 * pulse;
            stitch.len *= 1 + .22 * pulse;
        }
    },
};
