import { createProductLaunchTemplate } from '../src/templates/packs.js';

const tpl = createProductLaunchTemplate({
  brand: 'GODLY',
  headline: 'BUILT FOR CINEMA',
  tagline: '24 FPS · NATIVE AUDIO · ZERO GPU',
  duration: 4.0,
});

export const DURATION = tpl.duration;
export const createScene = opts => tpl.createScene(opts);
export const applyOverlay = (rgb, w, h, opts) => tpl.applyOverlay(rgb, w, h, opts);
export const renderAudio = opts => tpl.renderAudio(opts);
export const applyFrame = (scene, time) => tpl.createScene({ time });
