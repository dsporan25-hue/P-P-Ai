import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { EDITING_MODES, SAMPLE_IMAGES } from '../data/editingModes';
import type { CopyBundle, Language } from '../i18n/copy';
import type { EditModeId } from '../shared/types';

interface CapabilitiesSectionProps {
  copy: CopyBundle;
  language: Language;
  onLaunchMode: (mode: EditModeId) => void;
}

const FEATURED_CARDS: Array<{
  modeId: EditModeId;
  imageUrl: string;
  altBn: string;
  altEn: string;
}> = [
  {
    modeId: 'clothing',
    imageUrl: SAMPLE_IMAGES.portrait,
    altBn: 'স্টুডিও পোর্ট্রেট নমুনা ছবি',
    altEn: 'Studio portrait sample photo',
  },
  {
    modeId: 'remove_object',
    imageUrl: SAMPLE_IMAGES.courtyard,
    altBn: 'পাথরের রেলিংয়ে কফি কাপ নমুনা ছবি',
    altEn: 'Courtyard ledge with coffee cup sample photo',
  },
  {
    modeId: 'restore',
    imageUrl: SAMPLE_IMAGES.vintage,
    altBn: 'পুরোনো সাদা-কালো ছবির নমুনা',
    altEn: 'Vintage faded family photograph sample',
  },
];

export const CapabilitiesSection: React.FC<CapabilitiesSectionProps> = ({
  copy,
  language,
  onLaunchMode,
}) => {
  return (
    <section
      id="features"
      aria-labelledby="capabilities-heading"
      className="mt-14 border-t border-[#E2E6EC] pt-12"
    >
      <div className="max-w-2xl">
        <h2
          id="capabilities-heading"
          className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318]"
          style={{ textWrap: 'balance' }}
        >
          {copy.capabilitiesHeading}
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#4B5563] leading-relaxed">
          {copy.capabilitiesSub}
        </p>
      </div>

      {/* Visual sample gallery strip */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
        {FEATURED_CARDS.map((card) => {
          const mode = EDITING_MODES.find((m) => m.id === card.modeId);
          if (!mode) return null;
          return (
            <button
              key={card.modeId}
              type="button"
              onClick={() => onLaunchMode(card.modeId)}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] text-left hover:border-[#9CA3AF] transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#ECEFF3]">
                <img
                  src={card.imageUrl}
                  alt={language === 'bn' ? card.altBn : card.altEn}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-base font-semibold text-[#111318]">
                    {language === 'bn' ? mode.titleBn : mode.titleEn}
                  </h3>
                  <p className="mt-1 text-sm text-[#4B5563] leading-relaxed">
                    {language === 'bn' ? mode.descriptionBn : mode.descriptionEn}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                  <span>{language === 'bn' ? 'টুল খুলুন' : 'Open tool'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Clean hairline directory of all 7 real capabilities */}
      <div className="mt-10 divide-y divide-[#E2E6EC] border-t border-b border-[#E2E6EC]">
        {EDITING_MODES.map((mode, idx) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => onLaunchMode(mode.id)}
            className="flex w-full min-h-[56px] items-center justify-between gap-4 py-3.5 px-1 text-left hover:bg-[#FFFFFF] transition-colors cursor-pointer"
          >
            <div className="flex items-baseline gap-4 min-w-0">
              <span className="font-mono text-xs text-[#6B7280] tabular-nums shrink-0">
                0{idx + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-[#111318] truncate">
                  {language === 'bn' ? mode.titleBn : mode.titleEn}
                </h3>
                <p className="text-xs sm:text-sm text-[#6B7280] line-clamp-1">
                  {language === 'bn' ? mode.descriptionBn : mode.descriptionEn}
                </p>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-[#6B7280] shrink-0" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
};
