import React, { useEffect, useRef } from 'react';
import type { SpectrogramData, TrackMode, WaveformData } from '../types/audio';

interface DualWaveformProps {
  orig: WaveformData;
  lowf: WaveformData;
  duration: number;
  currentTime: number;
  activeMode: TrackMode;
  onSeek: (sec: number) => void;
}

export const DualWaveformCanvas: React.FC<DualWaveformProps> = ({
  orig,
  lowf,
  duration,
  currentTime,
  activeMode,
  onSeek,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, w, h);

    const mid = h / 2;
    const laneH = h / 2 - 14;
    const n = Math.min(orig.peaks.length, lowf.peaks.length);
    const barW = w / n;

    // Divider
    ctx.strokeStyle = '#E5DAC8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, mid);
    ctx.lineTo(w, mid);
    ctx.stroke();

    // Subtle track highlight background
    if (activeMode === 'orig') {
      ctx.fillStyle = 'rgba(43, 76, 126, 0.05)';
      ctx.fillRect(0, 0, w, mid);
    } else {
      ctx.fillStyle = 'rgba(200, 125, 40, 0.06)';
      ctx.fillRect(0, mid, w, mid);
    }

    const playRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;

    // Top half: Original (Indigo)
    const topCenter = mid / 2 + 4;
    for (let i = 0; i < n; i++) {
      const x = i * barW;
      const pk = Math.min(1, orig.peaks[i]);
      const rm = Math.min(1, orig.rms[i] * 1.45);
      const passed = i / n <= playRatio;

      const pkH = Math.max(1.5, pk * (laneH * 0.9));
      const rmH = Math.max(1.5, rm * (laneH * 0.9));

      ctx.fillStyle = passed
        ? activeMode === 'orig'
          ? 'rgba(43, 76, 126, 0.36)'
          : 'rgba(43, 76, 126, 0.22)'
        : 'rgba(43, 76, 126, 0.18)';
      ctx.fillRect(x, topCenter - pkH / 2, Math.max(1, barW - 0.5), pkH);

      ctx.fillStyle = passed
        ? activeMode === 'orig'
          ? '#2B4C7E'
          : 'rgba(43, 76, 126, 0.55)'
        : 'rgba(43, 76, 126, 0.48)';
      ctx.fillRect(x, topCenter - rmH / 2, Math.max(1, barW - 0.5), rmH);
    }

    // Bottom half: Low-Freq (Amber Gold)
    const botCenter = mid + mid / 2 + 4;
    for (let i = 0; i < n; i++) {
      const x = i * barW;
      const pk = Math.min(1, lowf.peaks[i]);
      const rm = Math.min(1, lowf.rms[i] * 1.45);
      const passed = i / n <= playRatio;

      const pkH = Math.max(1.5, pk * (laneH * 0.9));
      const rmH = Math.max(1.5, rm * (laneH * 0.9));

      ctx.fillStyle = passed
        ? activeMode === 'lowf'
          ? 'rgba(200, 125, 40, 0.36)'
          : 'rgba(200, 125, 40, 0.22)'
        : 'rgba(200, 125, 40, 0.18)';
      ctx.fillRect(x, botCenter - pkH / 2, Math.max(1, barW - 0.5), pkH);

      ctx.fillStyle = passed
        ? activeMode === 'lowf'
          ? '#C87D28'
          : 'rgba(200, 125, 40, 0.55)'
        : 'rgba(200, 125, 40, 0.52)';
      ctx.fillRect(x, botCenter - rmH / 2, Math.max(1, barW - 0.5), rmH);
    }

    // Labels
    ctx.font = '600 10px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#2B4C7E';
    ctx.fillText('A · 正常原版波形（浅色=峰值，深色=响度包络）', 10, 14);
    ctx.fillStyle = '#A56218';
    ctx.fillText('B · 低频适配版波形（观察弱音区如何被均匀托起）', 10, mid + 14);

    // Playhead
    const px = playRatio * w;
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();

    ctx.fillStyle = '#1E2430';
    ctx.beginPath();
    ctx.arc(px, mid, 4, 0, Math.PI * 2);
    ctx.fill();
  }, [orig, lowf, duration, currentTime, activeMode]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="w-full h-[176px] block cursor-pointer rounded-xl border border-[#E5DAC8]"
      title="点击波形任意位置跳转播放"
    />
  );
};

