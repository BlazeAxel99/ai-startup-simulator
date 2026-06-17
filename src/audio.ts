let audioCtx: AudioContext | null = null;
let humOscillator: OscillatorNode | null = null;
let humGain: GainNode | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    // Lazy initialize to bypass browser gesture policies
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

export function playBeep(isMuted: boolean): void {
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch beep
  
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + 0.08);
}

export function playDivergenceSound(isMuted: boolean): void {
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(600, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.5); // Descending pitch sweep

  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.55);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + 0.6);
}

export function playWinSound(isMuted: boolean): void {
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.12);

    gain.gain.setValueAtTime(0.0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.12 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.12);
    osc.stop(now + idx * 0.12 + 0.4);
  });
}

export function startCoolingHum(isMuted: boolean): void {
  if (isMuted) {
    stopCoolingHum();
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) return;

  if (humOscillator) return; // Already humming

  try {
    humOscillator = ctx.createOscillator();
    humGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    humOscillator.type = "sawtooth";
    humOscillator.frequency.setValueAtTime(55, ctx.currentTime); // Low A hum

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(100, ctx.currentTime); // Muffled low pass

    humGain.gain.setValueAtTime(0.025, ctx.currentTime); // Low ambient level

    humOscillator.connect(filter);
    filter.connect(humGain);
    humGain.connect(ctx.destination);

    humOscillator.start();
  } catch (err) {
    console.warn("Could not start Web Audio cooling hum:", err);
  }
}

export function stopCoolingHum(): void {
  if (humOscillator) {
    try {
      humOscillator.stop();
      humOscillator.disconnect();
    } catch {}
    humOscillator = null;
  }
  if (humGain) {
    try {
      humGain.disconnect();
    } catch {}
    humGain = null;
  }
}

export function updateCoolingHumVolume(isMuted: boolean, runningOpex: number): void {
  if (isMuted) {
    stopCoolingHum();
    return;
  }
  if (!humOscillator) {
    startCoolingHum(isMuted);
    return;
  }
  if (humGain && audioCtx) {
    // Scale volume slightly based on active GPU operations (higher opex = more fan noise)
    const baseVol = 0.015;
    const loadVol = Math.min(0.035, (runningOpex / 30000) * 0.02);
    humGain.gain.setTargetAtTime(baseVol + loadVol, audioCtx.currentTime, 0.5);
  }
}
