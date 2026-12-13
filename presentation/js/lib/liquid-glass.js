// liquid-glass.js — physically inspired refractive glass for existing web containers.
// Zero dependencies, ES module. Rendering model and browser notes: references/web.md.
//
// Modes
//   'backdrop'  Chromium only: SVG displacement filter through `backdrop-filter: url(#id)`.
//   'dom'       Every engine: refracts a lens-sized, registered copy of a `source` element
//               through `filter: url(#id)` (the Aave "refract the live DOM" approach).
//   'fallback'  No refraction: backdrop blur + the same light layers. Never invisible.
//   'auto'      'dom' when a source is given, else 'backdrop' on Chromium, else 'fallback'.

export const PRESETS = Object.freeze({
  crystal: { blur: 0.3, refraction: 28, thickness: 18, opacity: 0.02, saturation: 1.12, specular: 0.6, chroma: 0.035, interaction: 0.6, profile: 'squircle' },
  liquid: { blur: 1.2, refraction: 46, thickness: 26, opacity: 0.05, saturation: 1.4, specular: 0.85, chroma: 0.06, interaction: 1, profile: 'squircle' },
  frosted: { blur: 10, refraction: 18, thickness: 16, opacity: 0.14, saturation: 1.6, specular: 0.5, chroma: 0.02, interaction: 0.5, profile: 'circle' },
});

const PARAM_KEYS = ['blur', 'refraction', 'thickness', 'opacity', 'saturation', 'specular', 'chroma', 'interaction', 'profile', 'radius', 'tint'];

const DEFAULTS = {
  preset: 'liquid',
  mode: 'auto',
  source: null, // element or selector to refract in 'dom' mode
  radius: null, // px; null = read border-radius from the host
  tint: '255 255 255', // space-separated RGB
  ior: 1.5, // index of refraction used to shape the bezel curve
  lightAngle: -135, // degrees, screen space; -135 = light from top-left
  lift: true, // tiny hover/press scale (uses the `scale` property, never `transform`)
  clearBackground: true, // drop the host's own opaque background / old blur
};

