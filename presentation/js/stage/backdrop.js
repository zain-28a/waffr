/* =========================================================
   Ambient backdrop
   ---------------------------------------------------------
   The app's aurora (lib/widgets/glass/aurora_backdrop.dart) as one
   full-screen shader: the background color with three large, slowly
   drifting radial light fields. Same rest positions, drift, sizes,
   speeds and colors as the app; blended in display space so the
   result matches the app's painter.

   Extras for the presentation:
   - theme: 0 = dark, 1 = light (the identity scene's light moment)
   - spot:  one soft light the scenes can place behind their subject
   - quiet: a band where the light fields are held back, so text
            always sits on a calm surface
   ========================================================= */
import * as THREE from '../../vendor/three.min.js';

const hex = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(1); };
// Colors are used as display (sRGB) values: read them without conversion.
const srgb = (h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

const FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime, uTheme, uIntensity, uVignette;
uniform vec3 uBgDark, uBgLight;
uniform vec3 uDark[3];
uniform vec3 uLight[3];
uniform vec4 uSpot;      // x, y (0..1, y down), radius (of the short side), strength
uniform vec3 uSpotColor;
uniform vec4 uQuiet;     // x, y center (0..1), radius, strength

// rest x, rest y, drift, size  /  speed
const vec4 L0 = vec4(0.12, 0.10, 0.10, 0.95);
const vec4 L1 = vec4(0.92, 0.38, 0.12, 0.85);
const vec4 L2 = vec4(0.25, 0.86, 0.10, 1.00);

float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

// The app's gradient: alpha 1 at the center, .35 at 45% of the radius, 0 at the edge.
float field(vec2 px, vec4 l, float speed, float index) {
    float phase = uTime * speed + index * 2.1;
    vec2 c = vec2(l.x + l.z * cos(phase), l.y + l.z * sin(phase * 1.3)) * uRes;
    float d = distance(px, c) / (min(uRes.x, uRes.y) * l.w);
    float a = d < .45 ? mix(1., .35, d / .45) : mix(.35, 0., (d - .45) / .55);
    return clamp(a, 0., 1.) * smoothstep(1., .82, d);
}

void main() {
    vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
    float shortSide = min(uRes.x, uRes.y);

    vec3 col = mix(uBgDark, uBgLight, uTheme);
    float strength = mix(.46, .62, uTheme) * uIntensity;

    // Hold the light back where the text column sits.
    float q = 1. - uQuiet.w * smoothstep(uQuiet.z, uQuiet.z * .35, distance(px, uQuiet.xy * uRes) / shortSide);

    col = mix(col, mix(uDark[0], uLight[0], uTheme), field(px, L0, .11, 0.) * strength * q);
    col = mix(col, mix(uDark[1], uLight[1], uTheme), field(px, L1, .08, 1.) * strength * q);
    col = mix(col, mix(uDark[2], uLight[2], uTheme), field(px, L2, .06, 2.) * strength * q);

    // One placed light behind the scene's subject.
    float sd = distance(px, uSpot.xy * uRes) / (shortSide * max(uSpot.z, .001));
    float sa = smoothstep(1., 0., sd);
    col = mix(col, uSpotColor, sa * sa * uSpot.w);

    // Soft vignette (dark theme only) and a fine dither against banding.
    vec2 v = vUv - .5;
    col *= 1. - uVignette * (1. - uTheme) * smoothstep(.35, .95, length(v * vec2(1., uRes.y / uRes.x * 1.2 + .4)));
    col += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 190.;

    gl_FragColor = vec4(col, 1.);
}`;

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`;

export class Backdrop {
    constructor() {
        this.rest = { theme: 0, intensity: 1, vignette: .5, spotX: .5, spotY: .5, spotR: .5, spotA: 0, quietX: .5, quietY: .5, quietR: .6, quietA: 0 };
        this.state = { ...this.rest };
        this.uniforms = {
            uRes: { value: new THREE.Vector2(1, 1) },
            uTime: { value: 0 },
            uTheme: { value: 0 },
            uIntensity: { value: 1 },
            uVignette: { value: .5 },
            uBgDark: { value: srgb('#0F1010') },
            uBgLight: { value: srgb('#EEF1ED') },
            uDark: { value: [srgb('#1E6233'), srgb('#155A4C'), srgb('#2A5422')] },
            uLight: { value: [srgb('#B8E0BD'), srgb('#B7DFD3'), srgb('#D2E8C6')] },
            uSpot: { value: new THREE.Vector4(.5, .5, .5, 0) },
            uSpotColor: { value: srgb('#2C6438') },
            uQuiet: { value: new THREE.Vector4(.5, .5, .6, 0) },
        };
        const geo = new THREE.PlaneGeometry(2, 2);
        const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false, toneMapped: false });
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = -100;
    }

    resize(w, h) { this.uniforms.uRes.value.set(w, h); }

    update(time) {
        const s = this.state, u = this.uniforms;
        u.uTime.value = time;
        u.uTheme.value = s.theme;
        u.uIntensity.value = s.intensity;
        u.uVignette.value = s.vignette;
        u.uSpot.value.set(s.spotX, s.spotY, s.spotR, s.spotA);
        u.uQuiet.value.set(s.quietX, s.quietY, s.quietR, s.quietA);
    }

    dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export { hex, srgb };
