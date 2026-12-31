"use client";

/** New-order chime settings and playback for the kitchen board (per browser). */

export type OrderSoundVolume = "low" | "medium" | "high";
/** "loop" rings until staff press Stop alarm; "timed" stops after 30 seconds. */
export type OrderAlarmMode = "loop" | "timed";

export const ORDER_ALARM_TIMED_MS = 30_000;

const ORDER_SOUND_KEY = "gotta-love-dough-order-sound";
const ORDER_SOUND_VOLUME_KEY = "gotta-love-dough-order-sound-volume";
const ORDER_ALARM_MODE_KEY = "gotta-love-dough-order-alarm-mode";

export const ORDER_SOUND_VOLUME_LEVELS: Record<OrderSoundVolume, number> = {
  low: 0.45,
  medium: 0.75,
  high: 1,
};

const orderSoundListeners = new Set<() => void>();
const orderSoundVolumeListeners = new Set<() => void>();
const orderAlarmModeListeners = new Set<() => void>();
const orderAlarmListeners = new Set<() => void>();

export function subscribeOrderAlarm(listener: () => void): () => void {
  orderAlarmListeners.add(listener);
  return () => {
    orderAlarmListeners.delete(listener);
  };
}

function notifyOrderAlarm(): void {
  for (const listener of orderAlarmListeners) listener();
}

export function subscribeOrderAlarmMode(listener: () => void): () => void {
  orderAlarmModeListeners.add(listener);
  return () => {
    orderAlarmModeListeners.delete(listener);
  };
}

export function readOrderAlarmMode(): OrderAlarmMode {
  try {
    return window.localStorage.getItem(ORDER_ALARM_MODE_KEY) === "timed" ? "timed" : "loop";
  } catch {
    return "loop";
  }
}

export function writeOrderAlarmMode(value: OrderAlarmMode): void {
  try {
    window.localStorage.setItem(ORDER_ALARM_MODE_KEY, value);
  } catch {
    // The setting still works for this page view.
  }
  for (const listener of orderAlarmModeListeners) listener();
}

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

/* ------------------------------- Chime clip ------------------------------ */

/**
 * The alarm is built once as a WAV clip and played with an <audio> element.
 * Phone browsers (iOS Safari in particular) play media files more reliably
 * than Web Audio tones fired from a timer.
 */
const ALARM_SAMPLE_RATE = 22050;
const ALARM_CYCLE_SECONDS = 0.82;
const ALARM_CYCLES = 4;
const ALARM_TONES = [987.77, 739.99];
const ALARM_TONE_SECONDS = 0.55;
const ALARM_TONE_OFFSET = 0.24;
const ALARM_ATTACK_SECONDS = 0.015;
const ALARM_TAIL_SECONDS = 0.6;
const TRIANGLE_GAIN = 0.42;
const SQUARE_GAIN = 0.16;
const SILENCE = 0.0001;

/** Each tone start time and frequency, in seconds from the start of the clip. */
const ALARM_TONE_STARTS = Array.from({ length: ALARM_CYCLES }, (_, cycle) =>
  ALARM_TONES.map((freq, index) => ({
    freq,
    at: cycle * ALARM_CYCLE_SECONDS + index * ALARM_TONE_OFFSET,
  }))
).flat();

const ALARM_SECONDS =
  (ALARM_CYCLES - 1) * ALARM_CYCLE_SECONDS +
  (ALARM_TONES.length - 1) * ALARM_TONE_OFFSET +
  ALARM_ATTACK_SECONDS +
  ALARM_TONE_SECONDS +
  ALARM_TAIL_SECONDS;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}

function toneEnvelope(local: number): number {
  if (local < ALARM_ATTACK_SECONDS) {
    return SILENCE * Math.pow(TRIANGLE_GAIN / SILENCE, local / ALARM_ATTACK_SECONDS);
  }
  const u = (local - ALARM_ATTACK_SECONDS) / ALARM_TONE_SECONDS;
  return TRIANGLE_GAIN * Math.pow(SILENCE / TRIANGLE_GAIN, u);
}