// Glass cross-section, x ∈ [0,1]: 0 = outer edge, 1 = where the bezel meets the flat top.
const PROFILES = {
  circle: (x) => Math.sqrt(1 - (1 - x) ** 2),
  squircle: (x) => Math.pow(1 - Math.pow(1 - x, 4), 0.25),
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const REST = { px: 0.3, py: 0 }; // resting light position (top-left-ish)
let uid = 0;

const STYLE = `
.lg-host{isolation:isolate}
.lg-layer{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1}
.lg-optic{overflow:hidden}
.lg-frame{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.lg-clone{position:absolute!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;margin:0!important;box-sizing:border-box!important;transform-origin:0 0;pointer-events:none!important}
.lg-tint{background:rgb(var(--lg-tint) / var(--lg-opacity))}
.lg-depth{box-shadow:
  inset 0 0 calc(var(--lg-thick) * .6) rgb(255 255 255 / .05),
  inset 0 calc(var(--lg-thick) * -.35) calc(var(--lg-thick) * .8) calc(var(--lg-thick) * -.5) rgb(0 0 0 / .16),
  0 calc(4px + 6px * var(--lg-hover)) calc(18px + 14px * var(--lg-hover)) rgb(0 0 0 / calc(.10 + .05 * var(--lg-hover)))}
.lg-spec{background-image:
  radial-gradient(120% 90% at calc(var(--lg-px) * 100%) calc(var(--lg-py) * 100%), rgb(255 255 255 / calc(.10 * var(--lg-hover) * var(--lg-int))), transparent 55%),
  var(--lg-spec-map, none);
  background-size:100% 100%;
  opacity:calc(var(--lg-spec) * (.85 + .3 * var(--lg-hover) + .2 * var(--lg-press)))}
.lg-rim{padding:1px;background:linear-gradient(var(--lg-angle),
  rgb(255 255 255 / calc(.7 * var(--lg-spec))) 0%, rgb(255 255 255 / calc(.12 * var(--lg-spec))) 30%,
  rgb(255 255 255 / 0) 50%, rgb(255 255 255 / calc(.1 * var(--lg-spec))) 70%,
  rgb(255 255 255 / calc(.38 * var(--lg-spec))) 100%);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
`;

export function detectEngine() {
  const ua = navigator.userAgent;
  // Every iOS browser is WebKit, whatever its name.
  if (/iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'webkit';
  const brands = navigator.userAgentData?.brands;
  if (brands?.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand))) return 'chromium';
  if (/Firefox\//.test(ua)) return 'gecko';
  if (/Chrome\/|Chromium\/|Edg\//.test(ua)) return 'chromium';
  return 'webkit';
}

function resolveMode(mode, source) {
  const chromium = detectEngine() === 'chromium';
  if (mode === 'auto') return source ? 'dom' : chromium ? 'backdrop' : 'fallback';
  if (mode === 'backdrop' && !chromium) {
    console.warn('[liquid-glass] SVG backdrop-filter only renders in Chromium; using fallback. Pass a `source` for cross-browser refraction.');
    return 'fallback';
  }
  if (mode === 'dom' && !source) return chromium ? 'backdrop' : 'fallback';
  return mode;
}

function ensureStyles() {
  if (document.getElementById('lg-styles')) return;
  const s = document.createElement('style');
  s.id = 'lg-styles';
  s.textContent = STYLE;
  document.head.appendChild(s);
}

function defs() {
  let svg = document.getElementById('lg-defs');
  if (!svg) {
    svg = document.createElementNS(SVG_NS, 'svg');
    svg.id = 'lg-defs';
    svg.setAttribute('aria-hidden', 'true');
    // Not display:none — engines ignore filters inside undisplayed SVG.
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none');
    document.body.appendChild(svg);
  }
  return svg;
}

// Page styles for the shadow roots that hold refracted copies. Readable sheets are rebuilt as
// constructed sheets (this also catches CSS-in-JS rules added through insertRule); cross-origin
// sheets can't be read, so their <link>/<style> nodes are cloned instead.
let sheetCache = null;
function documentSheets(refresh) {
  if (sheetCache && !refresh) return sheetCache;
  const sheets = [], nodes = [];
  for (const sheet of document.styleSheets) {
    if (sheet.disabled) continue;
    try {
      const css = [...sheet.cssRules].map((r) => r.cssText).join('\n');
      const media = sheet.media?.mediaText;
      const c = new CSSStyleSheet();
      c.replaceSync(media ? `@media ${media}{${css}}` : css);
      sheets.push(c);
    } catch {
      if (sheet.ownerNode) nodes.push(sheet.ownerNode);
    }
  }
  return (sheetCache = { sheets, nodes });
}

const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

/**
 * Builds the displacement map (R = x, G = y, 128 = neutral) and the specular map
 * (white, alpha = intensity) for a rounded rectangle. Only the top-left quadrant is
 * solved; it is mirrored to the other three with the displacement sign flipped.
 * Exported so canvas / WebGL renderers can reuse the same optics.
 */
export function buildMaps({ width, height, radius, bezel, profile = 'squircle', ior = 1.5, lightAngle = -135 }) {
  const w = Math.max(2, Math.round(width)), h = Math.max(2, Math.round(height));
  const f = PROFILES[profile] || PROFILES.squircle;

  // Bezel curve: Snell refraction of a vertical ray through a surface of height f(x).
  const N = 256, mag = new Float32Array(N), slope = new Float32Array(N), d = 1e-3;
  let max = 0;
  for (let i = 0; i < N; i++) {
    const x = Math.min(Math.max(i / (N - 1), d), 1 - d);
    const s = (f(x + d) - f(x - d)) / (2 * d);
    const t1 = Math.atan(s), t2 = Math.asin(Math.sin(t1) / ior);
    mag[i] = Math.tan(t1 - t2) * (0.35 + f(x));
    slope[i] = Math.min(s * 0.6, 6);
    max = Math.max(max, mag[i]);
  }
  for (let i = 0; i < N; i++) mag[i] /= max || 1;

  const disp = new ImageData(w, h), spec = new ImageData(w, h);
  new Uint32Array(disp.data.buffer).fill(0xff808080); // RGBA 128,128,128,255 = no displacement
  const D = disp.data, S = spec.data;

  const hw = w / 2, hh = h / 2;
  const r = Math.min(radius, hw, hh), bz = Math.max(1, Math.min(bezel, hw, hh));
  const la = (lightAngle * Math.PI) / 180;
  const L1 = norm3(Math.cos(la), Math.sin(la), 0.9), L2 = norm3(-Math.cos(la), -Math.sin(la), 0.9);
  const flat1 = Math.pow(L1[2], 6), flat2 = Math.pow(L2[2], 6);

  const put = (xx, yy, ux, uy, m, s, t, cover) => {
    const o = (yy * w + xx) * 4;
    // Sample inward (convex glass keeps rays inside the shape).
    D[o] = 128 - ux * m * 127;
    D[o + 1] = 128 - uy * m * 127;
    const nl = Math.hypot(ux * s, uy * s, 1), nx = (ux * s) / nl, ny = (uy * s) / nl, nz = 1 / nl;
    const i1 = Math.max(0, Math.pow(Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]), 6) - flat1);
    const i2 = Math.max(0, Math.pow(Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]), 6) - flat2);
    const fresnel = Math.pow(1 - t, 3) * 0.22;
    S[o] = S[o + 1] = S[o + 2] = 255;
    S[o + 3] = Math.min(255, (i1 * 0.95 + i2 * 0.4 + fresnel) * 255 * cover);
  };

  const qw = Math.ceil(hw), qh = Math.ceil(hh);
  for (let y = 0; y < qh; y++) {
    const py = hh - (y + 0.5);
    for (let x = 0; x < qw; x++) {
      const px = hw - (x + 0.5);
      const qx = px - (hw - r), qy = py - (hh - r);
      const inside = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r);
      if (inside <= -0.5 || inside >= bz) continue; // outside the shape, or flat interior
      let gx, gy; // outward unit normal of the outline, quadrant space
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy);
        gx = qx / l;
        gy = qy / l;
      } else if (qx > qy) {
        gx = 1;
        gy = 0;
      } else {
        gx = 0;
        gy = 1;
      }
      const t = Math.max(0, inside) / bz, i = Math.round(t * (N - 1));
      const cover = Math.min(1, inside + 0.5);
      put(x, y, -gx, -gy, mag[i], slope[i], t, cover);
      put(w - 1 - x, y, gx, -gy, mag[i], slope[i], t, cover);
      put(x, h - 1 - y, -gx, gy, mag[i], slope[i], t, cover);
      put(w - 1 - x, h - 1 - y, gx, gy, mag[i], slope[i], t, cover);
    }
  }

  const toURL = (img) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  };
  return { width: w, height: h, displacement: toURL(disp), specular: toURL(spec) };
}

