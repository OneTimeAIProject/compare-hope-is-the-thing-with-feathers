import { audioCoordinator } from './AudioCoordinator';
import type { HearingSimMode, TrackMode } from '../types/audio';

interface BufferPair {
  orig: AudioBuffer;
  lowf: AudioBuffer;
}

const bufferCache = new Map<string, Promise<BufferPair>>();

async function fetchAndDecode(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`无法加载音频文件 (${res.status}): ${url}`);
  }
  const arr = await res.arrayBuffer();
  return await ctx.decodeAudioData(arr);
}

export function preloadPair(key: string, origUrl: string, lowfUrl: string): Promise<BufferPair> {
  const existing = bufferCache.get(key);
  if (existing) return existing;
  const ctx = audioCoordinator.getContext();
  const promise = Promise.all([
    fetchAndDecode(ctx, origUrl),
    fetchAndDecode(ctx, lowfUrl),
  ]).then(([orig, lowf]) => ({ orig, lowf }));
  bufferCache.set(key, promise);
  promise.catch(() => bufferCache.delete(key));
  return promise;
}

export interface LiveTelemetry {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  preSimRmsDb: number;
  simAttenDb: number;
  origBins: Uint8Array;
  lowfBins: Uint8Array;
}

/**
 * Sample-locked Dual-Track A/B Audio Engine with Real-Time Hearing-Loss &
 * Loudness-Recruitment Simulator.
 *
 * Signal graph:
 *   origSource -> origAnalyser -> origGain ─┐
 *                                           ├─> mixBus -> preSimAnalyser -> lp1 -> lp2 -> hiShelf -> recruitGain -> masterGain -> destination
 *   lowfSource -> lowfAnalyser -> lowfGain ─┘
 */
export class DualTrackEngine {
  private ownerId: string;
  private origSource: AudioBufferSourceNode | null = null;
  private lowfSource: AudioBufferSourceNode | null = null;

  private origGain: GainNode | null = null;
  private lowfGain: GainNode | null = null;
  private origAnalyser: AnalyserNode | null = null;
  private lowfAnalyser: AnalyserNode | null = null;
  private preSimAnalyser: AnalyserNode | null = null;

  private lp1: BiquadFilterNode | null = null;
  private lp2: BiquadFilterNode | null = null;
  private hiShelf: BiquadFilterNode | null = null;
  private recruitGain: GainNode | null = null;
  private masterGain: GainNode | null = null;

  private buffers: BufferPair | null = null;
  private startCtxTime = 0;
  private pauseOffset = 0;
  private _isPlaying = false;
  private _mode: TrackMode = 'orig';
  private _simMode: HearingSimMode = 'off';
  private _loop = false;
  private _referenceRmsDb = -10.7;

  private rafId: number | null = null;
  private timeBuf = new Float32Array(1024);
  private origBins = new Uint8Array(64);
  private lowfBins = new Uint8Array(64);
  private smoothedRmsDb = -40;
  private lastSimAttenDb = 0;

  private onTelemetry?: (t: LiveTelemetry) => void;
  private onEnded?: () => void;

  constructor(ownerId: string, opts?: { loop?: boolean; onTelemetry?: (t: LiveTelemetry) => void; onEnded?: () => void }) {
    this.ownerId = ownerId;
    this._loop = opts?.loop ?? false;
    this.onTelemetry = opts?.onTelemetry;
    this.onEnded = opts?.onEnded;
  }

