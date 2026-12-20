// =====================================================================
// MODEL   : char_nova_host   (v2: analytic IK arms and legs, voice-exact lip sync)
// TYPE    : character (main presenter / explainer, reusable in EVERY video)
// NAME    : Nova  -- a soft-toy kid. Orange capsule body, big round head,
//           white eyes, rosy cheeks, glowing cyan antenna, chest badge,
//           two real legs with shoes. ~2.75 units tall, origin at the feet,
//           faces +Z.
// PREVIEW : previews/char_nova_host.png
//
// THE MATHS (nothing is keyframed by hand, so nothing can pop):
//  * Arms and legs are two-bone chains solved exactly with the law of
//    cosines: elbow = P + u*(a cosA) + n*(a sinA), with cosA = (a^2+d^2-b^2)/(2ad).
//    The reach is clamped to a+b, so bones never stretch and never flip: the
//    bend side comes from a fixed "pole" direction.
//  * Pointing blends DIRECTIONS on the sphere (slerp of unit vectors), not
//    quaternions of mixed Euler angles, so there is no gimbal jump.
//  * Feet stay planted at floor level; only the hip moves (hop, squash), and
//    the legs follow by IK. Feet lift only while the body is in the air.
//  * Lip sync reads the voice loudness (window.__audio from render.mjs):
//    a short weighted window smooths the envelope, 3 band energies pick the
//    mouth shape (wide for "ee/ss", round for "oo", open for "ah"). Without
//    audio it falls back to the `talk` number.
// Everything is a pure function of t, so frame-by-frame rendering is exact.
//
// PARAMS for nova.update(t, {...})  (numbers 0..1 unless noted)
//   talk (fallback when there is no audio)  smile  wow  think
//   point + pointAt(world Vector3) + hand 'R'|'L'   which arm points
//   wave    the other arm waves      gesture  explaining hands (use while talking)
//   look (world Vector3)  eyes follow it     bounce  happy hops     squash
// USE:
//   import * as NOVA from '../models/characters/char_nova_host.js';
//   const nova = NOVA.build(THREE); scene.add(nova.group);
//   nova.update(t, {gesture:1, point:.8, pointAt:v});
// =====================================================================
export const META = {
  id: 'char_nova_host', type: 'character', name: 'Nova', height: 2.75, version: 2,
  colors: { body: 0xff8a3d, belly: 0xffd9a8, glow: 0x35e0ff },
  params: ['talk', 'smile', 'wow', 'think', 'point', 'pointAt', 'hand', 'wave', 'gesture', 'look', 'bounce', 'squash'],
};

