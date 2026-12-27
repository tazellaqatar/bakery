"use client";

/** New-order chime settings and playback for the kitchen board (per browser). */

export type OrderSoundVolume = "low" | "medium" | "high";

const ORDER_SOUND_KEY = "gotta-love-dough-order-sound";
const ORDER_SOUND_VOLUME_KEY = "gotta-love-dough-order-sound-volume";

export const ORDER_SOUND_VOLUME_LEVELS: Record<OrderSoundVolume, number> = {
  low: 0.45,
  medium: 0.75,
  high: 1,
};

const orderSoundListeners = new Set<() => void>();
const orderSoundVolumeListeners = new Set<() => void>();

export function subscribeOrderSound(listener: () => void): () => void {
  orderSoundListeners.add(listener);
  return () => {
    orderSoundListeners.delete(listener);
  };
}

export function readOrderSound(): boolean {
  try {
    return window.localStorage.getItem(ORDER_SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeOrderSound(value: boolean): void {
  try {
    window.localStorage.setItem(ORDER_SOUND_KEY, value ? "1" : "0");
  } catch {
    // The toggle still works for this page view.
  }
  for (const listener of orderSoundListeners) listener();
}

export function subscribeOrderSoundVolume(listener: () => void): () => void {
  orderSoundVolumeListeners.add(listener);
  return () => {
    orderSoundVolumeListeners.delete(listener);
  };
}

export function readOrderSoundVolume(): OrderSoundVolume {
  try {
    const raw = window.localStorage.getItem(ORDER_SOUND_VOLUME_KEY);
    if (raw === "low" || raw === "medium" || raw === "high") return raw;
  } catch {
    // Fall through to the default.
  }
  return "high";
}

export function writeOrderSoundVolume(value: OrderSoundVolume): void {
  try {
    window.localStorage.setItem(ORDER_SOUND_VOLUME_KEY, value);
  } catch {
    // The setting still works for this page view.
  }
  for (const listener of orderSoundVolumeListeners) listener();
}

let orderAudioContext: AudioContext | null = null;

function getOrderAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!orderAudioContext || orderAudioContext.state === "closed") {
    try {
      orderAudioContext = new Ctor();
    } catch {
      return null;
    }
  }
  return orderAudioContext;
}

/** Browsers keep sound locked until a click. Call this from a click or tap. */
export function unlockOrderAudio(): void {
  void getOrderAudioContext()
    ?.resume()
    .catch(() => {});
}

/**
 * Plays a loud, repeating two-tone alarm for about three seconds so it
 * carries over kitchen noise. Browsers need one click on the page first.
 */
export function playOrderChime(volume: OrderSoundVolume = readOrderSoundVolume()): void {
  const ctx = getOrderAudioContext();
  if (!ctx) return;
  void ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const level = ORDER_SOUND_VOLUME_LEVELS[volume];
  const cycleMs = 0.82;
  const cycles = 4;
  const tones = [987.77, 739.99];

  for (let cycle = 0; cycle < cycles; cycle += 1) {
    tones.forEach((freq, index) => {
      const at = now + cycle * cycleMs + index * 0.24;
      // A triangle tone for body plus a quiet square tone to cut through noise.
      const parts: Array<{ type: OscillatorType; gain: number }> = [
        { type: "triangle", gain: 0.42 * level },
        { type: "square", gain: 0.16 * level },
      ];
      for (const part of parts) {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = part.type;
        oscillator.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(part.gain, at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(at);
        oscillator.stop(at + 0.6);
      }
    });
  }
}
