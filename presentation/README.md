# WAFFR · project completion presentation

An immersive, full-screen, Arabic-first presentation of the WAFFR Project
Completion Report (development phase, 6 Sep to 28 Nov 2026): thirteen scenes
over one persistent 3D stage.

Static files only. No build step, no network requests: fonts, images and the
two libraries are in this folder.

## Run it

Serve the folder over HTTP (ES modules do not load from `file://`):

```bash
python3 -m http.server 8080 --directory presentation
```

Then open `http://localhost:8080/`. Any static host works the same way.

Useful URLs: `#app` opens a scene by id (ids are in `js/content.js`),
`?step=2` a step of it, `?instant` skips entrance animation, `?reduced`
forces reduced motion, `?nowebgl` forces the no-WebGL fallback.

## Navigation

| Input | Action |
|---|---|
| Wheel, trackpad, vertical swipe | Next / previous (one move per gesture) |
| `↓` `←` `Space` `Enter` | Next (the deck reads right to left, so left is forward) |
| `↑` `→` `Shift+Space` | Previous |
| `Shift+↓/↑`, `PageDown` / `PageUp` | Next / previous scene, skipping its steps |
| `Home` / `End` | First / last scene |
| Dock stitches, index (`G`) | Jump to any scene |
| `F` | Full screen |

"Next" plays a scene's own steps before moving on; "previous" lands on the
last step of the scene before.

## The idea: the stitch

The dashed stitching on the WAFFR wallet and balance card is the object
that carries the story. The thread has **84 stitches, one per day** of the
development phase, and it is re-sewn in every scene: around the wallet,
into the twelve weeks, along the timeline, out into the 2027 plan.

One visual grammar holds everywhere:

- **filled** = done, delivered
- **hollow / dashed outline** = planned or targeted, not carried out yet

So future plans and KPI targets can never read as results.

## Structure

```
index.html            shell: stage canvas, deck, dock, index, loader
css/base.css          tokens (design/VISUAL_IDENTITY.md), type, shared pieces
css/chrome.css        top bar, dock, index sheet, hint, loader
css/scenes/<id>.css   one file per scene
js/main.js            boot
js/content.js         every fact shown, transcribed from the report
js/director.js        scenes, steps, input (wheel, keys, touch, hash)
js/reveal.js          how DOM appears / steps / leaves (data-in, data-step)
js/chrome.js          dock, brand capsule, index, hint
js/icons.js           Lucide outline icons + the WAFFR wallet glyph
js/lib/liquid-glass.js  the liquid-glass primitive (index sheet)
js/stage/stage.js     the 3D world: renderer, lights, poses, layout bridge
js/stage/backdrop.js  the app's aurora as a shader
js/stage/thread.js    the 84 stitches + layout helpers
js/stage/wallet.js    the wallet as a soft moulded object, built from the logo's measures;
                      `mood` 0..1 is the app mascot's mouth (0 sad, 1 the logo's smile)
js/stage/slabs.js     phones (real screenshots) and signature cards
js/scenes/<id>.js     one module per scene
vendor/               three.js r187 and GSAP 3.15 as single ES modules
```

`vendor/three.min.js` and `vendor/gsap.min.js` are esbuild bundles of the
npm packages, made from `vendor/*.entry.js`:

```bash
npx esbuild three.entry.js --bundle --format=esm --minify --outfile=three.min.js
```

## Content rules

- `js/content.js` is the only place facts live. Scenes lay them out; they
  never add a number, a date or a claim.
- The vision and the four mission statements are official wording.
- Scene 11 is a plan (faint dashes and an outlined 2027, with the report's own
  "not carried out yet" sentence); scene 12's targets are outlined figures, never
  filled and never counted up.
- The team list follows the report's web edition (Project Director, Project
  Manager / Developer, Data Manager, then the Social Media Team).
- Screenshots are the report's own (demo data), 640×1385.
- The name is **WAFFR** / **وفّر**.

## Writing a scene

A scene is a module in `js/scenes/` with a default export:

```js
export default {
    id: 'journey',          // must match content.scenes
    steps: 3,               // number of in-scene steps (default 1)
    render(content) {},     // -> HTML string, the inside of <section class="scene scene--journey">
    setup(ctx) {},          // once, after the HTML is in the page: cache elements, add listeners
    pose(ctx, step) {},     // -> the 3D stage pose for this step (see below)
    theme(ctx, step) {},    // optional -> 'light' to switch the page to the light theme on that step
    enter(ctx, info) {},    // optional extra choreography; info = { from, dir, step, immediate, delay }
    onStep(ctx, info) {},   // optional; info = { step, prev, dir, immediate }
    leave(ctx, info) {},    // optional; info = { to, dir, immediate }
    resize(ctx) {},         // optional
    tick(ctx, time, dt) {}, // optional, every frame while the scene is active
    introDelay, enterDelay, // optional: seconds before text reveals (first load / normal entry)
    poseDuration,           // optional: seconds for the stage move on entry (default 1.3)
};
```

`ctx`: `el` (the section), `$(sel)`, `$$(sel)`, `stage` (null without WebGL:
always guard), `gsap`, `content`, `director`, `reduced`, `compact` (narrow or
portrait viewport), `fit(elOrSelector, z)`, `quiet(elOrSelector, strength)`,
`repose(opts)`, `setStep(n)`, `revealer`.

