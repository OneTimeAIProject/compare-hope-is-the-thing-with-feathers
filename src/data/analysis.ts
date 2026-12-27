import rawData from './audioAnalysis.json';
import type { AudioAnalysisData } from '../types/audio';

export function resolvePublicUrl(url: string): string {
  if (!url.startsWith('/')) return url;
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/+$/, '')}${url}`;
}

const parsedData = rawData as unknown as AudioAnalysisData;

export const analysisData: AudioAnalysisData = {
  ...parsedData,
  meta: {
    ...parsedData.meta,
    fullOrigUrl: resolvePublicUrl(parsedData.meta.fullOrigUrl),
    fullLowfUrl: resolvePublicUrl(parsedData.meta.fullLowfUrl),
    coverOrigUrl: resolvePublicUrl(parsedData.meta.coverOrigUrl),
    coverLowfUrl: resolvePublicUrl(parsedData.meta.coverLowfUrl),
  },
  slices: parsedData.slices.map((slice) => ({
    ...slice,
    origUrl: resolvePublicUrl(slice.origUrl),
    lowfUrl: resolvePublicUrl(slice.lowfUrl),
  })),
};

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
