/* =========================================================
   Scene 12 · KPIs and the team
   ---------------------------------------------------------
   Two beats that share one board.

   Step 0, the targets. Four performance targets for the launch, none
   of them a result yet: each sits on a quiet card as a figure drawn
   in outline. Nothing counts up and nothing fills.

   Step 1, the team. One list, read from the top down: the project
   director, the project manager and developer, then the social media
   team with its two groups. Each row is a count and a name.

   The stage only lights the board here; the thread rests.

   The outline figures are drawn by a small SVG filter (the glyph
   minus its eroded core): a text stroke would also trace the
   overlapping contours inside Outfit's variable glyphs.
   ========================================================= */
import { esc, rich } from '../lib/util.js';

const kickerRow = (k, cls, attrs) => `
    <p class="kicker ${cls}" data-in="fade" ${attrs}><span>${esc(k.ar)}</span><span class="en">${esc(k.en)}</span></p>`;

const target = (item) => `
    <li class="kpis-target" data-in="rise" data-until="0">
        <p class="kpis-value">
            <span class="figure kpis-figure">${esc(item.value)}</span>${item.suffix ? `<span class="kpis-suffix">${esc(item.suffix)}</span>` : ''}
        </p>
        <p class="kpis-label">${rich(item.label)}</p>
    </li>`;

/* One line of the team: its count, then its name (with the group's own logo, if it has one). */
const row = (count, name, logo) => `
    <span class="kpis-count figure" data-in="none" data-stagger="0" data-count>${count}</span>
    <span class="kpis-role">
        ${logo ? `<span class="kpis-plate"><img src="${esc(logo)}" alt="" loading="lazy" decoding="async"></span>` : ''}
        <span class="en">${esc(name)}</span>
    </span>`;

export default {
    id: 'kpis',
    steps: 2,
    enterDelay: .3,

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
            ${kickerRow(k.kicker, 'kpis-kicker kpis-kicker--exact', 'data-until="0"')}
            ${kickerRow(t.kicker, 'kpis-kicker', 'data-step="1"')}
        </header>
        <ol class="kpis-targets">${k.items.map(target).join('')}</ol>
        <ol class="kpis-team">
            ${t.roles.map((r) => `<li class="kpis-row kpis-card" data-in="rise" data-step="1">${row(r.count, r.role)}</li>`).join('')}
            <li class="kpis-social" data-in="rise" data-step="1">
                <h3 class="kpis-social-label en">${esc(t.social.label)}</h3>
                <ol class="kpis-card kpis-social-list">
                    ${t.social.groups.map((g) => `<li class="kpis-row">${row(g.count, g.name, g.logo)}</li>`).join('')}
                </ol>
            </li>
        </ol>`;
    },

    pose(ctx, step) {
        const view = ctx.stage.view();
        const board = ctx.fit(step === 0 ? '.kpis-targets' : '.kpis-team');
        return {
            backdrop: {
                spotX: .5 + board.x / view.w, spotY: .5 - board.y / view.h,
                spotR: step === 0 ? .62 : .5, spotA: step === 0 ? .2 : .26, intensity: .85, vignette: .6,
            },
            cam: { parallax: .2 },
        };
    },
};
