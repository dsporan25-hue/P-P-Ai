export type Language = 'bn' | 'en';

export interface CopyBundle {
  brand: string;
  navStudio: string;
  navCreate: string;
  navWallet: string;
  navAdmin: string;
  navCapabilities: string;
  navUploadCta: string;
  signInBtn: string;
  signOutBtn: string;
  heroEyebrow: string;
  heroTitle: string;
  heroLead: string;
  toolsHeading: string;
  uploadTitle: string;
  uploadHint: string;
  uploadButton: string;
  changePhoto: string;
  removePhoto: string;
  compressing: string;
  sampleLabel: string;
  trySample: string;
  instructionLabel: string;
  instructionHint: string;
  presetsLabel: string;
  qualityLabel: string;
  normalQualityTitle: string;
  normalQualityDesc: string;
  hdQualityTitle: string;
  hdQualityDesc: string;
  aspectRatioLabel: string;
  submitEdit: string;
  submitGenerate: string;
  cancelProcessing: string;
  processingTitle: string;
  processingUpload: string;
  processingAi: string;
  resultHeading: string;
  resultMetaPrefix: string;
  fullscreenBtn: string;
  closeFullscreen: string;
  downloadBtn: string;
  saveGalleryBtn: string;
  shareBtn: string;
  editAgainBtn: string;
  newProjectBtn: string;
  emptyPreviewTitle: string;
  emptyPreviewDesc: string;
  emptyGenerateTitle: string;
  emptyGenerateDesc: string;
  errorHeading: string;
  retryBtn: string;
  capabilitiesHeading: string;
  capabilitiesSub: string;
  footerBrand: string;
  footerCredit: string;
  footerNote: string;
  validationNoPhoto: string;
  validationNoPrompt: string;
  offlineNotice: string;
  keyMissingNotice: string;
}

