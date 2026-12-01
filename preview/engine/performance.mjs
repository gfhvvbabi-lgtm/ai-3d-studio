export const profiles = Object.freeze({
  low: Object.freeze({ratio: 0.8, shadow: 0}),
  medium: Object.freeze({ratio: 1.25, shadow: 1024}),
  high: Object.freeze({ratio: 1.75, shadow: 2048}),
  ultra: Object.freeze({ratio: 2, shadow: 4096}),
});

const ranks = Object.keys(profiles);

export class AdaptiveQuality {
  #index = 1;
  #pressure = 0;
  #headroom = 0;
  #hold = 0;

  get profile() { return ranks[this.#index]; }

  sample({fps, p95}) {
    if (this.#hold > 0) {
      this.#hold--;
      return null;
    }
    const slow = fps < 30 || p95 > 38;
    this.#pressure = slow ? this.#pressure + 1 : 0;
    this.#headroom = fps >= 55 && p95 <= 20 ? this.#headroom + 1 : 0;
    const change = this.#pressure >= 2 && this.#index > 0 ? -1 :
      this.#headroom >= 6 && this.#index < ranks.length - 1 ? 1 : 0;
    if (!change) return null;
    this.#index += change;
    this.#pressure = this.#headroom = 0;
    this.#hold = 5;
    return this.profile;
  }
}

export function summarizeFrames(frames) {
  if (!frames.length) return null;
  const sorted = [...frames].sort((a, b) => a - b);
  const duration = frames.reduce((sum, frame) => sum + frame, 0);
  return {
    fps: frames.length * 1000 / duration,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
  };
}
