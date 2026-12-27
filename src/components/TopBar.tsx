import React from 'react';
import { Upload } from 'lucide-react';
import type { CopyBundle } from '../i18n/copy';

interface TopBarProps {
  copy: CopyBundle;
  onSelectStudio: () => void;
  onSelectCreate: () => void;
  onJumpFeatures: () => void;
  onTriggerUpload: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  copy,
  onSelectStudio,
  onSelectCreate,
  onJumpFeatures,
  onTriggerUpload,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6EC] bg-[#FFFFFF]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onSelectStudio();
          }}
          className="font-display text-lg font-bold tracking-tight text-[#111318] whitespace-nowrap shrink-0"
        >
          {copy.brand}
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B5563]"
        >
          <button
            type="button"
            onClick={onSelectStudio}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#111318] hover:underline underline-offset-4 transition-colors cursor-pointer"
          >
            {copy.navStudio}
          </button>
          <button
            type="button"
            onClick={onSelectCreate}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#111318] hover:underline underline-offset-4 transition-colors cursor-pointer"
          >
            {copy.navCreate}
          </button>
          <button
            type="button"
            onClick={onJumpFeatures}
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#111318] hover:underline underline-offset-4 transition-colors cursor-pointer"
          >
            {copy.navCapabilities}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.navUploadCta}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
