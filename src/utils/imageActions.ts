export type ActionResult = {
  ok: boolean;
  method: 'download' | 'share' | 'clipboard';
  messageBn: string;
  messageEn: string;
};

async function dataUrlToFile(dataUrl: string, filename: string, mimeType: string): Promise<File> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], filename, { type: mimeType || blob.type || 'image/png' });
}

export async function downloadImageFromDataUrl(
  dataUrl: string,
  filename: string
): Promise<ActionResult> {
  try {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

    return {
      ok: true,
      method: 'download',
      messageBn: `ছবিটি "${filename}" নামে ডাউনলোড শুরু হয়েছে।`,
      messageEn: `Started downloading "${filename}".`,
    };
  } catch {
    return {
      ok: false,
      method: 'download',
      messageBn: 'ছবিটি ডাউনলোড করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      messageEn: 'Could not download the image. Please try again.',
    };
  }
}

function canShareFiles(file: File): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  );
}

/**
 * On Android/iOS browsers that support Web Share API with files, opens the native Save Image / Photos sheet.
 * On desktop or browsers without file-sharing support, saves directly via standard download.
 */
export async function saveToPhoneGallery(
  dataUrl: string,
  filename: string,
  mimeType: string
): Promise<ActionResult> {
  try {
    const file = await dataUrlToFile(dataUrl, filename, mimeType);
    if (canShareFiles(file)) {
      try {
        await navigator.share({
          files: [file],
          title: 'Service Assistant — Edited Photo',
        });
        return {
          ok: true,
          method: 'share',
          messageBn: 'শেয়ার শিট খোলা হয়েছে। গ্যালারি বা ফটো অ্যাপ নির্বাচন করে সেভ করুন।',
          messageEn: 'Save sheet opened. Choose Photos or Gallery to store the image.',
        };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return {
            ok: false,
            method: 'share',
            messageBn: 'গ্যালারিতে সেভ করা বাতিল করা হয়েছে।',
            messageEn: 'Save to gallery was canceled.',
          };
        }
        // Fall through to standard download if native share failed.
      }
    }

    const fallback = await downloadImageFromDataUrl(dataUrl, filename);
    if (!fallback.ok) return fallback;
    return {
      ok: true,
      method: 'download',
      messageBn: 'আপনার ডিভাইসের Downloads / Gallery ফোল্ডারে ছবিটি সংরক্ষণের জন্য ডাউনলোড হয়েছে।',
      messageEn: 'Saved to your device Downloads folder (open Gallery/Files to view).',
    };
  } catch {
    return {
      ok: false,
      method: 'download',
      messageBn: 'গ্যালারিতে সেভ করা যায়নি। অনুগ্রহ করে Download Image ব্যবহার করুন।',
      messageEn: 'Could not save to gallery. Please try Download Image.',
    };
  }
}

export async function shareEditedImage(
  dataUrl: string,
  filename: string,
  mimeType: string,
  promptSummary: string
): Promise<ActionResult> {
  try {
    const file = await dataUrlToFile(dataUrl, filename, mimeType);
    if (canShareFiles(file)) {
      try {
        await navigator.share({
          files: [file],
          title: 'Service Assistant Photo',
          text: promptSummary ? `Edited with Service Assistant: ${promptSummary}` : 'Edited with Service Assistant',
        });
        return {
          ok: true,
          method: 'share',
          messageBn: 'ছবিটি সফলভাবে শেয়ার করা হয়েছে।',
          messageEn: 'Image shared successfully.',
        };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return {
            ok: false,
            method: 'share',
            messageBn: 'শেয়ার করা বাতিল হয়েছে।',
            messageEn: 'Share canceled.',
          };
        }
      }
    }

    // Desktop clipboard fallback for PNG images where supported
    if (
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      file.type === 'image/png'
    ) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
        return {
          ok: true,
          method: 'clipboard',
          messageBn: 'সরাসরি শেয়ার সমর্থিত নয়, তাই ছবিটি ক্লিপবোর্ডে কপি করা হয়েছে।',
          messageEn: 'Direct file sharing is unavailable here, so the image was copied to your clipboard.',
        };
      } catch {
        // Fallback to download below
      }
    }

    const fallback = await downloadImageFromDataUrl(dataUrl, filename);
    return {
      ok: fallback.ok,
      method: 'download',
      messageBn: fallback.ok
        ? 'এই ব্রাউজারে সরাসরি শেয়ার সমর্থিত নয়, তাই ছবিটি ডাউনলোড করা হয়েছে শেয়ার করার জন্য।'
        : fallback.messageBn,
      messageEn: fallback.ok
        ? 'Direct share is unavailable in this browser; image downloaded so you can share it.'
        : fallback.messageEn,
    };
  } catch {
    return {
      ok: false,
      method: 'share',
      messageBn: 'ছবিটি শেয়ার করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      messageEn: 'Unable to share this image. Please try again.',
    };
  }
}
