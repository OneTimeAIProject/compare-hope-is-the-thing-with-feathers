import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, Headphones, Pause, Play, Sparkles, Waves } from 'lucide-react';
import { analysisData } from '../data/analysis';
import { DualTrackEngine } from '../audio/DualTrackEngine';
import type { TrackMode } from '../types/audio';

export const HeroSection: React.FC = () => {
  const introSlice = analysisData.slices[0];
  const engineRef = useRef<DualTrackEngine | null>(null);
  const [mode, setMode] = useState<TrackMode>('orig');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const engine = new DualTrackEngine('hero-teaser', {
      loop: true,
      onTelemetry: (t) => {
        setCurrentTime(t.currentTime);
        setIsPlaying(t.isPlaying);
      },
    });
    engineRef.current = engine;
    return () => engine.destroy();
  }, []);

  const togglePlay = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPlaying) {
      engine.pause();
      return;
    }
    setIsLoading(true);
    try {
      await engine.load(introSlice.id, introSlice.origUrl, introSlice.lowfUrl);
      engine.setMode(mode);
      engine.play();
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = async (next: TrackMode) => {
    setMode(next);
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode(next);
    if (!engine.isPlaying) {
      setIsLoading(true);
      try {
        await engine.load(introSlice.id, introSlice.origUrl, introSlice.lowfUrl);
        engine.setMode(next);
        engine.play();
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <section id="hero" className="relative pt-12 pb-20 sm:pt-16 sm:pb-24 border-b border-[#E5DAC8] overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Editorial Title Column */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E5DAC8] shadow-2xs text-xs font-medium text-[#5A6270] mb-6">
              <Sparkles className="w-3.5 h-3.5 text-[#C87D28]" />
              <span>零基础声学 × 听觉生物学 × 两首 FLAC 真实信号解剖</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-[#1E2430] leading-[1.16] mb-5">
              一首歌的两副翅膀：
              <span className="block mt-1.5 text-[#2B4C7E]">
                正常版与「低频听障版」究竟差在哪里？
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#5A6270] leading-relaxed mb-7 max-w-2xl">
              把《希望有羽毛和翅膀》的正常原版与低频听障适配版放进声学显微镜下逐毫秒比对，你会发现一个反直觉的事实：
              它并<strong className="text-[#1E2430] font-semibold">没有把整首歌粗暴降调或变成闷糊低音</strong>，而是用助听器核心原理——
              <strong className="text-[#9A5B13] font-semibold">宽动态范围压缩（WDRC）</strong>与
              <strong className="text-[#9A5B13] font-semibold">残余听力中低频聚焦</strong>，把原本在听障者耳中会“消失”的轻柔前奏与会“刺耳”的高潮峰值，温柔地重新安放进同一段舒适的听觉走廊。
            </p>

            {/* Quick Teaser Player */}
            <div className="bg-white rounded-2xl border border-[#E5DAC8] shadow-sm p-4 sm:p-5 mb-7">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#5A6270]">
                  <Headphones className="w-4 h-4 text-[#C87D28]" />
                  <span>先用耳朵感受 10 秒：前奏 00:00 – 00:18 无缝切换</span>
                </div>
                <span className="font-mono text-xs text-[#7F8694]">
                  {currentTime.toFixed(1)}s / {introSlice.duration.toFixed(0)}s
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2430] hover:bg-[#2F3748] text-white text-sm font-medium transition-colors cursor-pointer shrink-0"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  {isLoading ? '解码中…' : isPlaying ? '暂停' : '试听前奏对比'}
                </button>

                <div className="flex-1 min-w-[230px] grid grid-cols-2 p-1 rounded-xl bg-[#F3ECE1] border border-[#E5DAC8]">
                  <button
                    type="button"
                    onClick={() => switchMode('orig')}
                    className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      mode === 'orig'
                        ? 'bg-[#2B4C7E] text-white shadow-xs'
                        : 'text-[#5A6270] hover:text-[#1E2430]'
                    }`}
                  >
                    A · 正常原版
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('lowf')}
                    className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      mode === 'lowf'
                        ? 'bg-[#C87D28] text-white shadow-xs'
                        : 'text-[#5A6270] hover:text-[#1E2430]'
                    }`}
                  >
                    B · 低频适配版 (+12 dB)
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs text-[#7F8694] leading-relaxed">
                提示：播放中直接点击 A / B，系统已在底层补偿了 5.80 ms 相位差，实现毫秒级同步切换。你会立刻听出前奏响度与厚度的显著差异——接下来我们将从零基础一步步揭开背后的声学与生物学原因。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#ch-acoustics"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C87D28] hover:bg-[#B26B1D] text-white text-sm font-semibold shadow-xs transition-colors"
              >
                从零基础开始探索
                <ArrowDown className="w-4 h-4" />
              </a>
              <a
                href="#ch-slices"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#F3ECE1] border border-[#E5DAC8] text-[#1E2430] text-sm font-medium transition-colors"
              >
                <Waves className="w-4 h-4 text-[#2B4C7E]" />
                直接体验 5 组切片与听障滤镜
              </a>
            </div>
          </div>

          {/* Right Visual: Dual Album Covers + Measured At-a-Glance Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 relative">
              <div className="text-xs font-mono uppercase tracking-wider text-[#7F8694] mb-4 flex items-center justify-between">
                <span>研究样本 · 实测双轨对照</span>
                <span>229.99 s · 同步锁定</span>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-5">
                {/* Original Album Card */}
                <div className="rounded-2xl overflow-hidden border-2 border-[#2B4C7E]/25 bg-[#ECF2FA]/50 p-2.5">
                  <div className="aspect-square rounded-xl overflow-hidden mb-2.5 shadow-xs">
                    <img
                      src={analysisData.meta.coverOrigUrl}
                      alt="希望有羽毛和翅膀 原版封面"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-[#2B4C7E]" />
                    <span className="text-xs font-bold text-[#2B4C7E]">正常原版</span>
                  </div>
                  <div className="text-[11px] text-[#5A6270] font-mono leading-snug">
                    {analysisData.meta.origFormat}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#2B4C7E]/15 flex justify-between text-[11px]">
                    <span className="text-[#5A6270]">动态范围</span>
                    <span className="font-mono font-semibold text-[#2B4C7E]">
                      {analysisData.globalStats.orig.lraP90P10Db.toFixed(1)} dB
                    </span>
                  </div>
                </div>

                {/* Low-Freq Album Card */}
                <div className="rounded-2xl overflow-hidden border-2 border-[#C87D28]/35 bg-[#FDF3E3]/60 p-2.5">
                  <div className="aspect-square rounded-xl overflow-hidden mb-2.5 shadow-xs">
                    <img
                      src={analysisData.meta.coverLowfUrl}
                      alt="希望有羽毛和翅膀 低频听障公益版封面"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-[#C87D28]" />
                    <span className="text-xs font-bold text-[#A56218]">低频适配版</span>
                  </div>
                  <div className="text-[11px] text-[#5A6270] font-mono leading-snug">
                    {analysisData.meta.lowfFormat}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#C87D28]/20 flex justify-between text-[11px]">
                    <span className="text-[#5A6270]">动态范围</span>
                    <span className="font-mono font-semibold text-[#A56218]">
                      {analysisData.globalStats.lowf.lraP90P10Db.toFixed(2)} dB
                    </span>
                  </div>
                </div>
              </div>

              {/* Key Measured Findings Strip */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-2.5 text-center">
                  <div className="font-mono text-sm sm:text-base font-bold text-[#C87D28] whitespace-nowrap">10.7→1.0</div>
                  <div className="text-[11px] text-[#5A6270] mt-0.5 whitespace-nowrap">动态范围 (dB)</div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-2.5 text-center">
                  <div className="font-mono text-sm sm:text-base font-bold text-[#2B4C7E] whitespace-nowrap">0.992</div>
                  <div className="text-[11px] text-[#5A6270] mt-0.5 whitespace-nowrap">副歌相关度</div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-2.5 text-center">
                  <div className="font-mono text-sm sm:text-base font-bold text-[#2D7D6F] whitespace-nowrap">+12 dB</div>
                  <div className="text-[11px] text-[#5A6270] mt-0.5 whitespace-nowrap">前奏低中频托举</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reading Journey Strip */}
        <div className="mt-12 pt-8 border-t border-[#E5DAC8]/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {[
            { num: '01', title: '声音是什么', desc: '波形、频率、分贝与泛音微实验', href: '#ch-acoustics' },
            { num: '02', title: '耳朵与听损', desc: '耳蜗地图与“响度重振”窄窗口', href: '#ch-biology' },
            { num: '03', title: '实测大解剖', desc: '全曲响度曲线、WDRC 与频谱差', href: '#ch-anatomy' },
            { num: '04', title: '切片对比台', desc: '5 组裁切片段 + 语谱图 + 听损滤镜', href: '#ch-slices' },
            { num: '05', title: '全曲实验室', desc: '3 分 50 秒实时双频谱同步对比', href: '#ch-full-lab' },
            { num: '06', title: '自传工坊', desc: '上传任意歌曲自动优化为低频版', href: '#ch-custom-lab' },
            { num: '07', title: '聆听笔记', desc: '为何健听人觉得“更平更厚”反是精妙', href: '#ch-takeaways' },
          ].map((item) => (
            <a
              key={item.num}
              href={item.href}
              className="group rounded-2xl bg-white/75 hover:bg-white border border-[#E5DAC8] p-3.5 transition-all hover:shadow-xs"
            >
              <div className="font-mono text-[11px] font-semibold text-[#C87D28] mb-1">
                STEP {item.num}
              </div>
              <div className="font-serif font-semibold text-sm text-[#1E2430] group-hover:text-[#2B4C7E] transition-colors">
                {item.title}
              </div>
              <div className="text-[11px] text-[#7F8694] mt-1 leading-snug">{item.desc}</div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
