/** How much louder than the browser's own 100% the player plays. */
export const VOLUME_BOOST = 1.5;

/** Party volume limits and step, in percent. */
export const PARTY_VOLUME_MAX = 500;
export const PARTY_VOLUME_STEP = 50;

const gains = new WeakMap<HTMLMediaElement, GainNode>();
let ctx: AudioContext | null = null;
let partyPct = 0;

/**
 * Gain for a party volume change: +100% doubles it, -100% halves it, so
 * +500% is six times as loud and -500% a sixth.
 */
export function partyGain(pct: number): number {
  const steps = 1 + Math.abs(pct) / 100;
  return pct >= 0 ? steps : 1 / steps;
}

/** Rounds to the step and limits to plus or minus PARTY_VOLUME_MAX. */
export function clampPartyVolume(pct: number): number {
  const limited = Math.max(-PARTY_VOLUME_MAX, Math.min(PARTY_VOLUME_MAX, pct));
  return Math.sign(limited) * Math.round(Math.abs(limited) / PARTY_VOLUME_STEP) * PARTY_VOLUME_STEP;
}

function totalGain() {
  return VOLUME_BOOST * partyGain(partyPct);
}

/** Sets the Watch Together volume change for every boosted element. */
export function setPartyVolume(video: HTMLMediaElement | null, pct: number) {
  partyPct = clampPartyVolume(pct);
  const gain = video ? gains.get(video) : undefined;
  if (gain && ctx) gain.gain.setTargetAtTime(totalGain(), ctx.currentTime, 0.05);
}

/**
 * Routes the element's audio through a gain of VOLUME_BOOST (times the party
 * volume), with a limiter so loud peaks don't clip. The volume slider still
 * scales it as before.
 *
 * Skipped where routing would go silent: cross-origin sources (Web Audio
 * outputs zeros for them), iOS native HLS, and before any user gesture (the
 * context would stay suspended). Safe to call on every play.
 */
export function boostVolume(video: HTMLMediaElement, skip = false) {
  const existing = gains.get(video);
  if (existing) {
    existing.gain.value = totalGain();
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
    gain.gain.value = totalGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;
    source.connect(gain).connect(limiter).connect(ctx.destination);
    gains.set(video, gain);
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  } catch {
    // Leave the element on its normal output.
  }
}