  private ensureGraph() {
    if (this.masterGain) return;
    const ctx = audioCoordinator.getContext();

    this.origAnalyser = ctx.createAnalyser();
    this.origAnalyser.fftSize = 256;
    this.origAnalyser.smoothingTimeConstant = 0.78;

    this.lowfAnalyser = ctx.createAnalyser();
    this.lowfAnalyser.fftSize = 256;
    this.lowfAnalyser.smoothingTimeConstant = 0.78;

    this.origGain = ctx.createGain();
    this.lowfGain = ctx.createGain();

    this.preSimAnalyser = ctx.createAnalyser();
    this.preSimAnalyser.fftSize = 1024;

    this.lp1 = ctx.createBiquadFilter();
    this.lp1.type = 'lowpass';
    this.lp2 = ctx.createBiquadFilter();
    this.lp2.type = 'lowpass';
    this.hiShelf = ctx.createBiquadFilter();
    this.hiShelf.type = 'highshelf';

    this.recruitGain = ctx.createGain();
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.92;

    this.origAnalyser.connect(this.origGain);
    this.lowfAnalyser.connect(this.lowfGain);

    this.origGain.connect(this.preSimAnalyser);
    this.lowfGain.connect(this.preSimAnalyser);

    this.preSimAnalyser.connect(this.lp1);
    this.lp1.connect(this.lp2);
    this.lp2.connect(this.hiShelf);
    this.hiShelf.connect(this.recruitGain);
    this.recruitGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.applyTrackGains(true);
    this.applySimFilters(true);
  }

  async load(key: string, origUrl: string, lowfUrl: string): Promise<number> {
    this.buffers = await preloadPair(key, origUrl, lowfUrl);
    this._referenceRmsDb = -10.7;
    return this.duration;
  }

  /**
   * Loads an in-memory pair of AudioBuffers (e.g. user-uploaded original + locally synthesized
   * low-frequency optimized version) and calibrates the hearing-loss recruitment threshold
   * relative to the track's active reference RMS level.
   */
  loadBuffers(orig: AudioBuffer, lowf: AudioBuffer, referenceRmsDb = -10.7): number {
    this.pause();
    this.pauseOffset = 0;
    this.buffers = { orig, lowf };
    this._referenceRmsDb = referenceRmsDb;
    this.smoothedRmsDb = referenceRmsDb - 20;
    this.emitTelemetry();
    return this.duration;
  }

  setLoop(loop: boolean) {
    this._loop = loop;
    if (this.origSource) this.origSource.loop = loop;
    if (this.lowfSource) this.lowfSource.loop = loop;
  }

  get duration(): number {
    if (!this.buffers) return 0;
    return Math.min(this.buffers.orig.duration, this.buffers.lowf.duration);
  }

  get isPlaying(): boolean {
    return this._isPlaying;
  }

  get currentTime(): number {
    if (!this.buffers) return 0;
    if (!this._isPlaying) return this.pauseOffset;
    const ctx = audioCoordinator.getContext();
    const elapsed = ctx.currentTime - this.startCtxTime;
    const dur = this.duration;
    if (this._loop && dur > 0) {
      return elapsed % dur;
    }
    return Math.min(elapsed, dur);
  }

  setMode(mode: TrackMode) {
    this._mode = mode;
    this.applyTrackGains(false);
  }

  setSimMode(simMode: HearingSimMode) {
    this._simMode = simMode;
    this.applySimFilters(false);
  }

  private applyTrackGains(immediate: boolean) {
    if (!this.origGain || !this.lowfGain) return;
    const ctx = audioCoordinator.getContext();
    const now = ctx.currentTime;
    const origTarget = this._mode === 'orig' ? 1 : 0;
    const lowfTarget = this._mode === 'lowf' ? 1 : 0;
    if (immediate) {
      this.origGain.gain.setValueAtTime(origTarget, now);
      this.lowfGain.gain.setValueAtTime(lowfTarget, now);
    } else {
      // Smooth 18ms crossfade -> zero click, millisecond-locked A/B switch
      this.origGain.gain.setTargetAtTime(origTarget, now, 0.012);
      this.lowfGain.gain.setTargetAtTime(lowfTarget, now, 0.012);
    }
  }

