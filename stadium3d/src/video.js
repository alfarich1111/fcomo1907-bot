import { createTour, drawHud } from './scene.js';
import { pose, stateAt } from './tour.js';
window.init = async (w, h, o = {}) => {
  const gl = document.createElement('canvas'); gl.width = w; gl.height = h; const out = document.createElement('canvas'); out.width = w; out.height = h; const x = out.getContext('2d');
  const T = await createTour(gl, { width: w, height: h, preserve: true, ...o }); window.T = T;
  window.frame = (t, q = .93, hud = true, cam) => { T.setPose(cam || pose(t)); T.update(stateAt(t)); T.render(); x.drawImage(gl, 0, 0); if (hud) drawHud(x, w, h, t); return out.toDataURL('image/jpeg', q).slice(23); };
  return true;
};
