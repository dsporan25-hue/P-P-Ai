import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, WifiOff } from 'lucide-react';
import { CapabilitiesSection } from './components/CapabilitiesSection';
import { FullscreenViewer } from './components/FullscreenViewer';
import { ImageUploader } from './components/ImageUploader';
import { PreviewCanvas } from './components/PreviewCanvas';
import { ToolSelector } from './components/ToolSelector';
import { TopBar } from './components/TopBar';
import { getEditingMode } from './data/editingModes';
import { COPY, type Language } from './i18n/copy';
import {
  ALLOWED_ASPECT_RATIOS,
  MAX_PROMPT_LENGTH,
  type AIImageResult,
  type APIErrorPayload,
  type AspectRatioOption,
  type EditModeId,
  type ProviderCapabilities,
  type QualityTier,
} from './shared/types';
import {
  downloadImageFromDataUrl,
  saveToPhoneGallery,
  shareEditedImage,
} from './utils/imageActions';
import {
  compressImageBlob,
  dataUrlToCompressedPayload,
  sampleUrlToCompressedPayload,
  type CompressedImagePayload,
} from './utils/imageCompression';
import { buildOutputFilename } from './utils/imageMath';

interface UIError {
  messageBn: string;
  messageEn: string;
  retryable: boolean;
}

