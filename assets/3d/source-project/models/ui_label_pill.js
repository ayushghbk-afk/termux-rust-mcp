// =====================================================================
// MODEL   : ui_label_pill
// TYPE    : ui (3D label that sits next to an object, replaces long subtitles)
// LOOK    : rounded dark pill, bold white text, coloured dot on the left.
//           Keep text to 1-3 words: the character explains, the pill only
//           NAMES the thing Nova points at.
// PREVIEW : previews/ui_label_pill.png
// USE     : const L = LABEL.build(THREE,'RO MEMBRANE',{color:'#4aa8ff'});
//           L.sprite.position.set(2.3, y, 0.5);  scene.add(L.sprite);
//           L.show(t, startTime)   // pop-in animation, call every frame
// =====================================================================
export const META = { id: 'ui_label_pill', type: 'ui', params: ['text', 'color', 'width'] };

export function build(THREE, text, { color = '#35e0ff', width = 2.6, font = 'bold 54px sans-serif' } = {}) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 192;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(8,16,30,0.88)';
  const r = 90, x = 12, y = 22, w = 744, h = 148;
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
  g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  g.fillStyle = color; g.beginPath(); g.arc(78, 96, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(text, 124, 100, 600);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  sprite.renderOrder = 10;
  sprite.scale.set(width, width / 4, 1);
  const base = sprite.scale.clone();
  function show(t, start, dur = 0.45) {
    const k = Math.min(1, Math.max(0, (t - start) / dur));
    const e = k <= 0 ? 0 : 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2); // outBack
    sprite.visible = k > 0; sprite.scale.set(base.x * e, base.y * e, 1); sprite.material.opacity = Math.min(1, k * 3);
  }
  return { sprite, show, META };
}
