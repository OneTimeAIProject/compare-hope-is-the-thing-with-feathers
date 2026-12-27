import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audioCoordinator } from '../audio/AudioCoordinator';

export const CHAPTERS = [
  { id: 'hero', num: '序', label: '概览' },
  { id: 'ch-acoustics', num: '01', label: '声音密码' },
  { id: 'ch-biology', num: '02', label: '人耳与听损' },
  { id: 'ch-anatomy', num: '03', label: '实测解剖' },
  { id: 'ch-slices', num: '04', label: '切片对比' },
  { id: 'ch-full-lab', num: '05', label: '全曲实验室' },
  { id: 'ch-custom-lab', num: '06', label: '自传工坊' },
  { id: 'ch-takeaways', num: '07', label: '聆听笔记' },
];

export const TopNavBar: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState('hero');

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0);

      for (let i = CHAPTERS.length - 1; i >= 0; i--) {
        const el = document.getElementById(CHAPTERS[i].id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) {
            setActiveId(CHAPTERS[i].id);
            break;
          }
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-[#FAF7F2]/90 border-b border-[#E5DAC8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <a href="#hero" className="flex items-center gap-2 shrink-0 group whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2B4C7E] group-hover:scale-110 transition-transform" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#C87D28] -ml-1 ring-2 ring-[#FAF7F2] group-hover:scale-110 transition-transform" />
          </span>
          <span className="font-serif font-semibold text-sm sm:text-base tracking-tight text-[#1E2430]">
            希望有羽毛和翅膀<span className="hidden xl:inline"> · 声学解剖志</span>
          </span>
        </a>

        <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0">
          {CHAPTERS.map((ch) => {
            const isActive = activeId === ch.id;
            return (
              <a
                key={ch.id}
                href={`#${ch.id}`}
                className={`px-2 xl:px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#1E2430] text-[#FAF7F2]'
                    : 'text-[#5A6270] hover:text-[#1E2430] hover:bg-[#F3ECE1]'
                }`}
              >
                <span className="font-mono opacity-65 mr-1">{ch.num}</span>
                {ch.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
          <div className="hidden sm:flex items-center gap-2.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#F3ECE1]/80 border border-[#E5DAC8]">
            <span className="inline-flex items-center gap-1.5 text-[#2B4C7E]">
              <span className="w-2 h-2 rounded-full bg-[#2B4C7E]" />
              正常原版
            </span>
            <span className="text-[#C8B9A0]">/</span>
            <span className="inline-flex items-center gap-1.5 text-[#A56218]">
              <span className="w-2 h-2 rounded-full bg-[#C87D28]" />
              低频适配版
            </span>
          </div>
          <button
            type="button"
            onClick={() => audioCoordinator.stopAll()}
            title="停止页面所有正在播放的声音"
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full border border-[#E5DAC8] bg-white hover:bg-[#F3ECE1] text-[#5A6270] hover:text-[#1E2430] transition-colors cursor-pointer"
          >
            <VolumeX className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">静音停止</span>
          </button>
          <a
            href="https://github.com/OneTimeAIProject/compare-hope-is-the-thing-with-feathers"
            target="_blank"
            rel="noopener noreferrer"
            title="查看 GitHub 项目仓库"
            aria-label="GitHub 项目仓库"
            className="inline-flex items-center justify-center p-1.5 rounded-full border border-[#E5DAC8] bg-white hover:bg-[#F3ECE1] text-[#5A6270] hover:text-[#1E2430] transition-colors"
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 2.9-.39c.98 0 1.97.13 2.9.39 2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
            </svg>
          </a>
        </div>
      </div>

      {/* Scroll reading progress bar */}
      <div className="h-[2px] w-full bg-[#EAE0D0]">
        <div
          className="h-full bg-gradient-to-r from-[#2B4C7E] via-[#7A6454] to-[#C87D28] transition-[width] duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>
    </header>
  );
};

export const ChapterHeader: React.FC<{
  number: string;
  kicker: string;
  title: string;
  lead: string;
}> = ({ number, kicker, title, lead }) => (
  <div className="max-w-3xl mb-10">
    <div className="flex items-center gap-3 mb-3">
      <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-[#F3ECE1] border border-[#E5DAC8] font-mono text-xs font-semibold text-[#9A5B13]">
        CHAPTER {number}
      </span>
      <span className="text-xs uppercase tracking-widest text-[#7F8694] font-medium">
        {kicker}
      </span>
    </div>
    <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#1E2430] leading-tight mb-4">
      {title}
    </h2>
    <p className="text-base sm:text-lg text-[#5A6270] leading-relaxed">{lead}</p>
  </div>
);

export const EditorialCallout: React.FC<{
  tone?: 'warm' | 'indigo' | 'sage' | 'coral';
  title: string;
  children: React.ReactNode;
}> = ({ tone = 'warm', title, children }) => {
  const styles = {
    warm: 'bg-[#FDF3E3]/80 border-[#E9C996] text-[#5A3A12]',
    indigo: 'bg-[#ECF2FA]/85 border-[#C2D3EB] text-[#1E3659]',
    sage: 'bg-[#E8F4F1]/85 border-[#B7DCD3] text-[#1D5248]',
    coral: 'bg-[#FCECEC]/85 border-[#EBBBBB] text-[#7A2727]',
  }[tone];

  return (
    <div className={`rounded-2xl border p-5 sm:p-6 ${styles}`}>
      <div className="font-serif font-semibold text-base mb-1.5">{title}</div>
      <div className="text-sm leading-relaxed opacity-90">{children}</div>
    </div>
  );
};

export const SoundCueBadge: React.FC<{ text?: string }> = ({ text = '可发声交互实验 · 建议佩戴耳机或调至舒适音量' }) => (
  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF3E3] border border-[#EAD0A6] text-[#9A5B13] text-xs font-medium">
    <Volume2 className="w-3.5 h-3.5" />
    {text}
  </span>
);
