// =====================================================================
// MODEL   : prop_wat_hub_core
// TYPE    : prop (the WAT Connect hub: glowing core, orbit ring, 6 nodes, 6 spokes)
// LOOK    : electric violet #8B83FF core with a cloud-white centre, signal-green
//           nodes on a ring, thin violet spokes. Same shape as assets/branding/logo.svg.
// PARAMS  : radius (orbit radius, default 2.6), nodes (default 6), spin (rad/s)
// USE     : const H=HUB.build(THREE,{radius:2.6}); scene.add(H.group); H.update(t,{spokes:0..1,pulse:0..1})
//           H.nodes = array of node world-local positions (THREE.Vector3)
// =====================================================================
export const META = { id: 'prop_wat_hub_core', type: 'prop', params: ['radius', 'nodes', 'spin'] };
export function build(THREE, { radius = 2.6, nodes = 6, spin = 0.35 } = {}) {
  const group = new THREE.Group();
  const violet = 0x8b83ff, green = 0x26d6a6, white = 0xf4f5fa;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 32), new THREE.MeshStandardMaterial({ color: violet, emissive: violet, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.4 }));
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 24), new THREE.MeshBasicMaterial({ color: white }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 24), new THREE.MeshBasicMaterial({ color: violet, transparent: true, opacity: 0.18, depthWrite: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 12, 128), new THREE.MeshBasicMaterial({ color: violet, transparent: true, opacity: 0.55 }));
  group.add(core, inner, halo, ring);
  const spin_g = new THREE.Group(); group.add(spin_g);
  const pts = [], nodeMeshes = [], spokes = [];
  for (let i = 0; i < nodes; i++) {
    const a = (i / nodes) * Math.PI * 2, p = new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    pts.push(p);
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 20), new THREE.MeshStandardMaterial({ color: green, emissive: green, emissiveIntensity: 0.9, roughness: 0.3 }));
    n.position.copy(p); spin_g.add(n); nodeMeshes.push(n);
    const len = p.length(), s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), new THREE.MeshBasicMaterial({ color: violet, transparent: true, opacity: 0.8 }));
    s.position.copy(p).multiplyScalar(0.5); s.rotation.z = a - Math.PI / 2; spin_g.add(s); spokes.push(s);
  }
  ring.rotation.set(0, 0, 0);
  const light = new THREE.PointLight(violet, 18, 14); group.add(light);
  function update(t, { spokes: sp = 1, pulse = 0 } = {}) {
    spin_g.rotation.z = t * spin; ring.rotation.z = t * spin;
    const k = 1 + 0.06 * Math.sin(t * 3) + pulse * 0.25;
    core.scale.setScalar(k); halo.scale.setScalar(k * (1 + 0.1 * Math.sin(t * 2)));
    spokes.forEach(s => { s.visible = sp > 0.02; s.scale.x = s.scale.z = 1; s.material.opacity = 0.8 * sp; });
    nodeMeshes.forEach((n, i) => n.scale.setScalar(0.2 + 0.8 * Math.min(1, Math.max(0, sp * 1.4 - i * 0.05))));
  }
  return { group, update, nodes: pts, nodeMeshes, core, spinGroup: spin_g };
}
