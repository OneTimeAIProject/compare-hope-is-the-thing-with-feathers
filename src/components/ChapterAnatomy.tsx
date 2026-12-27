import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, CheckCircle2, HelpCircle, Sliders } from 'lucide-react';
import { analysisData, formatFreq, formatSignedDb, formatTime } from '../data/analysis';
import { ChapterHeader, EditorialCallout } from './EditorialUI';

const SECTION_COLORS: Record<string, string> = {
  intro: '#2D7D6F',
  verse: '#2B4C7E',
  chorus: '#C87D28',
  bridge: '#8B5E83',
  outro: '#C94A4A',
};

const SECTION_NAMES: Record<string, string> = {
  intro: '静谧前奏',
  verse: '主歌/导歌',
  chorus: '副歌高潮',
  bridge: '静谧桥段',
  outro: '渐弱尾声',
};

export const ChapterAnatomy: React.FC = () => {
  const [hoverSec, setHoverSec] = useState<number | null>(null);
  const [spectrumScope, setSpectrumScope] = useState<string>('full');

  const timeline = analysisData.timeline1s;
  const hoveredPoint = hoverSec !== null ? timeline[Math.min(timeline.length - 1, Math.max(0, hoverSec))] : null;

  const activeThirdOctave = useMemo(() => {
    if (spectrumScope === 'full') return analysisData.fullThirdOctave;
    const found = analysisData.slices.find((s) => s.id === spectrumScope);
    return found ? found.thirdOctave : analysisData.fullThirdOctave;
  }, [spectrumScope]);

  const maxAbsBandDiff = useMemo(() => {
    const m = Math.max(...activeThirdOctave.map((b) => Math.abs(b.diffDb)), 3);
    return Math.ceil(m);
  }, [activeThirdOctave]);

  // SVG dimensions for Full-Track Loudness Envelope
  const tlW = 860;
  const tlH = 260;
  const tlPad = { l: 48, r: 18, t: 28, b: 32 };
  const tlPlotW = tlW - tlPad.l - tlPad.r;
  const tlPlotH = tlH - tlPad.t - tlPad.b;
  const tlX = (t: number) => tlPad.l + (t / (timeline.length - 1)) * tlPlotW;
  const tlY = (db: number) => {
    const clamped = Math.max(-42, Math.min(-5, db));
    return tlPad.t + ((clamped - -5) / (-42 - -5)) * tlPlotH;
  };

  const origPath = useMemo(
    () => timeline.map((p, i) => `${i === 0 ? 'M' : 'L'} ${tlX(p.t).toFixed(1)} ${tlY(p.origDb).toFixed(1)}`).join(' '),
    [timeline]
  );
  const lowfPath = useMemo(
    () => timeline.map((p, i) => `${i === 0 ? 'M' : 'L'} ${tlX(p.t).toFixed(1)} ${tlY(p.lowfDb).toFixed(1)}`).join(' '),
    [timeline]
  );

  // WDRC Scatter + Curve SVG coords
  const wW = 540;
  const wH = 330;
  const wPad = { l: 50, r: 20, t: 24, b: 42 };
  const wPlotW = wW - wPad.l - wPad.r;
  const wPlotH = wH - wPad.t - wPad.b;
  const wX = (db: number) => wPad.l + ((Math.max(-36, Math.min(-6, db)) - -36) / 30) * wPlotW;
  const wY = (db: number) => wPad.t + ((-6 - Math.max(-36, Math.min(-6, db))) / 30) * wPlotH;

  const wdrcCurvePath = useMemo(
    () =>
      analysisData.wdrc.curve
        .map((c, i) => `${i === 0 ? 'M' : 'L'} ${wX(c.inDb).toFixed(1)} ${wY(c.outMedianDb).toFixed(1)}`)
        .join(' '),
    []
  );

  const histMaxPct = Math.max(
    ...analysisData.loudnessHistogram.map((b) => Math.max(b.origPct, b.lowfPct)),
    10
  );

  return (
    <section id="ch-anatomy" className="py-20 border-b border-[#E5DAC8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="03"
          kicker="Real Signal Forensic Anatomy · 两首 FLAC 真实数据解剖"
          title="破除直觉误区：低频版到底改了什么？"
          lead="把 public/og_song 中的两首无损 FLAC 解码到同一采样率、精确消除 256 个采样点（5.80 ms）的线性相位延迟后逐帧比对，实测数据揭示了一个比“把歌变低音”精妙得多的工程真相。"
        />

        {/* Myth vs Fact Forensic Banner */}
        <div className="grid md:grid-cols-2 gap-5 mb-10">
          <div className="rounded-2xl bg-[#FCECEC]/65 border border-[#EBBBBB] p-6">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#B32D2D] mb-2">
              <HelpCircle className="w-4 h-4" />
              常见直觉误区
            </div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">
              “低频听障版是不是把整首歌降了八度，或者一刀切掉所有高音？”
            </h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              如果粗暴降调或硬切高频，歌手的嗓音会变粗变怪、伴奏变得闷糊失真，反而剥夺了音乐原本的明朗与层次感。听障群体需要的不是“残缺的闷音”，而是能被残余听力完整捕捉的真音乐。
            </p>
          </div>

          <div className="rounded-2xl bg-[#E8F4F1]/80 border border-[#B7DCD3] p-6">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#1D6B5E] mb-2">
              <CheckCircle2 className="w-4 h-4" />
              FLAC 实测真相
            </div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">
              原调零走音（相关度 0.992）+ 助听器级 WDRC + 中低频温和聚焦
            </h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              两版旋律调性、配器与相位完全一致（全频相位差 <strong className="font-mono text-[#1E2430]">0.0° ± 0.6°</strong>），整体平均响度几乎相等（<span className="font-mono">-10.67</span> vs <span className="font-mono">-10.75 dBFS</span>）。真正核心的手术是：<strong className="text-[#1D5248]">将动态范围从 10.70 dB 极致收拢至 1.00 dB</strong>，并按段落动态强化 <strong className="font-mono">125–630 Hz</strong> 暖声区。
            </p>
          </div>
        </div>

        {/* Chart 1: Full-Track 230s Loudness Envelope */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8 mb-8">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#C87D28] mb-1">
                <Activity className="w-3.5 h-3.5" />
                改造一 · 全曲响度包络线（每秒 RMS 实测）
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1E2430]">
                起伏跌宕的过山车，变成了平稳托举的滑翔道
              </h3>
              <p className="text-sm text-[#5A6270] mt-1">
                将鼠标移到曲线任意时间点查看实时数值：蓝色（原版）大幅起伏于 -39 dB 至 -7 dB 之间，而琥珀金色（低频适配版）几乎全程稳稳滑行在 -11 dBFS 黄金线上。
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium bg-[#FAF7F2] px-3.5 py-2 rounded-xl border border-[#E5DAC8]">
              <span className="inline-flex items-center gap-1.5 text-[#2B4C7E]">
                <span className="w-4 h-[3px] rounded-full bg-[#2B4C7E]" /> 正常原版 (LRA 10.70 dB)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#A56218]">
                <span className="w-4 h-[3px] rounded-full bg-[#C87D28]" /> 低频版 (LRA 1.00 dB)
              </span>
            </div>
          </div>

          {/* Interactive SVG Timeline */}
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-3 sm:p-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${tlW} ${tlH}`}
              className="w-full min-w-[640px] h-auto select-none cursor-crosshair"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const svgX = ((e.clientX - rect.left) / rect.width) * tlW;
                const ratio = (svgX - tlPad.l) / tlPlotW;
                if (ratio >= 0 && ratio <= 1) {
                  setHoverSec(Math.round(ratio * (timeline.length - 1)));
                }
              }}
              onMouseLeave={() => setHoverSec(null)}
            >
              {/* Section shading bands */}
              {analysisData.sections.map((sec, idx) => {
                const x1 = tlX(sec.start);
                const x2 = tlX(Math.min(timeline.length - 1, sec.end));
                return (
                  <g key={sec.id}>
                    <rect
                      x={x1}
                      y={tlPad.t}
                      width={Math.max(0, x2 - x1)}
                      height={tlPlotH}
                      fill={idx % 2 === 0 ? 'rgba(229, 218, 200, 0.22)' : 'transparent'}
                    />
                    {x2 - x1 > 34 && (
                      <text
                        x={(x1 + x2) / 2}
                        y={16}
                        textAnchor="middle"
                        className="fill-[#7F8694] text-[10px]"
                      >
                        {sec.name}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Golden comfort corridor around -12.5 to -10 dBFS */}
              <rect
                x={tlPad.l}
                y={tlY(-9.8)}
                width={tlPlotW}
                height={tlY(-13.2) - tlY(-9.8)}
                fill="rgba(200, 125, 40, 0.13)"
              />

              {/* Horizontal dB gridlines */}
              {[-10, -15, -20, -25, -30, -35, -40].map((db) => (
                <g key={db}>
                  <line
                    x1={tlPad.l}
                    y1={tlY(db)}
                    x2={tlPad.l + tlPlotW}
                    y2={tlY(db)}
                    stroke="#E5DAC8"
                    strokeDasharray={db === -10 ? '0' : '3 3'}
                  />
                  <text x={tlPad.l - 6} y={tlY(db) + 3.5} textAnchor="end" className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                    {db}
                  </text>
                </g>
              ))}

              {/* X-axis time ticks */}
              {[0, 30, 60, 90, 120, 150, 180, 210].map((t) => (
                <text
                  key={t}
                  x={tlX(t)}
                  y={tlH - 8}
                  textAnchor="middle"
                  className="fill-[#7F8694] text-[10px]"
                  fontFamily="JetBrains Mono"
                >
                  {formatTime(t)}
                </text>
              ))}

              {/* Y axis unit */}
              <text x={8} y={16} className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                dBFS
              </text>

              {/* Original Indigo line */}
              <path d={origPath} fill="none" stroke="#2B4C7E" strokeWidth="2.1" opacity="0.88" />
              {/* LowFreq Amber line */}
              <path d={lowfPath} fill="none" stroke="#C87D28" strokeWidth="2.6" />

              {/* Callout annotations for key moments (placed in clean open zones with halo) */}
              <g style={{ paintOrder: 'stroke' }}>
                <circle cx={tlX(6)} cy={tlY(timeline[6].lowfDb)} r="4" fill="#C87D28" />
                <text
                  x={tlX(14)}
                  y={tlY(-34)}
                  stroke="#FAF7F2"
                  strokeWidth="4"
                  className="fill-[#2B4C7E] text-[10px] font-semibold"
                >
                  前奏抬升最高 +16.6 dB
                </text>
                <text
                  x={tlX(202)}
                  y={tlY(-6.2)}
                  textAnchor="end"
                  stroke="#FAF7F2"
                  strokeWidth="4"
                  className="fill-[#C94A4A] text-[10px] font-semibold"
                >
                  高潮峰值下压 -2.7 dB
                </text>
                <text
                  x={tlX(207)}
                  y={tlY(-35.5)}
                  textAnchor="end"
                  stroke="#FAF7F2"
                  strokeWidth="4"
                  className="fill-[#A56218] text-[10px] font-semibold"
                >
                  尾声托举 +24 dB →
                </text>
              </g>

              {/* Interactive hover crosshair */}
              {hoveredPoint && (
                <g>
                  <line
                    x1={tlX(hoveredPoint.t)}
                    y1={tlPad.t}
                    x2={tlX(hoveredPoint.t)}
                    y2={tlPad.t + tlPlotH}
                    stroke="#1E2430"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <circle cx={tlX(hoveredPoint.t)} cy={tlY(hoveredPoint.origDb)} r="4.5" fill="#2B4C7E" stroke="#FFF" strokeWidth="1.5" />
                  <circle cx={tlX(hoveredPoint.t)} cy={tlY(hoveredPoint.lowfDb)} r="4.5" fill="#C87D28" stroke="#FFF" strokeWidth="1.5" />
                </g>
              )}
            </svg>

            {/* Live Hover Readout Strip */}
            <div className="mt-3 px-3 py-2 rounded-xl bg-white border border-[#E5DAC8] flex flex-wrap items-center justify-between gap-3 text-xs">
              {hoveredPoint ? (
                <>
                  <div className="font-mono font-semibold text-[#1E2430]">
                    时间 {formatTime(hoveredPoint.t)}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 font-mono">
                    <span className="text-[#2B4C7E]">原版: {hoveredPoint.origDb.toFixed(1)} dBFS</span>
                    <span className="text-[#A56218]">低频版: {hoveredPoint.lowfDb.toFixed(1)} dBFS</span>
                    <span className={`font-bold ${hoveredPoint.diffDb >= 0 ? 'text-[#2D7D6F]' : 'text-[#C94A4A]'}`}>
                      瞬时增益差: {formatSignedDb(hoveredPoint.diffDb)}
                    </span>
                    <span className="text-[#5A6270]">
                      中低频(125-630Hz): {formatSignedDb(hoveredPoint.dLowMid)}
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-[#7F8694]">
                  👆 将鼠标悬停在上方任意时刻，可实时读取原版与低频版的响度、瞬时压缩增益及中低频变化。
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Empirical WDRC Transfer Curve + Loudness Histogram */}
        <div className="grid lg:grid-cols-12 gap-6 mb-8">
          {/* WDRC Empirical Input-Output Curve */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6">
            <div className="font-mono text-xs font-semibold text-[#2B4C7E] mb-1">
              实测助听器核心算法 · WDRC 宽动态范围压缩曲线
            </div>
            <h3 className="font-serif text-xl font-bold text-[#1E2430] mb-1.5">
              把全曲 450 个半秒片段画在坐标系里，算法原型直接现身
            </h3>
            <p className="text-xs sm:text-sm text-[#5A6270] leading-relaxed mb-4">
              横轴是「原版输入响度」，纵轴是「低频版输出响度」。如果什么都不改，所有点都会落在灰色虚线（1:1 直线）上；
              但实测点几乎被压成一条近乎水平的金色曲线——<strong>越轻的声音抬升越多，越响的声音反而温和下压</strong>，压缩比接近 10:1。
            </p>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-3">
              <svg viewBox={`0 0 ${wW} ${wH}`} className="w-full h-auto">
                {/* Gridlines */}
                {[-35, -30, -25, -20, -15, -10].map((v) => (
                  <g key={v}>
                    <line x1={wPad.l} y1={wY(v)} x2={wPad.l + wPlotW} y2={wY(v)} stroke="#E8DFD1" />
                    <line x1={wX(v)} y1={wPad.t} x2={wX(v)} y2={wPad.t + wPlotH} stroke="#E8DFD1" />
                    <text x={wPad.l - 7} y={wY(v) + 3.5} textAnchor="end" className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                      {v}
                    </text>
                    <text x={wX(v)} y={wH - 22} textAnchor="middle" className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                      {v}
                    </text>
                  </g>
                ))}

                {/* 1:1 Unmodified identity line */}
                <line
                  x1={wX(-36)}
                  y1={wY(-36)}
                  x2={wX(-6)}
                  y2={wY(-6)}
                  stroke="#9BA3AF"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <text x={wX(-29)} y={wY(-31.5)} className="fill-[#7F8694] text-[10px]" transform={`rotate(-30 ${wX(-29)} ${wY(-31.5)})`}>
                  1:1 无压缩参考线
                </text>

                {/* Boost vs Attenuation annotations */}
                <text x={wX(-34)} y={wY(-10.5)} className="fill-[#2D7D6F] text-[10px] font-semibold">
                  ▲ 弱音抬升区（救回前奏/尾声）
                </text>
                <text x={wX(-14)} y={wY(-18.5)} className="fill-[#C94A4A] text-[10px] font-semibold">
                  ▼ 高潮限幅区
                </text>

                {/* Scatter points */}
                {analysisData.wdrc.points.map((pt, i) => (
                  <circle
                    key={i}
                    cx={wX(pt.origDb)}
                    cy={wY(pt.lowfDb)}
                    r="2.6"
                    fill={SECTION_COLORS[pt.section] ?? '#2B4C7E'}
                    opacity="0.52"
                  />
                ))}

                {/* Empirical median WDRC curve */}
                <path d={wdrcCurvePath} fill="none" stroke="#1E2430" strokeWidth="3" strokeLinecap="round" />

                {/* Axis labels */}
                <text x={wPad.l + wPlotW / 2} y={wH - 5} textAnchor="middle" className="fill-[#5A6270] text-[11px] font-medium">
                  原版输入响度 (dBFS) →
                </text>
                <text
                  x={14}
                  y={wPad.t + wPlotH / 2}
                  textAnchor="middle"
                  className="fill-[#5A6270] text-[11px] font-medium"
                  transform={`rotate(-90 14 ${wPad.t + wPlotH / 2})`}
                >
                  低频版输出响度 (dBFS) →
                </text>
              </svg>

              {/* Section color legend */}
              <div className="flex flex-wrap justify-center gap-3 mt-2 text-[11px] text-[#5A6270]">
                {Object.entries(SECTION_NAMES).map(([k, label]) => (
                  <span key={k} className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: SECTION_COLORS[k] }} />
                    {label}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1 font-semibold text-[#1E2430]">
                  <span className="w-3.5 h-[2.5px] bg-[#1E2430] rounded-full" /> 实测中位压缩曲线
                </span>
              </div>
            </div>
          </div>

          {/* Right: Loudness Distribution Histogram + Key Stat Table */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs font-semibold text-[#C87D28] mb-1">
                响度分布直方图（全曲 0.5 秒帧统计）
              </div>
              <h3 className="font-serif text-xl font-bold text-[#1E2430] mb-1.5">
                从“松散铺开”到“高度聚拢”
              </h3>
              <p className="text-xs sm:text-sm text-[#5A6270] leading-relaxed mb-4">
                原版（蓝）的声音能量散布在长达 25 dB 的宽区间内；低频版（金）有超过 <strong className="text-[#1E2430]">80% 的时间</strong>都紧密停留在 <span className="font-mono">-13 ~ -10 dBFS</span> 这一段极窄的黄金舒适带内。
              </p>

              {/* Histogram SVG */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-3 mb-5">
                <svg viewBox="0 0 380 185" className="w-full h-auto">
                  {analysisData.loudnessHistogram.map((bin, i) => {
                    const count = analysisData.loudnessHistogram.length;
                    const slotW = 340 / count;
                    const x0 = 24 + i * slotW;
                    const hOrig = (bin.origPct / histMaxPct) * 135;
                    const hLowf = (bin.lowfPct / histMaxPct) * 135;
                    return (
                      <g key={bin.binStart}>
                        <rect
                          x={x0 + 1}
                          y={152 - hOrig}
                          width={slotW * 0.44}
                          height={Math.max(0.5, hOrig)}
                          rx="1.5"
                          fill="#2B4C7E"
                          opacity="0.72"
                        />
                        <rect
                          x={x0 + slotW * 0.48}
                          y={152 - hLowf}
                          width={slotW * 0.44}
                          height={Math.max(0.5, hLowf)}
                          rx="1.5"
                          fill="#C87D28"
                          opacity="0.92"
                        />
                        {i % 4 === 0 && (
                          <text
                            x={x0 + slotW / 2}
                            y={170}
                            textAnchor="middle"
                            className="fill-[#7F8694] text-[9px]"
                            fontFamily="JetBrains Mono"
                          >
                            {Math.round(bin.binStart)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  <line x1="20" y1="152" x2="368" y2="152" stroke="#D4C5AE" />
                  <text x="366" y="181" textAnchor="end" className="fill-[#7F8694] text-[9px]" fontFamily="JetBrains Mono">
                    dBFS →
                  </text>
                </svg>
              </div>
            </div>

            {/* Compact Forensic Stat Table */}
            <div className="space-y-2">
              {[
                {
                  name: '常规动态范围 (P90−P10)',
                  orig: `${analysisData.globalStats.orig.lraP90P10Db.toFixed(2)} dB`,
                  lowf: `${analysisData.globalStats.lowf.lraP90P10Db.toFixed(2)} dB`,
                  note: '缩窄 10 倍',
                },
                {
                  name: '峰值因子 (Crest Factor)',
                  orig: `${analysisData.globalStats.orig.crestDb.toFixed(2)} dB`,
                  lowf: `${analysisData.globalStats.lowf.crestDb.toFixed(2)} dB`,
                  note: '瞬态冲击更柔和',
                },
                {
                  name: '最大峰值 (True Peak)',
                  orig: `+${analysisData.globalStats.orig.peakDb.toFixed(2)} dBFS`,
                  lowf: `${analysisData.globalStats.lowf.peakDb.toFixed(2)} dBFS`,
                  note: '杜绝助听器削波',
                },
                {
                  name: '立体声宽广度 (Side/Mid)',
                  orig: `${analysisData.globalStats.orig.sideMidRatio.toFixed(3)}`,
                  lowf: `${analysisData.globalStats.lowf.sideMidRatio.toFixed(3)}`,
                  note: '完整保留空间感',
                },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between gap-2 text-xs py-2 px-3 rounded-xl bg-[#FAF7F2] border border-[#E5DAC8]"
                >
                  <span className="text-[#5A6270] font-medium">{row.name}</span>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-[#2B4C7E]">{row.orig}</span>
                    <span className="text-[#B9A587]">→</span>
                    <span className="font-bold text-[#A56218]">{row.lowf}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 2: Adaptive 1/3-Octave Spectrum Diff Across Musical Scenes */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8 mb-8">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#C87D28] mb-1">
                <Sliders className="w-3.5 h-3.5" />
                改造二 · 分频段能量雕刻（ISO 1/3 倍频程实测差值：低频版 − 原版）
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1E2430]">
                不是死板的固定均衡器，而是随段落呼吸的“中低频聚光灯”
              </h3>
              <p className="text-sm text-[#5A6270] mt-1 max-w-3xl">
                点击下方切换不同音乐段落：观察琥珀色高亮区（<strong>125–630 Hz 残余听力黄金区</strong>）始终处于相对最突出的位置，而 <strong>50–80 Hz 极低频轰鸣</strong> 与 <strong>2–8 kHz 易失真高频</strong> 则被温柔克制。
              </p>
            </div>
          </div>

          {/* Scope selector tabs */}
          <div className="flex flex-wrap gap-2 mb-5">
            {[
              { id: 'full', label: '全曲均值' },
              ...analysisData.slices.map((s) => ({ id: s.id, label: s.label.replace(/^切片 \d+ · /, '') })),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSpectrumScope(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  spectrumScope === tab.id
                    ? 'bg-[#1E2430] text-white border-[#1E2430]'
                    : 'bg-[#FAF7F2] text-[#5A6270] border-[#E5DAC8] hover:border-[#C87D28]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Signed 29-band Bar Chart SVG */}
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4 overflow-x-auto">
            {(() => {
              const svgW = 860;
              const svgH = 285;
              const pad = { l: 46, r: 18, t: 46, b: 44 };
              const pW = svgW - pad.l - pad.r;
              const pH = svgH - pad.t - pad.b;
              const zeroY = pad.t + pH * 0.58;
              const scalePos = (zeroY - pad.t - 16) / maxAbsBandDiff;
              const scaleNeg = (pad.t + pH - zeroY - 16) / maxAbsBandDiff;
              const slotW = pW / activeThirdOctave.length;

              // Highlight band indices for 125..630 Hz (indices 7..14)
              const lmStartX = pad.l + 7 * slotW;
              const lmWidth = 8 * slotW;

              return (
                <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[640px] h-auto">
                  {/* Golden Low-Mid highlight band */}
                  <rect x={lmStartX} y={pad.t} width={lmWidth} height={pH} fill="rgba(200, 125, 40, 0.11)" rx="6" />
                  <rect x={lmStartX + 4} y={10} width={lmWidth - 8} height={22} rx="11" fill="#FDF3E3" stroke="#E9C996" />
                  <text x={lmStartX + lmWidth / 2} y={24.5} textAnchor="middle" className="fill-[#A56218] text-[10px] font-semibold">
                    125 – 630 Hz · 残余听力黄金聚焦区
                  </text>

                  {/* Horizontal reference lines */}
                  {[-maxAbsBandDiff, -Math.round(maxAbsBandDiff / 2), 0, Math.round(maxAbsBandDiff / 2), maxAbsBandDiff].map((val, idx) => {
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
                        <text x={pad.l - 6} y={y + 3.5} textAnchor="end" className="fill-[#7F8694] text-[10px]" fontFamily="JetBrains Mono">
                          {val > 0 ? `+${val}` : val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars */}
                  {activeThirdOctave.map((band, i) => {
                    const x = pad.l + i * slotW + 3;
                    const bw = Math.max(6, slotW - 6);
                    const isPos = band.diffDb >= 0;
                    const bh = Math.abs(band.diffDb) * (isPos ? scalePos : scaleNeg);
                    const y = isPos ? zeroY - bh : zeroY;
                    const inGolden = band.fc >= 125 && band.fc <= 630;
                    const fill = isPos ? (inGolden ? '#C87D28' : '#2D7D6F') : '#2B4C7E';

                    return (
                      <g key={band.fc}>
                        <rect x={x} y={y} width={bw} height={Math.max(1.5, bh)} rx="3" fill={fill} opacity={inGolden ? 0.95 : 0.78}>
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
                            y={svgH - 14}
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

          <div className="mt-4 grid sm:grid-cols-3 gap-3 text-xs text-[#5A6270]">
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-3.5">
              <div className="font-semibold text-[#1E2430] mb-1">① 为什么切一点 50–80 Hz 极低频？</div>
              极低频能量大但缺乏旋律辨识度，过度保留只会白白挤占响度空间，甚至让助听器小喇叭产生浑浊振膜失真。
            </div>
            <div className="rounded-xl bg-[#FDF3E3]/70 border border-[#E9C996] p-3.5">
              <div className="font-semibold text-[#9A5B13] mb-1">② 为什么 250–500 Hz 成为绝对主角？</div>
              这里恰好是高频听损者的残余听力高敏区，同时承载着人声基频与钢琴/和声的温暖主体——抬高这里，旋律轮廓立刻变清晰。
            </div>
            <div className="rounded-xl bg-[#ECF2FA]/70 border border-[#C2D3EB] p-3.5">
              <div className="font-semibold text-[#2B4C7E] mb-1">③ 为什么没有粗暴切死 4 kHz 以上？</div>
              温和衰减（约 -1 dB 均值）而非一刀切，既减轻了健听人与轻中度听损者的听觉疲劳，又保留了空气感与泛音自然度。
            </div>
          </div>
        </div>

        {/* Chart 3: Linear-Phase Zero Distortion Proof */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#2D7D6F] mb-1">
            <BarChart3 className="w-3.5 h-3.5" />
            改造三 · 线性相位与音质保真（零相位失真证据）
          </div>
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1E2430] mb-2">
            为什么大幅压缩与分频处理后，声音依然自然、不发虚、没有金属怪味？
          </h3>
          <p className="text-sm text-[#5A6270] leading-relaxed mb-5 max-w-3xl">
            普通廉价滤波器在切分频段时会把不同频率的波形推歪（相位扭曲），导致鼓点发散、人声发虚。
            我们实测发现低频版比原版整整延迟了 <strong className="font-mono text-[#1E2430]">256 个采样点（5.80 ms）</strong>——这正是经典 512 点线性相位多段滤波器的半窗群延迟；对齐后，从 63 Hz 到 12 kHz 的实测相位差几乎全为 <strong className="font-mono text-[#2D7D6F]">0.0°</strong>，相干系数高达 <strong className="font-mono text-[#2D7D6F]">0.99</strong>。
          </p>

          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {analysisData.coherence.map((pt) => (
              <div key={pt.freq} className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-2.5 text-center">
                <div className="font-mono text-[11px] font-semibold text-[#1E2430]">{formatFreq(pt.freq)}</div>
                <div className="font-mono text-sm font-bold text-[#2D7D6F] mt-1">{(pt.coherence * 100).toFixed(1)}%</div>
                <div className="font-mono text-[10px] text-[#7F8694]">相位 {pt.phaseDeg >= 0 ? `+${pt.phaseDeg}` : pt.phaseDeg}°</div>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <EditorialCallout tone="sage" title="看懂了曲线，现在用耳朵亲自验证！">
              数据已经证明了它的全部秘密。下一章我们把整首歌最有戏剧性的 <strong>5 个关键片段</strong> 精准裁切出来，配上高精<strong>语谱图（时频热力图）</strong>与<strong>实时听障模拟滤镜</strong>——戴上“听损滤镜”切换 A/B，你会立刻在听感上得到最震撼的答案。
            </EditorialCallout>
          </div>
        </div>
      </div>
    </section>
  );
};
