import { createCharacterBrandTemplate } from '../src/templates/packs.js';

const tpl = createCharacterBrandTemplate({
  brand: 'GODLY',
  headline: 'MEET YOUR 3D STUDIO',
  tagline: 'CHARACTERS · MOTION · SOUND',
  duration: 3.2,
});

export const DURATION = tpl.duration;
export const createScene = opts => tpl.createScene(opts);
export const applyOverlay = (rgb, w, h, opts) => tpl.applyOverlay(rgb, w, h, opts);
export const renderAudio = opts => tpl.renderAudio(opts);
export const applyFrame = (scene, time) => tpl.createScene({ time });
