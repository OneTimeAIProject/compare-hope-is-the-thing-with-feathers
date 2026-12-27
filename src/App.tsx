import React from 'react';
import { TopNavBar } from './components/EditorialUI';
import { HeroSection } from './components/HeroSection';
import { ChapterAcoustics } from './components/ChapterAcoustics';
import { ChapterBiology } from './components/ChapterBiology';
import { ChapterAnatomy } from './components/ChapterAnatomy';
import { ChapterSlices } from './components/ChapterSlices';
import { ChapterFullLab } from './components/ChapterFullLab';
import { ChapterCustomLab } from './components/ChapterCustomLab';
import { ChapterTakeaways } from './components/ChapterTakeaways';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FAF7F2] paper-texture text-[#1E2430]">
      <TopNavBar />
      <main>
        <HeroSection />
        <ChapterAcoustics />
        <ChapterBiology />
        <ChapterAnatomy />
        <ChapterSlices />
        <ChapterFullLab />
        <ChapterCustomLab />
        <ChapterTakeaways />
      </main>
      <footer className="border-t border-[#E5DAC8] bg-[#F3ECE1]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 text-xs text-[#5A6270] leading-relaxed space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono font-semibold text-[#1E2430] tracking-wide">
              版权与免责声明 · Copyright &amp; Disclaimer
            </div>
            <a
              href="https://github.com/OneTimeAIProject/compare-hope-is-the-thing-with-feathers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#2B4C7E] hover:text-[#1E2430] hover:underline transition-colors"
            >
              <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 2.9-.39c.98 0 1.97.13 2.9.39 2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
              <span>GitHub: OneTimeAIProject/compare-hope-is-the-thing-with-feathers</span>
            </a>
          </div>
          <p>
            本网站所使用的音频、封面及相关音乐素材的版权均归原著作权人及所属版权方所有，不属于本网站所有。本站仅用于非商业性的声学科普、音频分析与无障碍聆听研究展示；如涉及版权异议，请联系我们及时移除。
          </p>
          <p className="text-[#7F8694]">
            本网站使用 <span className="font-mono font-medium text-[#5A6270]">Gemini 4 Neon</span> 生成，页面中的分析解读与交互演示仅供参考。
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
