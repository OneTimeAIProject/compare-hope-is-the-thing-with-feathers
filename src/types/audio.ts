export type TrackMode = 'orig' | 'lowf';
export type HearingSimMode = 'off' | 'mild' | 'severe';

export interface GlobalTrackStats {
  rmsDb: number;
  peakDb: number;
  crestDb: number;
  sideMidRatio: number;
  lraP90P10Db: number;
  lraP95P05Db: number;
  rms1sMinDb: number;
  rms1sP10Db: number;
  rms1sMedianDb: number;
  rms1sP90Db: number;
  rms1sMaxDb: number;
}

export interface CoherencePoint {
  freq: number;
  coherence: number;
  phaseDeg: number;
}

export interface SongSection {
  id: string;
  name: string;
  start: number;
  end: number;
}

export interface TimelinePoint {
  t: number;
  origDb: number;
  lowfDb: number;
  diffDb: number;
  dSub: number;
  dLowMid: number;
  dMid: number;
  dHigh: number;
}

export interface WdrcPoint {
  t: number;
  origDb: number;
  lowfDb: number;
  section: 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro';
}

export interface WdrcCurveBin {
  inDb: number;
  outMedianDb: number;
  outP25Db: number;
  outP75Db: number;
  count: number;
}

export interface LoudnessHistBin {
  binStart: number;
  binEnd: number;
  binCenter: number;
  origPct: number;
  lowfPct: number;
}

export interface ThirdOctaveBand {
  fc: number;
  origDb: number;
  lowfDb: number;
  diffDb: number;
}

export interface WaveformData {
  peaks: number[];
  rms: number[];
}

export interface SpectrogramData {
  rows: number;
  cols: number;
  minFreq: number;
  maxFreq: number;
  dbRange: [number, number];
  diffRange: [number, number];
  freqTicks: number[];
  orig: number[][];
  lowf: number[][];
  diff: number[][];
}

export interface SliceMetrics {
  origRmsDb: number;
  lowfRmsDb: number;
  rmsDiffDb: number;
  origSwingDb: number;
  lowfSwingDb: number;
  maxBoostDb: number;
  minDiffDb: number;
  dSub: number;
  dLowMid: number;
  dMid: number;
  dHigh: number;
  correlation: number;
}

export interface AudioSlice {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  start: number;
  end: number;
  duration: number;
  focus: string;
  description: string;
  origUrl: string;
  lowfUrl: string;
  metrics: SliceMetrics;
  thirdOctave: ThirdOctaveBand[];
  waveformOrig: WaveformData;
  waveformLowf: WaveformData;
  spectrogram: SpectrogramData;
}

export interface AudioAnalysisData {
  meta: {
    songTitle: string;
    englishTitle: string;
    artist: string;
    durationSec: number;
    sampleRate: number;
    origFormat: string;
    lowfFormat: string;
    fullOrigUrl: string;
    fullLowfUrl: string;
    coverOrigUrl: string;
    coverLowfUrl: string;
    alignmentLagSamples: number;
    alignmentLagMs: number;
    overallCorrelation: number;
  };
  globalStats: {
    orig: GlobalTrackStats;
    lowf: GlobalTrackStats;
  };
  coherence: CoherencePoint[];
  sections: SongSection[];
  timeline1s: TimelinePoint[];
  wdrc: {
    points: WdrcPoint[];
    curve: WdrcCurveBin[];
  };
  loudnessHistogram: LoudnessHistBin[];
  fullThirdOctave: ThirdOctaveBand[];
  fullWaveform: {
    orig: WaveformData;
    lowf: WaveformData;
  };
  slices: AudioSlice[];
}
