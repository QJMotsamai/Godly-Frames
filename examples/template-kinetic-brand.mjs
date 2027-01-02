import { createKinetic3DBrandTemplate } from '../src/templates/packs.js';

const tpl = createKinetic3DBrandTemplate({
  brand: 'GODLY',
  words: ['CREATE', 'MOTION', 'GODLY'],
  subtitle: '3D KINETIC TYPOGRAPHY · ZERO BLENDER',
  duration: 3.6,
});

export const DURATION = tpl.duration;
export const createScene = opts => tpl.createScene(opts);
export const applyOverlay = (rgb, w, h, opts) => tpl.applyOverlay(rgb, w, h, opts);
export const renderAudio = opts => tpl.renderAudio(opts);
export const applyFrame = (scene, time) => tpl.createScene({ time });
