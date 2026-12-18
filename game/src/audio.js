// Synthesised WebAudio feedback: no files, no network. A big hit sounds
// bigger than an ordinary move; M or the speaker button mutes everything.

let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio is decoration; never break the game for it */ }
}

export const sfx = {
  play:   () => tone(520, 0.09, 'triangle', 0.10, 760),
  select: () => tone(700, 0.05, 'sine', 0.06),
  discard:() => tone(340, 0.10, 'triangle', 0.08, 210),
  guard:  () => { tone(300, 0.14, 'sine', 0.12); tone(450, 0.14, 'sine', 0.08, null, 0.05); },
  mend:   () => { tone(523, 0.12, 'sine', 0.10); tone(784, 0.16, 'sine', 0.10, null, 0.09); },
  clash:  () => tone(180, 0.16, 'square', 0.07, 90),
  bigHit: () => { tone(120, 0.34, 'sawtooth', 0.16, 45); tone(880, 0.22, 'triangle', 0.12, 1320, 0.04); },
  hurt:   () => tone(220, 0.22, 'sawtooth', 0.11, 110),
  win:    () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.13, null, i * 0.13)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.12, null, i * 0.16)),
};
