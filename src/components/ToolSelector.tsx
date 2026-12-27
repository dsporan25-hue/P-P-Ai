import React from 'react';
import {
  Eraser,
  History,
  ImagePlus,
  Layers,
  Palette,
  Shirt,
  SlidersHorizontal,
} from 'lucide-react';
import { EDITING_MODES } from '../data/editingModes';
import type { Language } from '../i18n/copy';
import type { EditModeId } from '../shared/types';

interface ToolSelectorProps {
  activeMode: EditModeId;
  language: Language;
  heading: string;
  disabled?: boolean;
  onSelectMode: (mode: EditModeId) => void;
}

const MODE_ICONS: Record<EditModeId, React.ComponentType<{ className?: string }>> = {
  background: Layers,
  enhance: SlidersHorizontal,
  remove_object: Eraser,
  clothing: Shirt,
  style: Palette,
  restore: History,
  generate: ImagePlus,
};

export const ToolSelector: React.FC<ToolSelectorProps> = ({
  activeMode,
  language,
  heading,
  disabled,
  onSelectMode,
}) => {
  return (
    <section aria-labelledby="tools-heading">
      <h2 id="tools-heading" className="text-sm font-semibold text-[#111318] mb-3">
        {heading}
      </h2>
      <div
        role="tablist"
        aria-label={heading}
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2"
      >
        {EDITING_MODES.map((mode) => {
          const Icon = MODE_ICONS[mode.id];
          const isActive = activeMode === mode.id;
          const label = language === 'bn' ? mode.shortBn : mode.shortEn;
          const fullTitle = language === 'bn' ? mode.titleBn : mode.titleEn;

          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={fullTitle}
              disabled={disabled}
              onClick={() => onSelectMode(mode.id)}
              className={`group flex min-h-[46px] items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isActive
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]'
                  : 'border-[#E2E6EC] bg-[#FFFFFF] text-[#111318] hover:border-[#C5CDD9] hover:bg-[#F9FAFB]'
              } ${mode.id === 'generate' ? 'col-span-2 sm:col-span-3 lg:col-span-2' : ''}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-[#1D4ED8]' : 'text-[#6B7280] group-hover:text-[#111318]'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
