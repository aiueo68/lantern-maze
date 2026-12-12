// audio.js — every sound is synthesised with WebAudio; the game ships no
// audio files. A soft pentatonic palette keeps the gallery calm, with
// sharper stings for snags and a little arpeggio at the archway.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Browsers only allow audio after a gesture; call this on key/click. */
export function wakeAudio() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === 'suspended') context.resume();
}

function tone({ frequency, endFrequency, seconds, type = 'sine', gain = 0.12, delay = 0 }) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + seconds);
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(gain, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

const STEP_NOTES = [392, 440, 494, 587, 659];
let stepCount = 0;

export const sounds = {
  step() {
    tone({ frequency: STEP_NOTES[stepCount++ % STEP_NOTES.length] / 2, seconds: 0.07, type: 'triangle', gain: 0.035 });
  },
  bump() {
    tone({ frequency: 110, endFrequency: 70, seconds: 0.1, type: 'triangle', gain: 0.08 });
  },
  locked() {
    tone({ frequency: 220, seconds: 0.09, type: 'square', gain: 0.04 });
    tone({ frequency: 185, seconds: 0.13, type: 'square', gain: 0.04, delay: 0.09 });
  },
  coin() {
    tone({ frequency: 1320, seconds: 0.09, gain: 0.07 });
    tone({ frequency: 1760, seconds: 0.16, gain: 0.06, delay: 0.06 });
  },
  key() {
    tone({ frequency: 880, seconds: 0.1, type: 'triangle', gain: 0.09 });
    tone({ frequency: 1175, seconds: 0.18, type: 'triangle', gain: 0.09, delay: 0.08 });
  },
  door() {
    tone({ frequency: 196, endFrequency: 392, seconds: 0.32, type: 'triangle', gain: 0.1 });
    tone({ frequency: 784, seconds: 0.22, gain: 0.06, delay: 0.18 });
  },
  cloud() {
    // Queasy descending wobble for the athlete's-foot cloud.
    tone({ frequency: 520, endFrequency: 180, seconds: 0.4, type: 'sine', gain: 0.1 });
    tone({ frequency: 390, endFrequency: 140, seconds: 0.45, type: 'triangle', gain: 0.07, delay: 0.08 });
  },
  trap() {
    tone({ frequency: 740, endFrequency: 160, seconds: 0.24, type: 'sawtooth', gain: 0.07 });
  },
  deadEnd() {
    tone({ frequency: 330, endFrequency: 262, seconds: 0.16, type: 'triangle', gain: 0.05 });
  },
  win() {
    [523, 659, 784, 1047].forEach((frequency, i) => {
      tone({ frequency, seconds: 0.34, type: 'triangle', gain: 0.1, delay: i * 0.11 });
    });
  },
  lose() {
    [392, 330, 262, 196].forEach((frequency, i) => {
      tone({ frequency, seconds: 0.3, type: 'triangle', gain: 0.08, delay: i * 0.13 });
    });
  },
  tick() {
    tone({ frequency: 1568, seconds: 0.05, gain: 0.045 });
  },
};
