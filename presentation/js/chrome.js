/* =========================================================
   Chrome: dock, position, index sheet, hint, announcements
   ---------------------------------------------------------
   Always tells the viewer where they are (scene n of 13, and how far
   through the scene's own steps), and offers every way of moving:
   previous / next, a direct jump from the dock's stitches, and an
   index of all scenes. The dock and the index are the liquid-glass
   surfaces of the presentation.
   ========================================================= */
import { createLiquidGlass } from './lib/liquid-glass.js';
import { $, esc, pad2 } from './lib/util.js';
import { icon } from './icons.js';

export class Chrome {
    constructor(director, meta) {
        this.director = director;
        this.meta = meta;
        this.el = {
            dock: $('#dock'), ticks: $('#ticks'), prev: $('#nav-prev'), next: $('#nav-next'),
            title: $('#position-title'), current: $('#position-current'), total: $('#position-total'),
            hint: $('#hint'), index: $('#index'), sheet: $('#index-sheet'), list: $('#index-list'),
            open: $('#index-open'), close: $('#index-close'), position: $('.position'), keys: $('#index-keys'), announcer: $('#announcer'),
        };
        this.glass = [];
        this.#build();
        this.#bind();
    }

    #build() {
        const { el, meta } = this;
        el.total.textContent = pad2(meta.length);
        el.ticks.innerHTML = meta.map((m, i) => `
            <li class="tick" data-i="${i}">
                <button type="button" aria-label="${pad2(i + 1)} · ${esc(m.title)}"><i></i></button>
                <span class="tick-label" aria-hidden="true"><span class="num">${pad2(i + 1)}</span>${esc(m.title)}</span>
            </li>`).join('');
        el.list.innerHTML = meta.map((m, i) => `
            <li><button type="button" data-i="${i}">
                <span class="num">${pad2(i + 1)}</span><b>${esc(m.title)}</b><span class="en">${esc(m.en)}</span>
            </button></li>`).join('');
        el.keys.innerHTML = [
            ['↓', 'التالي'], ['↑', 'السابق'], ['Shift + ↓', 'الشريحة التالية'], ['Home', 'البداية'], ['G', 'الفهرس'], ['F', 'ملء الشاشة'],
        ].map(([k, label]) => `<span><kbd>${k}</kbd>${label}</span>`).join('');
        const touch = window.matchMedia('(pointer: coarse)').matches;
        el.hint.innerHTML = touch
            ? `${icon('move-vertical')}<span>اسحب للأعلى للمتابعة</span>`
            : `${icon('mouse')}<span>مرّر أو اضغط</span><kbd>↓</kbd><span>للمتابعة</span>`;
    }

    #bind() {
        const { el, director } = this;
        el.prev.addEventListener('click', () => director.prev());
        el.next.addEventListener('click', () => director.next());
        el.ticks.addEventListener('click', (e) => {
            const li = e.target.closest('.tick');
            if (li) director.go(+li.dataset.i, 0);
        });
        el.open.addEventListener('click', () => this.toggleIndex(true));
        el.close.addEventListener('click', () => this.toggleIndex(false));
        el.index.addEventListener('click', (e) => { if (e.target === el.index) this.toggleIndex(false); });
        el.index.addEventListener('cancel', (e) => { e.preventDefault(); this.toggleIndex(false); });
        el.list.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-i]');
            if (!b) return;
            this.toggleIndex(false);
            director.go(+b.dataset.i, 0);
        });
        director.on('change', (d) => this.update(d));
        director.on('key', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'g' || k === 'i' || e.key === 'ف') this.toggleIndex(true);
            else if (k === 'f') this.fullscreen();
        });
    }

    /* The liquid-glass material on the floating chrome. Over the WebGL stage
       Chromium refracts the live backdrop; other engines get the same light
       layers over a blur (see js/lib/liquid-glass.js). */
    applyGlass() {
        const surface = '28 30 29';
        // The dock: the signature liquid look (clear center, bent rim), icons only.
        this.glass.push(createLiquidGlass(this.el.dock, {
            preset: 'liquid', tint: surface, opacity: .26, blur: 2.4, refraction: 34, thickness: 22, specular: .5, saturation: 1.4, chroma: .05, lift: false,
        }));
        // Text-bearing glass is frosted, like the app's header and sheets.
        const header = { preset: 'frosted', tint: surface, opacity: .34, blur: 12, refraction: 26, thickness: 16, specular: .45, saturation: 1.4, chroma: .03 };
        this.glass.push(createLiquidGlass(this.el.open, header));
        this.glass.push(createLiquidGlass(this.el.position, { ...header, lift: false, interaction: .3 }));
        this.glass.push(createLiquidGlass(this.el.sheet, {
            preset: 'frosted', tint: surface, opacity: .8, blur: 22, refraction: 18, thickness: 22, specular: .4, saturation: 1.5, lift: false,
        }));
        return this.glass.map((g) => g.mode);
    }

    /* Scenes may mark one small floating control with data-glass="liquid|frosted|crystal":
       it gets the same material (called once the scenes are mounted). */
    applySceneGlass(root) {
        root.querySelectorAll('[data-glass]').forEach((node) => {
            const preset = node.dataset.glass || 'frosted';
            const base = preset === 'frosted'
                ? { opacity: .36, blur: 12, refraction: 24, thickness: 14, specular: .45 }
                : { opacity: .24, blur: 2.4, refraction: 30, thickness: 16, specular: .5 };
            this.glass.push(createLiquidGlass(node, { preset, tint: '28 30 29', saturation: 1.4, chroma: .04, ...base }));
        });
    }

    update({ index, step, steps }) {
        const { el, meta } = this;
        const m = meta[index];
        document.documentElement.dataset.sceneCurrent = m.id;
        el.current.textContent = pad2(index + 1);
        el.title.textContent = m.title;
        [...el.ticks.children].forEach((li, i) => {
            li.classList.toggle('is-done', i < index);
            li.classList.toggle('is-current', i === index);
            li.firstElementChild.setAttribute('aria-current', i === index ? 'step' : 'false');
            li.querySelector('i').style.setProperty('--fill', i === index ? String((step + 1) / steps) : '0');
        });
        el.list.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', i === index ? 'true' : 'false'));
        const last = index === meta.length - 1 && step === steps - 1;
        el.prev.disabled = index === 0 && step === 0;
        el.next.disabled = last;
        el.announcer.textContent = `${index + 1} من ${meta.length}: ${m.title}${steps > 1 ? `، ${step + 1} من ${steps}` : ''}`;
        if (index !== 0 || step !== 0) this.hideHint();
        try { history.replaceState(null, '', `#${m.id}`); } catch { /* sandboxed frame */ }
    }

    showHint() { this.el.hint.classList.add('is-visible'); }
    hideHint() { this.el.hint.classList.remove('is-visible'); }

    toggleIndex(open) {
        const d = this.el.index;
        if (open && !d.open) {
            d.showModal();
            requestAnimationFrame(() => d.classList.add('is-open'));
            d.querySelector('[aria-current="true"]')?.focus();
        } else if (!open && d.open) {
            d.classList.remove('is-open');
            setTimeout(() => d.close(), 200);
        }
    }

    fullscreen() {
        const root = document.documentElement;
        try {
            if (document.fullscreenElement) document.exitFullscreen();
            else root.requestFullscreen?.().catch(() => {});
        } catch { /* not allowed here */ }
    }
}