class Spring {
  constructor(value, stiffness, damping) {
    this.x = this.target = value;
    this.v = 0;
    this.k = stiffness;
    this.c = damping;
  }
  step(dt) {
    this.v += (-this.k * (this.x - this.target) - this.c * this.v) * dt;
    this.x += this.v * dt;
    if (Math.abs(this.x - this.target) < 1e-3 && Math.abs(this.v) < 1e-3) {
      this.x = this.target;
      this.v = 0;
      return true;
    }
    return false;
  }
}

class LiquidGlass {
  constructor(host, options = {}) {
    this.host = host;
    this.opts = { ...DEFAULTS, ...options };
    const preset = PRESETS[this.opts.preset] || PRESETS.liquid;
    this.params = { ...preset, tint: this.opts.tint, radius: this.opts.radius };
    for (const k of PARAM_KEYS) if (options[k] != null) this.params[k] = options[k];
    this.id = `lg-${++uid}`;
    this.version = 0;
    this.cleanups = [];
    this.pending = new Set();
    this.border = { left: 0, top: 0 };
    this.visible = true;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.springs = {
      px: new Spring(REST.px, 120, 22),
      py: new Spring(REST.py, 120, 22),
      hover: new Spring(0, 200, 28),
      press: new Spring(0, 420, 30),
    };
    host.setAttribute('data-lg', '');
    ensureStyles();
    this.mount();
  }