  private applySimFilters(immediate: boolean) {
    if (!this.lp1 || !this.lp2 || !this.hiShelf || !this.recruitGain) return;
    const ctx = audioCoordinator.getContext();
    const now = ctx.currentTime;
    const tc = immediate ? 0.001 : 0.025;

    if (this._simMode === 'off') {
      this.lp1.frequency.setTargetAtTime(21000, now, tc);
      this.lp1.Q.setTargetAtTime(0.7, now, tc);
      this.lp2.frequency.setTargetAtTime(21000, now, tc);
      this.lp2.Q.setTargetAtTime(0.7, now, tc);
      this.hiShelf.frequency.setTargetAtTime(4000, now, tc);
      this.hiShelf.gain.setTargetAtTime(0, now, tc);
      this.recruitGain.gain.setTargetAtTime(1.0, now, tc);
      this.lastSimAttenDb = 0;
    } else if (this._simMode === 'mild') {
      // Moderate sloping high-frequency sensorineural loss:
      // 24 dB/oct rolloff above ~1600 Hz + high-shelf attenuation
      this.lp1.frequency.setTargetAtTime(1700, now, tc);
      this.lp1.Q.setTargetAtTime(0.62, now, tc);
      this.lp2.frequency.setTargetAtTime(1950, now, tc);
      this.lp2.Q.setTargetAtTime(0.62, now, tc);
      this.hiShelf.frequency.setTargetAtTime(1200, now, tc);
      this.hiShelf.gain.setTargetAtTime(-8, now, tc);
    } else {
      // Severe high-frequency loss leaving mainly < 900 Hz residual low-frequency hearing
      this.lp1.frequency.setTargetAtTime(920, now, tc);
      this.lp1.Q.setTargetAtTime(0.72, now, tc);
      this.lp2.frequency.setTargetAtTime(1050, now, tc);
      this.lp2.Q.setTargetAtTime(0.72, now, tc);
      this.hiShelf.frequency.setTargetAtTime(750, now, tc);
      this.hiShelf.gain.setTargetAtTime(-14, now, tc);
    }
  }

  play(offset?: number) {
    if (!this.buffers) return;
    this.ensureGraph();
    audioCoordinator.claim(this.ownerId, () => this.pause());

    this.stopSourcesOnly();
    const ctx = audioCoordinator.getContext();
    const dur = this.duration;
    const startAt = offset !== undefined ? Math.max(0, Math.min(offset, Math.max(0, dur - 0.02))) : this.pauseOffset >= dur - 0.05 ? 0 : this.pauseOffset;

    const srcO = ctx.createBufferSource();
    const srcL = ctx.createBufferSource();
    srcO.buffer = this.buffers.orig;
    srcL.buffer = this.buffers.lowf;
    srcO.loop = this._loop;
    srcL.loop = this._loop;

    srcO.connect(this.origAnalyser!);
    srcL.connect(this.lowfAnalyser!);

    // Lock both tracks to identical sample clock
    const scheduled = ctx.currentTime + 0.015;
    srcO.start(scheduled, startAt);
    srcL.start(scheduled, startAt);

    this.origSource = srcO;
    this.lowfSource = srcL;
    this.startCtxTime = scheduled - startAt;
    this.pauseOffset = startAt;
    this._isPlaying = true;

    if (!this._loop) {
      srcO.onended = () => {
        if (this.origSource === srcO && this._isPlaying) {
          this._isPlaying = false;
          this.pauseOffset = 0;
          this.stopLoop();
          audioCoordinator.release(this.ownerId);
          this.emitTelemetry();
          this.onEnded?.();
        }
      };
    }

    this.startLoop();
  }

  pause() {
    if (!this._isPlaying) return;
    this.pauseOffset = this.currentTime;
    this._isPlaying = false;
    this.stopSourcesOnly();
    this.stopLoop();
    audioCoordinator.release(this.ownerId);
    this.emitTelemetry();
  }

  seek(sec: number) {
    const clamped = Math.max(0, Math.min(sec, Math.max(0, this.duration - 0.02)));
    this.pauseOffset = clamped;
    if (this._isPlaying) {
      this.play(clamped);
    } else {
      this.emitTelemetry();
    }
  }