export const COPY: Record<Language, CopyBundle> = {
  bn: {
    brand: 'PP AI',
    navStudio: 'এডিট স্টুডিও',
    navCreate: 'নতুন ছবি',
    navWallet: 'ওয়ালেট',
    navAdmin: 'অ্যাডমিন',
    navCapabilities: 'ফিচারসমূহ',
    navUploadCta: 'ছবি আপলোড',
    signInBtn: 'সাইন ইন',
    signOutBtn: 'সাইন আউট',
    heroEyebrow: 'Poran Studio · Poran Photo AI',
    heroTitle: 'AI দিয়ে ছবি এডিট ও তৈরি করুন',
    heroLead: 'গ্যালারি থেকে ছবি আপলোড করুন, নিজের ভাষায় নির্দেশ লিখুন, সরাসরি নতুন এডিটেড ছবি পান।',
    toolsHeading: '১. কাজের ধরন বেছে নিন',
    uploadTitle: 'গ্যালারি থেকে ছবি আপলোড করুন',
    uploadHint: 'JPG, PNG বা WebP · আপলোডের আগে বড় ছবি স্বয়ংক্রিয়ভাবে কম্প্রেস হবে',
    uploadButton: 'ছবি নির্বাচন করুন',
    changePhoto: 'অন্য ছবি',
    removePhoto: 'সরান',
    compressing: 'ছবি অপ্টিমাইজ করা হচ্ছে…',
    sampleLabel: 'অথবা নমুনা ছবি দিয়ে চেষ্টা করুন:',
    trySample: 'নমুনা ব্যবহার করুন',
    instructionLabel: '২. কী পরিবর্তন চান তা লিখুন',
    instructionHint: 'বাংলা বা ইংরেজিতে স্পষ্ট নির্দেশ দিন',
    presetsLabel: 'দ্রুত নির্দেশনা:',
    qualityLabel: '৩. ছবির Quality নির্বাচন করুন',
    normalQualityTitle: 'Normal Quality',
    normalQualityDesc: 'দ্রুত স্ট্যান্ডার্ড রেজোলিউশন',
    hdQualityTitle: 'HD Quality',
    hdQualityDesc: 'সর্বোচ্চ 2K রেজোলিউশন (সক্ষমতা অনুযায়ী)',
    aspectRatioLabel: 'ছবির অনুপাত (Aspect Ratio)',
    submitEdit: 'AI দিয়ে এডিট করুন',
    submitGenerate: 'AI দিয়ে ছবি তৈরি করুন',
    cancelProcessing: 'বাতিল করুন',
    processingTitle: 'আপনার ছবি তৈরি হচ্ছে',
    processingUpload: 'ছবি নিরাপদে পাঠানো হচ্ছে…',
    processingAi: 'AI নির্দেশনা অনুযায়ী কাজ করছে…',
    resultHeading: 'এডিটেড ছবি প্রস্তুত',
    resultMetaPrefix: 'আউটপুট',
    fullscreenBtn: 'Full Screen',
    closeFullscreen: 'বন্ধ করুন',
    downloadBtn: 'Download Image',
    saveGalleryBtn: 'Save to Phone Gallery',
    shareBtn: 'Share Image',
    editAgainBtn: 'Edit Again',
    newProjectBtn: 'নতুন ছবি শুরু করুন',
    emptyPreviewTitle: 'আপনার এডিটেড ছবি এখানে দেখাবে',
    emptyPreviewDesc: 'বাঁ দিক থেকে একটি টুল বেছে নিয়ে ছবি আপলোড করুন এবং নির্দেশনা লিখে এডিট শুরু করুন।',
    emptyGenerateTitle: 'নতুন ছবি তৈরির জন্য প্রস্তুত',
    emptyGenerateDesc: 'আপনি কেমন ছবি দেখতে চান তা বর্ণনা করুন — কোনো ছবি আপলোড করার প্রয়োজন নেই।',
    errorHeading: 'এডিটিং সম্পন্ন হয়নি',
    retryBtn: 'আবার চেষ্টা করুন',
    capabilitiesHeading: '৭টি বাস্তব AI ফটো এডিটিং সুবিধা',
    capabilitiesSub: 'সবগুলো টুল সরাসরি সার্ভার-সাইড AI ইমেজ ইঞ্জিনের সাথে যুক্ত। কোনো ভুয়া বা ডেমো ফলাফল দেখানো হয় না।',
    footerBrand: 'PP AI (Poran Photo AI)',
    footerCredit: 'Developed by Poran Studio',
    footerNote: 'AI Photo Editing Studio · Unified Wallet (bKash, Nagad · Crypto Compliance-Disabled)।',
    validationNoPhoto: 'এডিটিং শুরু করতে অনুগ্রহ করে আগে গ্যালারি থেকে একটি ছবি আপলোড করুন।',
    validationNoPrompt: 'ছবিতে কী পরিবর্তন চান তা অনুগ্রহ করে নির্দেশনা বক্সে লিখুন।',
    offlineNotice: 'আপনি বর্তমানে অফলাইনে আছেন। AI এডিটিংয়ের জন্য ইন্টারনেট সংযোগ প্রয়োজন।',
    keyMissingNotice: 'সার্ভারে GEMINI_API_KEY যুক্ত না থাকা পর্যন্ত লাইভ AI এডিটিং চালু হবে না।',
  },
  en: {
    brand: 'PP AI',
    navStudio: 'Edit Studio',
    navCreate: 'Create Image',
    navWallet: 'Wallet',
    navAdmin: 'Admin',
    navCapabilities: 'Features',
    navUploadCta: 'Upload Photo',
    signInBtn: 'Sign In',
    signOutBtn: 'Sign Out',
    heroEyebrow: 'Poran Studio · Poran Photo AI',
    heroTitle: 'Edit and create photos with AI',
    heroLead: 'Upload a photo from your gallery, describe what you want in your own language, and get a fresh edited image directly.',
    toolsHeading: '1. Choose a tool',
    uploadTitle: 'Upload a photo from your gallery',
    uploadHint: 'JPG, PNG, or WebP · Large images are automatically compressed before upload',
    uploadButton: 'Select Photo',
    changePhoto: 'Replace',
    removePhoto: 'Remove',
    compressing: 'Optimizing image…',
    sampleLabel: 'Or try with a sample photo:',
    trySample: 'Use sample',
    instructionLabel: '2. Describe your instruction',
    instructionHint: 'Write clearly in Bengali or English',
    presetsLabel: 'Quick ideas:',
    qualityLabel: '3. Choose image quality',
    normalQualityTitle: 'Normal Quality',
    normalQualityDesc: 'Fast standard resolution',
    hdQualityTitle: 'HD Quality',
    hdQualityDesc: 'Up to 2K target resolution (when supported)',
    aspectRatioLabel: 'Aspect Ratio',
    submitEdit: 'Edit Photo with AI',
    submitGenerate: 'Generate Image with AI',
    cancelProcessing: 'Cancel',
    processingTitle: 'Processing your photo',
    processingUpload: 'Sending compressed image…',
    processingAi: 'AI is generating your edited image…',
    resultHeading: 'Your edited image is ready',
    resultMetaPrefix: 'Output',
    fullscreenBtn: 'Full Screen',
    closeFullscreen: 'Close',
    downloadBtn: 'Download Image',
    saveGalleryBtn: 'Save to Phone Gallery',
    shareBtn: 'Share Image',
    editAgainBtn: 'Edit Again',
    newProjectBtn: 'Start New Photo',
    emptyPreviewTitle: 'Your edited image will appear here',
    emptyPreviewDesc: 'Pick a tool, upload a photo, write your instruction, and start editing.',
    emptyGenerateTitle: 'Ready to create a new image',
    emptyGenerateDesc: 'Describe the image you want to create — no source photo is required.',
    errorHeading: 'Editing could not be completed',
    retryBtn: 'Try Again',
    capabilitiesHeading: '7 real AI photo editing capabilities',
    capabilitiesSub: 'Every tool connects directly to the server-side AI image engine with no placeholder outputs.',
    footerBrand: 'PP AI (Poran Photo AI)',
    footerCredit: 'Developed by Poran Studio',
    footerNote: 'AI Photo Editing Studio · Unified Wallet (bKash, Nagad · Crypto Compliance-Disabled).',
    validationNoPhoto: 'Please upload a photo from your gallery before editing.',
    validationNoPrompt: 'Please describe the edit or image you want in the instructions box.',
    offlineNotice: 'You appear to be offline. An internet connection is required for AI editing.',
    keyMissingNotice: 'Live AI editing requires GEMINI_API_KEY configured on the server.',
  },
};
