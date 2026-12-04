// Synthesised sound: no audio files, everything is WebAudio.
// One job: bleeps, chimes and a thrust hum for the Kestrel.
export function makeSound() {
  let ctx = null;
  let hum = null;
  let humGain = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c || !enabled) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
    click() { tone(660, 0.06, 'square', 0.05); },
    ping() { tone(880, 0.5, 'sine', 0.1, 1320); },
    scanDone() { tone(520, 0.12, 'sine', 0.1); tone(780, 0.18, 'sine', 0.1, null, 0.1); },
    discovery() { tone(523, 0.16, 'triangle', 0.14); tone(659, 0.16, 'triangle', 0.14, null, 0.12); tone(784, 0.3, 'triangle', 0.14, null, 0.24); },
    land() { tone(180, 0.25, 'triangle', 0.16, 90); },
    quest() { tone(392, 0.14, 'triangle', 0.13); tone(523, 0.14, 'triangle', 0.13, null, 0.12); tone(659, 0.14, 'triangle', 0.13, null, 0.24); tone(784, 0.34, 'triangle', 0.13, null, 0.36); },
    alarm() { tone(220, 0.22, 'sawtooth', 0.08, 180); },
    thud() { tone(90, 0.2, 'sine', 0.18, 55); },
    thrust(on) {
      const c = ensure();
      if (!c) return;
      if (on && !hum) {
        hum = c.createOscillator();
        humGain = c.createGain();
        hum.type = 'sawtooth';
        hum.frequency.value = 52;
        humGain.gain.value = 0.0;
        hum.connect(humGain).connect(c.destination);
        hum.start();
      }
      if (humGain) {
        humGain.gain.setTargetAtTime(on ? 0.045 : 0.0, c.currentTime, 0.08);
      }
    },
  };
}
