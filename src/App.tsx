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
          <div className="font-mono font-semibold text-[#1E2430] tracking-wide">
            版权与免责声明 · Copyright &amp; Disclaimer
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
