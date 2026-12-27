import React, { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { ChapterHeader, EditorialCallout, SoundCueBadge } from './EditorialUI';
import { ToneSynth, type TimbreMode } from '../audio/ToneSynth';
import { formatFreq } from '../data/analysis';

const FREQ_PRESETS = [
  { label: '低音鼓点', hz: 80, zone: '极低频 / 震动感' },
  { label: '暖声基频', hz: 262, zone: '中低频 / 残余听力黄金区' },
  { label: '旋律主干', hz: 523, zone: '中频 / 歌曲主体' },
  { label: '清晰咬字', hz: 2000, zone: '中高频 / 辅音清晰度' },
  { label: '空灵空气感', hz: 4500, zone: '高频 / 听损最易丢失' },
];

// Logarithmic slider mapping [0..1000] <-> [65Hz..6000Hz]
const MIN_LOG = Math.log10(65);
const MAX_LOG = Math.log10(6000);
const freqToSlider = (hz: number) => Math.round(((Math.log10(hz) - MIN_LOG) / (MAX_LOG - MIN_LOG)) * 1000);
const sliderToFreq = (v: number) => Math.round(Math.pow(10, MIN_LOG + (v / 1000) * (MAX_LOG - MIN_LOG)));

function classifyBand(hz: number): { name: string; color: string; hint: string } {
  if (hz < 125) return { name: '极低频 Sub-bass', color: '#5A6270', hint: '更像胸腔与皮肤感受到的“震动”，过度放大易浑浊' };
  if (hz < 630) return { name: '中低频 Low-Mid', color: '#C87D28', hint: '温暖饱满的旋律骨架——正是高频听损者最宝贵的残余听力区！' };
  if (hz < 2000) return { name: '中频 Mid', color: '#2D7D6F', hint: '人声与主奏乐器的核心能量区，决定歌曲的叙事感' };
  return { name: '中高频 / 高频 High', color: '#2B4C7E', hint: '决定咬字清脆度、乐器泛音与空灵感，也是多数听障最先衰退的频段' };
}

export const ChapterAcoustics: React.FC = () => {
  const [freq, setFreq] = useState(262);
  const [dbLevel, setDbLevel] = useState(-16); // -30 to -6 dB
  const [timbre, setTimbre] = useState<TimbreMode>('rich');
  const [isPlaying, setIsPlaying] = useState(false);

  const synthRef = useRef<ToneSynth | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const s = new ToneSynth('acoustics-lab', (p) => setIsPlaying(p));
    synthRef.current = s;
    return () => s.stop();
  }, []);

  useEffect(() => {
    synthRef.current?.update(freq, dbLevel, timbre);
  }, [freq, dbLevel, timbre]);

  const toggleSound = () => {
    const s = synthRef.current;
    if (!s) return;
    if (s.isPlaying) {
      s.stop();
    } else {
      s.start(freq, dbLevel, timbre);
    }
  };

  // Animated traveling air-pressure + waveform canvas
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Map freq to visual cycles across width (log-scaled so 65Hz..6000Hz is readable!)
      const cycles = 1.4 + ((Math.log10(freq) - MIN_LOG) / (MAX_LOG - MIN_LOG)) * 11.5;
      const ampNorm = Math.pow(10, (dbLevel + 6) / 26); // visual amplitude scaling
      const ampPx = Math.max(8, Math.min(h * 0.27, ampNorm * h * 0.28));

      // Top zone: Air molecule compression dots (shows literal physical vibration!)
      const dotAreaH = h * 0.34;
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, w, h);

      // Subtle divider
      ctx.strokeStyle = '#EAE0D0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, dotAreaH);
      ctx.lineTo(w, dotAreaH);
      ctx.stroke();

      // Label top
      ctx.fillStyle = '#7F8694';
      ctx.font = '11px "Noto Sans SC", sans-serif';
      ctx.fillText('空气分子疏密波（纵波振动）', 12, 16);
      ctx.fillText('示波器波形（振幅 = 响度，疏密 = 频率）', 12, dotAreaH + 18);

      const cols = 44;
      const rows = 3;
      const dispScale = ampNorm * 8.5;
      for (let r = 0; r < rows; r++) {
        const yBase = 28 + r * ((dotAreaH - 36) / Math.max(1, rows - 1));
        for (let c = 0; c < cols; c++) {
          const xNorm = (c + 0.5) / cols;
          const xRest = xNorm * w;
          const displacement = Math.sin(xNorm * cycles * Math.PI * 2 - phase) * dispScale;
          const density = Math.cos(xNorm * cycles * Math.PI * 2 - phase);
          const alpha = 0.25 + 0.6 * ((density + 1) / 2);
          ctx.fillStyle = isPlaying
            ? `rgba(200, 125, 40, ${alpha.toFixed(2)})`
            : `rgba(43, 76, 126, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(xRest + displacement, yBase, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom zone: Waveform
      const midY = dotAreaH + (h - dotAreaH) * 0.56;
      // Zero line
      ctx.strokeStyle = '#E5DAC8';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      const harmWeights = timbre === 'rich' ? [1.0, 0.42, 0.22, 0.11] : [1.0];
      const normFactor = timbre === 'rich' ? 0.68 : 1.0;

      // Soft filled area under curve
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        let yVal = 0;
        for (let k = 0; k < harmWeights.length; k++) {
          yVal += harmWeights[k] * Math.sin(t * cycles * (k + 1) * Math.PI * 2 - phase * (k + 1));
        }
        const y = midY - yVal * normFactor * ampPx;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isPlaying ? '#C87D28' : '#2B4C7E';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      phase += isPlaying ? 0.085 : 0.028;
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [freq, dbLevel, timbre, isPlaying]);

  // Spectrum bar canvas showing fundamental + harmonics on log frequency axis
  useEffect(() => {
    const canvas = specCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, w, h);

    const padL = 16;
    const padR = 16;
    const padB = 26;
    const padT = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minF = Math.log10(40);
    const maxF = Math.log10(12000);
    const xFor = (f: number) => padL + ((Math.log10(f) - minF) / (maxF - minF)) * plotW;

    // Band background shading: Highlight 125-630 Hz Low-Mid golden zone
    const x125 = xFor(125);
    const x630 = xFor(630);
    const x2000 = xFor(2000);
    ctx.fillStyle = 'rgba(200, 125, 40, 0.10)';
    ctx.fillRect(x125, padT, x630 - x125, plotH);
    ctx.fillStyle = 'rgba(43, 76, 126, 0.06)';
    ctx.fillRect(x2000, padT, padL + plotW - x2000, plotH);

    ctx.fillStyle = '#A56218';
    ctx.font = '10px "Noto Sans SC", sans-serif';
    ctx.fillText('中低频聚焦区 (125-630Hz)', x125 + 4, padT + 12);
    ctx.fillStyle = '#2B4C7E';
    ctx.fillText('高频易损区 (>2kHz)', x2000 + 4, padT + 12);

    // Axis ticks
    const ticks = [60, 125, 250, 500, 1000, 2000, 4000, 8000];
    ctx.strokeStyle = '#E5DAC8';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#7F8694';
    ctx.font = '10px "JetBrains Mono", monospace';
    ticks.forEach((tk) => {
      const x = xFor(tk);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      const lbl = tk >= 1000 ? `${tk / 1000}k` : `${tk}`;
      ctx.fillText(lbl, x - 10, h - 8);
    });

    // Draw fundamental + harmonics (with collision-free compact labels)
    const ampScale = Math.pow(10, (dbLevel + 6) / 30);
    const partials = timbre === 'rich' ? [1.0, 0.48, 0.28, 0.16] : [1.0];
    let prevLabelRight = -999;
    partials.forEach((pAmp, idx) => {
      const f = freq * (idx + 1);
      if (f > 12000) return;
      const x = xFor(f);
      const barH = Math.max(8, pAmp * ampScale * (plotH - 28));
      const y = padT + plotH - barH;

      ctx.fillStyle = idx === 0 ? '#C87D28' : '#2B4C7E';
      ctx.beginPath();
      ctx.roundRect(x - 5, y, 10, barH, [4, 4, 0, 0]);
      ctx.fill();

      ctx.fillStyle = idx === 0 ? '#9A5B13' : '#2B4C7E';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      const label = idx === 0 ? `基频 ${Math.round(f)}Hz` : `${idx + 1}f`;
      const tw = ctx.measureText(label).width;
      const lx = Math.min(w - padR - tw, Math.max(padL, x - tw / 2));
      const overlaps = lx < prevLabelRight + 5;
      const ly = overlaps ? Math.max(padT + 22, y - 16) : Math.max(padT + 24, y - 5);
      ctx.fillText(label, lx, ly);
      prevLabelRight = lx + tw;
    });
  }, [freq, dbLevel, timbre]);

  const band = classifyBand(freq);
  const loudnessFactor = Math.pow(2, (dbLevel + 18) / 10);

  return (
    <section id="ch-acoustics" className="py-20 border-b border-[#E5DAC8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="01"
          kicker="Acoustics 101 · 零基础声学"
          title="声音是什么？三个数字就能看懂任何一首歌"
          lead="在拆解两首《希望有羽毛和翅膀》之前，我们先把声音还原成最直觉的物理画面：不需要公式，你只需认识「频率、分贝、频谱」这三把钥匙。"
        />

        {/* Three Fundamental Concept Cards */}
        <div className="grid md:grid-cols-3 gap-5 mb-10">
          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-6">
            <div className="text-xs font-mono font-semibold text-[#C87D28] mb-2">CONCEPT 01 · 频率 (Hz)</div>
            <h3 className="font-serif text-xl font-bold text-[#1E2430] mb-2.5">振动快慢 = 音的高低</h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              声音本质上是空气的疏密振动。空气每秒来回振动多少次，就叫<strong className="text-[#1E2430]">频率（赫兹 Hz）</strong>。
              振动慢（如 80 Hz）听起来低沉浑厚，像大鼓；振动快（如 4000 Hz）听起来清脆纤细，像风铃与齿音。人耳正常范围约为 <span className="font-mono text-[#1E2430]">20 – 20,000 Hz</span>。
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-6">
            <div className="text-xs font-mono font-semibold text-[#2B4C7E] mb-2">CONCEPT 02 · 分贝 (dB)</div>
            <h3 className="font-serif text-xl font-bold text-[#1E2430] mb-2.5">振幅大小 = 声音响度</h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              振动幅度越大，声音越响。因为人耳能承受的能量跨度达万亿倍，声学使用对数单位<strong className="text-[#1E2430]">分贝（dB）</strong>：
              每增加 <span className="font-mono text-[#1E2430]">+10 dB</span>，声能就变为原来的 <strong className="text-[#1E2430]">10 倍</strong>，人耳主观听感约响亮 <strong className="text-[#1E2430]">2 倍</strong>。数字音频以满刻度 <span className="font-mono">0 dBFS</span> 为上限，负数越小代表越轻。
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-6">
            <div className="text-xs font-mono font-semibold text-[#2D7D6F] mb-2">CONCEPT 03 · 频谱与泛音</div>
            <h3 className="font-serif text-xl font-bold text-[#1E2430] mb-2.5">复合振动 = 音色与质感</h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              现实里几乎没有单一频率的“纯音”。知更鸟唱出一个音时，除了决定音高的<strong className="text-[#1E2430]">基频</strong>，还伴随 2 倍、3 倍、4 倍频的<strong className="text-[#1E2430]">泛音</strong>。
              把声音拆成各个频率的能量柱，就是<strong className="text-[#1E2430]">频谱</strong>——缺失高频泛音时，虽然仍能认出旋律，但歌声会变得闷暗、模糊。
            </p>
          </div>
        </div>

        {/* Interactive Lab 1: Wave & Spectrum Lab */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1E2430]">
                动手实验 1：声音的波、分贝与频谱实验室
              </h3>
              <p className="text-sm text-[#5A6270] mt-1">
                拖动频率与响度滑块，切换「纯音 / 复合泛音」，亲自听一听不同频段的声音并观察空气振动如何变化。
              </p>
            </div>
            <SoundCueBadge />
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Controls */}
            <div className="lg:col-span-5 space-y-5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${
                    isPlaying
                      ? 'bg-[#C94A4A] hover:bg-[#B23B3B] text-white'
                      : 'bg-[#1E2430] hover:bg-[#2F3748] text-white'
                  }`}
                >
                  {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                  {isPlaying ? '停止发声' : '点击发声试听'}
                </button>

                <div className="inline-flex rounded-xl bg-[#F3ECE1] p-1 border border-[#E5DAC8]">
                  <button
                    type="button"
                    onClick={() => setTimbre('sine')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      timbre === 'sine' ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270]'
                    }`}
                  >
                    纯音（单频）
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimbre('rich')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      timbre === 'rich' ? 'bg-white text-[#1E2430] shadow-2xs' : 'text-[#5A6270]'
                    }`}
                  >
                    复合音（含泛音）
                  </button>
                </div>
              </div>

              {/* Frequency Slider */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-semibold text-[#5A6270]">频率（音高）</span>
                  <span className="font-mono text-lg font-bold text-[#1E2430]">{formatFreq(freq)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  value={freqToSlider(freq)}
                  onChange={(e) => setFreq(sliderToFreq(Number(e.target.value)))}
                  className="w-full editorial-slider slider-amber"
                />
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {FREQ_PRESETS.map((p) => (
                    <button
                      key={p.hz}
                      type="button"
                      onClick={() => setFreq(p.hz)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                        Math.abs(freq - p.hz) < p.hz * 0.08
                          ? 'bg-[#C87D28] text-white border-[#C87D28]'
                          : 'bg-white text-[#5A6270] border-[#E5DAC8] hover:border-[#C87D28]'
                      }`}
                    >
                      {p.label} · {formatFreq(p.hz)}
                    </button>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-[#E5DAC8] text-xs leading-relaxed">
                  <span className="font-semibold" style={{ color: band.color }}>
                    {band.name}：
                  </span>
                  <span className="text-[#5A6270]">{band.hint}</span>
                </div>
              </div>

              {/* Loudness Slider */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-semibold text-[#5A6270]">响度（分贝刻度）</span>
                  <span className="font-mono text-base font-bold text-[#2B4C7E]">
                    {dbLevel} dB <span className="text-xs font-normal text-[#7F8694]">(主观约 {loudnessFactor.toFixed(1)}×)</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={-6}
                  step={1}
                  value={dbLevel}
                  onChange={(e) => setDbLevel(Number(e.target.value))}
                  className="w-full editorial-slider slider-indigo"
                />
                <div className="flex justify-between text-[11px] text-[#7F8694] mt-1.5 font-mono">
                  <span>-30 dB（极轻前奏级）</span>
                  <span>-18 dB</span>
                  <span>-6 dB（响亮副歌级）</span>
                </div>
              </div>
            </div>

            {/* Dual Visual Canvases */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl overflow-hidden border border-[#E5DAC8] bg-[#FAF7F2]">
                <canvas ref={waveCanvasRef} className="w-full h-[210px] block" />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#E5DAC8] bg-[#FAF7F2]">
                <canvas ref={specCanvasRef} className="w-full h-[145px] block" />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <EditorialCallout tone="indigo" title="这一章留给后面的关键伏笔：动态范围（Dynamic Range）">
              一首歌里“最响的副歌”和“最轻的前奏”之间的分贝差，就叫<strong>动态范围</strong>。
              原版《希望有羽毛和翅膀》拥有极具电影感的宽广动态（约 <strong>10.7 dB</strong> 常规波动、极端落差超 30 dB）；对健听者而言这很动人，但下一章你会看到，它对听障者的耳朵却意味着一道难以逾越的物理门槛。
            </EditorialCallout>
          </div>
        </div>
      </div>
    </section>
  );
};
