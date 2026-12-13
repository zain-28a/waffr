/* =========================================================
   Slabs: phones and signature cards
   ---------------------------------------------------------
   Phone: a dark rounded body carrying a genuine WAFFR screenshot. The
   screen is unlit and unfiltered, so the interface stays exactly as
   captured; only a faint moving sheen sits on the glass.

   Card: the signature green balance-card surface, drawn the way the
   app draws it (lib/screens/offline/home/dashboard_hero.dart): the
   three-stop gradient, a white corner light, a faint teal light in
   the opposite corner, the dashed stitching inset and a thin rim.
   It can also carry an image on its face.

   Image textures are sampled as display values and written straight
   to the screen, so colors match the source files.
   ========================================================= */
import * as THREE from '../../vendor/three.min.js';
import { clamp } from '../lib/util.js';

export const SCREEN_ASPECT = 640 / 1385;

function roundedRect(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
}

const FACE_VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormal;
void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    vView = -mv.xyz;
    vNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * mv;
}`;

/* ---------- Phone ---------- */

const SCREEN_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormal;
uniform sampler2D uA, uB;
uniform float uMix, uWipe, uDim, uHasA, uHasB, uSheen, uAspect, uRadius;
uniform vec3 uOff;

float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

void main() {
    vec2 p = (vUv - .5) * vec2(uAspect, 1.);
    float d = sdRound(p, vec2(uAspect, 1.) * .5, uRadius);
    float aa = fwidth(d);
    float mask = smoothstep(aa, -aa, d);
    if (mask < .01) discard;

    vec3 a = mix(uOff, texture2D(uA, vUv).rgb, uHasA);
    vec3 b = mix(uOff, texture2D(uB, vUv).rgb, uHasB);
    // uWipe 0: cross-fade. uWipe 1: a soft diagonal wipe from the top-right (RTL start).
    float edge = (1. - vUv.x) * .55 + (1. - vUv.y) * .45;
    float w = smoothstep(uMix * 1.3 - .3, uMix * 1.3, edge);
    float m = mix(uMix, 1. - w, uWipe);
    vec3 col = mix(a, b, clamp(m, 0., 1.));

    // Sheen: a broad soft highlight that slides as the phone turns.
    vec3 n = normalize(vNormal), v = normalize(vView);
    float facing = dot(n, v);
    float band = smoothstep(.34, 0., abs((vUv.x - .5) * .8 + (vUv.y - .5) * .55 + (n.x - v.x * .35) * 1.6));
    col += vec3(.85, 1., .92) * band * uSheen * (.05 + .09 * (1. - facing));
    col *= mix(1., .32, uDim);
    gl_FragColor = vec4(col, mask);
}`;

export class Phone {
    constructor(placeholder) {
        this.rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, show: 0, dim: 0, mix: 0, sheen: 1 };
        this.state = { ...this.rest };
        this.group = new THREE.Group();
        this.group.visible = false;

        const bezel = .016;
        const sh = 1 - bezel * 2, sw = sh * SCREEN_ASPECT;
        const bw = sw + bezel * 2, depth = .038;

