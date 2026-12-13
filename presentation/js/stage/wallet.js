/* =========================================================
   The wallet
   ---------------------------------------------------------
   WAFFR's wallet mark built as a soft, chunky object: a puffy cream
   shell whose rounded edges, front and back, are the mark's thin green
   outline, a cream face set into each, thread stitches, the
   strap that wraps round the right edge with its snap, the card
   rising out of the top, and the mouth. Proportions come from the
   logo artwork (assets/brand/waffr_logo.png, 720 px canvas), so the
   object reads as the brand mark from the front. No model files: a
   handful of extruded and lathed shapes.

   The mouth is the app's own: the seven poses of the wallet mascot
   (lib/widgets/brand/waffr_mouth.dart), from the logo's widest smile
   down to a clear frown. `mood` picks the pose (1 = the logo's smile,
   0 = sad) and `smile` is how much of the mouth has arrived.
   ========================================================= */
import * as THREE from '../../vendor/three.min.js';
import { clamp } from '../lib/util.js';

const PX = 1 / 100;                    // logo pixels -> local units
const CX = 344.5, CY = 409.5;          // body center in logo pixels
const X = (px) => (px - CX) * PX;
const Y = (py) => -(py - CY) * PX;     // logo y runs down
const HEIGHT = 6.81;                   // logo art height (19..700 px) in local units

export const WALLET_GREEN = '#135239';
export const WALLET_CREAM = '#F3E9DA';

/* The shell: outer size, corner radius, depth, and how round its edges are. */
const W = 6.06, H = 5.82, R = .98, D = 1.4, PUFF = .27;
const FRONT = D / 2;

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

const extrude = (shape, depth, bevel = .04, segments = 4, curve = 22) => new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: segments, curveSegments: curve,
});

/* A slab whose outer size is exactly w x h x d, with edges rounded by `puff`. */
function slab(w, h, r, d, puff, segments = 8) {
    const geo = extrude(roundedRect(w - 2 * puff, h - 2 * puff, Math.max(r - puff, .05)), d - 2 * puff, puff, segments, 28);
    geo.translate(0, 0, -(d / 2 - puff));
    return geo;
}

/* Points along a rounded rectangle, clockwise from the top-left of the top edge. */
function roundedRectPath(w, h, r, count) {
    const straightW = w - 2 * r, straightH = h - 2 * r, arc = Math.PI * r / 2;
    const perimeter = 2 * (straightW + straightH) + 4 * arc;
    const segs = [
        [straightW, (t) => [-w / 2 + r + t, h / 2, 0]],
        [arc, (t) => { const a = Math.PI / 2 - t / r; return [w / 2 - r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r, a - Math.PI / 2]; }],
        [straightH, (t) => [w / 2, h / 2 - r - t, -Math.PI / 2]],
        [arc, (t) => { const a = -t / r; return [w / 2 - r + Math.cos(a) * r, -h / 2 + r + Math.sin(a) * r, a - Math.PI / 2]; }],
        [straightW, (t) => [w / 2 - r - t, -h / 2, Math.PI]],
        [arc, (t) => { const a = -Math.PI / 2 - t / r; return [-w / 2 + r + Math.cos(a) * r, -h / 2 + r + Math.sin(a) * r, a - Math.PI / 2]; }],
        [straightH, (t) => [-w / 2, -h / 2 + r + t, Math.PI / 2]],
        [arc, (t) => { const a = Math.PI - t / r; return [-w / 2 + r + Math.cos(a) * r, h / 2 - r + Math.sin(a) * r, a - Math.PI / 2]; }],
    ];
    const out = [];
    for (let i = 0; i < count; i++) {
        let d = (i + .5) * perimeter / count;
        for (const [length, at] of segs) {
            if (d <= length) { out.push(at(d)); break; }
            d -= length;
        }
    }
    return { points: out, step: perimeter / count };
}

/* ---------- The mouth: the app's poses, in logo pixels (720 px canvas) ---------- */
const MOUTH_CX = 325.75;
// [halfWidth, cornerY, upperDepth, lowerDepth, upperPull, lowerPull], sad -> excellent
const POSES = [
    [105, 494, -68, -28, .2, .49],        // sad
    [107, 475, -31, 9, .26, .44],         // uneasy
    [111, 458.5, -4, 38, .36, .36],       // neutral
    [118, 445, 26, 66, .41, .3],          // content
    [126, 431, 56, 98, .46, .24],         // pleased
    [136, 418, 84, 135, .49, .2],         // happy
    [150.75, 403.25, 109, 171.5, .49, .2],// excellent (the logo's own smile)
];

function mouthPose(mood) {
    const t = clamp(mood) * (POSES.length - 1), i = Math.min(Math.floor(t), POSES.length - 2), k = t - i;
    return POSES[i].map((v, j) => v + (POSES[i + 1][j] - v) * k);
}

