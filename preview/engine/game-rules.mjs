import {AnimationMixer, Box3, Group, Vector3} from 'three';
import {buildCharacter, characterParts} from './character.mjs';
import {createModelMesh} from './modeling.mjs?v=character1';
import {disposeScene} from './resources.mjs';

export const defaultRules = Object.freeze({lives:0, speed:3.4, requireCoins:true, avatar:'ball'});

export function validRules(rules, props) {
  return rules && Number.isInteger(rules.lives) && rules.lives >= 0 && rules.lives <= 9 &&
    Number.isFinite(rules.speed) && rules.speed >= 1 && rules.speed <= 7 &&
    typeof rules.requireCoins === 'boolean' &&
    (['ball','robot'].includes(rules.avatar) ||
      (rules.avatar === 'custom' && Boolean(props?.valid({solid:false, asset:rules.asset}))));
}

export function loss(lives, hits) {
  const count = hits + 1;
  return {hits:count, remaining:lives ? Math.max(0,lives-count) : null, finished:lives > 0 && count >= lives};
}

export function buildAvatar(rules) {
  if (rules.avatar === 'ball') return null;
  const root = new Group();
  const figure = new Group();
  const clips = buildCharacter(figure,rules.avatar === 'custom' ? rules.asset.objects : characterParts(),createModelMesh);
  const bounds = new Box3().setFromObject(figure);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const scale = 1 / Math.max(size.y/1.05,size.x/0.57,size.z/0.65,0.01);
  figure.scale.setScalar(scale);
  figure.position.set(-center.x*scale,-bounds.min.y*scale-0.21,-center.z*scale);
  root.add(figure);
  const mixer = new AnimationMixer(figure);
  const walk = mixer.clipAction(clips[0]);
  return {
    root,
    update(dt,dx,dz) {
      if (Math.hypot(dx,dz)>1e-5) {
        root.rotation.y=Math.atan2(dx,dz);
        walk.play();
        mixer.update(dt);
      } else walk.stop();
    },
    cleanup() {
      mixer.stopAllAction();
      mixer.uncacheRoot(figure);
      disposeScene(root);
    },
  };
}

export const gameRules = {defaults:defaultRules, valid:validRules, buildAvatar, loss};