        const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(bw, 1, .062), { depth, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 18 });
        bodyGeo.translate(0, 0, -depth - .008);
        this.bodyMat = new THREE.MeshPhysicalMaterial({ color: '#0E1211', roughness: .32, metalness: .75, clearcoat: .6, clearcoatRoughness: .3 });
        this.body = new THREE.Mesh(bodyGeo, this.bodyMat);

        this.uniforms = {
            uA: { value: placeholder }, uB: { value: placeholder },
            uMix: { value: 0 }, uWipe: { value: 0 }, uDim: { value: 0 },
            uHasA: { value: 0 }, uHasB: { value: 0 }, uSheen: { value: 1 },
            uAspect: { value: SCREEN_ASPECT }, uRadius: { value: .05 },
            uOff: { value: new THREE.Vector3(.055, .066, .062) },
        };
        const screenGeo = new THREE.PlaneGeometry(sw, sh);
        this.screenMat = new THREE.ShaderMaterial({ vertexShader: FACE_VERT, fragmentShader: SCREEN_FRAG, uniforms: this.uniforms, transparent: true, toneMapped: false });
        this.screen = new THREE.Mesh(screenGeo, this.screenMat);
        this.screen.position.z = .0015;
        this.group.add(this.body, this.screen);
        this.current = null;
    }

    /* Show a texture now (no transition). */
    set(texture) {
        this.current = texture;
        this.uniforms.uA.value = texture; this.uniforms.uHasA.value = texture ? 1 : 0;
        this.uniforms.uMix.value = 0; this.state.mix = 0;
    }

    /* Prepare a transition to another texture; tween state.mix 0 -> 1 to play it,
       then call settle(). wipe: 0 cross-fade, 1 diagonal wipe. */
    prepare(texture, wipe = 0) {
        this.next = texture;
        this.uniforms.uB.value = texture; this.uniforms.uHasB.value = texture ? 1 : 0;
        this.uniforms.uWipe.value = wipe;
    }

    settle() { if (this.next !== undefined) { this.set(this.next); this.next = undefined; } }

    update() {
        const s = this.state, show = clamp(s.show);
        this.group.visible = show > .002;
        if (!this.group.visible) return;
        this.group.position.set(s.x, s.y, s.z);
        this.group.rotation.set(s.rx, s.ry, s.rz);
        this.group.scale.setScalar(Math.max(s.s * show, .0001));
        this.uniforms.uMix.value = s.mix;
        this.uniforms.uDim.value = s.dim;
        this.uniforms.uSheen.value = s.sheen;
    }

    dispose() { this.body.geometry.dispose(); this.bodyMat.dispose(); this.screen.geometry.dispose(); this.screenMat.dispose(); }
}

/* ---------- Signature card ---------- */

const CARD_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
varying vec3 vView;
varying vec3 vNormal;
uniform float uAspect, uRadius, uDim, uStitch, uTexMix, uTexAspect, uGlow;
uniform sampler2D uTex;
uniform vec2 uLean;

float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