/* The mouth as a shape centred on its own middle (so it can grow from there). */
function mouthGeometry(mood) {
    const [hw, cy, up, low, upPull, lowPull] = mouthPose(mood);
    const mid = cy + (up + low) * .375;      // the middle of the two lips, to centre the shape
    const px = (v) => v * PX, py = (v) => -(v - mid) * PX;
    const s = new THREE.Shape();
    s.moveTo(px(-hw), py(cy));
    s.bezierCurveTo(px(-hw + upPull * hw), py(cy + up), px(hw - upPull * hw), py(cy + up), px(hw), py(cy));
    s.bezierCurveTo(px(hw - lowPull * hw), py(cy + low), px(-hw + lowPull * hw), py(cy + low), px(-hw), py(cy));
    const geo = extrude(s, .07, .022, 3, 26);
    return { geo, x: X(MOUTH_CX), y: Y(mid) };
}

export class Wallet {
    constructor() {
        this.rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, show: 0, smile: 1, mood: 1, card: 0, stitch: 1, float: 1 };
        this.state = { ...this.rest };
        this.disposables = [];

        // Soft, slightly glossy surfaces in the logo's own two colours: a moulded toy rather than leather.
        const green = new THREE.MeshPhysicalMaterial({ color: WALLET_GREEN, roughness: .46, metalness: 0, clearcoat: .42, clearcoatRoughness: .34, sheen: .1, sheenColor: new THREE.Color('#2C6438'), sheenRoughness: .6 });
        const cream = new THREE.MeshPhysicalMaterial({ color: WALLET_CREAM, roughness: .55, metalness: 0, clearcoat: .28, clearcoatRoughness: .45 });
        this.materials = { green, cream };
        this.disposables.push(green, cream);
        const mesh = (geo, mat) => { this.disposables.push(geo); return new THREE.Mesh(geo, mat); };

        this.root = new THREE.Group();     // placed by the scene pose
        this.tilt = new THREE.Group();     // idle float and pointer response
        this.model = new THREE.Group();    // the wallet in logo units, normalized to height 1
        this.model.scale.setScalar(1 / HEIGHT);
        // Center the whole mark (card included) on the origin.
        this.model.position.set(-X((42 + 677) / 2) / HEIGHT, -Y((19 + 700) / 2) / HEIGHT, 0);
        this.root.add(this.tilt); this.tilt.add(this.model);

        /* The card rising out of the top (rotated about 16 degrees), in the same moulded style:
           4.0 x 3.0 with a 0.38 green edge, as drawn in the logo. */
        this.card = new THREE.Group();
        const cardAngle = THREE.MathUtils.degToRad(16.2);
        this.card.position.set(X(378), Y(204), -.06);
        this.card.rotation.z = cardAngle;
        const cardBody = mesh(slab(4.0, 3.0, .42, .28, .1, 6), cream);
        const cardFront = mesh(slab(4.0, 3.0, .42, .22, .1, 6), green);     // thin green edges, front and back
        const cardBack = mesh(slab(4.0, 3.0, .42, .22, .1, 6), green);
        cardFront.position.z = .1; cardBack.position.z = -.1;
        const cardFace = mesh(extrude(roundedRect(3.15, 2.15, .18), .02, .045, 4), cream);
        cardFace.position.z = .2;
        const cardRear = mesh(extrude(roundedRect(3.15, 2.15, .18), .02, .045, 4), cream);
        cardRear.rotation.y = Math.PI; cardRear.position.z = -.2;
        this.card.add(cardBody, cardFront, cardBack, cardFace, cardRear);
        this.cardHome = this.card.position.clone();
        this.cardUp = new THREE.Vector3(-Math.sin(cardAngle), Math.cos(cardAngle), 0);
        this.model.add(this.card);

        /* The cream shell. Its rounded edges, front and back, are the green outline of the mark
           (0.37 wide from the front, as in the logo); the sides between them stay cream, and a
           cream face is set into each edge. The slabs overlap inside each other, so no faces coincide. */
        const EDGE = 2 * PUFF + .03, INSET = .2;
        const shell = new THREE.Group();
        const body = mesh(slab(W, H, R, D - 2 * INSET, PUFF, 10), cream);
        const rimFront = mesh(slab(W, H, R, EDGE, PUFF, 10), green);
        const rimBack = mesh(slab(W, H, R, EDGE, PUFF, 10), green);
        rimFront.position.z = FRONT - EDGE / 2; rimBack.position.z = -(FRONT - EDGE / 2);
        const faceShape = () => extrude(roundedRect(5.32 - .12, 5.07 - .12, .55), .03, .06, 5, 28);   // 5.32 x 5.07 once bevelled
        const panel = mesh(faceShape(), cream);
        panel.position.z = FRONT - .03;
        const rear = mesh(faceShape(), cream);
        rear.rotation.y = Math.PI; rear.position.z = -(FRONT - .03);
        shell.add(body, rimFront, rimBack);
        this.model.add(shell, panel, rear);

        /* Stitching: thin thread dashes on the logo's own path, half sunk into the face. */
        const { points } = roundedRectPath(4.75, 4.49, .5, 34);
        const stitchGeo = new THREE.CapsuleGeometry(.052, .22, 5, 12);
        stitchGeo.rotateZ(Math.PI / 2);
        stitchGeo.scale(1, 1, .8);
        this.disposables.push(stitchGeo);
        this.stitches = new THREE.InstancedMesh(stitchGeo, green, points.length);
        this.stitchPoints = points;
        this.stitches.position.set(0, 0, FRONT + .065);
        this.model.add(this.stitches);

