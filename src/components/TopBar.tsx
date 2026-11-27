import React from 'react';
import { StudioStage } from '../types/ml';

interface TopBarProps {
  activeStage: StudioStage;
  onSelectStage: (stage: StudioStage) => void;
  onOpenKits: () => void;
  onNewProject: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeStage,
  onSelectStage,
  onOpenKits,
  onNewProject,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#27272F] bg-[#09090B]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectStage('train');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EF4444]"
        >
          CrimsonLab
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Primary studio stages" className="hidden md:flex items-center gap-7">
          <button
            type="button"
            onClick={() => onSelectStage('train')}
            className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EF4444] ${
              activeStage === 'train'
                ? 'border-[#DC2626] text-[#F4F4F5]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Train
          </button>
          <button
            type="button"
            onClick={() => onSelectStage('learn')}
            className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EF4444] ${
              activeStage === 'learn'
                ? 'border-[#DC2626] text-[#F4F4F5]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Learn &amp; Test
          </button>
          <button
            type="button"
            onClick={() => onSelectStage('make')}
            className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EF4444] ${
              activeStage === 'make'
                ? 'border-[#DC2626] text-[#F4F4F5]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Make
          </button>
          <button
            type="button"
            onClick={onOpenKits}
            className="py-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5] whitespace-nowrap shrink-0 border-b-2 border-transparent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EF4444]"
          >
            Starter Kits
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewProject}
            className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
          >
            New Project
          </button>
        </div>
      </div>

      {/* Compact mobile stage row */}
      <div className="flex md:hidden items-center justify-around border-t border-[#27272F] px-3 py-1.5 text-xs">
        <button
          type="button"
          onClick={() => onSelectStage('train')}
          className={`px-3 py-1.5 font-medium whitespace-nowrap ${
            activeStage === 'train' ? 'text-[#EF4444]' : 'text-[#A1A1AA]'
          }`}
        >
          Train
        </button>
        <button
          type="button"
          onClick={() => onSelectStage('learn')}
          className={`px-3 py-1.5 font-medium whitespace-nowrap ${
            activeStage === 'learn' ? 'text-[#EF4444]' : 'text-[#A1A1AA]'
          }`}
        >
          Learn &amp; Test
        </button>
        <button
          type="button"
          onClick={() => onSelectStage('make')}
          className={`px-3 py-1.5 font-medium whitespace-nowrap ${
            activeStage === 'make' ? 'text-[#EF4444]' : 'text-[#A1A1AA]'
          }`}
        >
          Make
        </button>
        <button
          type="button"
          onClick={onOpenKits}
          className="px-3 py-1.5 font-medium text-[#A1A1AA] whitespace-nowrap"
        >
          Kits
        </button>
      </div>
    </header>
  );
};
