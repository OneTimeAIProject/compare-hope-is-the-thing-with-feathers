import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Ear, Volume2 } from 'lucide-react';
import { ChapterHeader, EditorialCallout, SoundCueBadge } from './EditorialUI';
import { ToneSynth } from '../audio/ToneSynth';
import { formatFreq } from '../data/analysis';

const COCHLEA_ZONES = [
  { id: 'z6', hz: 6000, posX: 11, label: '6 kHz', desc: '羽翼空气感 / 镲片闪光', lossDb: 52 },
  { id: 'z5', hz: 3000, posX: 25, label: '3 kHz', desc: '人声齿音 / 咬字清脆度', lossDb: 42 },
  { id: 'z4', hz: 1500, posX: 42, label: '1.5 kHz', desc: '人声核心 / 旋律明亮度', lossDb: 26 },
  { id: 'z3', hz: 600, posX: 59, label: '600 Hz', desc: '旋律中段 / 饱满人声', lossDb: 10 },
  { id: 'z2', hz: 280, posX: 76, label: '280 Hz', desc: '中低频基频 / 温暖骨架', lossDb: 4 },
  { id: 'z1', hz: 100, posX: 91, label: '100 Hz', desc: '低音鼓点 / 律动震动', lossDb: 2 },
];

export const ChapterBiology: React.FC = () => {
  // Lab 2A: Cochlea Explorer
  const [earMode, setEarMode] = useState<'normal' | 'hf_loss'>('hf_loss');
  const [activeZoneIdx, setActiveZoneIdx] = useState<number>(4); // 280 Hz default
  const synthRef = useRef<ToneSynth | null>(null);

  // Lab 2B: Loudness Recruitment Dynamic Window Simulator
  const [lossSeverity, setLossSeverity] = useState<number>(50); // Threshold rises to 50 dB HL
  const [playbackGain, setPlaybackGain] = useState<number>(10); // User phone volume boost (0..35)
  const [songVersion, setSongVersion] = useState<'orig' | 'lowf'>('orig');

  useEffect(() => {
    const s = new ToneSynth('cochlea-lab');
    synthRef.current = s;
    return () => s.stop();
  }, []);

  const triggerZone = (idx: number) => {
    setActiveZoneIdx(idx);
    const z = COCHLEA_ZONES[idx];
    const atten = earMode === 'hf_loss' ? -Math.min(34, z.lossDb * 0.72) : 0;
    synthRef.current?.pulse(z.hz, 720, atten);
  };

  // Recruitment math (calibrated to real measured song RMS levels!)
  // Map digital dBFS (-31..-9) + base playback level (72 dB SPL at 0 gain) + user volume knob
  const uclDb = Math.max(92, 102 - lossSeverity * 0.12); // UCL barely changes (~96 dB) even when threshold jumps!
  const thresholdDb = lossSeverity; // 5 dB (normal) to 68 dB (severe)
  const dynamicWindow = Math.max(15, uclDb - thresholdDb);

  // Real measured anchors from our two FLAC files:
  // Original: Outro/Intro quiet = -28 dBFS, Verse = -13 dBFS, Chorus = -9 dBFS
  // Low-Freq: Quiet Intro = -13.5 dBFS, Verse = -11.6 dBFS, Chorus = -11.7 dBFS, Tail = -16 dBFS
  const songLandmarks =
    songVersion === 'orig'
      ? [
          { name: '极轻前奏 / 尾声', dbfs: -25.5 },
          { name: '桥段 / 导歌落差', dbfs: -16.8 },
          { name: '主歌段落', dbfs: -13.0 },
          { name: '终极副歌高潮', dbfs: -9.1 },
        ]
      : [
          { name: '极轻前奏 / 尾声', dbfs: -13.6 },
          { name: '桥段 / 导歌落差', dbfs: -12.3 },
          { name: '主歌段落', dbfs: -11.6 },
          { name: '终极副歌高潮', dbfs: -11.7 },
        ];

  // Convert dBFS -> Ear SPL (nominal comfortable playback puts -12 dBFS at ~72 dB SPL + user gain)
  const toSpl = (dbfs: number) => Math.round(72 + (dbfs + 12) + playbackGain);
  const splValues = songLandmarks.map((l) => ({ ...l, spl: toSpl(l.dbfs) }));
  const minSpl = Math.min(...splValues.map((v) => v.spl));
  const maxSpl = Math.max(...splValues.map((v) => v.spl));

  const hasInaudible = minSpl < thresholdDb;
  const hasPainful = maxSpl > uclDb;

  const activeZone = COCHLEA_ZONES[activeZoneIdx];

  return (
    <section id="ch-biology" className="py-20 border-b border-[#E5DAC8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="02"
          kicker="Auditory Biology 101 · 零基础人耳生物学"
          title="耳朵里的“倒置钢琴”，以及听障者面临的双重困境"
          lead="很多人以为听力受损只是“世界整体变小声了，把音量调大就行”。但从内耳生物学来看，听障其实是两个叠加的物理难题：特定频段失灵，以及可听音量窗口的剧烈坍塌。"
        />

        {/* Biology Story Stepper: Outer -> Middle -> Inner Cochlea */}
        <div className="grid md:grid-cols-3 gap-5 mb-10">
          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-5">
            <div className="text-xs font-mono font-semibold text-[#7F8694] mb-1.5">STEP 1 · 收集与放大</div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">耳廓 → 鼓膜 → 听小骨</h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              空气声波撞击鼓膜，经由人体最小的三块骨头（听小骨）像杠杆一样放大压力，推动内耳里的液体产生波动。
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-5">
            <div className="text-xs font-mono font-semibold text-[#C87D28] mb-1.5">STEP 2 · 频率解码（核心）</div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">耳蜗是一架展开的钢琴</h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              蜗牛壳状的<strong className="text-[#1E2430]">耳蜗</strong>如果拉直，里面排列着约 1.5 万个<strong className="text-[#1E2430]">毛细胞</strong>。
              <strong className="text-[#2B4C7E]">靠近入口的蜗底</strong>窄而硬，负责听<strong className="text-[#2B4C7E]">高频</strong>；
              <strong className="text-[#A56218]">最深处的蜗顶</strong>宽而软，负责听<strong className="text-[#A56218]">低频</strong>。
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-5">
            <div className="text-xs font-mono font-semibold text-[#C94A4A] mb-1.5">STEP 3 · 困境的根源</div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">高频毛细胞最先磨损</h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              所有声波都要先经过蜗底入口，因此<strong className="text-[#1E2430]">高频区的毛细胞承受最多冲刷</strong>，受基因、噪声、衰老影响往往最先不可逆受损；而深处的低频区常常保存得相对完好——这就是珍贵的<strong className="text-[#A56218]">低频残余听力</strong>。
            </p>
          </div>
        </div>

        {/* Interactive Lab 2A: Unfolded Cochlea Explorer */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8 mb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1E2430]">
                动手实验 2A：展开你的耳蜗——为什么低频是听障者的桥梁？
              </h3>
              <p className="text-sm text-[#5A6270] mt-1">
                切换「健听耳蜗」与「典型高频听损耳蜗」，点击耳蜗不同位置试听对应频率，观察毛细胞状态差异。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SoundCueBadge text="点击下方琴键试听对比" />
              <div className="inline-flex rounded-xl bg-[#F3ECE1] p-1 border border-[#E5DAC8]">
                <button
                  type="button"
                  onClick={() => setEarMode('normal')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    earMode === 'normal' ? 'bg-[#2B4C7E] text-white' : 'text-[#5A6270]'
                  }`}
                >
                  健听耳蜗
                </button>
                <button
                  type="button"
                  onClick={() => setEarMode('hf_loss')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    earMode === 'hf_loss' ? 'bg-[#C87D28] text-white' : 'text-[#5A6270]'
                  }`}
                >
                  高频听损耳蜗
                </button>
              </div>
            </div>
          </div>

          {/* Custom Unfolded Cochlea Anatomical SVG */}
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4 sm:p-6 overflow-x-auto">
            <svg viewBox="0 0 880 215" className="w-full min-w-[620px] h-auto select-none">
              <defs>
                <linearGradient id="cochleaTube" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={earMode === 'hf_loss' ? '#F3D6D6' : '#DCE7F7'} />
                  <stop offset="45%" stopColor="#F5ECE0" />
                  <stop offset="100%" stopColor="#FDE7C2" />
                </linearGradient>
              </defs>

              {/* Entrance Label */}
              <text x="20" y="22" className="fill-[#7F8694] text-[11px]" fontFamily="Noto Sans SC">
                ◀ 声波入口（蜗底 · 窄硬 · 负责高频）
              </text>
              <text x="645" y="22" className="fill-[#A56218] text-[11px] font-semibold" fontFamily="Noto Sans SC">
                耳蜗深处（蜗顶 · 宽软 · 负责低频） ▶
              </text>

              {/* Unfolded tapered cochlea basilar membrane */}
              <path
                d="M 28 72 L 840 42 Q 862 108 840 174 L 28 144 Q 14 108 28 72 Z"
                fill="url(#cochleaTube)"
                stroke="#D4C5AE"
                strokeWidth="2"
              />

              {/* Center Basilar Membrane Ribbon */}
              <path
                d="M 32 108 L 836 108"
                stroke="#BFA98B"
                strokeWidth="2"
                strokeDasharray="4 4"
              />

              {/* Hair cells along the membrane */}
              {Array.from({ length: 42 }).map((_, i) => {
                const x = 48 + i * 19;
                const progress = i / 41; // 0 = high freq (base), 1 = low freq (apex)
                const isDamaged = earMode === 'hf_loss' && progress < 0.43;
                const isPartial = earMode === 'hf_loss' && progress >= 0.43 && progress < 0.56;
                const distToActive = Math.abs(progress * 100 - activeZone.posX);
                const isExcited = distToActive < 9 && !(earMode === 'hf_loss' && activeZone.lossDb > 30);

                const cellH = 14 + progress * 16;
                const topY = 108 - (isDamaged ? 5 : cellH);
                const tilt = isDamaged ? (i % 2 === 0 ? 7 : -6) : isExcited ? Math.sin(i * 1.3) * 4 : 0;
                const color = isDamaged
                  ? '#C94A4A'
                  : isPartial
                  ? '#D48A6A'
                  : isExcited
                  ? '#C87D28'
                  : '#2D7D6F';

                return (
                  <g key={i}>
                    <line
                      x1={x}
                      y1={108}
                      x2={x + tilt}
                      y2={topY}
                      stroke={color}
                      strokeWidth={isExcited ? 3.2 : 2}
                      strokeLinecap="round"
                      opacity={isDamaged ? 0.55 : 0.92}
                    />
                    {!isDamaged && (
                      <circle cx={x + tilt} cy={topY} r={isExcited ? 3 : 2} fill={color} />
                    )}
                  </g>
                );
              })}

              {/* Highlight halo on active zone */}
              <circle
                cx={28 + (activeZone.posX / 100) * 810}
                cy={108}
                r={26}
                fill={earMode === 'hf_loss' && activeZone.lossDb > 30 ? 'rgba(201,74,74,0.16)' : 'rgba(200,125,40,0.2)'}
                stroke={earMode === 'hf_loss' && activeZone.lossDb > 30 ? '#C94A4A' : '#C87D28'}
                strokeWidth="2"
                strokeDasharray="4 3"
              />

              {/* Damaged vs Preserved Zone Braces */}
              {earMode === 'hf_loss' && (
                <>
                  <rect x="35" y="182" width="350" height="22" rx="11" fill="#FCECEC" stroke="#EBBBBB" />
                  <text x="210" y="197" textAnchor="middle" className="fill-[#A52B2B] text-[11px] font-semibold">
                    高频区毛细胞受损 / 缺失（&gt; 1.5 kHz 极难感知）
                  </text>
                  <rect x="460" y="182" width="375" height="22" rx="11" fill="#FDF3E3" stroke="#E9C996" />
                  <text x="647" y="197" textAnchor="middle" className="fill-[#9A5B13] text-[11px] font-semibold">
                    低频与中低频残余听力保存较好（100 – 800 Hz 黄金通道）
                  </text>
                </>
              )}
              {earMode === 'normal' && (
                <>
                  <rect x="35" y="182" width="800" height="22" rx="11" fill="#E8F4F1" stroke="#B7DCD3" />
                  <text x="435" y="197" textAnchor="middle" className="fill-[#1D5248] text-[11px] font-semibold">
                    健听耳蜗：全频段毛细胞排列整齐，高音泛音与低音骨架都能清晰传入大脑
                  </text>
                </>
              )}
            </svg>

            {/* Clickable Cochlea Keys */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-5">
              {COCHLEA_ZONES.map((z, idx) => {
                const selected = idx === activeZoneIdx;
                const dimmed = earMode === 'hf_loss' && z.lossDb >= 25;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => triggerZone(idx)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? dimmed
                          ? 'bg-[#FCECEC] border-[#C94A4A] shadow-2xs'
                          : 'bg-[#FDF3E3] border-[#C87D28] shadow-2xs'
                        : 'bg-white border-[#E5DAC8] hover:border-[#C87D28]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-[#1E2430]">{z.label}</span>
                      <Volume2 className={`w-3.5 h-3.5 ${dimmed ? 'text-[#C94A4A]' : 'text-[#C87D28]'}`} />
                    </div>
                    <div className="text-[11px] text-[#5A6270] leading-snug">{z.desc}</div>
                    <div className="mt-1.5 text-[10px] font-mono">
                      {earMode === 'hf_loss' ? (
                        dimmed ? (
                          <span className="text-[#C94A4A] font-semibold">衰减约 -{z.lossDb} dB</span>
                        ) : (
                          <span className="text-[#2D7D6F] font-semibold">残余听力良好</span>
                        )
                      ) : (
                        <span className="text-[#2B4C7E]">正常灵敏 (0 dB)</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 text-xs text-[#5A6270] flex items-center gap-2">
              <Ear className="w-4 h-4 text-[#C87D28] shrink-0" />
              <span>
                当前试听 <strong className="font-mono text-[#1E2430]">{formatFreq(activeZone.hz)}</strong>（{activeZone.desc}）：
                {earMode === 'hf_loss' && activeZone.lossDb >= 25
                  ? `在高频听损模式下，此处声音大幅衰减（约 -${activeZone.lossDb} dB），就像隔着厚玻璃一样微弱甚至消失。`
                  : '此处毛细胞健康响应，能稳定把旋律和律动传递给大脑。'}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Lab 2B: Loudness Recruitment & Narrow Dynamic Window */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <span className="inline-block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C94A4A] mb-1.5">
              KEY AUDIOLOGY CONCEPT · 绝大多数人不知道的真正难点
            </span>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1E2430]">
              动手实验 2B：「响度重振」——为什么不能简单把手机音量调大？
            </h3>
            <p className="text-sm text-[#5A6270] mt-1.5 max-w-3xl leading-relaxed">
              外毛细胞受损不仅让人听不见轻音（<strong>听阈升高</strong>），还会破坏耳蜗天然的非线性放大机制，导致一旦声音跨过听阈，响度感会急剧飙升，而觉得刺耳难受的<strong>不舒适阈（UCL）却几乎没有升高</strong>。
              这就是听力学里著名的<strong className="text-[#1E2430]">响度重振（Loudness Recruitment）</strong>：可享受音乐的“舒适走廊”被狠狠压窄了。
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Controls */}
            <div className="lg:col-span-5 space-y-5">
              {/* Toggle song version */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                <div className="text-xs font-semibold text-[#5A6270] mb-2.5">1. 选择放入耳朵的歌曲版本</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSongVersion('orig')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      songVersion === 'orig'
                        ? 'bg-[#2B4C7E] text-white border-[#2B4C7E]'
                        : 'bg-white text-[#1E2430] border-[#E5DAC8]'
                    }`}
                  >
                    <div className="text-xs font-bold">正常原版</div>
                    <div className={`text-[11px] mt-0.5 ${songVersion === 'orig' ? 'text-white/80' : 'text-[#7F8694]'}`}>
                      大动态（实测落差 16+ dB）
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSongVersion('lowf')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      songVersion === 'lowf'
                        ? 'bg-[#C87D28] text-white border-[#C87D28]'
                        : 'bg-white text-[#1E2430] border-[#E5DAC8]'
                    }`}
                  >
                    <div className="text-xs font-bold">低频适配版</div>
                    <div className={`text-[11px] mt-0.5 ${songVersion === 'lowf' ? 'text-white/80' : 'text-[#7F8694]'}`}>
                      窄动态（实测稳定 1–2 dB）
                    </div>
                  </button>
                </div>
              </div>

              {/* Hearing loss severity */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-semibold text-[#5A6270]">2. 模拟听损程度（听阈抬高）</span>
                  <span className="font-mono text-sm font-bold text-[#1E2430]">
                    {lossSeverity} dB HL
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={68}
                  step={1}
                  value={lossSeverity}
                  onChange={(e) => setLossSeverity(Number(e.target.value))}
                  className="w-full editorial-slider slider-amber"
                />
                <div className="flex justify-between text-[11px] text-[#7F8694] mt-1.5">
                  <span>健听 (5 dB)</span>
                  <span>轻中度 (40 dB)</span>
                  <span>中重度 (68 dB)</span>
                </div>
                <div className="mt-2.5 text-xs text-[#5A6270]">
                  剩余舒适听觉窗口：<strong className="font-mono text-[#1E2430]">{Math.round(dynamicWindow)} dB</strong>
                  （正常人约 95 dB）
                </div>
              </div>

              {/* Volume knob */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-4">
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-semibold text-[#5A6270]">3. 尝试拧大播放器音量</span>
                  <span className="font-mono text-sm font-bold text-[#2B4C7E]">
                    {playbackGain >= 0 ? `+${playbackGain}` : playbackGain} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={-5}
                  max={34}
                  step={1}
                  value={playbackGain}
                  onChange={(e) => setPlaybackGain(Number(e.target.value))}
                  className="w-full editorial-slider slider-indigo"
                />
                <p className="text-[11px] text-[#7F8694] mt-2 leading-relaxed">
                  试试在「正常原版 + 50~65 dB 听损」下调大音量：当你终于把前奏拉进绿区时，看看高潮发生了什么！再切到「低频适配版」对比。
                </p>
              </div>
            </div>

            {/* Dynamic Corridor Meter Visualization */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DAC8] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="text-xs font-semibold text-[#1E2430]">
                    声压级走廊（dB SPL）与实测《希望有羽毛和翅膀》各段位置
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-[#7F8694]">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#DCD6CC]" /> 听不见
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#2D7D6F]">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#CBE6DF]" /> 黄金舒适窗
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#C94A4A]">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#F5CCCC]" /> 刺耳不舒适区
                    </span>
                  </div>
                </div>

                {/* Horizontal Scale Bar 30..115 dB SPL */}
                {(() => {
                  const minScale = 35;
                  const maxScale = 115;
                  const pct = (v: number) => Math.max(0, Math.min(100, ((v - minScale) / (maxScale - minScale)) * 100));
                  const threshPct = pct(thresholdDb);
                  const uclPct = pct(uclDb);
                  const spanLeft = pct(minSpl);
                  const spanRight = pct(maxSpl);

                  return (
                    <div className="space-y-4">
                      {/* 3-zone Hearing Corridor (top lane = zone labels, bottom lane = song span bar -> zero overlap) */}
                      <div className="relative h-24 rounded-xl overflow-hidden border border-[#D9CEBC]">
                        {/* Below threshold: silent/inaudible */}
                        <div
                          className="absolute inset-y-0 left-0 bg-[#E6E0D6] flex items-start justify-center pt-2.5 overflow-hidden"
                          style={{ width: `${threshPct}%` }}
                        >
                          {threshPct > 15 && (
                            <span className="text-[11px] font-medium text-[#7F8694] whitespace-nowrap">听不见（低于听阈）</span>
                          )}
                        </div>

                        {/* Comfortable Audible Window */}
                        <div
                          className="absolute inset-y-0 bg-[#DDF0EB] flex items-start justify-center pt-2.5 overflow-hidden"
                          style={{ left: `${threshPct}%`, width: `${Math.max(0, uclPct - threshPct)}%` }}
                        >
                          <span className="text-xs font-semibold text-[#1E5C51] whitespace-nowrap">
                            黄金舒适窗 ({Math.round(dynamicWindow)} dB)
                          </span>
                        </div>

                        {/* Above UCL: painful/clipping */}
                        <div
                          className="absolute inset-y-0 right-0 bg-[#F7D7D7] flex items-start justify-center pt-2.5 overflow-hidden"
                          style={{ left: `${uclPct}%` }}
                        >
                          {100 - uclPct > 13 && (
                            <span className="text-[11px] font-semibold text-[#A52B2B] whitespace-nowrap">刺耳/震痛</span>
                          )}
                        </div>

                        {/* Threshold vertical marker */}
                        <div
                          className="absolute inset-y-0 w-[2px] bg-[#5A6270]"
                          style={{ left: `${threshPct}%` }}
                        />
                        {/* UCL vertical marker */}
                        <div
                          className="absolute inset-y-0 w-[2px] bg-[#C94A4A]"
                          style={{ left: `${uclPct}%` }}
                        />

                        {/* Actual Song Dynamic Span Bar in dedicated lower lane */}
                        <div
                          className={`absolute bottom-3.5 h-5 rounded-full shadow-xs border-2 border-white transition-all duration-300 ${
                            songVersion === 'orig' ? 'bg-[#2B4C7E]/90' : 'bg-[#C87D28]/95'
                          }`}
                          style={{
                            left: `${spanLeft}%`,
                            width: `${Math.max(3, spanRight - spanLeft)}%`,
                          }}
                        />
                      </div>

                      {/* Scale labels */}
                      <div className="flex justify-between font-mono text-[10px] text-[#7F8694] px-0.5">
                        <span>40 dB</span>
                        <span>60 dB</span>
                        <span>80 dB</span>
                        <span>100 dB</span>
                        <span>115 dB SPL</span>
                      </div>

                      {/* Individual song landmarks */}
                      <div className="grid sm:grid-cols-2 gap-2.5 pt-2">
                        {splValues.map((item) => {
                          const status =
                            item.spl < thresholdDb
                              ? { tag: '低于听阈 · 丢失', cls: 'bg-[#ECE7DE] text-[#6B6F78]' }
                              : item.spl > uclDb
                              ? { tag: '超过上限 · 刺耳', cls: 'bg-[#FCECEC] text-[#B32D2D]' }
                              : { tag: '清晰舒适', cls: 'bg-[#E8F4F1] text-[#1D6B5E]' };

                          return (
                            <div
                              key={item.name}
                              className="flex items-center justify-between gap-2 bg-white rounded-xl border border-[#E5DAC8] px-3.5 py-2.5"
                            >
                              <div>
                                <div className="text-xs font-semibold text-[#1E2430]">{item.name}</div>
                                <div className="font-mono text-[11px] text-[#7F8694]">
                                  {item.spl} dB SPL ({item.dbfs} dBFS)
                                </div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${status.cls}`}>
                                {status.tag}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Diagnostic Verdict Banner */}
                      <div
                        className={`rounded-xl p-4 border flex items-start gap-3 ${
                          !hasInaudible && !hasPainful
                            ? 'bg-[#E8F4F1] border-[#B7DCD3] text-[#1D5248]'
                            : 'bg-[#FCECEC] border-[#EBBBBB] text-[#7A2727]'
                        }`}
                      >
                        {!hasInaudible && !hasPainful ? (
                          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#2D7D6F]" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#C94A4A]" />
                        )}
                        <div className="text-xs sm:text-sm leading-relaxed">
                          {!hasInaudible && !hasPainful ? (
                            <>
                              <strong>完美落入舒适窗！</strong>从极轻前奏到终极高潮，所有段落都稳稳落在听阈之上、刺耳上限之下，无需反复手调音量即可完整欣赏整首歌。
                            </>
                          ) : hasInaudible && hasPainful ? (
                            <>
                              <strong>陷入“两难困境”：</strong>歌曲动态跨度太大——前奏仍低于听阈听不见，高潮却已冲破不舒适上限开始刺耳！单纯调大或调小音量都无法同时救回两端。
                            </>
                          ) : hasInaudible ? (
                            <>
                              <strong>轻声段落丢失：</strong>前奏或尾声掉到了听阈之下（{minSpl} dB &lt; {thresholdDb} dB）。你可以试着拧大音量，但注意看高潮是否会撞上红线！
                            </>
                          ) : (
                            <>
                              <strong>高潮过载刺耳：</strong>副歌峰值（{maxSpl} dB）已突破不舒适上限（{Math.round(uclDb)} dB），容易引起听觉疲劳或助听器失真。
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <EditorialCallout tone="warm" title="懂了生物学，答案就呼之欲出了">
              要让听障人士真正享受《希望有羽毛和翅膀》，工程师必须同时解决两件事：
              <strong>① 把全曲的宽广动态“柔和地折叠”进听障者狭窄的黄金舒适窗（WDRC 宽动态范围压缩）</strong>；
              <strong>② 把核心旋律与情感能量优先聚焦在残余听力较好的中低频段（125–630 Hz），同时克制易轰耳的极低频和易失真的刺耳高频</strong>。
              下一章，我们直接拿出两首真实 FLAC 的实测数据，验证它究竟是怎么做到的！
            </EditorialCallout>
          </div>
        </div>
      </div>
    </section>
  );
};