  mount() {
    const h = this.host;
    this.saved = {
      position: h.style.position,
      background: h.style.background,
      backdropFilter: h.style.backdropFilter,
      webkitBackdropFilter: h.style.webkitBackdropFilter,
      scale: h.style.scale,
    };
    if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
    if (this.opts.clearBackground) {
      h.style.background = 'transparent';
      h.style.backdropFilter = h.style.webkitBackdropFilter = 'none';
    }
    h.classList.add('lg-host');

    const layer = (name) => {
      const el = document.createElement('div');
      el.className = `lg-layer lg-${name}`;
      el.setAttribute('aria-hidden', 'true');
      return el;
    };
    this.layers = { optic: layer('optic'), tint: layer('tint'), depth: layer('depth'), spec: layer('spec'), rim: layer('rim') };
    // Appended (not prepended) so :first-child / * + * rules on the content keep working.
    h.append(...Object.values(this.layers));

    this.source = typeof this.opts.source === 'string' ? document.querySelector(this.opts.source) : this.opts.source;
    if (this.opts.source && !this.source) console.warn('[liquid-glass] source not found:', this.opts.source);
    this.mode = resolveMode(this.opts.mode, this.source);
    if (this.mode === 'dom') this.mountClone();

    this.applyVars();
    this.writeLighting();
    this.rebuild();
    this.listen();
  }

  mountClone() {
    const c = this.source.cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    c.querySelectorAll('video,audio').forEach((m) => {
      m.muted = true;
      m.removeAttribute('autoplay');
      m.pause?.();
    });
    // Glass inside the copied source would refract itself — hide every glass host in the copy.
    c.querySelectorAll('[data-lg]').forEach((n) => (n.style.visibility = 'hidden'));
    if (c.hasAttribute('data-lg')) c.style.visibility = 'hidden';
    c.setAttribute('aria-hidden', 'true');
    c.setAttribute('inert', '');
    c.classList.add('lg-clone');

    // The frame stands in for the source's containing block, so % padding/margins inside
    // the copy resolve against the same width as the original and text wraps identically.
    // It starts from the body's inherited text styles, as the original does.
    const frame = document.createElement('div');
    const b = getComputedStyle(document.body);
    frame.className = 'lg-frame';
    frame.style.cssText =
      `all:initial;display:block;position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;` +
      `font-family:${b.fontFamily};font-size:${b.fontSize};font-weight:${b.fontWeight};font-style:${b.fontStyle};` +
      `line-height:${b.lineHeight};letter-spacing:${b.letterSpacing};color:${b.color};direction:${b.direction};text-align:${b.textAlign}`;

    // Box-less replica of the source's ancestors, so selectors like `.hero .bg` still match the copy.
    let inner = frame;
    const chain = [];
    for (let a = this.source.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) chain.unshift(a);
    for (const a of chain) {
      const s = a.cloneNode(false);
      s.removeAttribute('data-lg');
      s.style.setProperty('display', 'contents', 'important');
      inner.appendChild(s);
      inner = s;
    }
    inner.appendChild(c);

    // Shadow root: the copy sits inside the glass host, and without this the host's own
    // descendant rules (`.card p { margin … }`) would restyle it and break registration.
    const root = this.layers.optic.shadowRoot || this.layers.optic.attachShadow({ mode: 'open' });
    const { sheets, nodes } = documentSheets(this.staleSheets);
    this.staleSheets = false;
    root.adoptedStyleSheets = sheets;
    root.replaceChildren(...nodes.map((n) => n.cloneNode(true)), frame);
    this.frame = frame;
    this.clone = c;
  }

