/**
 * ARRAB — Lightweight Haptic & Soft Tick Tone Feedback for Sixth Scientific Exam Navigation.
 * Zero external audio files — uses Web Audio API sine pitch-drop tick + @capacitor/haptics.
 * Reads live preferences from Zustand store / localStorage cleanly with silent fallbacks.
 */

import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { isNativePlatform } from './nativeBridge';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx) return sharedAudioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedAudioCtx = new Ctor();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Unlock/resume AudioContext on first user gesture.
 */
export function primeSixthFeedbackAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Single crisp light haptic tap (Capacitor Haptics on Android, navigator.vibrate fallback on web).
 */
export async function triggerLightHaptic(): Promise<void> {
  try {
    if (isNativePlatform()) {
      await Haptics.impact({ style: ImpactStyle.Light });
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
  } catch {
    // Silent fallback
  }
}

/**
 * Very soft single-click tick tone (sine 520Hz -> 240Hz over ~22ms, gain <= 0.08, smooth envelope).
 */
export function triggerSoftTickTone(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.022);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
  } catch {
    // Silent fallback if audio blocked
  }
}

/**
 * Combined one-shot navigation feedback respecting live toggle flags.
 */
export function triggerExamNavFeedback(opts: { haptic: boolean; tone: boolean }): void {
  if (opts.haptic) {
    void triggerLightHaptic();
  }
  if (opts.tone) {
    triggerSoftTickTone();
  }
}