### DOM: declarative reveals

Mark elements; `js/reveal.js` animates them the same way everywhere.

| Attribute | Meaning |
|---|---|
| `data-in="rise\|fade\|lines\|scale\|pop\|start\|end\|none"` | How it appears (default `rise`). `lines` reveals `.line > span` rows. |
| `data-step="2"` | Visible from step 2 on |
| `data-until="1"` | Visible up to step 1 |
| `data-only="1,3"` | Visible only on those steps |
| `data-delay=".3"` | Extra delay (s) |
| `data-count` | Count up to the element's number. Achieved facts only. |

The section also carries `data-at="<current step>"`, so CSS can restyle by
step (`.scene--app[data-at="2"] .caption { … }`).

Shared classes (see `css/base.css`): `.layout-split`, `.layout-split--end`,
`.layout-center`, `.copy`, `.stage-slot`, `.kicker`, `.display`, `.h1`, `.h2`,
`.h3`, `.lead`, `.body`, `.small`, `.micro`, `.num`, `.en`, `.figure`,
`.figure--outline`, `.unit`, `.panel`, `.signature`, `.tag` (`--solid`,
`--ghost`, `--future`), `.stitch-rule`, `.rule`, `.bar`, `.btn`, `.icon`,
`.wordmark`, `.no-webgl-only`.

Helpers in `js/lib/util.js`: `rich(text)` (escapes, and wraps Latin words and
numbers so they render in Outfit and keep left-to-right order), `lines(arr)`,
`kicker({ar, en})`, `esc`. `icon(name)` from `js/icons.js`.

The dock and the brand capsule are solid signature-green surfaces; the
index sheet is the only glass in the chrome. A scene may mark ONE small floating control with
`data-glass="frosted"` (text-bearing) or `data-glass="liquid"` (icons only);
content never sits on glass and glass never overlaps glass.

Text rules: Arabic in Tajawal, Latin and all figures in Outfit (`.num` /
`.en`, or run copy through `rich()`); never letter-space Arabic; never split
Arabic into characters; all facts are DOM text, never drawn into WebGL.

### 3D: poses

`pose(ctx, step)` returns what the stage should look like. Anything left out
returns to rest (hidden). The director tweens to it on entry, on each step
and (instantly) on resize, so a pose must be a pure function of the current
layout and step.

```js
pose(ctx, step) {
    const slot = ctx.fit('[data-slot]');           // DOM rect -> world rect { x, y, w, h, s }
    return {
        backdrop: { spotX, spotY, spotR, spotA,    // one soft light (0..1 screen coords, y down)
                    ...ctx.quiet('.copy'),         // calm the light behind the text
                    theme: 0, intensity: 1, vignette: .5 },
        wallet:  { x, y, z, rx, ry, rz, s, show: 1, smile: 1, mood: 1, stitch: 1, card: 0 },
        phones:  [{ x, y, z, rx, ry, rz, s, show: 1, dim: 0, tex: 'assets/screens/light-home.jpg', wipe: 0 }],
        cards:   [{ x, y, z, rx, ry, rz, s, show: 1, dim: 0, face: 0, tex, aspect, stitch: 1, glow: 0 }],
        thread:  { key: 'journey-weeks', layout: (i, n) => ({ x, y, z, rot, len, thick, tone, alpha, hollow }),
                   sew: { duration, spread, order }, x, y, z, rx, ry, rz, s, alpha },
        cam:     { x, y, z, tx, ty, parallax },
    };
}
```

- Units are world units on the z = 0 plane; `ctx.fit()` converts any element's
  rectangle, so let CSS do the layout and read it back. `s` is size: a
  phone's and the wallet's height, a card's width.
- There are 6 phones and 3 cards. `show` 0..1 scales an actor in or out.
- `thread.key` names the layout; the thread re-sews when the key changes.
  Helpers: `ringLayout(rect, opts)`, `rowLayout(rect, opts)` in
  `js/stage/thread.js`. Tones: `mint`, `sage`, `forest`, `deep`, `white`,
  `teal`, `dim`, or `[r, g, b]`. `hollow: 1` draws an outline stitch.
- `ctx.stage.thread.animate = (i, stitch, time, n) => { … }` changes stitches
  for one frame (data flowing along a link, a shimmer). Set it in `enter`,
  clear it (`= null`) in `leave`. It is not called under reduced motion.
- Scene-private objects can be added to `ctx.stage.scene` in `setup` and
  driven from `tick`; dispose of them is handled if you register them with
  the stage, otherwise keep them tiny.
- Without WebGL (`ctx.stage === null`) the scene must still read as complete:
  give 3D subjects a DOM stand-in with class `no-webgl-only`.
- Reduced motion: the stage jumps between poses and the loop draws only on
  change; do not add timers or loops of your own when `ctx.reduced`.

## Fallbacks

| Situation | Behaviour |
|---|---|
| No WebGL 2 | CSS aurora backdrop, DOM stand-ins for 3D subjects, same deck |
| `prefers-reduced-motion` | Poses change without travel, reveals become short fades, no idle motion |
| Safari / Firefox | Dock and index use blur + tint + rim light (SVG backdrop refraction is Chromium-only) |
| Small or portrait screens | Stage above, text below; pixel ratio capped at 1.5 |