  // Style lookups happen here, once per rebuild; syncClone() then only reads rects on scroll.
  measureContainingBlock() {
    const s = this.source, pos = getComputedStyle(s).position;
    if (pos === 'fixed') return (this.cbInfo = { fixed: true });
    const el = pos === 'absolute' ? s.offsetParent || document.body : s.parentElement || document.body;
    const cs = getComputedStyle(el), px = (v) => (pos === 'absolute' ? 0 : parseFloat(v) || 0);
    this.cbInfo = { el, pl: px(cs.paddingLeft), pt: px(cs.paddingTop), pr: px(cs.paddingRight), pb: px(cs.paddingBottom) };
  }

  containingBlock() {
    const i = this.cbInfo;
    if (i.fixed) return { w: innerWidth, h: innerHeight, x: 0, y: 0 };
    const p = i.el, r = p.getBoundingClientRect();
    return {
      w: p.clientWidth - i.pl - i.pr,
      h: p.clientHeight - i.pt - i.pb,
      x: r.left + p.clientLeft + i.pl,
      y: r.top + p.clientTop + i.pt,
    };
  }

  /** Re-copy the source after its content changed (dom mode). */
  refreshSource() {
    if (this.mode !== 'dom') return;
    this.staleSheets = true;
    this.mountClone();
    this.applyOptic();
    this.syncClone();
  }

  /** Change any parameter at runtime: blur, refraction, thickness, opacity, tint, … */
  set(params) {
    if (params.preset) Object.assign(this.params, PRESETS[params.preset] || {});
    for (const k of PARAM_KEYS) if (params[k] !== undefined) this.params[k] = params[k];
    this.applyVars();
    this.rebuild();
  }

  applyVars() {
    const p = this.params, s = this.host.style;
    const noBackdrop = !CSS.supports('backdrop-filter', 'blur(1px)') && !CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
    // A fallback with nothing behind it to blur still needs a readable surface.
    const opacity = this.mode === 'fallback' ? (noBackdrop ? 0.55 : Math.max(p.opacity, 0.08)) : p.opacity;
    s.setProperty('--lg-tint', p.tint);
    s.setProperty('--lg-opacity', String(opacity));
    s.setProperty('--lg-thick', `${p.thickness}px`);
    s.setProperty('--lg-spec', String(p.specular));
    s.setProperty('--lg-int', String(p.interaction));
  }

  resolveRadius(w, h) {
    if (this.params.radius != null) return Math.min(this.params.radius, w / 2, h / 2);
    const raw = getComputedStyle(this.host).borderTopLeftRadius.split(' ')[0];
    const r = raw.endsWith('%') ? (parseFloat(raw) / 100) * Math.min(w, h) : parseFloat(raw) || 0;
    return Math.min(r, w / 2, h / 2);
  }

  rebuild() {
    const h = this.host, w = h.clientWidth, ht = h.clientHeight; // padding box = where the layers sit
    if (!w || !ht) return;
    const cs = getComputedStyle(h);
    this.border = { left: parseFloat(cs.borderLeftWidth) || 0, top: parseFloat(cs.borderTopWidth) || 0 };
    const p = this.params;
    const radius = this.resolveRadius(w, ht);
    const bezel = Math.min(p.thickness, Math.min(w, ht) / 2 - 1);
    const key = [w, ht, radius, bezel, p.profile, this.opts.ior, this.opts.lightAngle].join();
    if (key !== this.mapKey) {
      this.maps = buildMaps({ width: w, height: ht, radius, bezel, profile: p.profile, ior: this.opts.ior, lightAngle: this.opts.lightAngle });
      this.mapKey = key;
      this.layers.spec.style.setProperty('--lg-spec-map', `url("${this.maps.specular}")`);
    }
    this.size = { w, h: ht };
    if (this.mode !== 'fallback') this.writeFilter();
    this.applyOptic();
    if (this.mode === 'dom') {
      this.measureContainingBlock();
      this.syncClone();
    }
  }

