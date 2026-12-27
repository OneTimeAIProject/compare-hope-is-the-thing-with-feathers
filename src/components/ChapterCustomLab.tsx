import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  CheckCircle2,
  Cpu,
  Download,
  Ear,
  FileAudio,
  Headphones,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { audioCoordinator } from '../audio/AudioCoordinator';
import { DualTrackEngine, type LiveTelemetry } from '../audio/DualTrackEngine';
import {
  DEFAULT_OPTIMIZER_CONTROLS,
  type CustomOptimizationResult,
  type OptimizerControls,
} from '../audio/lowFreqOptimizer';
import type { OptimizerWorkerMessage, OptimizerWorkerRequest } from '../audio/optimizerWorker';
import { encodeAudioBufferToWav } from '../audio/wavEncoder';
import { formatFreq, formatSignedDb, formatTime, resolvePublicUrl } from '../data/analysis';
import type { HearingSimMode, TrackMode } from '../types/audio';
import { ChapterHeader, EditorialCallout, SoundCueBadge } from './EditorialUI';
import { DualWaveformCanvas, SpectrogramViewer } from './SpectrogramCanvas';

const SIM_GROUP_OPTIONS: {
  id: HearingSimMode;
  label: string;
  shortDesc: string;
  detail: string;
}[] = [
  {
    id: 'off',
    label: '正常',
    shortDesc: '健听视角',
    detail: '无听损滤镜，直接对比原版与低频适配版的响度、暖度与动态差异',
  },
  {
    id: 'mild',
    label: '中度损',
    shortDesc: '>1.7 kHz 衰减',
    detail: '模拟中度高频感音神经性听损：>1.7 kHz 衰减 + 轻度听阈门控与响度重振',
  },
  {
    id: 'severe',
    label: '重度损',
    shortDesc: '>920 Hz 衰减 + 重振',
    detail: '模拟重度高频听损：>920 Hz 陡峭衰减 + 弱音明显跌出听阈，最能凸显低频适配版优势',
  },
];

const DEMO_SAMPLES = [
  {
    id: 'climax_outro',
    label: '试跑示例 · 终章到尾声原版 (25s)',
    fileName: '希望有羽毛和翅膀_终章到尾声_原版.flac',
    url: resolvePublicUrl('/audio/slices/climax_outro_orig.flac'),
    badge: '13 dB 响度悬崖',
  },
  {
    id: 'intro',
    label: '试跑示例 · 静谧前奏原版 (18s)',
    fileName: '希望有羽毛和翅膀_静谧前奏_原版.flac',
    url: resolvePublicUrl('/audio/slices/intro_orig.flac'),
    badge: '极弱音考验',
  },
  {
    id: 'bridge',
    label: '试跑示例 · 静谧桥段原版 (20s)',
    fileName: '希望有羽毛和翅膀_静谧桥段_原版.flac',
    url: resolvePublicUrl('/audio/slices/bridge_orig.flac'),
    badge: '中低频聚焦',
  },
];

type VisualTab = 'envelope' | 'spectrum' | 'spectrogram';