function buildAlarmWav(): Blob {
  const sampleCount = Math.ceil(ALARM_SECONDS * ALARM_SAMPLE_RATE);
  const dataBytes = sampleCount * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, ALARM_SAMPLE_RATE, true);
  view.setUint32(28, ALARM_SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  const toneLength = ALARM_ATTACK_SECONDS + ALARM_TONE_SECONDS;
  for (let i = 0; i < sampleCount; i += 1) {
    const time = i / ALARM_SAMPLE_RATE;
    let value = 0;
    for (const tone of ALARM_TONE_STARTS) {
      const local = time - tone.at;
      if (local < 0 || local >= toneLength) continue;
      const envelope = toneEnvelope(local) / TRIANGLE_GAIN;
      const phase = 2 * Math.PI * tone.freq * local;
      // Triangle tone for body plus a soft square tone to cut through noise.
      const triangle = (2 / Math.PI) * Math.asin(Math.sin(phase));
      const square = Math.tanh(4 * Math.sin(phase));
      value += envelope * (TRIANGLE_GAIN * triangle + SQUARE_GAIN * square);
    }
    const clamped = Math.max(-1, Math.min(1, value));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}

let orderAlarmUrl: string | null = null;
let orderAudio: HTMLAudioElement | null = null;
let chimeGeneration = 0;
let audioUnlocked = false;
/** True while the new-order alarm repeats until staff press Stop alarm. */
let alarmPlaying = false;
let alarmVolume: OrderSoundVolume = "high";
let alarmLoopTimer: number | null = null;
let alarmStopTimer: number | null = null;

function clearAlarmLoopTimer(): void {
  if (alarmLoopTimer !== null) {
    window.clearTimeout(alarmLoopTimer);
    alarmLoopTimer = null;
  }
}

function clearAlarmStopTimer(): void {
  if (alarmStopTimer !== null) {
    window.clearTimeout(alarmStopTimer);
    alarmStopTimer = null;
  }
}

function getOrderAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  try {
    if (!orderAlarmUrl) {
      orderAlarmUrl = URL.createObjectURL(buildAlarmWav());
    }
    if (!orderAudio) {
      orderAudio = new Audio(orderAlarmUrl);
      orderAudio.preload = "auto";
      orderAudio.setAttribute("playsinline", "");
    }
    return orderAudio;
  } catch {
    return null;
  }
}

/** Rewinds the clip without failing before the browser has loaded its metadata. */
function rewindAudio(audio: HTMLAudioElement): void {
  try {
    audio.currentTime = 0;
  } catch {
    // play() starts from the beginning when the clip is still loading.
  }
}

/* ---------------------------- Web Audio fallback -------------------------- */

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

function scheduleWebAudioChime(ctx: AudioContext, volume: OrderSoundVolume): void {
  const now = ctx.currentTime;
  const level = ORDER_SOUND_VOLUME_LEVELS[volume];
  const toneEnd = ALARM_ATTACK_SECONDS + ALARM_TONE_SECONDS;
  const parts: Array<{ type: OscillatorType; gain: number }> = [
    { type: "triangle", gain: TRIANGLE_GAIN * level },
    { type: "square", gain: SQUARE_GAIN * level },
  ];

  for (const tone of ALARM_TONE_STARTS) {
    const at = now + tone.at;
    for (const part of parts) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = part.type;
      oscillator.frequency.value = tone.freq;
      gain.gain.setValueAtTime(SILENCE, at);
      gain.gain.exponentialRampToValueAtTime(part.gain, at + ALARM_ATTACK_SECONDS);
      gain.gain.exponentialRampToValueAtTime(SILENCE, at + toneEnd);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + toneEnd + 0.05);
    }
  }
}

/** Plays the Web Audio fallback once its context is running, if it can. */
function playWithWebAudio(volume: OrderSoundVolume): void {
  const ctx = getOrderAudioContext();
  if (!ctx) return;
  if (ctx.state === "running") {
    scheduleWebAudioChime(ctx, volume);
    return;
  }
  void ctx
    .resume()
    .then(() => scheduleWebAudioChime(ctx, volume))
    .catch(() => {});
}

/** Keeps replaying the Web Audio clip until the alarm is stopped. */
function startWebAudioAlarm(volume: OrderSoundVolume): void {
  clearAlarmLoopTimer();
  const run = () => {
    if (!alarmPlaying) return;
    playWithWebAudio(volume);
    alarmLoopTimer = window.setTimeout(run, ALARM_SECONDS * 1000);
  };
  run();
}

