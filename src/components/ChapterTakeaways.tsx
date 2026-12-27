import React from 'react';
import { BookOpenCheck, Check, Headphones } from 'lucide-react';
import { analysisData } from '../data/analysis';
import { ChapterHeader } from './EditorialUI';

export const ChapterTakeaways: React.FC = () => {
  const summaryRows = [
    {
      barrier: '听阈抬高：轻柔前奏与尾声直接跌入“无声区”',
      strategy: '宽动态范围压缩（WDRC）弱音抬升',
      measured: '前奏抬升最高 +16.6 dB、尾声托举 +24.5 dB；全曲动态从 10.70 dB 收拢至 1.00 dB',
      benefit: '无需反复手调音量，歌曲的第一个音符到最后一丝余韵都清晰可闻',
    },
    {
      barrier: '响度重振（UCL 上限不升）：副歌高潮极易刺耳或触发助听器削波',
      strategy: '高潮温柔限幅 + 峰值因子降低 + 0 dBFS 硬顶保护',
      measured: '副歌主动压低 -1.5 ~ -2.7 dB；峰值因子 12.23 → 10.75 dB；True Peak +1.55 → 0.00 dBFS',
      benefit: '高潮澎湃却不震耳、久听不易听觉疲劳，通过助听器播放也干净不破音',
    },
    {
      barrier: '高频毛细胞受损：2 kHz 以上泛音与清脆细节严重衰减',
      strategy: '随段落自适应的中低频聚光灯（聚焦残余听力黄金区）',
      measured: '125–630 Hz（315 Hz 峰值 +1.95 dB 均值、前奏 +7.9 dB）相对突出；50–80 Hz 极低频与 4–6.3 kHz 温和收敛',
      benefit: '既避免浑浊低音轰头，又让听障者凭残余低频清晰抓牢主旋律与人声体温',
    },
    {
      barrier: '过度重处理容易破坏和声、走音发虚，失去原曲艺术美感',
      strategy: '线性相位多段处理（512 点半窗对齐）+ 立体声声场保留',
      measured: '全频相位差 0.0° ± 0.6°；副歌波形相干度 0.992；立体声宽广度 0.570 → 0.590',
      benefit: '在保持与原版完全一致的调性、音色美感与空间层次下完成无障碍适配',
    },
  ];

  return (
    <section id="ch-takeaways" className="py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ChapterHeader
          number="07"
          kicker="Synthesis & Listening Notes · 总结与聆听笔记"
          title="为什么健听人听起来觉得“更平、前奏更响、更暖”，反而说明它做对了？"
          lead="很多第一次对比两首歌的健听听众，会产生三种非常真实的直觉感受——现在你已经拥有了声学与听觉生物学的双重视角，再回头看这三种感受，每一项都恰好是精心的工程解答。"
        />

        {/* Three Listening Reactions Explained */}
        <div className="grid md:grid-cols-3 gap-5 mb-10">
          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#C87D28] mb-2">
              <Headphones className="w-3.5 h-3.5" /> 听感 01
            </div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">
              “一进来前奏突然变响了好多！”
            </h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              这不是调音失手，而是把原本沉在 <span className="font-mono">-25 ~ -31 dBFS</span> 的轻音精准托举了 <strong className="font-mono text-[#1E2430]">+10 ~ +16 dB</strong>。
              对健听人来说前奏失去了极弱到极强的反差，但对听阈抬高的听障者来说，这决定了他们能不能听见整首歌的开场。
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#2B4C7E] mb-2">
              <Headphones className="w-3.5 h-3.5" /> 听感 02
            </div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">
              “高潮好像没有原版那么炸裂？”
            </h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              健听耳朵拥有近 100 dB 的宽广动态容忍度，能享受副歌骤然爆发的冲击；但响度重振让听障者的安全走廊缩窄到仅剩几十分贝。
              把副歌轻压 <span className="font-mono">-1.5 ~ -2.7 dB</span> 并收紧瞬态峰值，才能让高潮既饱满又不会刺痛耳朵。
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DAC8] p-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#2D7D6F] mb-2">
              <Headphones className="w-3.5 h-3.5" /> 听感 03
            </div>
            <h3 className="font-serif text-lg font-bold text-[#1E2430] mb-2">
              “中低音厚实暖和，却不闷糊”
            </h3>
            <p className="text-sm text-[#5A6270] leading-relaxed">
              这正是线性相位分频的功力：重点托起 <span className="font-mono">125–630 Hz</span> 的旋律骨架与人声胸腔共鸣，同时克制 <span className="font-mono">50–80 Hz</span> 易发闷的极低频轰鸣，且没有粗暴砍断高频泛音，因此声音既有“可抓握的厚度”，又保留了羽毛般的轻盈。
            </p>
          </div>
        </div>

        {/* 4-Pillar Scientific Summary Table */}
        <div className="bg-white rounded-3xl border border-[#E5DAC8] shadow-sm overflow-hidden mb-10">
          <div className="px-6 py-5 border-b border-[#E5DAC8] bg-[#FAF7F2] flex items-center gap-2.5">
            <BookOpenCheck className="w-5 h-5 text-[#C87D28]" />
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1E2430]">
              全篇核心知识速查表：从人耳机制到本曲实测证据
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5DAC8] text-[11px] font-mono uppercase tracking-wider text-[#7F8694] bg-[#FAF7F2]/50">
                  <th className="py-3.5 px-5 font-semibold">听障生理难题</th>
                  <th className="py-3.5 px-5 font-semibold">声学工程策略</th>
                  <th className="py-3.5 px-5 font-semibold">本曲 FLAC 实测数据</th>
                  <th className="py-3.5 px-5 font-semibold">最终聆听收益</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE0D0] text-sm">
                {summaryRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#FAF7F2]/60 transition-colors">
                    <td className="py-4 px-5 font-medium text-[#1E2430] align-top w-[24%]">{row.barrier}</td>
                    <td className="py-4 px-5 text-[#9A5B13] font-semibold align-top w-[22%]">{row.strategy}</td>
                    <td className="py-4 px-5 text-xs font-mono text-[#2B4C7E] leading-relaxed align-top w-[29%]">
                      {row.measured}
                    </td>
                    <td className="py-4 px-5 text-[#5A6270] align-top w-[25%]">
                      <span className="inline-flex items-start gap-1.5">
                        <Check className="w-4 h-4 text-[#2D7D6F] shrink-0 mt-0.5" />
                        <span>{row.benefit}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Technical Methodology Note */}
        <aside className="rounded-2xl bg-[#F3ECE1]/70 border border-[#E5DAC8] p-5 sm:p-6 text-xs text-[#5A6270] leading-relaxed">
          <div className="font-mono font-semibold text-[#1E2430] mb-1.5">
            测量方法与技术注记 · Methodology
          </div>
          <p>
            本页面全部数据均由 Python + NumPy + FFmpeg 对工作区内的两首无损音频（原版 <span className="font-mono">{analysisData.meta.origFormat}</span> 与低频适配版 <span className="font-mono">{analysisData.meta.lowfFormat}</span>）统一解码至 44.1 kHz 立体声浮点 PCM 并精确对齐 <span className="font-mono">{analysisData.meta.alignmentLagSamples}</span> 采样点（<span className="font-mono">{analysisData.meta.alignmentLagMs} ms</span>）后直接计算得出。
            交互式「听障模拟滤镜」通过 Web Audio API 双阶联低通 + 高架衰减 + 实时 RMS 向下扩展门控近似演示高频感音神经性听损与响度重振的听觉体验，仅供声学科普与辅助理解，不能替代专业临床纯音测听或助听器验配。
          </p>
        </aside>
      </div>
    </section>
  );
};
