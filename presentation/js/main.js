/* =========================================================
   WAFFR project presentation: entry point
   ---------------------------------------------------------
   Loads fonts and the first images, builds the 3D stage (when WebGL 2
   is available), mounts the thirteen scenes and hands control to the
   director. The loader's stitching fills with real progress and then
   gives way to the opening scene.

   Without WebGL the presentation still works as a full deck: the CSS
   aurora stays as the backdrop and scenes show DOM stand-ins
   (.no-webgl-only) where they would otherwise show a 3D object.
   ========================================================= */
import { gsap, CustomEase } from '../vendor/gsap.min.js';
import * as content from './content.js';
import { sceneList } from './scenes/index.js';
import { Director } from './director.js';
import { Chrome } from './chrome.js';
import { Stage } from './stage/stage.js';
import { $, isCompact, prefersReducedMotion, loadImage } from './lib/util.js';

gsap.registerPlugin(CustomEase);
// The app's curves (lib/core/theme/app_motion.dart), available to every scene by name.
CustomEase.create('waffr.enter', '0.215,0.61,0.355,1');
CustomEase.create('waffr.exit', '0.55,0.055,0.675,0.19');
CustomEase.create('waffr.standard', '0.645,0.045,0.355,1');
CustomEase.create('waffr.overshoot', '0.175,0.885,0.32,1.275');
gsap.defaults({ ease: 'power3.out', duration: .45 });

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const reduced = prefersReducedMotion() || params.has('reduced');
const noWebgl = params.has('nowebgl');

/* ---------- Loader ---------- */
const loaderEl = $('#loader'), fillEl = $('#loader-fill');
let done = 0, total = 0;
const track = (promise) => {
    total++;
    const tick = () => { done++; fillEl.style.strokeDasharray = `${(done / total) * 100} 100`; };
    return promise.then((v) => { tick(); return v; }, () => { tick(); return null; });
};

async function boot() {
    /* Fonts first: Arabic line breaks depend on them. */
    const fonts = ['800 1em Tajawal', '700 1em Tajawal', '500 1em Tajawal', '400 1em Tajawal', '700 1em Outfit', '400 1em "Bebas Neue"'];
    const fontsReady = Promise.all(fonts.map((f) => track(document.fonts.load(f, 'وفّر WAFFR 0123456789'))));

    /* Stage. */
    let stage = null;
    if (!noWebgl && Stage.supported()) {
        try {
            stage = new Stage($('#stage'), { compact: isCompact(), reduced });
        } catch (err) {
            console.warn('[waffr] 3D stage unavailable, using the CSS backdrop.', err);
            stage = null;
        }
    }
    root.classList.add(stage ? 'webgl' : 'no-webgl');

    /* First images: the logo for the DOM, the first screenshots for the stage. */
    track(loadImage('assets/brand/waffr_logo.png'));
    if (stage) {
        track(stage.texture(content.app.screens[0].light));
        track(stage.texture(content.app.screens[0].dark));
        track(stage.warmup());
    }
    await fontsReady;
    await Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, 250))]);

    /* Scenes. */
    const director = new Director({ deck: $('#deck'), scenes: sceneList, meta: content.scenes, stage, content, reduced, compact: isCompact });
    director.mount();
    const chrome = new Chrome(director, content.scenes);
    const glassModes = chrome.applyGlass();
    chrome.applySceneGlass($('#deck'));

    /* The rest of the screenshots load in the background. */
    if (stage) {
        const rest = content.app.screens.flatMap((s) => [s.light, s.dark]).filter(Boolean);
        const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
        idle(() => rest.forEach((url) => stage.texture(url).catch(() => {})));
        stage.start();
    }

    /* Start: the scene named in the URL, or the opening. */
    const startId = location.hash.slice(1);
    const startIndex = Math.max(0, content.scenes.findIndex((s) => s.id === startId));
    const startStep = parseInt(params.get('step') || '0', 10) || 0;
    const instant = params.has('instant');

    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    loaderEl.classList.add('is-done');
    director.bind();
    director.go(startIndex, startStep, { immediate: instant, dir: 1 });
    if (startIndex === 0 && !instant) setTimeout(() => { if (director.index === 0 && director.step === 0) chrome.showHint(); }, reduced ? 600 : 4200);

    window.addEventListener('pagehide', (e) => { if (!e.persisted) stage?.dispose(); });

    /* For tests and debugging. */
    window.waffr = { director, stage, chrome, content, gsap, glassModes, ready: true };
    root.classList.add('is-ready');
}

boot().catch((err) => {
    console.error('[waffr] failed to start', err);
    loaderEl.classList.add('is-done');
});
