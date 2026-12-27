import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AlertTriangle, LogOut, ShieldCheck, Wallet, WifiOff } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CapabilitiesSection } from './components/CapabilitiesSection';
import { FullscreenViewer } from './components/FullscreenViewer';
import { ImageUploader } from './components/ImageUploader';
import { PreviewCanvas } from './components/PreviewCanvas';
import { ToolSelector } from './components/ToolSelector';
import { TopBar, type AppView } from './components/TopBar';
import { WalletView } from './components/WalletView';
import { getEditingMode } from './data/editingModes';
import { COPY, type Language } from './i18n/copy';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  ensureUserAndWallet,
  fetchWallet,
  recordAiUsageLog,
} from './services/walletService';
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
import type { AuthSessionResponse, WalletDoc } from './shared/walletTypes';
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
import { canAffordAiEdit } from './utils/paymentRules';

interface UIError {
  messageBn: string;
  messageEn: string;
  retryable: boolean;
}

export default function App() {
  const [language, setLanguage] = useState<Language>('bn');
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [activeModeId, setActiveModeId] = useState<EditModeId>('background');
  const [quality, setQuality] = useState<QualityTier>('normal');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('1:1');
  const [prompt, setPrompt] = useState('');

  // Firebase Auth & Wallet state (isOwner is strictly set by server /api/auth/session)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [wallet, setWallet] = useState<WalletDoc | null>(null);
  const [authNotice, setAuthNotice] = useState<{ ok: boolean; text: string } | null>(null);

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
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setIsOwner(false);
        setWallet(null);
        setActiveView((prev) => (prev === 'admin' ? 'studio' : prev));
        return;
      }

      try {
        const idToken = await nextUser.getIdToken();
        const sessionRes = await fetch('/api/auth/session', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (sessionRes.ok) {
          const session = (await sessionRes.json()) as AuthSessionResponse;
          setIsOwner(Boolean(session.authenticated && session.isOwner));
          if (!session.isOwner) {
            setActiveView((prev) => (prev === 'admin' ? 'studio' : prev));
          }
        } else {
          setIsOwner(false);
        }
      } catch {
        setIsOwner(false);
      }

      if (nextUser.emailVerified) {
        try {
          await ensureUserAndWallet(nextUser);
          const nextWallet = await fetchWallet(nextUser.uid);
          setWallet(nextWallet);
        } catch {
          // Non-fatal on boot; WalletView shows explicit retry state.
        }
      }
    });

    return () => unsubscribe();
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

  const handleSignIn = async () => {
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthNotice({
        ok: false,
        text:
          language === 'bn'
            ? 'Google সাইন ইন সম্পন্ন হয়নি। পপ-আপ অনুমতি পরীক্ষা করে আবার চেষ্টা করুন।'
            : 'Google sign-in did not complete. Please allow pop-ups and try again.',
      });
    }
  };

  const handleSignOut = async () => {
    setAuthNotice(null);
    try {
      await signOut(auth);
      setActiveView('studio');
    } catch {
      setAuthNotice({
        ok: false,
        text: language === 'bn' ? 'সাইন আউট করা যায়নি।' : 'Could not sign out right now.',
      });
    }
  };

  const handleTriggerUpload = () => {
    setActiveView('studio');
    if (!activeMode.requiresImage) {
      setActiveModeId('background');
    }
    window.setTimeout(() => {
      scrollToStudio();
      fileInputRef.current?.click();
    }, 80);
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

    const creditCost = quality === 'hd' ? 2 : 1;
    if (
      user &&
      user.emailVerified &&
      wallet &&
      !canAffordAiEdit({
        isOwner,
        availableBalance: wallet.balance,
        creditCost,
      })
    ) {
      setError({
        messageBn: `এই ${quality === 'hd' ? 'HD' : 'Normal'} কাজের জন্য ${creditCost} ক্রেডিট প্রয়োজন। আপনার বর্তমান ব্যালেন্স ${wallet.balance} ক্রেডিট — অনুগ্রহ করে ওয়ালেট থেকে প্যাকেজ কিনুন।`,
        messageEn: `This ${quality === 'hd' ? 'HD' : 'Normal'} request requires ${creditCost} credit(s). Your current balance is ${wallet.balance}. Please top up in Wallet.`,
        retryable: false,
      });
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

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        try {
          const idToken = await user.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        } catch {
          // Proceed without token; server treats request as unauthenticated.
        }
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const apiError = (body as APIErrorPayload | null)?.error;
        if (user && user.emailVerified) {
          void recordAiUsageLog({
            uid: user.uid,
            mode: activeMode.id,
            quality,
            model: quality === 'hd' ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image',
            status: apiError?.code === 'BILLING_REQUIRED' ? 'blocked_billing' : 'failed',
            estimatedCostUsd: 0,
            creditCharged: 0,
            ownerFree: isOwner,
          });
        }
        setError({
          messageBn: apiError?.messageBn || 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।',
          messageEn: apiError?.message || `Request failed with status ${response.status}.`,
          retryable: apiError?.retryable ?? response.status >= 500,
        });
        return;
      }

      const aiResult = body as AIImageResult;
      if (user && user.emailVerified) {
        void recordAiUsageLog({
          uid: user.uid,
          mode: activeMode.id,
          quality,
          model: aiResult.modelUsed || (quality === 'hd' ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image'),
          status: 'success',
          estimatedCostUsd: quality === 'hd' ? 0.08 : 0.04,
          creditCharged: isOwner ? 0 : creditCost,
          ownerFree: isOwner,
        });
      }

      setResult(aiResult);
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
        activeView={activeView}
        isOwner={isOwner}
        isSignedIn={Boolean(user)}
        onSelectStudio={() => {
          setActiveView('studio');
          window.setTimeout(() => scrollToStudio(), 40);
        }}
        onSelectWallet={() => {
          setActiveView('wallet');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectAdmin={() => {
          if (isOwner) {
            setActiveView('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onJumpFeatures={() => {
          setActiveView('studio');
          window.setTimeout(() => {
            document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
          }, 60);
        }}
        onTriggerUpload={handleTriggerUpload}
        onSignIn={handleSignIn}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Compact mobile view switcher (desktop uses TopBar Zone 2) */}
        <div className="mb-4 flex md:hidden items-center gap-1.5 rounded-xl border border-[#E2E6EC] bg-[#FFFFFF] p-1">
          <button
            type="button"
            onClick={() => setActiveView('studio')}
            className={`min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeView === 'studio' ? 'bg-[#111318] text-white' : 'text-[#4B5563]'
            }`}
          >
            {copy.navStudio}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('wallet')}
            className={`min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeView === 'wallet' ? 'bg-[#111318] text-white' : 'text-[#4B5563]'
            }`}
          >
            {copy.navWallet}
          </button>
          {isOwner ? (
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className={`min-h-[38px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'admin' ? 'bg-[#111318] text-white' : 'text-[#4B5563]'
              }`}
            >
              {copy.navAdmin}
            </button>
          ) : null}
        </div>

        {/* Account strip when signed in + inline language switch */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563]">
            {user ? (
              <>
                <span className="font-medium text-[#111318]">
                  {user.displayName || user.email}
                </span>
                {isOwner ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {language === 'bn' ? 'Owner · ফ্রি অ্যাক্সেস' : 'Owner · Free Access'}
                  </span>
                ) : wallet ? (
                  <button
                    type="button"
                    onClick={() => setActiveView('wallet')}
                    className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tabular-nums">
                      {wallet.balance} {language === 'bn' ? 'ক্রেডিট' : 'Credits'}
                    </span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 text-[#6B7280] hover:text-[#111318] hover:underline cursor-pointer ml-1"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.signOutBtn}</span>
                </button>
              </>
            ) : (
              <span className="text-[#6B7280]">{copy.heroEyebrow}</span>
            )}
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
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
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
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-[#111318] text-white'
                  : 'text-[#4B5563] hover:text-[#111318]'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {authNotice ? (
          <div
            role="status"
            className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
              authNotice.ok
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {authNotice.text}
          </div>
        ) : null}

        {activeView === 'wallet' ? (
          <WalletView
            language={language}
            user={user}
            authReady={authReady}
            isOwner={isOwner}
            onSignIn={handleSignIn}
            onWalletUpdated={setWallet}
          />
        ) : activeView === 'admin' ? (
          <AdminDashboardView language={language} isOwner={isOwner} />
        ) : (
          <>
            {/* Compact workspace intro */}
            <section
              ref={studioRef}
              id="studio"
              className="pb-5 border-b border-[#E2E6EC]"
            >
              <div className="max-w-3xl">
                <h1
                  className={`font-display text-2xl sm:text-4xl font-bold text-[#111318] leading-[1.22] ${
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
          </>
        )}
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