        /* The mouth (rebuilt when the mood changes). */
        this.smile = new THREE.Mesh(new THREE.BufferGeometry(), green);
        this.smile.position.z = FRONT + .05;
        this.model.add(this.smile);
        this.#buildMouth(1);

        /* The clasp, to the logo's outline: a tab with a round left end that reaches past the right
           edge (499..678 px wide, 1.26 high), the strap behind it that wraps the side to the back,
           and the cream snap in the middle of the round end. */
        const ty = Y(404), hh = .63, xc = X(562), xr = X(678), b = .07, cr = .24;
        const tab = new THREE.Shape();
        tab.moveTo(xc, -(hh - b));
        tab.lineTo(xr - cr, -(hh - b)); tab.absarc(xr - cr, -(hh - cr), cr - b, -Math.PI / 2, 0, false);
        tab.lineTo(xr - b, hh - cr); tab.absarc(xr - cr, hh - cr, cr - b, 0, Math.PI / 2, false);
        tab.lineTo(xc, hh - b); tab.absarc(xc, 0, hh - b, Math.PI / 2, Math.PI * 1.5, false);
        const tabMesh = mesh(extrude(tab, .1, b, 5, 32), green);              // 0.24 thick once bevelled
        tabMesh.position.set(0, ty, FRONT - .02 + b);
        const sideW = xr - .01 - (W / 2 - .14);
        const side = mesh(slab(sideW, 2 * hh, .2, D + .3, b, 5), green);
        side.position.set(W / 2 - .14 + sideW / 2, ty, -.05);
        const flap = mesh(slab(1.1, 2 * hh, .24, .22, b, 5), green);          // where the strap is fixed on the back
        flap.position.set(xr - .01 - .55, ty, -(FRONT + .08));
        const dome = [new THREE.Vector2(0, .1)];
        for (let k = 1; k <= 10; k++) { const a = k / 10 * Math.PI / 2; dome.push(new THREE.Vector2(Math.sin(a) * .245, Math.cos(a) * .1)); }
        dome.push(new THREE.Vector2(.245, -.03));
        const snapGeo = new THREE.LatheGeometry(dome.reverse(), 44);
        snapGeo.rotateX(Math.PI / 2);
        const snap = mesh(snapGeo, cream);
        snap.position.set(X(560.5), ty, FRONT + .22);
        this.model.add(tabMesh, side, flap, snap);

        this.root.visible = false;
        this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
        this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
        this.#updateStitches(1);
    }

    #buildMouth(mood) {
        const { geo, x, y } = mouthGeometry(mood);
        this.smile.geometry.dispose();
        this.smile.geometry = geo;
        this.smile.position.x = x; this.smile.position.y = y;
        this._mood = mood;
    }

    #updateStitches(amount) {
        const n = this.stitchPoints.length;
        for (let i = 0; i < n; i++) {
            const [x, y, rot] = this.stitchPoints[i];
            const k = clamp(amount * (n + 6) - i);          // each stitch pops in turn
            const s = k * k * (3 - 2 * k);
            this._e.set(0, 0, rot); this._q.setFromEuler(this._e);
            this._v.set(x, y, 0); this._s.set(Math.max(s, .0001), Math.max(s, .0001), Math.max(s, .0001));
            this._m.compose(this._v, this._q, this._s);
            this.stitches.setMatrixAt(i, this._m);
        }
        this.stitches.instanceMatrix.needsUpdate = true;
        this._stitch = amount;
    }

    /* time in seconds; pointer in -1..1; motion false = no idle movement */
    update(time, pointer, motion = true) {
        const s = this.state;
        const show = clamp(s.show);
        this.root.visible = show > .002;
        if (!this.root.visible) return;
        this.root.position.set(s.x, s.y, s.z);
        this.root.rotation.set(s.rx, s.ry, s.rz);
        this.root.scale.setScalar(Math.max(s.s * show, .0001));

        const f = motion ? s.float : 0;
        this.tilt.rotation.x = (Math.sin(time * .55) * .045 - pointer.y * .1) * f;
        this.tilt.rotation.y = (Math.sin(time * .4 + 1.3) * .07 + pointer.x * .16) * f;
        this.tilt.position.y = Math.sin(time * .7) * .012 * f;

        const mood = clamp(s.mood ?? 1);
        if (Math.abs(mood - this._mood) > .004) this.#buildMouth(mood);
        const smile = Math.max(s.smile, 0);
        this.smile.visible = smile > .01;
        this.smile.scale.set(Math.max(smile, .001), Math.max(smile, .001), 1);
        this.card.position.copy(this.cardHome).addScaledVector(this.cardUp, s.card * .9);
        if (Math.abs(s.stitch - this._stitch) > .0005) this.#updateStitches(s.stitch);
    }

    dispose() { this.smile.geometry.dispose(); this.disposables.forEach((d) => d.dispose()); }
}