/**
 * Browsers keep sound locked until a click or tap. Call this from a click or tap.
 */
export function unlockOrderAudio(): void {
  const ctx = getOrderAudioContext();
  if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
  if (audioUnlocked) return;
  const audio = getOrderAudio();
  if (!audio || !audio.paused) {
    audioUnlocked = true;
    return;
  }
  const generation = chimeGeneration;
  try {
    audio.volume = 0;
    const played = audio.play();
    const finish = () => {
      audioUnlocked = true;
      // If the real chime started before this unlock settled, leave it alone.
      if (chimeGeneration !== generation) return;
      if (alarmPlaying) {
        // The alarm was waiting for a click; start it now.
        audio.loop = true;
        audio.volume = ORDER_SOUND_VOLUME_LEVELS[alarmVolume];
        rewindAudio(audio);
        const replay = audio.play();
        if (replay) replay.catch(() => startWebAudioAlarm(alarmVolume));
        return;
      }
      audio.pause();
      rewindAudio(audio);
    };
    if (played) {
      played.then(finish).catch(() => {
        // The next real click will try again.
      });
    } else {
      finish();
    }
  } catch {
    // The next real click will try again.
  }
}

/** Stops the new-order alarm (keeps the audio element for later). */
export function stopOrderAlarm(): void {
  const wasPlaying = alarmPlaying;
  alarmPlaying = false;
  clearAlarmLoopTimer();
  clearAlarmStopTimer();
  chimeGeneration += 1;
  const audio = orderAudio;
  if (audio) {
    try {
      audio.pause();
      audio.loop = false;
      rewindAudio(audio);
    } catch {
      // The alarm is already silent.
    }
  }
  if (wasPlaying) notifyOrderAlarm();
}

/** True while the new-order alarm is ringing. */
export function isOrderAlarmPlaying(): boolean {
  return alarmPlaying;
}

/**
 * Starts the new-order alarm. With mode "loop" it repeats until
 * stopOrderAlarm() is called (the Stop alarm button). With mode "timed" it
 * stops by itself after ORDER_ALARM_TIMED_MS. The first click or tap unlocks it.
 */
export function startOrderAlarm(
  volume: OrderSoundVolume = readOrderSoundVolume(),
  mode: OrderAlarmMode = readOrderAlarmMode()
): void {
  alarmPlaying = true;
  alarmVolume = volume;
  chimeGeneration += 1;
  const generation = chimeGeneration;
  clearAlarmLoopTimer();
  clearAlarmStopTimer();
  if (mode === "timed") {
    alarmStopTimer = window.setTimeout(() => stopOrderAlarm(), ORDER_ALARM_TIMED_MS);
  }
  notifyOrderAlarm();
  const audio = getOrderAudio();
  if (audio) {
    try {
      audio.pause();
      rewindAudio(audio);
      audio.loop = true;
      audio.volume = ORDER_SOUND_VOLUME_LEVELS[volume];
      const played = audio.play();
      if (played) {
        played
          .then(() => {
            audioUnlocked = true;
          })
          .catch(() => {
            if (alarmPlaying && chimeGeneration === generation) startWebAudioAlarm(volume);
          });
      } else {
        audioUnlocked = true;
      }
      return;
    } catch {
      audio.loop = false;
      // Fall through to Web Audio.
    }
  }
  startWebAudioAlarm(volume);
}

/**
 * Plays the two-tone alarm once (about three seconds). Used for the Test
 * sound button and the sound on/off toggle.
 */
export function playOrderChime(volume: OrderSoundVolume = readOrderSoundVolume()): void {
  // A test chime replaces any ringing alarm, so it must also clear the alarm
  // state and tell the board to hide its Stop alarm banner.
  stopOrderAlarm();
  chimeGeneration += 1;
  const audio = getOrderAudio();
  if (audio) {
    try {
      audio.pause();
      audio.loop = false;
      rewindAudio(audio);
      audio.volume = ORDER_SOUND_VOLUME_LEVELS[volume];
      const played = audio.play();
      if (played) {
        played
          .then(() => {
            audioUnlocked = true;
          })
          .catch(() => {
            playWithWebAudio(volume);
          });
      } else {
        audioUnlocked = true;
      }
      return;
    } catch {
      // Fall through to Web Audio.
    }
  }

  playWithWebAudio(volume);
}