void main() {
    // Card space: x 0..1 across the width (left to right), y 0..aspect down from the top.
    vec2 c = vec2(vUv.x, (1. - vUv.y) * uAspect);
    vec2 p = c - vec2(.5, uAspect * .5);
    vec2 hs = vec2(.5, uAspect * .5);
    float d = sdRound(p, hs, uRadius);
    float aa = fwidth(d);
    float mask = smoothstep(aa, -aa, d);
    if (mask < .01) discard;

    // Base: #2C6438 -> #1C4624 -> #133B2E from the top-left to the bottom-right.
    float t = clamp(dot(c, vec2(1., uAspect)) / (1. + uAspect * uAspect), 0., 1.);
    vec3 g1 = vec3(.1725, .3922, .2196), g2 = vec3(.1098, .2745, .1412), g3 = vec3(.0745, .2314, .1804);
    vec3 col = t < .5 ? mix(g1, g2, t * 2.) : mix(g2, g3, t * 2. - 2. + 1.);

    // Corner lights; they move against the lean, like the app's card.
    vec2 l1 = vec2(.86, .02 * uAspect) - uLean * .12;
    vec2 l2 = vec2(.08, uAspect) - uLean * .10;
    col = mix(col, vec3(1.), .18 * smoothstep(.72, 0., distance(c, l1)));
    col = mix(col, vec3(.388, .839, .776), .24 * smoothstep(.60, 0., distance(c, l2)));

    // Optional image on the face (cover fit), under the stitching.
    if (uTexMix > .001) {
        float ca = 1. / uAspect;
        vec2 uv = vUv - .5;
        if (uTexAspect > ca) uv.x *= ca / uTexAspect; else uv.y *= uTexAspect / ca;
        col = mix(col, texture2D(uTex, uv + .5).rgb, uTexMix);
    }

    // Stitching: dashed rounded outline, 9 on / 8 off.
    float inset = .028, sr = max(uRadius - inset, .01);
    float sd = sdRound(p, hs - inset, sr);
    vec2 q = abs(p) - (hs - inset - sr);
    float arc = (q.x > 0. && q.y > 0.) ? atan(q.y, q.x) * sr : (q.x > q.y ? p.y : p.x);
    float dash = step(fract(arc / .052 + .25), 9. / 17.);
    float lw = .0034;
    float line = smoothstep(lw + aa, lw - aa, abs(sd)) * dash * step(sd, lw * 3.);
    col = mix(col, vec3(1.), line * .2 * uStitch * (1. - uTexMix * .6));

    // Bottom shade and the rim light along the edge.
    col *= 1. - .14 * smoothstep(.72, 1., c.y / uAspect);
    float rim = smoothstep(.006 + aa, .0, -d);
    float rimDir = dot(normalize(p + 1e-5), normalize(vec2(-.7, -1.)));
    col = mix(col, vec3(1.), rim * (.1 + .5 * smoothstep(-.2, 1., rimDir)));

    col += vec3(.62, .85, .65) * uGlow * .12;
    col *= mix(1., .3, uDim);
    gl_FragColor = vec4(col, mask);
}`;

export class Card {
    /* aspect = height / width. The card is 1 unit wide. */
    constructor(placeholder, aspect = .6) {
        this.aspect = aspect;
        this.rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, show: 0, dim: 0, face: 0, stitch: 1, glow: 0 };
        this.state = { ...this.rest };
        this.group = new THREE.Group();
        this.group.visible = false;
        const radius = .088, depth = .03;

        const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(1, aspect, radius), { depth, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 3, curveSegments: 18 });
        bodyGeo.translate(0, 0, -depth - .006);
        this.bodyMat = new THREE.MeshPhysicalMaterial({ color: '#103524', roughness: .5, metalness: .1, clearcoat: .4, clearcoatRoughness: .4 });
        this.body = new THREE.Mesh(bodyGeo, this.bodyMat);

        this.uniforms = {
            uAspect: { value: aspect }, uRadius: { value: radius }, uDim: { value: 0 }, uStitch: { value: 1 },
            uTex: { value: placeholder }, uTexMix: { value: 0 }, uTexAspect: { value: 1 }, uGlow: { value: 0 },
            uLean: { value: new THREE.Vector2() },
        };
        this.faceMat = new THREE.ShaderMaterial({ vertexShader: FACE_VERT, fragmentShader: CARD_FRAG, uniforms: this.uniforms, transparent: true, toneMapped: false });
        this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, aspect), this.faceMat);
        this.face.position.z = .0012;
        this.group.add(this.body, this.face);
    }

    /* Change the card's proportions (height / width); used before it is shown. */
    setAspect(aspect) {
        if (Math.abs(aspect - this.aspect) < 1e-3) return;
        this.aspect = aspect;
        const radius = this.uniforms.uRadius.value, depth = .03;
        this.body.geometry.dispose(); this.face.geometry.dispose();
        const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(1, aspect, radius), { depth, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 3, curveSegments: 18 });
        bodyGeo.translate(0, 0, -depth - .006);
        this.body.geometry = bodyGeo;
        this.face.geometry = new THREE.PlaneGeometry(1, aspect);
        this.uniforms.uAspect.value = aspect;
    }

    setImage(texture) {
        this.uniforms.uTex.value = texture;
        const img = texture?.image;
        this.uniforms.uTexAspect.value = img ? img.width / img.height : 1;
    }

    update() {
        const s = this.state, show = clamp(s.show);
        this.group.visible = show > .002;
        if (!this.group.visible) return;
        this.group.position.set(s.x, s.y, s.z);
        this.group.rotation.set(s.rx, s.ry, s.rz);
        this.group.scale.setScalar(Math.max(s.s * show, .0001));
        this.uniforms.uDim.value = s.dim;
        this.uniforms.uTexMix.value = s.face;
        this.uniforms.uStitch.value = s.stitch;
        this.uniforms.uGlow.value = s.glow;
        this.uniforms.uLean.value.set(Math.sin(s.ry) * 2.2, -Math.sin(s.rx) * 2.2);
    }

    dispose() { this.body.geometry.dispose(); this.bodyMat.dispose(); this.face.geometry.dispose(); this.faceMat.dispose(); }
}
