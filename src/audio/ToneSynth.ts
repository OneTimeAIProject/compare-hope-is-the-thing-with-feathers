import { audioCoordinator } from './AudioCoordinator';

export type TimbreMode = 'sine' | 'rich';

/**
 * Safe, smooth Web Audio tone synthesizer for Chapter 1 (Wave/Frequency/Timbre lab)
 * and Chapter 2 (Interactive Cochlea explorer).
 */
export class ToneSynth {
  private ownerId: string;
  private oscs: OscillatorNode[] = [];
  private gains: GainNode[] = [];
  private masterGain: GainNode | null = null;
  private playing = false;
  private freq = 320;
  private dbLevel = -18;
  private timbre: TimbreMode = 'sine';
  private onStateChange?: (playing: boolean) => void;

  constructor(ownerId: string, onStateChange?: (playing: boolean) => void) {
    this.ownerId = ownerId;
    this.onStateChange = onStateChange;
  }

  get isPlaying() {
    return this.playing;
  }

  start(freq: number, dbLevel: number, timbre: TimbreMode) {
    this.freq = freq;
    this.dbLevel = dbLevel;
    this.timbre = timbre;
    const ctx = audioCoordinator.getContext();
    audioCoordinator.claim(this.ownerId, () => this.stop());

    this.cleanupNodes();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    // 4 partials for rich harmonic timbre (fundamental + 2f, 3f, 4f)
    const harmonicAmps = [1.0, 0.42, 0.22, 0.11];
    this.oscs = [];
    this.gains = [];

    harmonicAmps.forEach((amp, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.min(14000, freq * (idx + 1)), ctx.currentTime);
      const activeAmp = idx === 0 ? amp : timbre === 'rich' ? amp : 0.0001;
      g.gain.setValueAtTime(activeAmp, ctx.currentTime);
      osc.connect(g);
      g.connect(master);
      osc.start();
      this.oscs.push(osc);
      this.gains.push(g);
    });

    this.playing = true;
    this.applyLevel(true);
    this.onStateChange?.(true);
  }

  update(freq: number, dbLevel: number, timbre: TimbreMode) {
    this.freq = freq;
    this.dbLevel = dbLevel;
    this.timbre = timbre;
    if (!this.playing || !this.masterGain) return;
    const ctx = audioCoordinator.getContext();
    const now = ctx.currentTime;
    const harmonicAmps = [1.0, 0.42, 0.22, 0.11];
    this.oscs.forEach((osc, idx) => {
      const targetFreq = Math.min(14000, freq * (idx + 1));
      osc.frequency.setTargetAtTime(targetFreq, now, 0.015);
      const activeAmp = idx === 0 ? harmonicAmps[0] : timbre === 'rich' ? harmonicAmps[idx] : 0.0001;
      this.gains[idx].gain.setTargetAtTime(activeAmp, now, 0.02);
    });
    this.applyLevel(false);
  }

  /** Play a short musical pulse at a given frequency (used by Cochlea interactive zones) */
  pulse(freq: number, durationMs = 650, attenuationDb = 0) {
    const ctx = audioCoordinator.getContext();
    audioCoordinator.claim(this.ownerId, () => this.stop());
    this.cleanupNodes();

    const now = ctx.currentTime;
    const master = ctx.createGain();
    // Safe perceptual compensation so high frequencies don't pierce ears
    const safeComp = freq > 2500 ? 0.45 : freq < 120 ? 1.15 : 0.78;
    const attenLin = Math.pow(10, attenuationDb / 20);
    const peak = Math.min(0.28, 0.18 * safeComp * attenLin);

    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.0002, peak), now + 0.035);
    master.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    master.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(master);
    osc1.start(now);
    osc1.stop(now + durationMs / 1000 + 0.04);

    // Subtle soft 2nd harmonic for musicality
    if (freq * 2 < 12000) {
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.18, now);
      osc2.connect(g2);
      g2.connect(master);
      osc2.start(now);
      osc2.stop(now + durationMs / 1000 + 0.04);
    }
  }

  private applyLevel(fadeIn: boolean) {
    if (!this.masterGain) return;
    const ctx = audioCoordinator.getContext();
    const now = ctx.currentTime;
    // Perceptual safety attenuation for high frequencies (>2kHz feels much louder to human ears)
    const highFreqGuard = this.freq > 2000 ? 0.52 : this.freq > 1000 ? 0.72 : 1.0;
    const timbreNorm = this.timbre === 'rich' ? 0.72 : 1.0;
    const raw = Math.pow(10, this.dbLevel / 20) * 0.34 * highFreqGuard * timbreNorm;
    const safeGain = Math.min(0.32, Math.max(0.001, raw));
    this.masterGain.gain.setTargetAtTime(safeGain, now, fadeIn ? 0.03 : 0.02);
  }

  stop() {
    if (!this.playing && !this.masterGain) return;
    this.playing = false;
    this.onStateChange?.(false);
    const ctx = audioCoordinator.getContext();
    if (this.masterGain) {
      const now = ctx.currentTime;
      const oldMaster = this.masterGain;
      const oldOscs = [...this.oscs];
      this.masterGain = null;
      this.oscs = [];
      this.gains = [];
      try {
        oldMaster.gain.setTargetAtTime(0.0001, now, 0.02);
        setTimeout(() => {
          oldOscs.forEach((o) => {
            try {
              o.stop();
              o.disconnect();
            } catch {}
          });
          try {
            oldMaster.disconnect();
          } catch {}
        }, 90);
      } catch {}
    }
    audioCoordinator.release(this.ownerId);
  }

  private cleanupNodes() {
    this.oscs.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {}
    });
    this.oscs = [];
    this.gains = [];
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {}
      this.masterGain = null;
    }
  }
}
