/** How much louder than the browser's own 100% the player plays. */
export const VOLUME_BOOST = 1.5;

const boosted = new WeakSet<HTMLMediaElement>();
let ctx: AudioContext | null = null;

/**
 * Routes the element's audio through a gain of VOLUME_BOOST, with a limiter
 * so loud peaks don't clip. The volume slider still scales it as before.
 *
 * Skipped where routing would go silent: cross-origin sources (Web Audio
 * outputs zeros for them), iOS native HLS, and before any user gesture (the
 * context would stay suspended). Safe to call on every play.
 */
export function boostVolume(video: HTMLMediaElement, skip = false) {
  if (boosted.has(video)) {
    if (ctx?.state === "suspended") void ctx.resume().catch(() => {});
    return;
  }
  if (skip || !video.currentSrc) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    if (new URL(video.currentSrc, window.location.href).origin !== window.location.origin) return;
    ctx ??= new AC();
    const source = ctx.createMediaElementSource(video);
    const gain = ctx.createGain();
    gain.gain.value = VOLUME_BOOST;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;
    source.connect(gain).connect(limiter).connect(ctx.destination);
    boosted.add(video);
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  } catch {
    // Leave the element on its normal output.
  }
}
