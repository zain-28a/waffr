/* =========================================================
   The wallet
   ---------------------------------------------------------
   WAFFR's wallet mark built as a real object: body, cream face with
   raised stitching, the card peeking out behind, the clasp and its
   snap, and the smile. Every measurement comes from the logo artwork
   (assets/brand/waffr_logo.png, 720 px canvas), so the object reads as
   the brand mark from the front and as a small leather wallet from
   any other angle. No model files: a handful of extruded shapes.

   The smile is its own part: in the app the wallet mascot's smile
   reflects the user's financial health, and here it arrives last.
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

const extrude = (shape, depth, bevel = .04, segments = 3) => new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: segments, curveSegments: 20,
});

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

export class Wallet {
    constructor() {
        this.rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, show: 0, smile: 1, card: 0, stitch: 1, float: 1 };
        this.state = { ...this.rest };
        this.disposables = [];

        const green = new THREE.MeshPhysicalMaterial({ color: WALLET_GREEN, roughness: .6, metalness: 0, clearcoat: .3, clearcoatRoughness: .5, sheen: .12, sheenColor: new THREE.Color('#2C6438'), sheenRoughness: .6 });
        const cream = new THREE.MeshPhysicalMaterial({ color: WALLET_CREAM, roughness: .86, metalness: 0 });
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

        /* Card peeking out behind the body (rotated about 16 degrees). */
        this.card = new THREE.Group();
        const cardAngle = THREE.MathUtils.degToRad(16.2);
        this.card.position.set(X(378), Y(204), -.1);
        this.card.rotation.z = cardAngle;
        const cardOuter = mesh(extrude(roundedRect(4.0, 3.0, .42), .1, .03), green);
        const cardInner = mesh(extrude(roundedRect(3.24, 2.24, .22), .02, .012), cream);
        cardOuter.position.z = -.05; cardInner.position.z = .075;
        this.card.add(cardOuter, cardInner);
        this.cardHome = this.card.position.clone();
        this.cardUp = new THREE.Vector3(-Math.sin(cardAngle), Math.cos(cardAngle), 0);
        this.model.add(this.card);

        /* Body and its cream face. */
        const body = mesh(extrude(roundedRect(6.05, 5.81, .98), .44, .06, 4), green);
        body.position.z = -.22;
        const face = mesh(extrude(roundedRect(5.31, 5.06, .61), .03, .02), cream);
        face.position.set(0, Y(410), .275);
        this.model.add(body, face);

        /* Stitching: raised thread dashes on the face. */
        const { points, step } = roundedRectPath(4.71, 4.46, .62, 36);
        const stitchGeo = new THREE.CapsuleGeometry(.052, step * .58, 4, 10);
        stitchGeo.rotateZ(Math.PI / 2);
        this.disposables.push(stitchGeo);
        this.stitches = new THREE.InstancedMesh(stitchGeo, green, points.length);
        this.stitchPoints = points;
        this.stitches.position.set(0, Y(410), .325);
        this.model.add(this.stitches);

        /* Smile. */
        const smileShape = new THREE.Shape();
        smileShape.moveTo(X(175), Y(402));
        smileShape.quadraticCurveTo(X(326), Y(662), X(477), Y(402));
        smileShape.quadraticCurveTo(X(326), Y(566), X(175), Y(402));
        const smileGeo = extrude(smileShape, .03, .015);
        smileGeo.translate(-X(326), -Y(402), 0);    // scale from the middle of the smile's top line
        this.disposables.push(smileGeo);
        this.smile = new THREE.Mesh(smileGeo, green);
        this.smile.position.set(X(326), Y(402), .315);
        this.model.add(this.smile);

        /* Clasp: a strap that wraps round the right edge, with its snap. */
        const tab = new THREE.Shape();
        const tw = 1.78, th = 1.25, tr = th / 2, cr = .24;
        tab.moveTo(-tw / 2 + tr, -th / 2);
        tab.lineTo(tw / 2 - cr, -th / 2); tab.absarc(tw / 2 - cr, -th / 2 + cr, cr, -Math.PI / 2, 0, false);
        tab.lineTo(tw / 2, th / 2 - cr); tab.absarc(tw / 2 - cr, th / 2 - cr, cr, 0, Math.PI / 2, false);
        tab.lineTo(-tw / 2 + tr, th / 2); tab.absarc(-tw / 2 + tr, 0, tr, Math.PI / 2, Math.PI * 1.5, false);
        const clasp = mesh(extrude(tab, .1, .035), green);
        clasp.position.set(X(588), Y(403.5), .31);
        const strap = mesh(new THREE.BoxGeometry(.3, th - .16, .66), green);
        strap.position.set(X(661), Y(403.5), .08);
        const snapGeo = new THREE.SphereGeometry(.25, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
        snapGeo.rotateX(Math.PI / 2); snapGeo.scale(1, 1, .32);
        const snap = mesh(snapGeo, cream);
        snap.position.set(X(560), Y(403.5), .44);
        this.model.add(clasp, strap, snap);

        this.root.visible = false;
        this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
        this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
        this.#updateStitches(1);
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

        const smile = Math.max(s.smile, 0);
        this.smile.visible = smile > .01;
        this.smile.scale.set(Math.max(smile, .001), Math.max(Math.min(smile, 1) * (.6 + .4 * Math.min(smile, 1)), .001), 1);
        this.card.position.copy(this.cardHome).addScaledVector(this.cardUp, s.card * .9);
        if (Math.abs(s.stitch - this._stitch) > .0005) this.#updateStitches(s.stitch);
    }

    dispose() { this.disposables.forEach((d) => d.dispose()); }
}
