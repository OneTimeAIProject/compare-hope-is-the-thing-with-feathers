import React, { useEffect, useRef, useState } from 'react';
import { Ear, Headphones, Pause, Play, Repeat, RotateCcw, Sparkles } from 'lucide-react';
import { analysisData, formatSignedDb } from '../data/analysis';
import { DualTrackEngine, type LiveTelemetry } from '../audio/DualTrackEngine';
import type { HearingSimMode, TrackMode } from '../types/audio';
import { ChapterHeader, SoundCueBadge } from './EditorialUI';
import { DualWaveformCanvas, SpectrogramViewer } from './SpectrogramCanvas';

const SIM_OPTIONS: { id: HearingSimMode; title: string; subtitle: string }[] = [
  { id: 'off', title: '关闭（健听视角）', subtitle: '原汁原味直接对比两版音质' },
  { id: 'mild', title: '中度高频听损', subtitle: '>1.7 kHz 衰减 + 轻度动态收窄' },
  { id: 'severe', title: '重度高频听损 + 响度重振', subtitle: '>920 Hz 陡峭衰减 + 弱音跌出听阈' },
];

export const ChapterSlices: React.FC = () => {
  const [sliceIdx, setSliceIdx] = useState(0);
  const slice = analysisData.slices[sliceIdx];

  const [mode, setMode] = useState<TrackMode>('orig');
  const [simMode, setSimMode] = useState<HearingSimMode>('off');
  const [specView, setSpecView] = useState<'diff' | 'pair'>('diff');
  const [loop, setLoop] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    currentTime: 0,
    duration: slice.duration,
    isPlaying: false,
    preSimRmsDb: -35,
    simAttenDb: 0,
    origBins: new Uint8Array(64),
    lowfBins: new Uint8Array(64),
  });

  const engineRef = useRef<DualTrackEngine | null>(null);
  const liveSpecCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Initialize DualTrackEngine once (re-create if loop setting changes)
  useEffect(() => {
    const engine = new DualTrackEngine('slices-lab', {
      loop,
      onTelemetry: (t) => {
        setTelemetry({ ...t });
        drawLiveFft(t.origBins, t.lowfBins, t.isPlaying);
      },
    });
    engine.setMode(mode);
    engine.setSimMode(simMode);
    engineRef.current = engine;
    return () => engine.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop]);

  // Reset playhead when switching slice
  useEffect(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.pause();
    }
    setErrorMsg(null);
    setTelemetry((prev) => ({
      ...prev,
      currentTime: 0,
      duration: slice.duration,
      isPlaying: false,
      preSimRmsDb: -35,
      simAttenDb: 0,
    }));
  }, [slice]);

  const drawLiveFft = (origBins: Uint8Array, lowfBins: Uint8Array, playing: boolean) => {
    const canvas = liveSpecCanvasRef.current;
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

    const n = 48; // Focus on ~0..16kHz
    const barW = w / n;

    // Highlight low-mid zone (~bins 1..5 in linear 256-FFT)
    ctx.fillStyle = 'rgba(200, 125, 40, 0.12)';
    ctx.fillRect(barW * 0.5, 0, barW * 6.5, h);

    for (let i = 0; i < n; i++) {
      const vo = playing ? origBins[i] / 255 : 0.04;
      const vl = playing ? lowfBins[i] / 255 : 0.04;
      const x = i * barW;
      const ho = vo * (h - 14);
      const hl = vl * (h - 14);

      ctx.fillStyle = 'rgba(200, 125, 40, 0.62)';
      ctx.fillRect(x + 1, h - hl, Math.max(2, barW - 2), hl);

      ctx.strokeStyle = '#2B4C7E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 1, h - ho);
      ctx.lineTo(x + barW - 1, h - ho);
      ctx.stroke();
    }

    ctx.font = '10px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#7F8694';
    ctx.fillText('实时双轨频谱（蓝线=原版 / 金柱=低频版 · 左侧亮区=中低频）', 8, 13);
  };

  useEffect(() => {
    drawLiveFft(new Uint8Array(64), new Uint8Array(64), false);
  }, [sliceIdx]);

  const handleTogglePlay = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPlaying) {
      engine.pause();
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await engine.load(slice.id, slice.origUrl, slice.lowfUrl);
      engine.setMode(mode);
      engine.setSimMode(simMode);
      engine.play();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '音频加载失败');
    } finally {
      setIsLoading(false);
    }
  };

  const handleModeChange = (next: TrackMode) => {
    setMode(next);
    engineRef.current?.setMode(next);
  };

  const handleSimChange = (next: HearingSimMode) => {
    setSimMode(next);
    engineRef.current?.setSimMode(next);
  };

  const handleSeek = async (sec: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!engine.isPlaying && engine.duration === 0) {
      setIsLoading(true);
      try {
        await engine.load(slice.id, slice.origUrl, slice.lowfUrl);
        engine.setMode(mode);
        engine.setSimMode(simMode);
        engine.play(sec);
      } finally {
        setIsLoading(false);
      }
      return;
    }
    engine.seek(sec);
  };

  const handleRestart = () => {
    engineRef.current?.seek(0);
  };

  const m = slice.metrics;

  return (
    <section id="ch-slices" className="py-20 border-b border-[#E5DAC8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="04"
          kicker="Curated Aligned Clips & Hearing-Loss Simulator · 裁切对比与听损模拟"
          title="亲耳验证：5 段精选切片 + 语谱图 + 实时「听障模拟滤镜」"
          lead="我们从全曲精选了 5 段最具戏剧对比的乐句，以无损 FLAC 采样级对齐导出。强烈推荐打开下方的「重度高频听损 + 响度重振」滤镜，在播放中一键切换 A/B——尤其是在切片 01（前奏）与切片 05（终章到尾声）！"
        />

        {/* Slice Selector Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 mb-6">
          {analysisData.slices.map((s, idx) => {
            const active = idx === sliceIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSliceIdx(idx)}
                className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1E2430] text-white border-[#1E2430] shadow-sm'
                    : 'bg-white text-[#1E2430] border-[#E5DAC8] hover:border-[#C87D28]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`font-mono text-[10px] font-semibold ${active ? 'text-[#F0B76A]' : 'text-[#C87D28]'}`}>
                    {s.subtitle}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/15 text-white' : 'bg-[#FAF7F2] text-[#5A6270]'
                    }`}
                  >
                    {s.metrics.rmsDiffDb >= 0 ? `+${s.metrics.rmsDiffDb.toFixed(1)}` : s.metrics.rmsDiffDb.toFixed(1)} dB
                  </span>
                </div>
                <div className="font-serif font-bold text-sm leading-snug">
                  {s.label.replace(/^切片 \d+ · /, '')}
                </div>
                <div className={`text-[11px] mt-1 line-clamp-1 ${active ? 'text-white/70' : 'text-[#7F8694]'}`}>
                  {s.focus}
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Interactive Comparison Stage */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8 space-y-6">
          {/* Slice Header & Commentary */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E5DAC8]">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#FDF3E3] border border-[#EAD0A6] text-[#9A5B13] font-mono text-xs font-semibold">
                  {slice.label} ({slice.subtitle})
                </span>
                <SoundCueBadge text="无损对齐 · 0 ms 无缝切换" />
              </div>
              <h3 className="font-serif text-2xl font-bold text-[#1E2430] mb-2">{slice.title}</h3>
              <p className="text-sm text-[#5A6270] leading-relaxed">{slice.description}</p>
            </div>
          </div>

          {/* Playback + A/B Switch Controls */}
          <div className="grid lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1E2430] hover:bg-[#2F3748] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {telemetry.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                {isLoading ? '加载 FLAC…' : telemetry.isPlaying ? '暂停播放' : '开始对比播放'}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                title="回到切片开头"
                className="p-3 rounded-xl border border-[#E5DAC8] bg-[#FAF7F2] hover:bg-[#F3ECE1] text-[#5A6270] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setLoop((v) => !v)}
                title="循环播放当前切片"
                className={`inline-flex items-center gap-1.5 px-3 py-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                  loop
                    ? 'bg-[#FDF3E3] border-[#E9C996] text-[#9A5B13]'
                    : 'bg-[#FAF7F2] border-[#E5DAC8] text-[#7F8694]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                循环
              </button>

              <span className="font-mono text-xs text-[#5A6270] ml-auto sm:ml-1">
                {telemetry.currentTime.toFixed(1)}s / {slice.duration.toFixed(1)}s
              </span>
            </div>

            {/* Big Tactile A/B Toggle */}
            <div className="lg:col-span-7">
              <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-[#F3ECE1] border border-[#E5DAC8] gap-1.5">
                <button
                  type="button"
                  onClick={() => handleModeChange('orig')}
                  className={`py-2.5 px-4 rounded-xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    mode === 'orig'
                      ? 'bg-[#2B4C7E] text-white shadow-sm'
                      : 'text-[#5A6270] hover:text-[#1E2430]'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${mode === 'orig' ? 'bg-white' : 'bg-[#2B4C7E]'}`} />
                  A · 正常原版
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('lowf')}
                  className={`py-2.5 px-4 rounded-xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    mode === 'lowf'
                      ? 'bg-[#C87D28] text-white shadow-sm'
                      : 'text-[#5A6270] hover:text-[#1E2430]'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${mode === 'lowf' ? 'bg-white' : 'bg-[#C87D28]'}`} />
                  B · 低频适配版
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#FCECEC] border border-[#EBBBBB] text-[#B32D2D] px-4 py-2.5 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Hearing-Loss Real-Time Simulator Panel */}
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Ear className="w-4 h-4 text-[#C87D28]" />
                <span className="font-serif font-bold text-sm sm:text-base text-[#1E2430]">
                  实时「听障模拟滤镜」（Web Audio 高频滚降 + 响度重振听阈门控）
                </span>
              </div>
              {simMode !== 'off' && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded-full bg-white border border-[#E5DAC8]">
                  <Sparkles className="w-3 h-3 text-[#C87D28]" />
                  听阈衰减实时读数：
                  <strong className={telemetry.simAttenDb < -6 ? 'text-[#C94A4A]' : 'text-[#2D7D6F]'}>
                    {telemetry.isPlaying ? formatSignedDb(telemetry.simAttenDb) : '待播放'}
                  </strong>
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              {SIM_OPTIONS.map((opt) => {
                const active = simMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSimChange(opt.id)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? opt.id === 'off'
                          ? 'bg-[#1E2430] text-white border-[#1E2430]'
                          : 'bg-[#C87D28] text-white border-[#C87D28]'
                        : 'bg-white text-[#1E2430] border-[#E5DAC8] hover:border-[#C87D28]'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.title}</div>
                    <div className={`text-[11px] mt-0.5 ${active ? 'text-white/85' : 'text-[#7F8694]'}`}>
                      {opt.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            {simMode !== 'off' && (
              <div className="mt-3 text-xs text-[#5A6270] flex items-start gap-2 bg-white/80 rounded-xl p-3 border border-[#E5DAC8]">
                <Headphones className="w-4 h-4 text-[#C87D28] shrink-0 mt-0.5" />
                <span>
                  <strong>体验建议：</strong>保持此听损滤镜开启，在播放中来回点击上方 <strong>A（原版）</strong> 与 <strong>B（低频适配版）</strong>。
                  当进入轻声段时，A 会明显跌出听阈变得微弱难辨（上方衰减读数掉到 -15 dB 以下），切到 B 的瞬间声音会立刻重新浮现且温暖清晰！
                </span>
              </div>
            )}
          </div>

          {/* Synchronized Dual Waveform */}
          <DualWaveformCanvas
            orig={slice.waveformOrig}
            lowf={slice.waveformLowf}
            duration={slice.duration}
            currentTime={telemetry.currentTime}
            activeMode={mode}
            onSeek={handleSeek}
          />

          {/* Spectrogram Viewer with Diff / Pair Switch */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#1E2430]">
                真实时频语谱图（STFT 对数频率 35 Hz – 14 kHz）
              </div>
              <div className="inline-flex rounded-xl bg-[#F3ECE1] p-1 border border-[#E5DAC8]">
                <button
                  type="button"
                  onClick={() => setSpecView('diff')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    specView === 'diff' ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270]'
                  }`}
                >
                  差异热力图（低频版 − 原版）
                </button>
                <button
                  type="button"
                  onClick={() => setSpecView('pair')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    specView === 'pair' ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270]'
                  }`}
                >
                  双语谱图并排对比
                </button>
              </div>
            </div>

            <SpectrogramViewer
              spec={slice.spectrogram}
              view={specView}
              duration={slice.duration}
              currentTime={telemetry.currentTime}
              onSeek={handleSeek}
            />
          </div>

          {/* Live FFT + 4 Measured Slice Metrics */}
          <div className="grid lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5">
              <canvas
                ref={liveSpecCanvasRef}
                className="w-full h-[108px] block rounded-xl border border-[#E5DAC8]"
              />
            </div>
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-3">
                <div className="text-[11px] text-[#7F8694]">段内响度落差</div>
                <div className="font-mono text-sm font-bold text-[#1E2430] mt-1">
                  <span className="text-[#2B4C7E]">{m.origSwingDb.toFixed(1)}</span>
                  <span className="text-[#B9A587] mx-1">→</span>
                  <span className="text-[#C87D28]">{m.lowfSwingDb.toFixed(1)}</span> dB
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-3">
                <div className="text-[11px] text-[#7F8694]">最大瞬时抬升</div>
                <div className="font-mono text-sm font-bold text-[#2D7D6F] mt-1">
                  {formatSignedDb(m.maxBoostDb)}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-3">
                <div className="text-[11px] text-[#7F8694]">中低频 vs 高频差</div>
                <div className="font-mono text-xs font-bold mt-1">
                  <span className="text-[#C87D28]">{formatSignedDb(m.dLowMid)}</span>
                  <span className="text-[#7F8694] mx-1">/</span>
                  <span className="text-[#2B4C7E]">{formatSignedDb(m.dHigh)}</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-3">
                <div className="text-[11px] text-[#7F8694]">极低频 (20-125Hz)</div>
                <div className="font-mono text-sm font-bold text-[#5A6270] mt-1">
                  {formatSignedDb(m.dSub)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
