import rawData from './audioAnalysis.json';
import type { AudioAnalysisData } from '../types/audio';

export const analysisData = rawData as unknown as AudioAnalysisData;

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatFreq(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export function formatSignedDb(val: number, digits = 1): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(digits)} dB`;
}
