// Lightweight Web Audio API sound cues for instant (<10ms) child-friendly feedback.
// No external audio files required, so sounds work 100% offline.

let audioCtx = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(frequency, durationSec, type = "sine", volume = 0.09, delay = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTapSound(enabled = true) {
  if (!enabled) return;
  playTone(520, 0.08, "sine", 0.07);
}

export function playSuccessSound(enabled = true) {
  if (!enabled) return;
  playTone(523.25, 0.14, "triangle", 0.1, 0);
  playTone(659.25, 0.14, "triangle", 0.1, 0.11);
  playTone(783.99, 0.24, "triangle", 0.11, 0.22);
}

export function playErrorSound(enabled = true) {
  if (!enabled) return;
  playTone(260, 0.14, "sine", 0.08, 0);
  playTone(210, 0.2, "sine", 0.07, 0.12);
}

export function speakText(text, enabled = true) {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    utterance.pitch = 1.08;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis failures on restricted devices
  }
}