export const ChapterCustomLab: React.FC = () => {
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<CustomOptimizationResult | null>(null);
  const [mode, setMode] = useState<TrackMode>('lowf');
  const [simMode, setSimMode] = useState<HearingSimMode>('off');
  const [loop, setLoop] = useState(true);
  const [visualTab, setVisualTab] = useState<VisualTab>('envelope');
  const [specView, setSpecView] = useState<'diff' | 'pair'>('diff');

  const [showTuning, setShowTuning] = useState(false);
  const [controls, setControls] = useState<OptimizerControls>(DEFAULT_OPTIMIZER_CONTROLS);
  const [appliedControls, setAppliedControls] = useState<OptimizerControls>(DEFAULT_OPTIMIZER_CONTROLS);
  const [isExporting, setIsExporting] = useState(false);

  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    currentTime: 0,
    duration: 0,
    isPlaying: false,
    preSimRmsDb: -35,
    simAttenDb: 0,
    origBins: new Uint8Array(64),
    lowfBins: new Uint8Array(64),
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<DualTrackEngine | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const jobIdRef = useRef(0);
  const origBufferRef = useRef<AudioBuffer | null>(null);
  const lowfBufferRef = useRef<AudioBuffer | null>(null);
  const liveFftRef = useRef<HTMLCanvasElement | null>(null);

  const drawLiveFft = useCallback((origBins: Uint8Array, lowfBins: Uint8Array, playing: boolean) => {
    const canvas = liveFftRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, w, h);

    const n = 52;
    const padT = 20;
    const padB = 20;
    const plotH = h - padT - padB;
    const barW = w / n;

    // Highlight 125–630 Hz golden low-mid zone
    ctx.fillStyle = 'rgba(200, 125, 40, 0.13)';
    ctx.fillRect(barW * 0.6, padT, barW * 6.4, plotH);

    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const vl = playing ? lowfBins[i] / 255 : 0.03;
      const vo = playing ? origBins[i] / 255 : 0.03;
      const x = i * barW;
      const hl = vl * plotH;
      const ho = vo * plotH;

      ctx.fillStyle = 'rgba(200, 125, 40, 0.68)';
      ctx.fillRect(x + 1, padT + plotH - hl, Math.max(2, barW - 2), hl);

      const cx = x + barW / 2;
      const cy = padT + plotH - ho;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.strokeStyle = '#2B4C7E';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    ctx.font = '600 10px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#5A6270';
    ctx.fillText('实时双轨频谱（金柱 = 算法低频适配版 · 蓝线 = 上传原版 · 亮区 = 中低频）', 10, 14);

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#7F8694';
    const marks: [number, string][] = [
      [1, '低频'],
      [4, '350Hz'],
      [11, '2kHz'],
      [22, '5kHz'],
      [35, '9kHz'],
      [47, '14kHz'],
    ];
    marks.forEach(([bin, txt]) => {
      ctx.fillText(txt, bin * barW, h - 5);
    });
  }, []);

  // Initialize DualTrackEngine once
  useEffect(() => {
    const engine = new DualTrackEngine('custom-upload-lab', {
      loop: true,
      onTelemetry: (t) => {
        setTelemetry({ ...t });
        drawLiveFft(t.origBins, t.lowfBins, t.isPlaying);
      },
    });
    engine.setMode('lowf');
    engine.setSimMode('off');
    engineRef.current = engine;

    return () => {
      engine.destroy();
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [drawLiveFft]);

  useEffect(() => {
    if (result && visualTab === 'envelope') {
      drawLiveFft(telemetry.origBins, telemetry.lowfBins, telemetry.isPlaying);
    }
  }, [result, visualTab, drawLiveFft, telemetry.origBins, telemetry.lowfBins, telemetry.isPlaying]);

  const runOptimizationOnBuffer = useCallback(
    (origBuf: AudioBuffer, nextControls: OptimizerControls) => {
      const engine = engineRef.current;
      engine?.pause();

      // Terminate previous in-flight worker if user triggers a new job
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }

      const jobId = ++jobIdRef.current;
      setIsProcessing(true);
      setErrorMsg(null);
      setProgressPct(4);
      setProgressStage('准备音频声道数据…');

      const worker = new Worker(new URL('../audio/optimizerWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;

      const numCh = Math.min(2, origBuf.numberOfChannels);
      const copiedChannels: Float32Array[] = [];
      const transfer: ArrayBuffer[] = [];
      for (let c = 0; c < numCh; c++) {
        const copy = new Float32Array(origBuf.getChannelData(c));
        copiedChannels.push(copy);
        transfer.push(copy.buffer);
      }

      worker.onmessage = (ev: MessageEvent<OptimizerWorkerMessage>) => {
        const msg = ev.data;
        if (msg.jobId !== jobIdRef.current) return;

        if (msg.type === 'progress') {
          setProgressPct(msg.pct);
          setProgressStage(msg.stage);
          return;
        }

        if (msg.type === 'error') {
          setIsProcessing(false);
          setErrorMsg(msg.message);
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          return;
        }

        if (msg.type === 'done') {
          const res = msg.result;
          const ctx = audioCoordinator.getContext();
          const lowfBuf = ctx.createBuffer(res.numChannels, res.channels[0].length, res.sampleRate);
          for (let c = 0; c < res.numChannels; c++) {
            lowfBuf.copyToChannel(res.channels[c] as Float32Array<ArrayBuffer>, c);
          }

          lowfBufferRef.current = lowfBuf;
          setResult(res);
          setAppliedControls(nextControls);
          setIsProcessing(false);
          setProgressPct(100);
          setProgressStage('优化完成');

          if (engineRef.current) {
            engineRef.current.loadBuffers(origBuf, lowfBuf, res.recipe.targetRmsDb);
            engineRef.current.setMode(mode);
            engineRef.current.setSimMode(simMode);
            engineRef.current.setLoop(loop);
          }

          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
        }
      };

      worker.onerror = (err) => {
        if (jobId !== jobIdRef.current) return;
        setIsProcessing(false);
        setErrorMsg(err.message || '后台音频运算线程发生错误');
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
      };

      const req: OptimizerWorkerRequest = {
        jobId,
        sampleRate: origBuf.sampleRate,
        channels: copiedChannels,
        controls: nextControls,
      };
      worker.postMessage(req, transfer);
    },
    [loop, mode, simMode]
  );

  const decodeAndProcessArrayBuffer = useCallback(
    async (arrayBuffer: ArrayBuffer, displayName: string) => {
      setErrorMsg(null);
      setIsProcessing(true);
      setProgressPct(2);
      setProgressStage('正在用浏览器音频引擎解码文件…');
      setFileName(displayName);
      setControls(DEFAULT_OPTIMIZER_CONTROLS);

      try {
        const ctx = audioCoordinator.getContext();
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        if (decoded.length < decoded.sampleRate * 0.4) {
          throw new Error('音频时长过短（不足 0.4 秒），请上传完整的乐句或歌曲。');
        }
        if (decoded.duration > 900) {
          throw new Error('单个音频请控制在 15 分钟以内，以确保浏览器内存充足流畅运算。');
        }
        origBufferRef.current = decoded;
        runOptimizationOnBuffer(decoded, DEFAULT_OPTIMIZER_CONTROLS);
      } catch (err) {
        setIsProcessing(false);
        setErrorMsg(
          err instanceof Error
            ? `解码失败：${err.message}`
            : '无法解码该文件，请确认它是常见的音频格式（MP3 / WAV / FLAC / M4A / OGG）。'
        );
      }
    },
    [runOptimizationOnBuffer]
  );

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > 120 * 1024 * 1024) {
      setErrorMsg('文件体积超过 120 MB，建议上传压缩后的音频或单首曲目。');
      return;
    }
    const buf = await file.arrayBuffer();
    await decodeAndProcessArrayBuffer(buf, file.name);
  };

  const handleLoadDemo = async (sample: (typeof DEMO_SAMPLES)[number]) => {
    setErrorMsg(null);
    setIsProcessing(true);
    setProgressPct(1);
    setProgressStage('正在加载示例原版无损音频…');
    try {
      const res = await fetch(sample.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arr = await res.arrayBuffer();
      await decodeAndProcessArrayBuffer(arr, sample.fileName);
    } catch (err) {
      setIsProcessing(false);
      setErrorMsg(err instanceof Error ? `示例加载失败：${err.message}` : '示例加载失败');
    }
  };

  const handleRecompute = () => {
    if (!origBufferRef.current) return;
    runOptimizationOnBuffer(origBufferRef.current, controls);
  };

  const handleResetAuto = () => {
    setControls(DEFAULT_OPTIMIZER_CONTROLS);
    if (origBufferRef.current) {
      runOptimizationOnBuffer(origBufferRef.current, DEFAULT_OPTIMIZER_CONTROLS);
    }
  };

  const handleTogglePlay = () => {
    const engine = engineRef.current;
    if (!engine || !result) return;
    if (engine.isPlaying) {
      engine.pause();
    } else {
      engine.play();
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

  const handleLoopToggle = () => {
    setLoop((prev) => {
      const next = !prev;
      engineRef.current?.setLoop(next);
      return next;
    });
  };

  const handleSeek = (sec: number) => {
    const engine = engineRef.current;
    if (!engine || !result) return;
    if (engine.isPlaying) {
      engine.seek(sec);
    } else {
      engine.play(sec);
    }
  };

  const handleDownloadWav = () => {
    const lowfBuf = lowfBufferRef.current;
    if (!lowfBuf) return;
    setIsExporting(true);
    setTimeout(() => {
      try {
        const blob = encodeAudioBufferToWav(lowfBuf);
        const url = URL.createObjectURL(blob);
        const baseName = fileName.replace(/\.[^/.]+$/, '') || 'custom_audio';
        const a = document.createElement('a');
        a.href = url;
        a.download = `${baseName}_低频听障适配版.wav`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } finally {
        setIsExporting(false);
      }
    }, 20);
  };

  const controlsDirty =
    Math.abs(controls.compressionStrength - appliedControls.compressionStrength) > 0.01 ||
    Math.abs(controls.warmthOffsetDb - appliedControls.warmthOffsetDb) > 0.05 ||
    Math.abs(controls.highOffsetDb - appliedControls.highOffsetDb) > 0.05;

  const activeSimMeta = SIM_GROUP_OPTIONS.find((o) => o.id === simMode) ?? SIM_GROUP_OPTIONS[0];

  const maxAbsBandDiff = useMemo(() => {
    if (!result) return 4;
    const m = Math.max(...result.thirdOctave.map((b) => Math.abs(b.diffDb)), 3);
    return Math.ceil(m);
  }, [result]);

  // SVG Loudness Envelope coordinates for user's track
  const envSvg = useMemo(() => {
    if (!result || result.timeline.length < 2) return null;
    const tl = result.timeline;
    const w = 820;
    const h = 215;
    const pad = { l: 44, r: 16, t: 22, b: 28 };
    const pW = w - pad.l - pad.r;
    const pH = h - pad.t - pad.b;

    const minDb = -46;
    const maxDb = -4;
    const xAt = (t: number) => pad.l + (result.duration > 0 ? Math.min(1, Math.max(0, t / result.duration)) : 0) * pW;
    const yAt = (db: number) => {
      const clamped = Math.max(minDb, Math.min(maxDb, db));
      return pad.t + ((clamped - maxDb) / (minDb - maxDb)) * pH;
    };

    const origPath = tl
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(p.t).toFixed(1)} ${yAt(p.origDb).toFixed(1)}`)
      .join(' ');
    const lowfPath = tl
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(p.t).toFixed(1)} ${yAt(p.lowfDb).toFixed(1)}`)
      .join(' ');

    return { w, h, pad, pW, pH, xAt, yAt, origPath, lowfPath };
  }, [result]);

  return (
    <section id="ch-custom-lab" className="py-20 border-b border-[#E5DAC8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="06"
          kicker="Custom Audio Auto-Optimizer · 自传音频低频听障模拟工坊"
          title="上传你的任意音频：算法自动优化生成「低频听障适配版」"
          lead="把第 03 章解剖出的声学工程方案变成一台本地音频处理器：上传你自己的歌曲或录音，系统会自动体检其动态范围与频谱平衡，通过零相位四频段拆分、自适应 WDRC 宽动态压缩、125–630 Hz 残余听力聚焦与前瞻防削波限幅，自动算出专属「低频听障版」，并支持在正常 / 中度损 / 重度损三种视角下无缝 A/B 对比与 WAV 导出。"
        />

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg,.webm"
          className="hidden"
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {/* Main Studio Card */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8 space-y-6">
          {/* Upload Dropzone (Full when empty, compact bar when loaded) */}
          {!result ? (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                onClick={() => !isProcessing && fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all ${
                  isProcessing ? 'cursor-wait opacity-85' : 'cursor-pointer'
                } ${
                  isDragging
                    ? 'border-[#C87D28] bg-[#FDF3E3]/70 scale-[1.005]'
                    : 'border-[#D9CEBC] bg-[#FAF7F2] hover:border-[#C87D28] hover:bg-[#FDF3E3]/35'
                }`}
              >
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white border border-[#E5DAC8] shadow-2xs flex items-center justify-center text-[#C87D28]">
                  {isProcessing ? <Loader2 className="w-7 h-7 animate-spin" /> : <Upload className="w-7 h-7" />}
                </div>
                <h3 className="font-serif text-xl font-bold text-[#1E2430] mb-1.5">
                  {isProcessing ? '正在本地自动优化运算…' : '拖入或点击上传任意音频文件'}
                </h3>
                <p className="text-sm text-[#5A6270] max-w-xl mx-auto mb-4">
                  支持 MP3、WAV、FLAC、M4A、OGG 等主流格式（单曲建议 ≤ 15 分钟）。算法将根据音频自身的响度与音色特征自动计算最优 WDRC 与中低频聚焦参数。
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E5DAC8] text-xs font-medium text-[#2D7D6F]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    100% 浏览器本地 Web Worker 运算 · 不上传任何文件
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E5DAC8] text-xs font-medium text-[#5A6270]">
                    <Cpu className="w-3.5 h-3.5 text-[#C87D28]" />
                    零相位 4 频段 + 自适应 WDRC + 前瞻限幅
                  </span>
                </div>
              </div>

              {/* Quick Demo Samples Strip */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-semibold text-[#1E2430] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C87D28]" />
                    手边暂时没有音频文件？用本曲原版片段立即测试自动优化算法：
                  </span>
                </div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {DEMO_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={isProcessing}
                      onClick={() => void handleLoadDemo(sample)}
                      className="text-left px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FDF3E3]/70 border border-[#E5DAC8] hover:border-[#C87D28] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1E2430]">{sample.label}</span>
                      </div>
                      <div className="text-[11px] text-[#7F8694] mt-0.5 font-mono">{sample.badge}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview Hearing-Loss Button Group even before upload so user sees it right away */}
              <div className="rounded-2xl bg-[#FAF7F2]/80 border border-[#E5DAC8] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#5A6270]">
                  <Ear className="w-4 h-4 text-[#C87D28] shrink-0" />
                  <span>
                    <strong className="text-[#1E2430]">预选听觉模拟视角：</strong>
                    上传完成后即可在以下三种听觉状态下实时切换对比
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="听觉模拟视角选择"
                  className="inline-flex items-center p-1 rounded-xl bg-white border border-[#E5DAC8] shadow-2xs"
                >
                  {SIM_GROUP_OPTIONS.map((opt) => {
                    const active = simMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSimChange(opt.id)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? opt.id === 'off'
                              ? 'bg-[#1E2430] text-white shadow-2xs'
                              : 'bg-[#C87D28] text-white shadow-2xs'
                            : 'text-[#5A6270] hover:text-[#1E2430]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Loaded Track Top Header Strip */
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5DAC8]">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#FDF3E3] border border-[#E9C996] flex items-center justify-center text-[#C87D28] shrink-0">
                  <FileAudio className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1E2430] truncate max-w-[320px] sm:max-w-[460px]">
                      {fileName}
                    </h3>
                    <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#E8F4F1] border border-[#B7DCD3] text-[#1D5248] font-semibold">
                      {result.recipe.profileTag}
                    </span>
                  </div>
                  <div className="text-xs text-[#7F8694] mt-0.5 flex flex-wrap items-center gap-2 font-mono">
                    <span>{(result.sampleRate / 1000).toFixed(1)} kHz</span>
                    <span>·</span>
                    <span>{result.numChannels === 2 ? '立体声' : '单声道'}</span>
                    <span>·</span>
                    <span>总时长 {formatTime(result.duration)}</span>
                    <span>·</span>
                    <span className="text-[#2D7D6F]">0 采样点相位对齐</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5DAC8] bg-[#FAF7F2] hover:bg-[#F3ECE1] text-xs font-semibold text-[#1E2430] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  更换音频
                </button>
                <button
                  type="button"
                  disabled={isProcessing || isExporting}
                  onClick={handleDownloadWav}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2D7D6F] hover:bg-[#236559] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  {isExporting ? '编码 WAV…' : '导出低频适配版 (.wav)'}
                </button>
              </div>
            </div>
          )}

          {/* Live Processing Progress Banner */}
          {isProcessing && (
            <div className="rounded-2xl bg-[#FDF3E3]/80 border border-[#E9C996] p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#9A5B13]">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {progressStage || '正在处理音频…'}
                </span>
                <span className="font-mono">{progressPct}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/80 overflow-hidden border border-[#EAD0A6]">
                <div
                  className="h-full bg-gradient-to-r from-[#2B4C7E] via-[#C87D28] to-[#DF8D2C] transition-[width] duration-200"
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>
            </div>
          )}

          {/* Error Alert */}
          {errorMsg && (
            <div className="rounded-2xl bg-[#FCECEC] border border-[#EBBBBB] text-[#B32D2D] px-4 py-3 text-xs sm:text-sm font-medium">
              {errorMsg}
            </div>
          )}

          {/* Interactive Comparison Workbench (once processed) */}
          {result && (
            <div className="space-y-6">
              {/* Row 1: Playback Controls + Tactile A/B Switch */}
              <div className="grid lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1E2430] hover:bg-[#2F3748] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {telemetry.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                    {telemetry.isPlaying ? '暂停对比' : '播放对比'}
                  </button>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.seek(0)}
                    title="回到开头"
                    className="p-3 rounded-xl border border-[#E5DAC8] bg-[#FAF7F2] hover:bg-[#F3ECE1] text-[#5A6270] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleLoopToggle}
                    title="循环播放"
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
                    {formatTime(telemetry.currentTime)} / {formatTime(result.duration)}
                  </span>
                </div>

                {/* Big A/B Switch */}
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
                      A · 上传原版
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
                      B · 算法低频适配版
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2: Dedicated 正常 / 中度损 / 重度损 Hearing Simulation Button Group */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Ear className="w-4 h-4 text-[#C87D28] shrink-0" />
                    <span className="font-serif font-bold text-sm sm:text-base text-[#1E2430]">
                      听觉模拟滤镜（已按本曲有效响度 {result.recipe.targetRmsDb} dBFS 自动校准听阈）
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {simMode !== 'off' && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded-full bg-white border border-[#E5DAC8]">
                        <Sparkles className="w-3 h-3 text-[#C87D28]" />
                        听阈衰减：
                        <strong className={telemetry.simAttenDb < -6 ? 'text-[#C94A4A]' : 'text-[#2D7D6F]'}>
                          {telemetry.isPlaying ? formatSignedDb(telemetry.simAttenDb) : '待播放'}
                        </strong>
                      </span>
                    )}
                    <SoundCueBadge text="无缝切换" />
                  </div>
                </div>

                {/* Button Group: 正常 | 中度损 | 重度损 */}
                <div
                  role="group"
                  aria-label="听力损失模拟程度"
                  className="grid grid-cols-3 p-1.5 rounded-2xl bg-[#F3ECE1] border border-[#E5DAC8] gap-1.5"
                >
                  {SIM_GROUP_OPTIONS.map((opt) => {
                    const active = simMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSimChange(opt.id)}
                        className={`py-2.5 px-3 rounded-xl transition-all cursor-pointer text-center ${
                          active
                            ? opt.id === 'off'
                              ? 'bg-[#1E2430] text-white shadow-sm'
                              : 'bg-[#C87D28] text-white shadow-sm'
                            : 'bg-white/70 text-[#1E2430] hover:bg-white'
                        }`}
                      >
                        <div className="text-sm font-bold leading-tight">{opt.label}</div>
                        <div
                          className={`text-[11px] mt-0.5 leading-tight ${
                            active ? 'text-white/80' : 'text-[#7F8694]'
                          }`}
                        >
                          {opt.shortDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="text-xs text-[#5A6270] flex items-start gap-2 bg-white/85 rounded-xl px-3.5 py-2.5 border border-[#E5DAC8]">
                  <Headphones className="w-4 h-4 text-[#C87D28] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#1E2430]">当前视角「{activeSimMeta.label}」：</strong>
                    {activeSimMeta.detail}
                    {simMode !== 'off' &&
                      '——建议在轻柔段落开启播放并来回切换 A/B，感受低频适配版如何把“跌出听阈”的弱音重新托举回清晰可闻的温暖走廊。'}
                  </span>
                </div>
              </div>

              {/* Row 3: Auto-Computed Optimization Recipe + Optional Fine-Tune Drawer */}
              <div className="rounded-2xl bg-[#E8F4F1]/65 border border-[#B7DCD3] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-3xl">
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#1D6B5E]">
                      <CheckCircle2 className="w-4 h-4" />
                      算法自动优化配方（已根据本曲声学体检自适应计算）
                    </div>
                    <p className="text-xs sm:text-sm text-[#1D5248] leading-relaxed">
                      {result.recipe.explanation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTuning((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#B7DCD3] text-xs font-semibold text-[#1D5248] hover:bg-[#FAF7F2] transition-colors cursor-pointer shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {showTuning ? '收起参数微调' : '展开参数微调'}
                  </button>
                </div>

                {/* Auto-calculated recipe parameter pills */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { label: '目标舒适走廊', val: `${result.recipe.targetRmsDb} dBFS` },
                    { label: '自动 WDRC 压缩比', val: `${result.recipe.wdrcRatio}:1` },
                    { label: '125–630Hz 聚焦', val: `${result.recipe.eqLowMidDb >= 0 ? '+' : ''}${result.recipe.eqLowMidDb} dB` },
                    { label: '极低频 / 高频收敛', val: `${result.recipe.eqSubDb} / ${result.recipe.eqHighDb} dB` },
                    { label: '静噪保护门限', val: `${result.recipe.gateFloorDb} dBFS` },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-white/90 border border-[#CFE6E0] px-3 py-2"
                    >
                      <div className="text-[10px] text-[#5A6270]">{item.label}</div>
                      <div className="font-mono text-xs font-bold text-[#1E2430] mt-0.5">{item.val}</div>
                    </div>
                  ))}
                </div>

                {/* Expandable Manual Tuning Controls */}
                {showTuning && (
                  <div className="pt-3 border-t border-[#B7DCD3] space-y-4">
                    <div className="grid md:grid-cols-3 gap-4">
                      <div className="bg-white rounded-xl border border-[#CFE6E0] p-3">
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#1E2430]">WDRC 压缩收拢强度</span>
                          <span className="font-mono font-bold text-[#C87D28]">
                            {Math.round(controls.compressionStrength * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={1.4}
                          step={0.05}
                          value={controls.compressionStrength}
                          onChange={(e) =>
                            setControls((prev) => ({ ...prev, compressionStrength: Number(e.target.value) }))
                          }
                          className="w-full editorial-slider slider-amber"
                        />
                        <div className="flex justify-between text-[10px] text-[#7F8694] mt-1">
                          <span>50% 柔和</span>
                          <span>100% 自动推荐</span>
                          <span>140% 强力</span>
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-[#CFE6E0] p-3">
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#1E2430]">中低频暖度微调 (125–630Hz)</span>
                          <span className="font-mono font-bold text-[#C87D28]">
                            {controls.warmthOffsetDb >= 0 ? `+${controls.warmthOffsetDb.toFixed(1)}` : controls.warmthOffsetDb.toFixed(1)} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-2}
                          max={3.5}
                          step={0.5}
                          value={controls.warmthOffsetDb}
                          onChange={(e) =>
                            setControls((prev) => ({ ...prev, warmthOffsetDb: Number(e.target.value) }))
                          }
                          className="w-full editorial-slider slider-amber"
                        />
                        <div className="flex justify-between text-[10px] text-[#7F8694] mt-1">
                          <span>-2 dB 清淡</span>
                          <span>0 dB 自动</span>
                          <span>+3.5 dB 厚暖</span>
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-[#CFE6E0] p-3">
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#1E2430]">高频柔化微调 (&gt;2.2 kHz)</span>
                          <span className="font-mono font-bold text-[#2B4C7E]">
                            {controls.highOffsetDb >= 0 ? `+${controls.highOffsetDb.toFixed(1)}` : controls.highOffsetDb.toFixed(1)} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-3.5}
                          max={2}
                          step={0.5}
                          value={controls.highOffsetDb}
                          onChange={(e) =>
                            setControls((prev) => ({ ...prev, highOffsetDb: Number(e.target.value) }))
                          }
                          className="w-full editorial-slider slider-indigo"
                        />
                        <div className="flex justify-between text-[10px] text-[#7F8694] mt-1">
                          <span>-3.5 dB 更柔</span>
                          <span>0 dB 自动</span>
                          <span>+2 dB 更亮</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={handleResetAuto}
                        className="px-3.5 py-2 rounded-xl border border-[#B7DCD3] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1D5248] cursor-pointer"
                      >
                        恢复智能自动参数
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing || !controlsDirty}
                        onClick={handleRecompute}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E2430] hover:bg-[#2F3748] text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        应用微调并重新运算
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Row 4: Before -> After 4 Measured Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                  <div className="text-[11px] text-[#7F8694]">动态范围 LRA (P90−P10)</div>
                  <div className="font-mono text-base sm:text-lg font-bold mt-1">
                    <span className="text-[#2B4C7E]">{result.origStats.lraP90P10Db.toFixed(1)}</span>
                    <span className="text-[#B9A587] mx-1.5">→</span>
                    <span className="text-[#C87D28]">{result.lowfStats.lraP90P10Db.toFixed(1)} dB</span>
                  </div>
                  <div className="text-[11px] text-[#2D7D6F] mt-1 font-medium">
                    有效响度匹配：{result.origStats.rmsDb.toFixed(1)} → {result.lowfStats.rmsDb.toFixed(1)} dBFS
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                  <div className="text-[11px] text-[#7F8694]">峰值因子 &amp; 防削波上限</div>
                  <div className="font-mono text-base sm:text-lg font-bold mt-1">
                    <span className="text-[#2B4C7E]">{result.origStats.crestDb.toFixed(1)}</span>
                    <span className="text-[#B9A587] mx-1.5">→</span>
                    <span className="text-[#C87D28]">{result.lowfStats.crestDb.toFixed(1)} dB</span>
                  </div>
                  <div className="text-[11px] text-[#5A6270] mt-1 font-mono">
                    Peak: {result.origStats.peakDb.toFixed(2)} → {result.lowfStats.peakDb.toFixed(2)} dBFS
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                  <div className="text-[11px] text-[#7F8694]">最大弱音抬升 / 高潮收束</div>
                  <div className="font-mono text-base sm:text-lg font-bold mt-1">
                    <span className="text-[#2D7D6F]">{formatSignedDb(result.metrics.maxBoostDb)}</span>
                    <span className="text-[#B9A587] mx-1">/</span>
                    <span className="text-[#C94A4A]">{formatSignedDb(result.metrics.minDiffDb)}</span>
                  </div>
                  <div className="text-[11px] text-[#5A6270] mt-1">轻声托起 · 峰值柔和保护</div>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                  <div className="text-[11px] text-[#7F8694]">中低频聚焦 &amp; 相位保真</div>
                  <div className="font-mono text-base sm:text-lg font-bold mt-1">
                    <span className="text-[#C87D28]">{formatSignedDb(result.metrics.dLowMid)}</span>
                    <span className="text-[#B9A587] mx-1">/</span>
                    <span className="text-[#2B4C7E]">{formatSignedDb(result.metrics.dHigh)}</span>
                  </div>
                  <div className="text-[11px] text-[#2D7D6F] mt-1 font-mono">
                    相关度 {result.metrics.correlation.toFixed(3)} · 立体声 {result.lowfStats.sideMidRatio.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Row 5: Synchronized Dual Waveform */}
              <DualWaveformCanvas
                orig={result.waveformOrig}
                lowf={result.waveformLowf}
                duration={result.duration}
                currentTime={telemetry.currentTime}
                activeMode={mode}
                onSeek={handleSeek}
              />

              {/* Row 6: Switchable Deep-Dive Visualizations */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex flex-wrap rounded-xl bg-[#F3ECE1] p-1 border border-[#E5DAC8] gap-1">
                    {[
                      { id: 'envelope' as VisualTab, label: '实时频谱 + 响度包络对照', icon: Activity },
                      { id: 'spectrum' as VisualTab, label: '1/3 倍频程频谱差图', icon: AudioLines },
                      { id: 'spectrogram' as VisualTab, label: '时频语谱图对比', icon: Sparkles },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const active = visualTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setVisualTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            active ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270] hover:text-[#1E2430]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 text-[#C87D28]" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {visualTab === 'spectrogram' && (
                    <div className="inline-flex rounded-xl bg-[#F3ECE1] p-1 border border-[#E5DAC8]">
                      <button
                        type="button"
                        onClick={() => setSpecView('diff')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          specView === 'diff' ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270]'
                        }`}
                      >
                        差异热力图
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpecView('pair')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          specView === 'pair' ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270]'
                        }`}
                      >
                        双图并排
                      </button>
                    </div>
                  )}
                </div>

                {/* Tab 1: Live Dual FFT + Full Loudness Envelope Comparison */}
                {visualTab === 'envelope' && (
                  <div className="space-y-4">
                    <canvas
                      ref={liveFftRef}
                      className="w-full h-[132px] block rounded-xl border border-[#E5DAC8]"
                    />

                    {envSvg && (
                      <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-3.5 overflow-x-auto">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
                          <span className="text-xs font-semibold text-[#1E2430]">
                            本曲响度包络线对比（点击曲线任意处可跳转播放）
                          </span>
                          <div className="flex items-center gap-3 text-[11px] font-medium">
                            <span className="inline-flex items-center gap-1.5 text-[#2B4C7E]">
                              <span className="w-3.5 h-[2.5px] bg-[#2B4C7E] rounded-full" /> 上传原版
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[#A56218]">
                              <span className="w-3.5 h-[2.5px] bg-[#C87D28] rounded-full" /> 算法低频适配版
                            </span>
                          </div>
                        </div>

                        <svg
                          viewBox={`0 0 ${envSvg.w} ${envSvg.h}`}
                          className="w-full min-w-[580px] h-auto cursor-pointer select-none"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const svgX = ((e.clientX - rect.left) / rect.width) * envSvg.w;
                            const ratio = (svgX - envSvg.pad.l) / envSvg.pW;
                            if (ratio >= 0 && ratio <= 1) {
                              handleSeek(ratio * result.duration);
                            }
                          }}
                        >
                          {/* Golden comfort corridor around targetRmsDb */}
                          <rect
                            x={envSvg.pad.l}
                            y={envSvg.yAt(result.recipe.targetRmsDb + 1.8)}
                            width={envSvg.pW}
                            height={Math.max(
                              6,
                              envSvg.yAt(result.recipe.targetRmsDb - 1.8) - envSvg.yAt(result.recipe.targetRmsDb + 1.8)
                            )}
                            fill="rgba(200, 125, 40, 0.14)"
                          />

                          {/* Horizontal dB lines */}
                          {[-10, -18, -26, -34, -42].map((db) => (
                            <g key={db}>
                              <line
                                x1={envSvg.pad.l}
                                y1={envSvg.yAt(db)}
                                x2={envSvg.pad.l + envSvg.pW}
                                y2={envSvg.yAt(db)}
                                stroke="#E5DAC8"
                                strokeDasharray="3 3"
                              />
                              <text
                                x={envSvg.pad.l - 6}
                                y={envSvg.yAt(db) + 3.5}
                                textAnchor="end"
                                className="fill-[#7F8694] text-[10px]"
                                fontFamily="JetBrains Mono"
                              >
                                {db}
                              </text>
                            </g>
                          ))}

                          {/* Time ticks */}
                          {[0, 0.25, 0.5, 0.75, 1].map((r) => (
                            <text
                              key={r}
                              x={envSvg.pad.l + r * envSvg.pW}
                              y={envSvg.h - 7}
                              textAnchor={r === 0 ? 'start' : r === 1 ? 'end' : 'middle'}
                              className="fill-[#7F8694] text-[10px]"
                              fontFamily="JetBrains Mono"
                            >
                              {formatTime(r * result.duration)}
                            </text>
                          ))}

                          <text x={8} y={14} className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                            dBFS
                          </text>

                          {/* Original & Optimized curves */}
                          <path d={envSvg.origPath} fill="none" stroke="#2B4C7E" strokeWidth="2" opacity="0.86" />
                          <path d={envSvg.lowfPath} fill="none" stroke="#C87D28" strokeWidth="2.5" />

                          {/* Synchronized playhead */}
                          <line
                            x1={envSvg.xAt(telemetry.currentTime)}
                            y1={envSvg.pad.t}
                            x2={envSvg.xAt(telemetry.currentTime)}
                            y2={envSvg.pad.t + envSvg.pH}
                            stroke="#1E2430"
                            strokeWidth="1.5"
                          />
                        </svg>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: 29-band ISO 1/3-Octave Spectrum Diff Bar Chart */}
                {visualTab === 'spectrum' && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4 overflow-x-auto">
                    {(() => {
                      const svgW = 860;
                      const svgH = 265;
                      const pad = { l: 46, r: 18, t: 44, b: 40 };
                      const pW = svgW - pad.l - pad.r;
                      const pH = svgH - pad.t - pad.b;
                      const zeroY = pad.t + pH * 0.56;
                      const scalePos = (zeroY - pad.t - 14) / maxAbsBandDiff;
                      const scaleNeg = (pad.t + pH - zeroY - 14) / maxAbsBandDiff;
                      const slotW = pW / result.thirdOctave.length;
                      const lmStartX = pad.l + 7 * slotW;
                      const lmWidth = 8 * slotW;

                      return (
                        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[640px] h-auto">
                          <rect x={lmStartX} y={pad.t} width={lmWidth} height={pH} fill="rgba(200, 125, 40, 0.12)" rx="6" />
                          <rect x={lmStartX + 4} y={9} width={lmWidth - 8} height={22} rx="11" fill="#FDF3E3" stroke="#E9C996" />
                          <text
                            x={lmStartX + lmWidth / 2}
                            y={23.5}
                            textAnchor="middle"
                            className="fill-[#A56218] text-[10px] font-semibold"
                          >
                            125 – 630 Hz · 残余听力黄金聚焦区
                          </text>

                          {[-maxAbsBandDiff, -Math.round(maxAbsBandDiff / 2), 0, Math.round(maxAbsBandDiff / 2), maxAbsBandDiff].map(
                            (val, idx) => {
                              const y = val >= 0 ? zeroY - val * scalePos : zeroY - val * scaleNeg;
                              return (
                                <g key={idx}>
                                  <line
                                    x1={pad.l}
                                    y1={y}
                                    x2={pad.l + pW}
                                    y2={y}
                                    stroke={val === 0 ? '#5A6270' : '#E5DAC8'}
                                    strokeWidth={val === 0 ? 1.4 : 1}
                                    strokeDasharray={val === 0 ? '0' : '3 3'}
                                  />
                                  <text
                                    x={pad.l - 6}
                                    y={y + 3.5}
                                    textAnchor="end"
                                    className="fill-[#7F8694] text-[10px]"
                                    fontFamily="JetBrains Mono"
                                  >
                                    {val > 0 ? `+${val}` : val}
                                  </text>
                                </g>
                              );
                            }
                          )}

                          {result.thirdOctave.map((band, i) => {
                            const x = pad.l + i * slotW + 3;
                            const bw = Math.max(6, slotW - 6);
                            const isPos = band.diffDb >= 0;
                            const bh = Math.abs(band.diffDb) * (isPos ? scalePos : scaleNeg);
                            const y = isPos ? zeroY - bh : zeroY;
                            const inGolden = band.fc >= 125 && band.fc <= 630;
                            const fill = isPos ? (inGolden ? '#C87D28' : '#2D7D6F') : '#2B4C7E';

                            return (
                              <g key={band.fc}>
                                <rect
                                  x={x}
                                  y={y}
                                  width={bw}
                                  height={Math.max(1.5, bh)}
                                  rx="3"
                                  fill={fill}
                                  opacity={inGolden ? 0.95 : 0.78}
                                >
                                  <title>
                                    {formatFreq(band.fc)}: {formatSignedDb(band.diffDb, 2)}
                                  </title>
                                </rect>
                                {(Math.abs(band.diffDb) >= maxAbsBandDiff * 0.45 || band.fc === 315) && (
                                  <text
                                    x={x + bw / 2}
                                    y={isPos ? y - 4 : y + bh + 11}
                                    textAnchor="middle"
                                    className="fill-[#1E2430] text-[9px] font-semibold"
                                    fontFamily="JetBrains Mono"
                                  >
                                    {band.diffDb > 0 ? `+${band.diffDb.toFixed(1)}` : band.diffDb.toFixed(1)}
                                  </text>
                                )}
                                {i % 2 === 0 && (
                                  <text
                                    x={x + bw / 2}
                                    y={svgH - 12}
                                    textAnchor="middle"
                                    className="fill-[#7F8694] text-[9px]"
                                    fontFamily="JetBrains Mono"
                                  >
                                    {band.fc >= 1000 ? `${band.fc / 1000}k` : band.fc}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                          <text x={8} y={16} className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                            Δ dB
                          </text>
                        </svg>
                      );
                    })()}
                  </div>
                )}

                {/* Tab 3: Spectrogram Diff / Pair Viewer */}
                {visualTab === 'spectrogram' && (
                  <SpectrogramViewer
                    spec={result.spectrogram}
                    view={specView}
                    duration={result.duration}
                    currentTime={telemetry.currentTime}
                    onSeek={handleSeek}
                  />
                )}
              </div>
            </div>
          )}

          {/* Algorithm Transparency Footer Note */}
          <EditorialCallout tone="warm" title="算法原理透明说明：如何把一首普通歌曲变成「低频听障友好版」？">
            与市面上简单拉高“重低音”的均衡器不同，本工坊完整复刻了第 03 章实测出的四步声学流水线：① <strong>先体检再下手</strong>（自动测算输入曲目的 P10–P90 动态落差、静噪门限与四频段能量占比）；② <strong>零相位双向互补分频</strong>（115 / 680 / 2200 Hz，理论 0.0° 相位畸变且 0 采样点延迟，保持原调与立体声宽度）；③ <strong>双时间常数 WDRC + 呼吸式 125–630 Hz 聚光灯</strong>（弱音段抬升并温暖聚焦，高潮段柔和收束）；④ <strong>前瞻式防削波限幅</strong>（严控 True Peak ≤ -0.18 dBFS，保护助听器不破音）。本模拟仅供声学体验与个人聆听辅助，不能替代专业临床助听器验配。
          </EditorialCallout>
        </div>
      </div>
    </section>
  );
};
