import type { EditModeId } from '../shared/types';

export interface EditingModeConfig {
  id: EditModeId;
  requiresImage: boolean;
  titleBn: string;
  titleEn: string;
  shortBn: string;
  shortEn: string;
  descriptionBn: string;
  descriptionEn: string;
  placeholderBn: string;
  placeholderEn: string;
  presets: Array<{
    labelBn: string;
    labelEn: string;
    promptBn: string;
    promptEn: string;
  }>;
  sampleUrl?: string;
  sampleLabelBn?: string;
  sampleLabelEn?: string;
}

export const SAMPLE_IMAGES = {
  portrait: '/src/assets/images/sample_portrait_studio_1798348718109.jpg',
  courtyard: '/src/assets/images/sample_street_object_1798348717951.jpg',
  vintage: '/src/assets/images/sample_vintage_photo_1798348718484.jpg',
} as const;

export const EDITING_MODES: EditingModeConfig[] = [
  {
    id: 'background',
    requiresImage: true,
    titleBn: 'Background পরিবর্তন',
    titleEn: 'Change Background',
    shortBn: 'ব্যাকগ্রাউন্ড',
    shortEn: 'Background',
    descriptionBn: 'মূল ব্যক্তি বা বস্তু ঠিক রেখে পেছনের দৃশ্য পরিবর্তন করুন।',
    descriptionEn: 'Replace the scene behind your subject while keeping edges and lighting natural.',
    placeholderBn: 'যেমন: পেছনের ব্যাকগ্রাউন্ড সরিয়ে আধুনিক অফিস বা নরম সাদা স্টুডিও ব্যাকগ্রাউন্ড দিন...',
    placeholderEn: 'Example: Replace the background with a bright modern studio or sunlit garden...',
    sampleUrl: SAMPLE_IMAGES.portrait,
    sampleLabelBn: 'পোর্ট্রেট নমুনা',
    sampleLabelEn: 'Portrait sample',
    presets: [
      {
        labelBn: 'সাদা স্টুডিও',
        labelEn: 'White studio',
        promptBn: 'পেছনের ব্যাকগ্রাউন্ড পরিষ্কার নরম সাদা প্রফেশনাল স্টুডিও ব্যাকগ্রাউন্ডে পরিবর্তন করুন, আলো ও ছায়া স্বাভাবিক রাখুন।',
        promptEn: 'Replace the background with a clean soft white professional studio backdrop, keeping natural hair edges and lighting.',
      },
      {
        labelBn: 'আধুনিক অফিস',
        labelEn: 'Modern office',
        promptBn: 'পেছনে হালকা ব্লার করা আধুনিক উজ্জ্বল অফিসের পরিবেশ দিন।',
        promptEn: 'Replace the background with a softly blurred bright modern office interior.',
      },
      {
        labelBn: 'সবুজ প্রকৃতি',
        labelEn: 'Nature park',
        promptBn: 'পেছনে বিকেলের নরম আলোসহ সবুজ পার্ক ও গাছপালার দৃশ্য দিন।',
        promptEn: 'Replace the background with a lush green park during warm afternoon sunlight with shallow depth of field.',
      },
    ],
  },
  {
    id: 'enhance',
    requiresImage: true,
    titleBn: 'ছবির Quality উন্নত করা',
    titleEn: 'Enhance Quality',
    shortBn: 'কোয়ালিটি',
    shortEn: 'Enhance',
    descriptionBn: 'ঝাপসা বা কম আলোর ছবিকে স্পষ্ট, শার্প এবং উজ্জ্বল করুন।',
    descriptionEn: 'Sharpen details, balance exposure, and reduce noise while keeping textures authentic.',
    placeholderBn: 'যেমন: ছবির আলো ঠিক করুন, ঝাপসা ভাব দূর করে স্পষ্ট ও প্রাকৃতিক করুন...',
    placeholderEn: 'Example: Improve lighting, reduce noise, and restore crisp facial details...',
    sampleUrl: SAMPLE_IMAGES.portrait,
    sampleLabelBn: 'পোর্ট্রেট নমুনা',
    sampleLabelEn: 'Portrait sample',
    presets: [
      {
        labelBn: 'স্পষ্ট ও শার্প',
        labelEn: 'Crisp & sharp',
        promptBn: 'ছবির তীক্ষ্ণতা, রঙের ভারসাম্য ও আলো উন্নত করুন, যেন DSLR ক্যামেরায় তোলা প্রাকৃতিক ছবি মনে হয়।',
        promptEn: 'Enhance sharpness, dynamic range, and natural color clarity so it looks cleanly photographed on a DSLR camera.',
      },
      {
        labelBn: 'আলো ও রঙ ঠিক',
        labelEn: 'Balance light',
        promptBn: 'কম আলো ও ছায়াগুলো সুন্দরভাবে ব্যালেন্স করুন এবং রঙগুলো জীবন্ত কিন্তু স্বাভাবিক রাখুন।',
        promptEn: 'Balance shadows and highlights cleanly while restoring realistic skin tones and subtle natural contrast.',
      },
    ],
  },
  {
    id: 'remove_object',
    requiresImage: true,
    titleBn: 'অবাঞ্ছিত বস্তু সরানো',
    titleEn: 'Remove Object',
    shortBn: 'বস্তু সরান',
    shortEn: 'Remove',
    descriptionBn: 'ছবি থেকে অপ্রয়োজনীয় মানুষ, কাপ, তার বা যেকোনো বস্তু মুছে ফেলুন।',
    descriptionEn: 'Erase distractions seamlessly while reconstructing the surface underneath.',
    placeholderBn: 'যেমন: পাথরের ওপরের লাল কফি কাপটি সম্পূর্ণ সরিয়ে দিন...',
    placeholderEn: 'Example: Remove the red coffee cup and lid from the stone ledge...',
    sampleUrl: SAMPLE_IMAGES.courtyard,
    sampleLabelBn: 'কফি কাপ নমুনা',
    sampleLabelEn: 'Cup sample',
    presets: [
      {
        labelBn: 'লাল কাপ সরান',
        labelEn: 'Remove red cup',
        promptBn: 'পাথরের রেলিংয়ের ওপর থাকা লাল কফি কাপ ও সাদা ঢাকনাটি সম্পূর্ণ সরিয়ে দিন এবং পাথরের টেক্সচার স্বাভাবিক রাখুন।',
        promptEn: 'Remove the red coffee cup and its white lid from the stone ledge and reconstruct the natural sandstone texture seamlessly.',
      },
      {
        labelBn: 'পেছনের মানুষ সরান',
        labelEn: 'Remove people',
        promptBn: 'পেছনে থাকা অবাঞ্ছিত মানুষগুলো সরিয়ে আশেপাশের পরিবেশের সাথে মিলিয়ে দিন।',
        promptEn: 'Remove distracting people in the background and fill the area cleanly to match the surroundings.',
      },
    ],
  },
  {
    id: 'clothing',
    requiresImage: true,
    titleBn: 'ছবির পোশাক পরিবর্তন',
    titleEn: 'Change Outfit',
    shortBn: 'পোশাক',
    shortEn: 'Outfit',
    descriptionBn: 'মুখ, ভঙ্গি ও আলো ঠিক রেখে পোশাকের ধরন বা রঙ বদলান।',
    descriptionEn: 'Swap clothing styles or colors while keeping face, pose, and fabric shadows realistic.',
    placeholderBn: 'যেমন: সবুজ শার্টের বদলে নেভি ব্লু ব্লেজার ও সাদা শার্ট পরিয়ে দিন...',
    placeholderEn: 'Example: Change the shirt to a tailored navy blue blazer with a crisp white shirt...',
    sampleUrl: SAMPLE_IMAGES.portrait,
    sampleLabelBn: 'পোর্ট্রেট নমুনা',
    sampleLabelEn: 'Portrait sample',
    presets: [
      {
        labelBn: 'ফরমাল স্যুট',
        labelEn: 'Formal blazer',
        promptBn: 'বর্তমান পোশাকের বদলে ফিট করা নেভি ব্লু ব্লেজার ও পরিষ্কার সাদা শার্ট পরিয়ে দিন। মুখ ও ভঙ্গি অপরিবর্তিত রাখুন।',
        promptEn: 'Change the outfit to a tailored navy blue blazer over a crisp white shirt. Keep face, hair, and pose unchanged.',
      },
      {
        labelBn: 'সাদা পাঞ্জাবি',
        labelEn: 'White Panjabi',
        promptBn: 'পোশাকটি পরিবর্তন করে একটি পরিষ্কার, মার্জিত অফ-হোয়াইট সুতির পাঞ্জাবি পরিয়ে দিন।',
        promptEn: 'Change the outfit to an elegant, well-fitted off-white cotton Panjabi with natural fabric folds.',
      },
      {
        labelBn: 'কালো জ্যাকেট',
        labelEn: 'Casual jacket',
        promptBn: 'পোশাক পরিবর্তন করে সাধারণ কালো কটন জ্যাকেট ও সাদা টি-শার্ট পরিয়ে দিন।',
        promptEn: 'Change the outfit to a clean minimalist black cotton jacket layered over a white crew-neck tee.',
      },
    ],
  },
  {
    id: 'style',
    requiresImage: true,
    titleBn: 'ছবির Style পরিবর্তন',
    titleEn: 'Change Style',
    shortBn: 'স্টাইল',
    shortEn: 'Style',
    descriptionBn: 'সাধারণ ছবিকে সিনেমাটিক, অয়েল পেইন্টিং বা ভিন্টেজ লুকে রূপ দিন।',
    descriptionEn: 'Reimagine your photograph in editorial, cinematic, painted, or analog film aesthetics.',
    placeholderBn: 'যেমন: ছবিটিকে ক্লাসিক 35mm সিনেমাটিক ফিল্ম লুক দিন...',
    placeholderEn: 'Example: Transform into a warm 35mm analog film photograph with gentle grain...',
    sampleUrl: SAMPLE_IMAGES.courtyard,
    sampleLabelBn: 'ভ্রমণ নমুনা',
    sampleLabelEn: 'Travel sample',
    presets: [
      {
        labelBn: 'সিনেমাটিক ফিল্ম',
        labelEn: 'Cinematic film',
        promptBn: 'ছবিটিকে উষ্ণ সোনালি আলোর ক্লাসিক 35mm সিনেমাটিক ফিল্ম স্টাইলে রূপান্তর করুন।',
        promptEn: 'Transform the image into a warm 35mm analog film photograph with natural contrast and subtle grain.',
      },
      {
        labelBn: 'ওয়াটারকালার আর্ট',
        labelEn: 'Watercolor',
        promptBn: 'ছবির মূল গঠন ঠিক রেখে একটি পরিশীলিত হাতে আঁকা জলরঙ চিত্রকর্মে রূপান্তর করুন।',
        promptEn: 'Transform the photo into a refined hand-painted watercolor illustration while preserving the composition.',
      },
      {
        labelBn: 'সাদা-কালো ক্লাসিক',
        labelEn: 'Monochrome',
        promptBn: 'ছবিটিকে উচ্চ-কনট্রাস্ট আর্টিস্টিক সাদা-কালো এডিটোরিয়াল ফটোগ্রাফে রূপান্তর করুন।',
        promptEn: 'Convert the image into a high-contrast timeless black-and-white editorial photograph.',
      },
    ],
  },
  {
    id: 'restore',
    requiresImage: true,
    titleBn: 'পুরোনো ছবি মেরামত',
    titleEn: 'Restore Old Photo',
    shortBn: 'মেরামত',
    shortEn: 'Restore',
    descriptionBn: 'ভাঁজ, দাগ, ফ্যাকাশে ভাব ও পুরোনো ছবির ক্ষতি মেরামত করুন।',
    descriptionEn: 'Repair creases, dust, scratches, and fading in vintage family prints.',
    placeholderBn: 'যেমন: ছবির ভাঁজ ও দাগ সরিয়ে পরিষ্কার করুন এবং স্বাভাবিক রঙ দিন...',
    placeholderEn: 'Example: Remove creases, dust, and tears; restore crisp details and natural color...',
    sampleUrl: SAMPLE_IMAGES.vintage,
    sampleLabelBn: 'পুরোনো ছবির নমুনা',
    sampleLabelEn: 'Vintage sample',
    presets: [
      {
        labelBn: 'দাগ সরান ও রঙ দিন',
        labelEn: 'Repair & colorize',
        promptBn: 'পুরোনো ছবির সব ভাঁজ, ফাটল ও দাগ সম্পূর্ণ সরান। মুখগুলো স্পষ্ট করুন এবং প্রাকৃতিক ঐতিহাসিক রঙ যোগ করুন।',
        promptEn: 'Repair all creases, scratches, stains, and border wear. Restore sharp authentic faces and add natural period-accurate colorization.',
      },
      {
        labelBn: 'সাদা-কালো মেরামত',
        labelEn: 'Clean B&W restore',
        promptBn: 'রঙ না করে শুধুমাত্র ছবির দাগ, ভাঁজ ও ফ্যাকাশে ভাব সরিয়ে পরিষ্কার সাদা-কালো অবস্থায় ফিরিয়ে আনুন।',
        promptEn: 'Keep it black and white, but remove all creases, dust specks, fading, and wear to produce a crisp archival print.',
      },
    ],
  },
  {
    id: 'generate',
    requiresImage: false,
    titleBn: 'AI দিয়ে নতুন ছবি তৈরি',
    titleEn: 'Create New Image',
    shortBn: 'নতুন ছবি',
    shortEn: 'Generate',
    descriptionBn: 'নিজের কল্পনা ও বর্ণনা লিখে একদম নতুন ছবি তৈরি করুন।',
    descriptionEn: 'Describe any scene, product, or illustration and generate a brand-new image.',
    placeholderBn: 'যেমন: সকালের কুয়াশা ভেজা চায়ের বাগান, সোনালি রোদ, বাস্তবসম্মত ফটোগ্রাফি...',
    placeholderEn: 'Example: Morning mist over terraced tea gardens at sunrise, crisp documentary photography...',
    presets: [
      {
        labelBn: 'সকালের চা বাগান',
        labelEn: 'Tea garden sunrise',
        promptBn: 'সিলেটের পাহাড়ি চা বাগানে সকালের নরম কুয়াশা ও সোনালি সূর্যোদয়, বাস্তবসম্মত DSLR ফটোগ্রাফি।',
        promptEn: 'Early morning mist drifting over lush rolling tea gardens at golden sunrise, realistic editorial landscape photography.',
      },
      {
        labelBn: 'প্রোডাক্ট ফটোগ্রাফি',
        labelEn: 'Product studio shot',
        promptBn: 'একটি আধুনিক মিনিমালিস্ট সেরামিক কফি কাপ, প্রাকৃতিক পাথরের টেবিলে নরম জানালার আলো, স্টুডিও প্রোডাক্ট ফটোগ্রাফি।',
        promptEn: 'Minimalist matte ceramic coffee mug on a neutral travertine stone surface, soft diffused window light, commercial product photography.',
      },
      {
        labelBn: 'বইয়ের কভার আর্ট',
        labelEn: 'Book cover art',
        promptBn: 'বর্ষার সন্ধ্যায় পুরোনো শহরের বারান্দায় একটি জ্বলন্ত লণ্ঠন ও খোলা ডায়েরি, উষ্ণ সিনেমাটিক আলো।',
        promptEn: 'A glowing brass lantern and open journal on a wooden veranda overlooking a rainy evening street, warm cinematic atmosphere.',
      },
    ],
  },
];

export function getEditingMode(id: EditModeId): EditingModeConfig {
  return EDITING_MODES.find((m) => m.id === id) ?? EDITING_MODES[0];
}