export function build(THREE, o = {}) {
  const C = { body: META.colors.body, belly: META.colors.belly, glow: META.colors.glow, ...o };
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);
  const std = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.05, ...x });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const clamp01 = (v) => clamp(v, 0, 1);
  const lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };

  // ---------------- dimensions
  const HIP = 0.62;                 // hip height above the floor (standing)
  const LEG = 0.27, ARM = 0.34;     // each bone length
  const FOOT_Y = 0.1;               // foot centre above the floor
  const SH = V(0.48, 0.92, 0);      // shoulder (x mirrored), in `upper` space

  const group = new THREE.Group(); group.name = 'char_nova_host';
  const upper = new THREE.Group(); upper.position.y = HIP; group.add(upper);   // everything above the hips
  const bodyMat = std(C.body), bellyMat = std(C.belly), dark = std(0x23201f, { roughness: 0.8 }), skin = std(0xfff3e6);

  // torso, belly, badge
  add(upper, new THREE.CapsuleGeometry(0.46, 0.4, 10, 28), bodyMat, 0, 0.46, 0);
  const belly = add(upper, new THREE.SphereGeometry(0.34, 24, 16), bellyMat, 0, 0.38, 0.3); belly.scale.set(1, 1.15, 0.55);
  add(upper, new THREE.CircleGeometry(0.1, 24), std(C.glow, { emissive: C.glow, emissiveIntensity: 1.4 }), 0, 0.64, 0.466);

  // head
  const head = new THREE.Group(); head.position.set(0, 1.48, 0); upper.add(head);
  add(head, new THREE.SphereGeometry(0.66, 36, 26), bodyMat).scale.set(1.08, 0.98, 1);
  const ant = new THREE.Group(); ant.position.set(0, 0.62, 0); head.add(ant);
  add(ant, new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), dark, 0, 0.17, 0);
  const bulb = add(ant, new THREE.SphereGeometry(0.085, 16, 12), std(C.glow, { emissive: C.glow, emissiveIntensity: 2 }), 0, 0.38, 0);
  const face = new THREE.Group(); face.position.set(0, 0.03, 0.5); head.add(face);
  add(face, new THREE.SphereGeometry(0.55, 28, 20), std(0xfff3e6, { roughness: 0.6 }), 0, -0.02, 0.02).scale.set(1.0, 0.8, 0.45);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(s * 0.26, 0.1, 0.16); face.add(eg);
    add(eg, new THREE.SphereGeometry(0.17, 24, 18), std(0xffffff, { roughness: 0.3 })).scale.set(1, 1.15, 0.55);
    const pupil = add(eg, new THREE.SphereGeometry(0.085, 16, 12), dark, 0, 0, 0.07); pupil.scale.set(1, 1, 0.5);
    add(pupil, new THREE.SphereGeometry(0.028, 8, 6), std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0.03, 0.035, 0.04);
    const brow = add(eg, new THREE.CapsuleGeometry(0.025, 0.14, 4, 8), dark, 0, 0.25, 0.04); brow.rotation.z = Math.PI / 2;
    eyes.push({ eg, pupil, brow, s });
    add(face, new THREE.CircleGeometry(0.075, 16), std(0xff7a7a, { transparent: true, opacity: 0.55 }), s * 0.4, -0.12, 0.2).scale.set(1.2, 0.8, 1);
  }
  const mouth = add(face, new THREE.SphereGeometry(0.1, 20, 14), std(0x5a1820, { roughness: 0.7 }), 0, -0.2, 0.2);
  const tongue = add(mouth, new THREE.SphereGeometry(0.06, 12, 8), std(0xff6f7d), 0, -0.04, 0.03); tongue.scale.set(1.2, 0.6, 0.6);

  // ---------------- limbs: capsule bones whose ends are SET from IK (never rotated by eye)
  const bone = (parent, len, r, mat) => add(parent, new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 12), mat);
  const ball = (parent, r, mat) => add(parent, new THREE.SphereGeometry(r, 14, 10), mat);
  const arms = {};
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    arms[k] = { s, up: bone(upper, ARM, 0.1, bodyMat), lo: bone(upper, ARM, 0.095, bodyMat), elbow: ball(upper, 0.098, bodyMat),
      hand: ball(upper, 0.15, skin), finger: bone(upper, 0.2, 0.04, skin), sh: ball(upper, 0.12, bodyMat), P: V(), E: V(), H: V() };
    arms[k].sh.position.set(s * SH.x, SH.y, 0);
  }
  const legs = {};
  const shoeMat = std(0x3a2a2a), legMat = std(0xffe0b0);
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    legs[k] = { s, up: bone(group, LEG, 0.095, legMat), lo: bone(group, LEG, 0.09, legMat), knee: ball(group, 0.095, legMat),
      shoe: add(group, new THREE.SphereGeometry(0.2, 20, 14), shoeMat), P: V(), E: V(), A: V() };
    legs[k].shoe.scale.set(1.1, 0.55, 1.5);
  }

  // ---------------- exact maths helpers
  const _a = V(), _b = V(), _n = V(), _u = V();
  /** two-bone IK: root P, target T, bone lengths a and b, bend side `pole` (direction). Writes elbow into E and the (clamped) end into T. */
  function ik(P, T, a, b, pole, E) {
    _u.copy(T).sub(P);
    let d = _u.length();
    if (d < 1e-6) { _u.set(0, -1, 0); d = 1e-6; } else _u.divideScalar(d);
    const dd = clamp(d, Math.abs(a - b) + 0.02, a + b - 1e-4);
    T.copy(P).addScaledVector(_u, dd);
    const cosA = clamp((a * a + dd * dd - b * b) / (2 * a * dd), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    _n.copy(pole).addScaledVector(_u, -pole.dot(_u));
    if (_n.lengthSq() < 1e-8) { _n.set(1, 0, 0).addScaledVector(_u, -_u.x); if (_n.lengthSq() < 1e-8) _n.set(0, 0, 1); }
    _n.normalize();
    E.copy(P).addScaledVector(_u, a * cosA).addScaledVector(_n, a * sinA);
  }
  /** slerp of unit vectors (shortest arc on the sphere), k in 0..1 */
  function slerpDir(u, v, k, out) {
    const c = clamp(u.dot(v), -1, 1), th = Math.acos(c);
    if (th < 1e-5) return out.copy(v);
    if (Math.PI - th < 1e-4) { _b.set(1, 0, 0).addScaledVector(u, -u.x); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize(); const ph = Math.PI * k; return out.copy(u).multiplyScalar(Math.cos(ph)).addScaledVector(_b, Math.sin(ph)); }
    const s = Math.sin(th); return out.copy(u).multiplyScalar(Math.sin((1 - k) * th) / s).addScaledVector(v, Math.sin(k * th) / s);
  }
  /** put a capsule exactly between joints A and B */
  function place(mesh, A, B) {
    mesh.position.copy(A).add(B).multiplyScalar(0.5);
    _a.copy(B).sub(A); const L = _a.length();
    if (L > 1e-6) mesh.quaternion.setFromUnitVectors(UP, _a.divideScalar(L));
  }

  // ---------------- voice analysis (lip sync)
  const AU = (typeof window !== 'undefined' && window.__audio && window.__audio.rms && window.__audio.rms.length) ? window.__audio : null;
  const peak = (arr) => { if (!arr || !arr.length) return 1; const s = Array.from(arr).sort((x, y) => x - y); return Math.max(1e-4, s[Math.floor(s.length * 0.95)]); };
  const PK = AU ? { rms: peak(AU.rms), low: peak(AU.low), mid: peak(AU.mid), high: peak(AU.high) } : null;
  const samp = (key, t) => { const x = clamp(t * AU.rate, 0, AU[key].length - 1), i = Math.floor(x), j = Math.min(AU[key].length - 1, i + 1); return lerp(AU[key][i], AU[key][j], x - i); };
  const WIN = [1, 0.62, 0.38, 0.24, 0.15, 0.09];       // weighted look-back window (about 80 ms): fast attack, soft release
  const env = (key, t) => { let s = 0, w = 0; for (let j = 0; j < WIN.length; j++) { s += WIN[j] * samp(key, t + 0.03 - j / 60); w += WIN[j]; } return s / w / PK[key]; };
  const openAt = (t) => Math.pow(clamp01((env('rms', t) - 0.06) / 0.75), 0.85);
  const blinkAt = (t) => { const u = (t % 3.3) - 0.5; return u > 0 && u < 0.16 ? Math.sin((u / 0.16) * Math.PI) : 0; };

  // reusable temporaries
  const rest = V(), gest = V(), base = V(), dirB = V(), dirT = V(), tgtL = V(), pole = V(), Pn = V();

  function update(t, p = {}) {
    const smile = clamp01(p.smile ?? 0.35), wow = clamp01(p.wow ?? 0), think = clamp01(p.think ?? 0);
    const bounce = clamp01(p.bounce ?? 0), squash = clamp01(p.squash ?? 0), wave = clamp01(p.wave ?? 0), point = clamp01(p.point ?? 0);
    const handK = p.hand === 'L' ? 'L' : 'R', otherK = handK === 'R' ? 'L' : 'R';

    // ---- voice -> mouth numbers
    let open, wide = 0, round = 0, beat;
    if (AU) {
      open = openAt(t); beat = (open + openAt(t - 0.1) + openAt(t - 0.2)) / 3;
      const hi = clamp01(env('high', t)), lo = clamp01(env('low', t));
      wide = clamp01((hi - 0.6 * lo) * 1.5) * open; round = clamp01((lo - 0.6 * hi) * 1.3) * open;
    } else {
      const talk = clamp01(p.talk ?? 0);
      open = talk * (0.25 + 0.75 * Math.abs(Math.sin(t * 15.7) * Math.sin(t * 6.3 + 0.8))); beat = talk * 0.5;
    }
    const talking = clamp01(beat * 3);
    const gesture = clamp01(p.gesture ?? 0);

    // ---- body: hop (feet stay planted), squash about the hips, breathing, sway
    const hopY = bounce * Math.abs(Math.sin(t * 6.5)) * 0.26;
    const sq = squash * 0.18, br = Math.sin(t * 2.1) * 0.012;
    const hipY = HIP + hopY - sq * 0.12;
    upper.position.y = hipY;
    upper.scale.set((1 + sq) * (1 - br), (1 - sq) * (1 + br), (1 + sq) * (1 - br));
    upper.rotation.set(0, 0, Math.sin(t * 1.3) * 0.025);
    const nod = AU ? (openAt(t) - openAt(t - 0.12)) * 0.08 : 0;
    head.rotation.set(Math.sin(t * 2.3) * 0.015 + open * 0.05 + nod, 0, Math.sin(t * 1.7 + 1) * 0.04 + think * 0.12);
    ant.rotation.set(Math.cos(t * 2.4) * 0.12, 0, Math.sin(t * 3.1) * 0.18);
    bulb.material.emissiveIntensity = 1.6 + Math.sin(t * 5) * 0.6 + wow * 1.2 + beat * 0.8;
    group.updateWorldMatrix(true, true);

    // ---- eyes
    let lx = 0, ly = 0;
    if (p.look) { _a.copy(p.look); head.worldToLocal(_a); lx = clamp(_a.x / 3, -1, 1); ly = clamp((_a.y - 0.1) / 3, -1, 1); }
    lx += think * 0.5; ly += think * 0.6;
    const blink = blinkAt(t);
    for (const e of eyes) {
      e.eg.scale.set(1 + wow * 0.25, Math.max(0.08, (1 - blink) * (1 + wow * 0.3)), 1);
      e.pupil.position.set(clamp(lx, -1, 1) * 0.06, clamp(ly, -1, 1) * 0.07, 0.07);
      e.pupil.scale.setScalar(1 - wow * 0.25);
      e.brow.position.y = 0.25 + wow * 0.07 + smile * 0.01;
      e.brow.rotation.z = Math.PI / 2 + e.s * (-0.08 * (1 - smile)) + (e.s > 0 ? think * 0.3 : -think * 0.05) - wow * 0.05 * e.s;
    }
    // ---- mouth: open from loudness, width from high band, roundness from low band
    const o = Math.max(open, wow * 0.9, smile * 0.18);
    const wround = wow * 0.9;
    mouth.scale.set((lerp(1.0, 1.9, smile) * (1 + 0.5 * wide - 0.4 * round) * lerp(1, 0.9, wround)) * (1 - think * 0.3), 0.18 + o * 1.3, 0.55);
    mouth.position.y = -0.2 + smile * 0.02 - wround * 0.02 - open * 0.015;
    tongue.visible = o > 0.4;

    // ---- arms (IK in `upper` space)
    const wavingArm = wave > 0.001 ? otherK : null;
    for (const k of ['L', 'R']) {
      const A = arms[k], s = A.s;
      Pn.set(s * SH.x, SH.y, 0);
      // base hand: relaxed at the side, drifting toward explaining hands in front of the chest (all relative to the shoulder)
      rest.set(s * (0.14 + 0.02 * Math.sin(t * 1.9 + s)), -0.62 + 0.01 * Math.sin(t * 2.1), 0.06);
      const ph = s * 1.7;
      gest.set(s * 0.38, 0.72 + 0.05 * Math.sin(t * 3.1 + ph) + 0.1 * beat, 0.5 + 0.05 * Math.sin(t * 2.3 + ph) + 0.08 * beat).sub(Pn);
      base.copy(rest).lerp(gest, gesture * sstep(talking));
      let reach = base.length();
      dirB.copy(base).divideScalar(reach);
      pole.set(s * 0.7, -0.8, -0.3);
      if (k === wavingArm) {
        dirT.set(s * (0.62 + 0.12 * Math.sin(t * 11)), 0.9, 0.12).normalize();
        slerpDir(dirB, dirT, sstep(wave), dirB); reach = lerp(reach, 0.62, sstep(wave)); pole.set(s * 1, -0.25, -0.5);
      }
      let pointing = false;
      if (k === handK && point > 0.001 && p.pointAt) {
        tgtL.copy(p.pointAt); upper.worldToLocal(tgtL); dirT.copy(tgtL).sub(Pn);
        if (dirT.lengthSq() > 1e-8) {
          dirT.normalize(); const kk = sstep(point);
          slerpDir(dirB, dirT, kk, dirB); reach = lerp(reach, ARM * 2 - 0.02, kk); pole.lerp(V(s * 1, -0.6, -0.3), kk); pointing = point > 0.4;
        }
      }
      A.P.copy(Pn); A.H.copy(Pn).addScaledVector(dirB, reach);
      ik(A.P, A.H, ARM, ARM, pole, A.E);
      place(A.up, A.P, A.E); place(A.lo, A.E, A.H);
      A.elbow.position.copy(A.E); A.hand.position.copy(A.H);
      A.finger.visible = pointing;
      if (pointing) { _u.copy(A.H).sub(A.E).normalize(); A.finger.position.copy(A.H).addScaledVector(_u, 0.17); A.finger.quaternion.setFromUnitVectors(UP, _u); }
    }

    // ---- legs (IK in `group` space; feet planted, lifted only while airborne)
    const lift = Math.max(0, hopY - 0.03) * 0.9, shift = Math.sin(t * 1.3) * 0.015;
    for (const k of ['L', 'R']) {
      const Lg = legs[k], s = Lg.s;
      Lg.P.set(s * 0.2, hipY, 0);
      Lg.A.set(s * 0.27, FOOT_Y + 0.06 + lift, 0.06 - lift * 0.5 + shift * s);
      ik(Lg.P, Lg.A, LEG, LEG, V(s * 0.12, 0.1, 1), Lg.E);
      place(Lg.up, Lg.P, Lg.E); place(Lg.lo, Lg.E, Lg.A);
      Lg.knee.position.copy(Lg.E);
      Lg.shoe.position.set(Lg.A.x, Lg.A.y - 0.06, Lg.A.z + 0.03); Lg.shoe.rotation.set(-lift * 0.8, s * 0.15, 0);
    }
  }
  return { group, head, update, META, arms, legs, LEG, ARM };
}
