// =====================================================================
// MODEL   : prop_wat_app_window
// TYPE    : prop (a generic application window card, NOT a real app)
// LOOK    : dark midnight panel, title bar with 3 dots, abstract content lines,
//           coloured outline. `lit` 0..1 fades the outline from grey (isolated) to colour (connected).
// PARAMS  : title (short text), color (css), w, h
// USE     : const W=WIN.build(THREE,{title:'APP',color:'#8B83FF'}); scene.add(W.group); W.setLit(0..1)
// =====================================================================
export const META = { id: 'prop_wat_app_window', type: 'prop', params: ['title', 'color', 'w', 'h'] };
export function build(THREE, { title = 'APP', color = '#8b83ff', w = 2.4, h = 1.6 } = {}) {
  const cv = document.createElement('canvas'); cv.width = 480; cv.height = 320; const g = cv.getContext('2d');
  g.fillStyle = '#0f1630'; g.fillRect(0, 0, 480, 320);
  g.fillStyle = '#1a2347'; g.fillRect(0, 0, 480, 52);
  ['#ff6b6b', '#ffd166', '#26d6a6'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(34 + i * 34, 26, 9, 0, 7); g.fill(); });
  g.fillStyle = '#f4f5fa'; g.font = 'bold 26px sans-serif'; g.textBaseline = 'middle'; g.fillText(title, 150, 27);
  g.fillStyle = '#2b3566'; [[30, 90, 300], [30, 130, 380], [30, 170, 240], [30, 210, 340], [30, 250, 180]].forEach(([x, y, ww]) => { g.beginPath(); g.roundRect(x, y, ww, 20, 10); g.fill(); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, h + 0.1), new THREE.MeshBasicMaterial({ color: 0x5a6280 }));
  edge.position.z = -0.01;
  const group = new THREE.Group(); group.add(edge, panel);
  const grey = new THREE.Color(0x5a6280), col = new THREE.Color(color);
  function setLit(k) { edge.material.color.copy(grey).lerp(col, Math.min(1, Math.max(0, k))); panel.material.color.setScalar(0.55 + 0.45 * k); }
  setLit(0);
  return { group, setLit, panel };
}