export default function App() {
  const [language, setLanguage] = useState<Language>('bn');
  const [activeModeId, setActiveModeId] = useState<EditModeId>('background');
  const [quality, setQuality] = useState<QualityTier>('normal');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('1:1');
  const [prompt, setPrompt] = useState('');

  const [sourceImage, setSourceImage] = useState<CompressedImagePayload | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingPhase, setProcessingPhase] = useState<'uploading' | 'ai'>('uploading');
  const [elapsedMs, setElapsedMs] = useState(0);

  const [result, setResult] = useState<AIImageResult | null>(null);
  const [resultDimensions, setResultDimensions] = useState<{ width: number; height: number } | null>(
    null
  );
  const [error, setError] = useState<UIError | null>(null);
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const [capabilities, setCapabilities] = useState<ProviderCapabilities | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const studioRef = useRef<HTMLElement | null>(null);
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const copy = COPY[language];
  const activeMode = useMemo(() => getEditingMode(activeModeId), [activeModeId]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProviderCapabilities | null) => {
        if (active && data) {
          setCapabilities(data);
        }
      })
      .catch(() => {
        // Non-fatal: server will still report exact error when editing is triggered.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isProcessing) {
      setElapsedMs(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - started);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isProcessing]);

  const scrollToStudio = () => {
    studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectMode = (mode: EditModeId) => {
    setActiveModeId(mode);
    setError(null);
    setActionNotice(null);
    // Keep any uploaded source image if switching among edit tools; hide it only when generating fresh.
    if (result) {
      setResult(null);
      setResultDimensions(null);
    }
  };

  const handleTriggerUpload = () => {
    if (!activeMode.requiresImage) {
      setActiveModeId('background');
    }
    scrollToStudio();
    window.setTimeout(() => fileInputRef.current?.click(), 80);
  };

  const handleFileSelected = async (file: File) => {
    setError(null);
    setActionNotice(null);
    setResult(null);
    setResultDimensions(null);
    setIsCompressing(true);

    try {
      const payload = await compressImageBlob(file, file.name, quality);
      setSourceImage(payload);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const [bn, en] = raw.includes('|')
        ? raw.split('|')
        : ['ছবিটি পড়া বা অপ্টিমাইজ করা যায়নি। অন্য ছবি নির্বাচন করুন।', raw || 'Could not read or compress the selected image.'];
      setError({ messageBn: bn, messageEn: en, retryable: false });
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSelectSample = async (url: string, label: string) => {
    setError(null);
    setActionNotice(null);
    setResult(null);
    setResultDimensions(null);
    setIsCompressing(true);

    try {
      const payload = await sampleUrlToCompressedPayload(url, label, quality);
      setSourceImage(payload);
    } catch {
      setError({
        messageBn: 'নমুনা ছবিটি লোড করা যায়নি।',
        messageEn: 'Could not load the sample image.',
        retryable: true,
      });
    } finally {
      setIsCompressing(false);
    }
  };

  const handleClearImage = () => {
    setSourceImage(null);
    setResult(null);
    setResultDimensions(null);
    setError(null);
    setActionNotice(null);
  };

  const handleCancelProcessing = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsProcessing(false);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setActionNotice(null);

    if (!isOnline) {
      setError({
        messageBn: COPY.bn.offlineNotice,
        messageEn: COPY.en.offlineNotice,
        retryable: true,
      });
      return;
    }

    if (activeMode.requiresImage && !sourceImage) {
      setError({
        messageBn: COPY.bn.validationNoPhoto,
        messageEn: COPY.en.validationNoPhoto,
        retryable: false,
      });
      return;
    }

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setError({
        messageBn: COPY.bn.validationNoPrompt,
        messageEn: COPY.en.validationNoPrompt,
        retryable: false,
      });
      promptInputRef.current?.focus();
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsProcessing(true);
    setProcessingPhase('uploading');
    setResult(null);
    setResultDimensions(null);

    const phaseTimer = window.setTimeout(() => {
      setProcessingPhase('ai');
    }, 650);

    try {
      const endpoint = activeMode.id === 'generate' ? '/api/ai/generate' : '/api/ai/edit';
      const payload =
        activeMode.id === 'generate'
          ? {
              prompt: trimmedPrompt,
              quality,
              aspectRatio,
            }
          : {
              mode: activeMode.id,
              prompt: trimmedPrompt,
              quality,
              imageDataBase64: sourceImage!.base64,
              mimeType: sourceImage!.mimeType,
            };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const apiError = (body as APIErrorPayload | null)?.error;
        setError({
          messageBn: apiError?.messageBn || 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।',
          messageEn: apiError?.message || `Request failed with status ${response.status}.`,
          retryable: apiError?.retryable ?? response.status >= 500,
        });
        return;
      }

      setResult(body as AIImageResult);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError({
        messageBn: 'নেটওয়ার্ক সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।',
        messageEn: 'Network error occurred while contacting the editing server. Please try again.',
        retryable: true,
      });
    } finally {
      window.clearTimeout(phaseTimer);
      abortRef.current = null;
      setIsProcessing(false);
    }
  };

  const currentFilename = result
    ? buildOutputFilename(activeModeId, result.qualityApplied, result.mimeType)
    : 'service-assistant-image.png';

  const handleDownload = async () => {
    if (!result) return;
    const outcome = await downloadImageFromDataUrl(result.imageDataUrl, currentFilename);
    setActionNotice({
      ok: outcome.ok,
      text: language === 'bn' ? outcome.messageBn : outcome.messageEn,
    });
  };

  const handleSaveGallery = async () => {
    if (!result) return;
    const outcome = await saveToPhoneGallery(result.imageDataUrl, currentFilename, result.mimeType);
    setActionNotice({
      ok: outcome.ok,
      text: language === 'bn' ? outcome.messageBn : outcome.messageEn,
    });
  };

  const handleShare = async () => {
    if (!result) return;
    const outcome = await shareEditedImage(
      result.imageDataUrl,
      currentFilename,
      result.mimeType,
      prompt.trim().slice(0, 120)
    );
    setActionNotice({
      ok: outcome.ok,
      text: language === 'bn' ? outcome.messageBn : outcome.messageEn,
    });
  };

  /**
   * Loads the newly edited/generated image back into the workspace so the user
   * can apply another instruction iteratively.
   */
  const handleEditAgain = async () => {
    if (!result) return;
    setActionNotice(null);
    setError(null);
    setIsCompressing(true);

    try {
      const nextPayload = await dataUrlToCompressedPayload(
        result.imageDataUrl,
        `edited-${activeModeId}.${result.mimeType === 'image/jpeg' ? 'jpg' : 'png'}`,
        quality
      );
      setSourceImage(nextPayload);
      setResult(null);
      setResultDimensions(null);
      setPrompt('');
      if (activeModeId === 'generate') {
        setActiveModeId('enhance');
      }
      window.setTimeout(() => promptInputRef.current?.focus(), 80);
    } catch {
      setError({
        messageBn: 'পুনরায় এডিট করার জন্য ছবিটি প্রস্তুত করা যায়নি।',
        messageEn: 'Could not reload the edited image for another pass.',
        retryable: false,
      });
    } finally {
      setIsCompressing(false);
    }
  };

  const handleStartNew = () => {
    setResult(null);
    setResultDimensions(null);
    setError(null);
    setActionNotice(null);
    setPrompt('');
    setSourceImage(null);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#F5F6F8] text-[#111318]">
      <TopBar
        copy={copy}
        onSelectStudio={() => {
          if (activeModeId === 'generate') handleSelectMode('background');
          scrollToStudio();
        }}
        onSelectCreate={() => {
          handleSelectMode('generate');
          scrollToStudio();
        }}
        onJumpFeatures={() => {
          document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onTriggerUpload={handleTriggerUpload}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Compact workspace intro + inline language switch */}
        <section
          ref={studioRef}
          id="studio"
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[#E2E6EC]"
        >
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-[#6B7280]">{copy.heroEyebrow}</p>
            <h1
              className={`mt-1 font-display text-2xl sm:text-4xl font-bold text-[#111318] leading-[1.22] ${
                language === 'en' ? 'tracking-tight' : 'tracking-normal'
              }`}
              style={{ textWrap: 'balance' }}
            >
              {copy.heroTitle}
            </h1>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#4B5563] leading-relaxed" style={{ textWrap: 'pretty' }}>
              {copy.heroLead}
            </p>
          </div>

          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex w-fit items-center rounded-lg border border-[#E2E6EC] bg-[#FFFFFF] p-1 shrink-0"
          >
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              aria-pressed={language === 'bn'}
              className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                language === 'bn'
                  ? 'bg-[#111318] text-white'
                  : 'text-[#4B5563] hover:text-[#111318]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-[#111318] text-white'
                  : 'text-[#4B5563] hover:text-[#111318]'
              }`}
            >
              EN
            </button>
          </div>
        </section>

        {/* Honest runtime connectivity / configuration notices */}
        {!isOnline ? (
          <div
            role="status"
            className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.offlineNotice}</span>
          </div>
        ) : null}

        {capabilities && !capabilities.configured ? (
          <div
            role="status"
            className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.keyMissingNotice}</span>
          </div>
        ) : null}

        {/* Core 2-column Studio Workspace (expansive desktop + thumb-friendly mobile) */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Controls Rail */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 xl:col-span-4 flex flex-col gap-5 rounded-2xl border border-[#E2E6EC] bg-[#FFFFFF] p-4 sm:p-5"
          >
            <ToolSelector
              activeMode={activeModeId}
              language={language}
              heading={copy.toolsHeading}
              disabled={isProcessing}
              onSelectMode={handleSelectMode}
            />

            <div className="border-t border-[#ECEFF3] pt-4">
              {activeMode.requiresImage ? (
                <ImageUploader
                  copy={copy}
                  language={language}
                  activeMode={activeMode}
                  image={sourceImage}
                  isCompressing={isCompressing}
                  disabled={isProcessing}
                  fileInputRef={fileInputRef}
                  onFileSelected={handleFileSelected}
                  onSelectSample={handleSelectSample}
                  onClearImage={handleClearImage}
                />
              ) : (
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-[#111318]">{copy.aspectRatioLabel}</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ALLOWED_ASPECT_RATIOS.map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        disabled={isProcessing}
                        aria-pressed={aspectRatio === ratio}
                        onClick={() => setAspectRatio(ratio)}
                        className={`min-h-[40px] rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                          aspectRatio === ratio
                            ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]'
                            : 'border-[#E2E6EC] bg-[#F9FAFB] text-[#374151] hover:border-[#9CA3AF]'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Instructions */}
            <div className="border-t border-[#ECEFF3] pt-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="ai-instruction-input"
                  className="text-sm font-semibold text-[#111318]"
                >
                  {copy.instructionLabel}
                </label>
                <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                  {prompt.length}/{MAX_PROMPT_LENGTH}
                </span>
              </div>
              <textarea
                ref={promptInputRef}
                id="ai-instruction-input"
                rows={4}
                maxLength={MAX_PROMPT_LENGTH}
                disabled={isProcessing}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={language === 'bn' ? activeMode.placeholderBn : activeMode.placeholderEn}
                className="w-full resize-none rounded-xl border border-[#D1D5DB] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:outline-none disabled:bg-[#F9FAFB]"
              />
              <div className="flex flex-wrap gap-1.5">
                {activeMode.presets.map((preset) => {
                  const label = language === 'bn' ? preset.labelBn : preset.labelEn;
                  const value = language === 'bn' ? preset.promptBn : preset.promptEn;
                  return (
                    <button
                      key={preset.labelEn}
                      type="button"
                      disabled={isProcessing}
                      onClick={() => {
                        setPrompt(value);
                        setError(null);
                      }}
                      className="min-h-[34px] rounded-md border border-[#E2E6EC] bg-[#F5F6F8] px-2.5 py-1 text-xs font-medium text-[#374151] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quality Selector */}
            <div className="border-t border-[#ECEFF3] pt-4 space-y-2.5">
              <p className="text-sm font-semibold text-[#111318]">{copy.qualityLabel}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  aria-pressed={quality === 'normal'}
                  onClick={() => setQuality('normal')}
                  className={`flex min-h-[56px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    quality === 'normal'
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#E2E6EC] bg-[#FFFFFF] text-[#111318] hover:border-[#9CA3AF]'
                  }`}
                >
                  <span className="text-sm font-semibold leading-tight">
                    {copy.normalQualityTitle}
                  </span>
                  <span className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                    {copy.normalQualityDesc}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  aria-pressed={quality === 'hd'}
                  onClick={() => setQuality('hd')}
                  className={`flex min-h-[56px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    quality === 'hd'
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#E2E6EC] bg-[#FFFFFF] text-[#111318] hover:border-[#9CA3AF]'
                  }`}
                >
                  <span className="text-sm font-semibold leading-tight">
                    {copy.hdQualityTitle}
                  </span>
                  <span className="mt-0.5 text-[11px] text-[#6B7280] leading-tight">
                    {copy.hdQualityDesc}
                  </span>
                </button>
              </div>
              {capabilities ? (
                <p className="text-xs leading-relaxed text-[#6B7280]">
                  {language === 'bn' ? capabilities.honestNoteBn : capabilities.honestNoteEn}
                </p>
              ) : null}
            </div>

            {/* Primary Action Submit */}
            <button
              type="submit"
              disabled={isProcessing || isCompressing}
              className="mt-auto inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {activeMode.id === 'generate' ? copy.submitGenerate : copy.submitEdit}
            </button>
          </form>

          {/* Right Expansive Preview & Result Stage */}
          <div className="lg:col-span-7 xl:col-span-8">
            <div className="lg:sticky lg:top-20">
              <PreviewCanvas
                copy={copy}
                language={language}
                modeId={activeModeId}
                requiresImage={activeMode.requiresImage}
                sourceImage={sourceImage}
                result={result}
                resultDimensions={resultDimensions}
                isProcessing={isProcessing}
                processingPhase={processingPhase}
                elapsedMs={elapsedMs}
                error={error}
                actionNotice={actionNotice}
                onCancel={handleCancelProcessing}
                onRetry={() => handleSubmit()}
                onOpenFullscreen={() => setFullscreenOpen(true)}
                onDownload={handleDownload}
                onSaveGallery={handleSaveGallery}
                onShare={handleShare}
                onEditAgain={handleEditAgain}
                onStartNew={handleStartNew}
                onResultImageLoad={(e) => {
                  const target = e.currentTarget;
                  if (target.naturalWidth && target.naturalHeight) {
                    setResultDimensions({
                      width: target.naturalWidth,
                      height: target.naturalHeight,
                    });
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* 7 Real Features Overview */}
        <CapabilitiesSection
          copy={copy}
          language={language}
          onLaunchMode={(mode) => {
            handleSelectMode(mode);
            scrollToStudio();
          }}
        />
      </main>

      <footer className="mt-10 border-t border-[#E2E6EC] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 text-xs text-[#6B7280]">
          <p className="font-semibold text-[#111318]">
            {copy.footerBrand} · {copy.footerCredit}
          </p>
          <p>{copy.footerNote}</p>
        </div>
      </footer>

      <FullscreenViewer
        open={fullscreenOpen}
        imageUrl={result?.imageDataUrl ?? ''}
        altText={copy.resultHeading}
        copy={copy}
        onClose={() => setFullscreenOpen(false)}
        onDownload={handleDownload}
      />
    </div>
  );
}