  writeFilter() {
    const { w, h } = this.size, p = this.params, map = this.maps.displacement;
    // Fresh id every time: Safari caches filter output by id and would keep the old map.
    const id = `${this.id}-${++this.version}`;
    const c = Math.max(0, p.chroma), scale = p.refraction;
    const disp = (s, res) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${s.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="${res}"/>`;
    const only = (ch, inp, res) =>
      `<feColorMatrix in="${inp}" type="matrix" values="${ch === 'r' ? 1 : 0} 0 0 0 0 0 ${ch === 'g' ? 1 : 0} 0 0 0 0 0 ${ch === 'b' ? 1 : 0} 0 0 0 0 0 1 0" result="${res}"/>`;
    // Chromatic aberration: each channel refracts by a slightly different amount, then they are summed.
    const body =
      c > 0.001
        ? disp(scale * (1 + c), 'dr') + only('r', 'dr', 'r') +
          disp(scale, 'dg') + only('g', 'dg', 'g') +
          disp(scale * (1 - c), 'db') + only('b', 'db', 'b') +
          '<feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>' +
          '<feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1" result="rgb"/>'
        : disp(scale, 'rgb');
    const markup =
      `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
      `<feImage href="${map}" xlink:href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>` +
      body +
      `<feColorMatrix in="rgb" type="saturate" values="${p.saturation}"/></filter>`;
    const holder = document.createElementNS(SVG_NS, 'svg');
    holder.innerHTML = markup;
    const old = this.filterEl;
    this.filterEl = holder.firstElementChild;
    defs().appendChild(this.filterEl);
    this.filterId = id;
    if (old) requestAnimationFrame(() => old.remove()); // remove after the new one is in use: no flash
  }

  applyOptic() {
    const p = this.params, o = this.layers.optic.style;
    const blur = p.blur > 0.05 ? `blur(${p.blur}px)` : '';
    if (this.mode === 'backdrop') {
      // Blur first (Chromium handles the edges), then refraction samples inward from the blurred backdrop.
      o.backdropFilter = `${blur} url(#${this.filterId})`.trim();
    } else if (this.mode === 'dom') {
      o.filter = `url(#${this.filterId})`;
      // Blur the copy, not the lens: the copy extends past the lens, so its edges stay clean.
      if (this.clone) this.clone.style.filter = blur || 'none';
    } else {
      o.backdropFilter = o.webkitBackdropFilter = `blur(${Math.max(p.blur, 6)}px) saturate(${p.saturation})`;
    }
  }

  syncClone() {
    if (!this.clone || !this.source || !this.cbInfo || !this.visible) return;
    const h = this.host, hr = h.getBoundingClientRect(), sr = this.source.getBoundingClientRect();
    // The host may be scaled by the hover spring; divide it out so the copy stays registered.
    const sx = hr.width / (h.offsetWidth || 1) || 1, sy = hr.height / (h.offsetHeight || 1) || 1;
    const cb = this.containingBlock();
    const f = this.frame.style, c = this.clone.style;
    f.width = `${cb.w}px`;
    f.height = `${cb.h}px`;
    f.transform = `translate3d(${(cb.x - hr.left) / sx - this.border.left}px, ${(cb.y - hr.top) / sy - this.border.top}px, 0) scale(${1 / sx}, ${1 / sy})`;
    c.width = `${sr.width}px`;
    c.height = `${sr.height}px`;
    c.transform = `translate3d(${sr.left - cb.x}px, ${sr.top - cb.y}px, 0)`;
  }

  schedule(kind) {
    this.pending.add(kind);
    if (this.pendingFrame) return;
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = 0;
      if (this.pending.has('rebuild')) this.rebuild();
      else if (this.pending.has('sync')) this.syncClone();
      this.pending.clear();
    });
  }

  on(target, type, fn, opts = { passive: true }) {
    target.addEventListener(type, fn, opts);
    this.cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  listen() {
    const h = this.host, sp = this.springs;
    const point = (e) => {
      const r = h.getBoundingClientRect(), k = this.params.interaction;
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      sp.px.target = REST.px + (px - REST.px) * k;
      sp.py.target = REST.py + (py - REST.py) * k;
      this.kick();
    };
    const release = () => {
      if (!sp.press.target) return;
      sp.press.target = 0;
      this.kick();
    };
    this.on(h, 'pointerenter', (e) => {
      sp.hover.target = 1;
      point(e);
    });
    this.on(h, 'pointermove', point);
    this.on(h, 'pointerleave', () => {
      sp.hover.target = sp.press.target = 0;
      sp.px.target = REST.px;
      sp.py.target = REST.py;
      this.kick();
    });
    this.on(h, 'pointerdown', () => {
      sp.press.target = 1;
      this.kick();
    });
    this.on(window, 'pointerup', release);
    this.on(window, 'pointercancel', release);

    this.ro = new ResizeObserver(() => this.schedule('rebuild'));
    this.ro.observe(h);
    // Off-screen glass does no work: no filter pass, no scroll syncing.
    this.io = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.layers.optic.style.display = this.visible ? '' : 'none';
      if (this.visible && this.mode === 'dom') this.syncClone();
    }, { rootMargin: '100px' });
    this.io.observe(h);
    if (this.mode === 'dom') {
      this.ro.observe(this.source);
      // Capture catches scrolling inside nested scroll containers too.
      this.on(window, 'scroll', () => this.schedule('sync'), { capture: true, passive: true });
      this.on(window, 'resize', () => this.schedule('sync'));
    }
  }

  kick() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  tick(t) {
    const dt = Math.min((t - this.last) / 1000, 1 / 30);
    this.last = t;
    const reduced = this.motion.matches;
    let settled = true;
    for (const s of Object.values(this.springs)) {
      if (reduced) {
        s.x = s.target;
        s.v = 0;
      } else if (!s.step(dt)) settled = false;
    }
    this.writeLighting();
    this.frame = settled ? 0 : requestAnimationFrame((n) => this.tick(n));
  }

  writeLighting() {
    const { px, py, hover, press } = this.springs, s = this.host.style;
    s.setProperty('--lg-px', px.x.toFixed(4));
    s.setProperty('--lg-py', py.x.toFixed(4));
    s.setProperty('--lg-hover', hover.x.toFixed(4));
    s.setProperty('--lg-press', press.x.toFixed(4));
    // Rim gradient runs away from the light: bright on the pointer side, faint opposite.
    const angle = (Math.atan2(0.5 - px.x, -(0.5 - py.x)) * 180) / Math.PI;
    s.setProperty('--lg-angle', `${angle.toFixed(1)}deg`);
    if (this.opts.lift && !this.motion.matches) {
      const k = this.params.interaction;
      const sx = 1 + 0.01 * hover.x * k + 0.012 * press.x * k;
      const sy = 1 + 0.01 * hover.x * k - 0.022 * press.x * k;
      s.scale = hover.x || press.x ? `${sx.toFixed(4)} ${sy.toFixed(4)}` : this.saved.scale;
      if (this.mode === 'dom') this.syncClone();
    }
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.pendingFrame);
    this.cleanups.forEach((fn) => fn());
    this.ro?.disconnect();
    this.io?.disconnect();
    Object.values(this.layers).forEach((l) => l.remove());
    this.filterEl?.remove();
    const h = this.host;
    Object.assign(h.style, this.saved);
    ['--lg-tint', '--lg-opacity', '--lg-thick', '--lg-spec', '--lg-int', '--lg-px', '--lg-py', '--lg-hover', '--lg-press', '--lg-angle'].forEach((v) =>
      h.style.removeProperty(v),
    );
    h.classList.remove('lg-host');
    h.removeAttribute('data-lg');
  }
}

/** Turn one container into glass. Returns a controller: { mode, set(), refreshSource(), destroy() }. */
export function createLiquidGlass(el, options) {
  return new LiquidGlass(el, options);
}

/** Turn every match of a selector into glass. Marks all hosts first so copies hide every glass. */
export function applyLiquidGlass(selector, options) {
  const els = [...document.querySelectorAll(selector)];
  els.forEach((el) => el.setAttribute('data-lg', ''));
  return els.map((el) => new LiquidGlass(el, options));
}