// Warm scientific inferno-parchment palette for magnitude spectrogram (0..255)
function magColor(v: number): [number, number, number] {
  const t = v / 255;
  if (t < 0.25) {
    const k = t / 0.25;
    return [
      Math.round(250 - k * 34),
      Math.round(246 - k * 36),
      Math.round(238 - k * 28),
    ];
  }
  if (t < 0.55) {
    const k = (t - 0.25) / 0.3;
    return [
      Math.round(216 - k * 145),
      Math.round(210 - k * 116),
      Math.round(210 - k * 66),
    ];
  }
  if (t < 0.8) {
    const k = (t - 0.55) / 0.25;
    return [
      Math.round(71 + k * 145),
      Math.round(94 + k * 36),
      Math.round(144 - k * 100),
    ];
  }
  const k = (t - 0.8) / 0.2;
  return [
    Math.round(216 + k * 34),
    Math.round(130 + k * 90),
    Math.round(44 + k * 54),
  ];
}

// Diverging Indigo (-) -> Ivory (0) -> Amber/Crimson (+) palette for diff spectrogram
function diffColor(v: number): [number, number, number] {
  const t = (v - 128) / 127; // -1..+1
  if (t >= 0) {
    const k = Math.min(1, t);
    // Ivory (#FAF7F2) -> Warm Amber (#D98524) -> Deep Terracotta (#B53B1E)
    if (k < 0.55) {
      const m = k / 0.55;
      return [
        Math.round(250 - m * 33),
        Math.round(247 - m * 114),
        Math.round(242 - m * 206),
      ];
    }
    const m = (k - 0.55) / 0.45;
    return [
      Math.round(217 - m * 36),
      Math.round(133 - m * 74),
      Math.round(36 - m * 6),
    ];
  } else {
    const k = Math.min(1, -t);
    // Ivory (#FAF7F2) -> Cool Indigo (#2B4C7E)
    return [
      Math.round(250 - k * 207),
      Math.round(247 - k * 171),
      Math.round(242 - k * 116),
    ];
  }
}

interface SpectrogramViewProps {
  spec: SpectrogramData;
  view: 'diff' | 'pair';
  duration: number;
  currentTime: number;
  onSeek: (sec: number) => void;
}

