import {profiles} from './performance.mjs';

export function applyRenderProfile(renderer, light, profile, dpr) {
  const {ratio, shadow} = profiles[profile];
  const nextRatio = Math.min(dpr, ratio);
  if (renderer.getPixelRatio() !== nextRatio) renderer.setPixelRatio(nextRatio);
  const size = Math.min(shadow || 512, renderer.capabilities.maxTextureSize);
  if (light.shadow.mapSize.x !== size || light.shadow.mapSize.y !== size) {
    light.shadow.map?.dispose();
    light.shadow.map = null;
    light.shadow.mapSize.set(size, size);
  }
  renderer.shadowMap.enabled = Boolean(shadow);
}