  private stopSourcesOnly() {
    if (this.origSource) {
      try {
        this.origSource.onended = null;
        this.origSource.stop();
        this.origSource.disconnect();
      } catch {}
      this.origSource = null;
    }
    if (this.lowfSource) {
      try {
        this.lowfSource.stop();
        this.lowfSource.disconnect();
      } catch {}
      this.lowfSource = null;
    }
  }

  private startLoop() {
    this.stopLoop();
    const tick = () => {
      if (!this._isPlaying) return;
      this.updateRecruitmentEnvelope();
      this.emitTelemetry();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * Simulates elevated hearing threshold + loudness recruitment:
   * Quiet passages below the simulated threshold are smoothly attenuated (falling
   * toward inaudibility), while loud passages above the knee remain full level
   * (or slightly sharpened), making the compressed Low-Freq version dramatically
   * easier to follow continuously.
   */
  private updateRecruitmentEnvelope() {
    if (!this.preSimAnalyser || !this.recruitGain) return;
    this.preSimAnalyser.getFloatTimeDomainData(this.timeBuf);
    let sumSq = 0;
    for (let i = 0; i < this.timeBuf.length; i++) {
      const v = this.timeBuf[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeBuf.length);
    const instantDb = Math.max(-60, 20 * Math.log10(Math.max(rms, 1e-6)));
    // Smooth RMS detector (~120ms feel)
    this.smoothedRmsDb = this.smoothedRmsDb * 0.84 + instantDb * 0.16;

    const ctx = audioCoordinator.getContext();
    const now = ctx.currentTime;

    if (this._simMode === 'off') {
      this.lastSimAttenDb = 0;
      this.recruitGain.gain.setTargetAtTime(1.0, now, 0.03);
      return;
    }

    // Threshold & expansion ratio calibrated relative to track reference RMS
    // (For the reference song at -10.7 dBFS: mild = -16.8 dB, severe = -14.2 dB)
    const thresholdDb =
      this._simMode === 'mild'
        ? this._referenceRmsDb - 6.1
        : this._referenceRmsDb - 3.5;
    const ratio = this._simMode === 'mild' ? 2.1 : 3.0; // downward expansion below threshold
    const makeupDb = this._simMode === 'mild' ? 2.2 : 3.5; // slight loudness recruitment feel on peaks

    let attenDb = 0;
    if (this.smoothedRmsDb < thresholdDb) {
      const below = thresholdDb - this.smoothedRmsDb;
      attenDb = -Math.min(34, below * ratio);
    } else {
      // Loudness recruitment: once above threshold, perceived loudness rises steeply
      const above = this.smoothedRmsDb - thresholdDb;
      attenDb = Math.min(makeupDb, above * 0.35);
    }

    this.lastSimAttenDb = attenDb;
    const linGain = Math.min(1.5, Math.pow(10, attenDb / 20));
    this.recruitGain.gain.setTargetAtTime(linGain, now, 0.055);
  }

  private emitTelemetry() {
    if (!this.onTelemetry) return;
    if (this.origAnalyser && this.lowfAnalyser) {
      const tmpO = new Uint8Array(this.origAnalyser.frequencyBinCount);
      const tmpL = new Uint8Array(this.lowfAnalyser.frequencyBinCount);
      this.origAnalyser.getByteFrequencyData(tmpO);
      this.lowfAnalyser.getByteFrequencyData(tmpL);
      // Downsample 128 bins -> 64 bins
      for (let i = 0; i < 64; i++) {
        this.origBins[i] = Math.max(tmpO[i * 2] ?? 0, tmpO[i * 2 + 1] ?? 0);
        this.lowfBins[i] = Math.max(tmpL[i * 2] ?? 0, tmpL[i * 2 + 1] ?? 0);
      }
    }
    this.onTelemetry({
      currentTime: this.currentTime,
      duration: this.duration,
      isPlaying: this._isPlaying,
      preSimRmsDb: this.smoothedRmsDb,
      simAttenDb: this.lastSimAttenDb,
      origBins: this.origBins,
      lowfBins: this.lowfBins,
    });
  }

  destroy() {
    this.pause();
    this.masterGain?.disconnect();
    this.masterGain = null;
  }
}