const SingleSpecPlot: React.FC<{
  matrix: number[][];
  isDiff: boolean;
  label: string;
  spec: SpectrogramData;
  playRatio: number;
  onSeekRatio: (r: number) => void;
}> = ({ matrix, isDiff, label, spec, playRatio, onSeekRatio }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render heatmap pixels to offscreen canvas whenever matrix changes
  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = spec.cols;
    off.height = spec.rows;
    const octx = off.getContext('2d');
    if (!octx) return;
    const img = octx.createImageData(spec.cols, spec.rows);
    for (let r = 0; r < spec.rows; r++) {
      // Flip vertically so low freq is at bottom, high freq at top
      const srcRow = matrix[spec.rows - 1 - r];
      for (let c = 0; c < spec.cols; c++) {
        const val = srcRow[c];
        const [R, G, B] = isDiff ? diffColor(val) : magColor(val);
        const idx = (r * spec.cols + c) * 4;
        img.data[idx] = R;
        img.data[idx + 1] = G;
        img.data[idx + 2] = B;
        img.data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    offscreenRef.current = off;
  }, [matrix, isDiff, spec.cols, spec.rows]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const off = offscreenRef.current;
    if (!canvas || !off) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 44;
    const padT = 22;
    const padR = 8;
    const padB = 8;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, w, h);

    // Draw smooth scaled heatmap
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, padL, padT, plotW, plotH);

    // Draw horizontal log-frequency guides + 125-630 Hz bracket
    const minL = Math.log10(spec.minFreq);
    const maxL = Math.log10(spec.maxFreq);
    const yForFreq = (f: number) => padT + (1 - (Math.log10(f) - minL) / (maxL - minL)) * plotH;

    // Subtle dashed bracket for 125-630Hz golden zone
    const y630 = yForFreq(630);
    const y125 = yForFreq(125);
    ctx.strokeStyle = isDiff ? 'rgba(30, 36, 48, 0.45)' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(padL + 1, y630, plotW - 2, y125 - y630);
    ctx.setLineDash([]);

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#5A6270';
    [125, 250, 500, 1000, 2000, 4000, 8000].forEach((f) => {
      const y = yForFreq(f);
      ctx.strokeStyle = 'rgba(30, 36, 48, 0.12)';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      const lbl = f >= 1000 ? `${f / 1000}k` : `${f}`;
      ctx.fillText(lbl, 6, y + 3.5);
    });

    // Title
    ctx.font = '600 11px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#1E2430';
    ctx.fillText(label, padL, 14);

    // Border
    ctx.strokeStyle = '#D9CEBC';
    ctx.lineWidth = 1;
    ctx.strokeRect(padL, padT, plotW, plotH);

    // Playhead
    const px = padL + playRatio * plotW;
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + plotH);
    ctx.stroke();
  }, [matrix, isDiff, label, spec, playRatio]);

  return (
    <canvas
      ref={canvasRef}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left - 44;
        const plotW = rect.width - 52;
        if (plotW > 0) {
          onSeekRatio(Math.max(0, Math.min(1, x / plotW)));
        }
      }}
      className="w-full h-[185px] block cursor-pointer rounded-xl border border-[#E5DAC8]"
      title="点击语谱图跳转播放"
    />
  );
};

export const SpectrogramViewer: React.FC<SpectrogramViewProps> = ({
  spec,
  view,
  duration,
  currentTime,
  onSeek,
}) => {
  const playRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const onSeekRatio = (r: number) => onSeek(r * duration);

  if (view === 'diff') {
    return (
      <div className="space-y-2">
        <SingleSpecPlot
          matrix={spec.diff}
          isDiff
          label="时频差异热力图（低频版 − 原版）· 虚线框 = 125–630 Hz 黄金区"
          spec={spec}
          playRatio={playRatio}
          onSeekRatio={onSeekRatio}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6270] px-1">
          <span>纵轴：频率（35 Hz – 14 kHz 对数刻度） · 横轴：时间</span>
          <div className="flex items-center gap-2 font-mono">
            <span className="text-[#2B4C7E]">-15 dB（柔和收束）</span>
            <span
              className="w-28 h-2.5 rounded-full border border-[#D4C5AE]"
              style={{ background: 'linear-gradient(90deg, #2B4C7E 0%, #FAF7F2 50%, #D98524 78%, #B53B1E 100%)' }}
            />
            <span className="text-[#B53B1E]">+15 dB（显著托举）</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-2 gap-3">
      <SingleSpecPlot
        matrix={spec.orig}
        isDiff={false}
        label="A · 正常原版语谱图（颜色越亮/暖代表能量越强）"
        spec={spec}
        playRatio={playRatio}
        onSeekRatio={onSeekRatio}
      />
      <SingleSpecPlot
        matrix={spec.lowf}
        isDiff={false}
        label="B · 低频适配版语谱图（注意中低频与弱段更饱满）"
        spec={spec}
        playRatio={playRatio}
        onSeekRatio={onSeekRatio}
      />
    </div>
  );
};
