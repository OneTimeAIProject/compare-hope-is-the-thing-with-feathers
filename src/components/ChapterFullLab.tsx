import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Ear, Pause, Play, RotateCcw } from 'lucide-react';
import { analysisData, formatSignedDb, formatTime } from '../data/analysis';
import { DualTrackEngine, type LiveTelemetry } from '../audio/DualTrackEngine';
import type { HearingSimMode, TrackMode } from '../types/audio';
import { ChapterHeader, SoundCueBadge } from './EditorialUI';
import { DualWaveformCanvas } from './SpectrogramCanvas';

export const ChapterFullLab: React.FC = () => {
  const [mode, setMode] = useState<TrackMode>('orig');
  const [simMode, setSimMode] = useState<HearingSimMode>('off');
  const [isLoading, setIsLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    currentTime: 0,
    duration: analysisData.meta.durationSec,
    isPlaying: false,
    preSimRmsDb: -35,
    simAttenDb: 0,
    origBins: new Uint8Array(64),
    lowfBins: new Uint8Array(64),
  });

  const engineRef = useRef<DualTrackEngine | null>(null);
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);

  const drawSpectrum = (origBins: Uint8Array, lowfBins: Uint8Array, playing: boolean) => {
    const canvas = spectrumRef.current;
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

    const n = 56;
    const padB = 22;
    const padT = 20;
    const plotH = h - padT - padB;
    const barW = w / n;

    // Highlight low-mid zone (~125-630Hz -> roughly bins 1..6)
    ctx.fillStyle = 'rgba(200, 125, 40, 0.12)';
    ctx.fillRect(barW * 0.6, padT, barW * 6.5, plotH);

    // Draw LowFreq filled amber bars + Original indigo crest curve
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const vl = playing ? lowfBins[i] / 255 : 0.03;
      const vo = playing ? origBins[i] / 255 : 0.03;
      const x = i * barW;
      const hl = vl * plotH;
      const ho = vo * plotH;

      ctx.fillStyle = 'rgba(200, 125, 40, 0.7)';
      ctx.fillRect(x + 1, padT + plotH - hl, Math.max(2, barW - 2), hl);

      const cx = x + barW / 2;
      const cy = padT + plotH - ho;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.strokeStyle = '#2B4C7E';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Labels
    ctx.font = '600 10px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#5A6270';
    ctx.fillText('实时双轨频谱分析仪（金柱 = 低频适配版 · 靛蓝折线 = 正常原版）', 10, 14);

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#7F8694';
    const marks: [number, string][] = [
      [1, '低频'],
      [4, '350Hz'],
      [11, '2kHz'],
      [22, '5kHz'],
      [36, '9kHz'],
      [50, '14kHz'],
    ];
    marks.forEach(([bin, txt]) => {
      ctx.fillText(txt, bin * barW, h - 6);
    });
  };

  useEffect(() => {
    const engine = new DualTrackEngine('full-track-lab', {
      loop: false,
      onTelemetry: (t) => {
        setTelemetry({ ...t });
        drawSpectrum(t.origBins, t.lowfBins, t.isPlaying);
      },
    });
    engineRef.current = engine;
    drawSpectrum(new Uint8Array(64), new Uint8Array(64), false);
    return () => engine.destroy();
  }, []);

  const ensureLoaded = async () => {
    const engine = engineRef.current;
    if (!engine) return false;
    if (loaded) return true;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await engine.load('full-track', analysisData.meta.fullOrigUrl, analysisData.meta.fullLowfUrl);
      engine.setMode(mode);
      engine.setSimMode(simMode);
      setLoaded(true);
      return true;
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '全曲音频加载失败');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlay = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPlaying) {
      engine.pause();
      return;
    }
    const ok = await ensureLoaded();
    if (ok) engine.play();
  };

  const jumpTo = async (sec: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const ok = await ensureLoaded();
    if (!ok) return;
    if (engine.isPlaying) {
      engine.seek(sec);
    } else {
      engine.play(sec);
    }
  };

  const changeMode = (next: TrackMode) => {
    setMode(next);
    engineRef.current?.setMode(next);
  };

  const changeSim = (next: HearingSimMode) => {
    setSimMode(next);
    engineRef.current?.setSimMode(next);
  };

  const secIndex = Math.min(
    analysisData.timeline1s.length - 1,
    Math.max(0, Math.floor(telemetry.currentTime))
  );
  const currentMetrics = analysisData.timeline1s[secIndex];
  const currentSection = analysisData.sections.find(
    (s) => telemetry.currentTime >= s.start && telemetry.currentTime < s.end
  ) ?? analysisData.sections[0];

  return (
    <section id="ch-full-lab" className="py-20 border-b border-[#E5DAC8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="05"
          kicker="Full-Track Synchronized Lab · 完整 3 分 50 秒自由探索"
          title="全曲同步对比实验室：随心跳转每一句旋律"
          lead="除了 5 组精选切片，这里加载了两首完整对齐（经检验 0 采样点相对偏移）的 3 分 50 秒全曲。点击任意段落标签，实时观察双轨频谱与每秒响度差的变化。"
        />

        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8 space-y-6">
          {/* Top bar: Covers + Transport + A/B Switch */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5DAC8]">
            <div className="flex items-center gap-3.5">
              <div className="relative w-14 h-14 shrink-0">
                <img
                  src={mode === 'orig' ? analysisData.meta.coverOrigUrl : analysisData.meta.coverLowfUrl}
                  alt="当前播放版本封面"
                  className="w-14 h-14 rounded-xl object-cover border border-[#E5DAC8] shadow-2xs"
                />
                <span
                  className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                    mode === 'orig' ? 'bg-[#2B4C7E]' : 'bg-[#C87D28]'
                  }`}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1E2430]">
                    {analysisData.meta.songTitle}
                  </h3>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E5DAC8] text-[#5A6270]">
                    {currentSection.name}
                  </span>
                </div>
                <div className="text-xs text-[#7F8694] mt-0.5 flex items-center gap-2">
                  <span>{analysisData.meta.artist}</span>
                  <span>·</span>
                  <span className="font-mono">
                    {formatTime(telemetry.currentTime)} / {formatTime(analysisData.meta.durationSec)}
                  </span>
                </div>
              </div>
            </div>

            <SoundCueBadge text="已验证 0 采样点偏差 · 全曲无缝 A/B" />
          </div>

          {/* Controls row */}
          <div className="grid lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={togglePlay}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1E2430] hover:bg-[#2F3748] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isLoading ? (
                  <Disc3 className="w-4 h-4 animate-spin" />
                ) : telemetry.isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                {isLoading ? '解码全曲中…' : telemetry.isPlaying ? '暂停' : '播放全曲对比'}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.seek(0)}
                className="p-3 rounded-xl border border-[#E5DAC8] bg-[#FAF7F2] hover:bg-[#F3ECE1] text-[#5A6270] cursor-pointer"
                title="从头播放"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* A/B Switch */}
            <div className="lg:col-span-5">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F3ECE1] border border-[#E5DAC8] gap-1">
                <button
                  type="button"
                  onClick={() => changeMode('orig')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    mode === 'orig' ? 'bg-[#2B4C7E] text-white shadow-2xs' : 'text-[#5A6270] hover:text-[#1E2430]'
                  }`}
                >
                  A · 正常原版
                </button>
                <button
                  type="button"
                  onClick={() => changeMode('lowf')}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    mode === 'lowf' ? 'bg-[#C87D28] text-white shadow-2xs' : 'text-[#5A6270] hover:text-[#1E2430]'
                  }`}
                >
                  B · 低频适配版
                </button>
              </div>
            </div>

            {/* Compact Hearing-Loss Filter Toggle */}
            <div className="lg:col-span-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] border border-[#E5DAC8]">
                <Ear className="w-4 h-4 text-[#C87D28] mx-1.5 shrink-0" />
                {(['off', 'mild', 'severe'] as HearingSimMode[]).map((sm) => (
                  <button
                    key={sm}
                    type="button"
                    onClick={() => changeSim(sm)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      simMode === sm
                        ? sm === 'off'
                          ? 'bg-[#1E2430] text-white'
                          : 'bg-[#C87D28] text-white'
                        : 'text-[#5A6270] hover:text-[#1E2430]'
                    }`}
                  >
                    {sm === 'off' ? '健听' : sm === 'mild' ? '中度损' : '重度损'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#FCECEC] border border-[#EBBBBB] text-[#B32D2D] px-4 py-2.5 text-xs">
              {errorMsg}
            </div>
          )}

          {/* 9-Section Quick Jump Bar */}
          <div>
            <div className="text-[11px] font-medium text-[#7F8694] mb-2">
              全曲 9 个结构段落（点击任意段落立即跳转播放）：
            </div>
            <div className="flex flex-wrap gap-1.5">
              {analysisData.sections.map((sec) => {
                const active = currentSection.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpTo(sec.start)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1E2430] text-white border-[#1E2430]'
                        : 'bg-[#FAF7F2] text-[#5A6270] border-[#E5DAC8] hover:border-[#C87D28] hover:text-[#1E2430]'
                    }`}
                  >
                    {sec.name}{' '}
                    <span className={`font-mono text-[10px] ${active ? 'text-white/70' : 'text-[#7F8694]'}`}>
                      {formatTime(sec.start)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full-track dual waveform */}
          <DualWaveformCanvas
            orig={analysisData.fullWaveform.orig}
            lowf={analysisData.fullWaveform.lowf}
            duration={analysisData.meta.durationSec}
            currentTime={telemetry.currentTime}
            activeMode={mode}
            onSeek={jumpTo}
          />

          {/* Live Dual Spectrum + Live Second Telemetry */}
          <div className="grid lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8">
              <canvas
                ref={spectrumRef}
                className="w-full h-[145px] block rounded-xl border border-[#E5DAC8]"
              />
            </div>

            <div className="lg:col-span-4 rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1E2430]">当前秒实测差分</span>
                <span className="font-mono text-[#7F8694]">{formatTime(currentMetrics.t)}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 my-2">
                <div className="bg-white rounded-lg border border-[#E5DAC8] p-2">
                  <div className="text-[10px] text-[#7F8694]">原版响度</div>
                  <div className="font-mono text-sm font-bold text-[#2B4C7E]">
                    {currentMetrics.origDb.toFixed(1)} dB
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-[#E5DAC8] p-2">
                  <div className="text-[10px] text-[#7F8694]">低频版响度</div>
                  <div className="font-mono text-sm font-bold text-[#C87D28]">
                    {currentMetrics.lowfDb.toFixed(1)} dB
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E5DAC8]">
                <span className="text-[#5A6270]">此刻总增益差</span>
                <span
                  className={`font-mono font-bold ${
                    currentMetrics.diffDb >= 0 ? 'text-[#2D7D6F]' : 'text-[#C94A4A]'
                  }`}
                >
                  {formatSignedDb(currentMetrics.diffDb)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#7F8694] mt-1">
                <span>中低频差 {formatSignedDb(currentMetrics.dLowMid)}</span>
                <span>高频差 {formatSignedDb(currentMetrics.dHigh)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
