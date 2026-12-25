/**
 * Audio and Speech-to-Text Utilities for Khamosh Alfaaz
 * Handles codec negotiation, time formatting, language presets,
 * browser capability detection, and transcript text processing.
 */
import { buildVoiceLookup, resolveWordWithBrain } from './voiceBrain';

export const SPEECH_LANGUAGES = [
  { code: 'hi-Latn', label: 'Hinglish (Roman)', short: 'HG', region: 'IN', native: 'Roman Hindi + EN', recognitionLang: 'en-IN' },
  { code: 'en-US', label: 'English (US)', short: 'EN', region: 'US', native: 'English' },
  { code: 'en-IN', label: 'English (India)', short: 'EN', region: 'IN', native: 'Indian English' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)', short: 'HI', region: 'IN', native: 'हिन्दी' },
  { code: 'ur-PK', label: 'اردو (Urdu)', short: 'UR', region: 'PK', native: 'اردو' },
  { code: 'ur-IN', label: 'اردو (Urdu - India)', short: 'UR', region: 'IN', native: 'اردو (ہند)' },
  { code: 'ar-SA', label: 'العربية (Arabic)', short: 'AR', region: 'SA', native: 'العربية' },
  { code: 'es-ES', label: 'Español (Spanish)', short: 'ES', region: 'ES', native: 'Español' },
];

/**
 * Resolves the BCP-47 language tag to pass to the browser's Web Speech API.
 * For Hinglish ('hi-Latn'), routes to 'en-IN' so native recognition emits Latin script
 * instead of Devanagari while the server STT still receives 'hi-Latn'.
 */
export function resolveRecognitionLang(code = 'en-US') {
  const match = SPEECH_LANGUAGES.find((l) => l.code === code);
  return match?.recognitionLang || code || 'en-US';
}

/**
 * Negotiates the best audio MIME type supported by the user's browser.
 * Returns empty string if MediaRecorder is unavailable.
 */
export function getSupportedMimeType() {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return '';
  }

  const candidateTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/aac',
    'audio/wav',
  ];

  for (const type of candidateTypes) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }

  return '';
}

/**
 * Formats duration in seconds to mm:ss format.
 */
export function formatTime(seconds = 0) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Checks if the Web Speech Recognition API is supported by the current browser.
 */
export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Checks if the current environment is a mobile phone, tablet, or touch-based device.
 */
export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;
  const isTouchScreen = typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  return mobileRegex.test(ua) || isTouchScreen;
}

/**
 * Get detailed speech capability diagnostics for current device and browser.
 */
export function getSpeechCapabilities() {
  const hasNativeSTT = isSpeechRecognitionSupported();
  const hasMediaRecorder =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';
  const mobile = isMobileDevice();

  return {
    hasNativeSTT,
    hasMediaRecorder,
    isMobile: mobile,
    // Universal mode is supported if MediaRecorder is available even if Web Speech is missing
    supportsUniversalSTT: hasNativeSTT || hasMediaRecorder,
    recommendedMode: hasNativeSTT ? 'native' : hasMediaRecorder ? 'universal' : 'none',
  };
}

/**
 * Get the SpeechRecognition constructor (standard or webkit prefixed).
 */
export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * Days of the week (full and standard abbreviations)
 */
export const DAYS_OF_WEEK = new Set([
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'
]);

/**
 * Months of the year (full and standard abbreviations)
 */
export const MONTHS_OF_YEAR = new Set([
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec'
]);

/**
 * Common major holidays and festivals
 */
export const HOLIDAYS = new Set([
  'christmas', 'eid', 'diwali', 'deepavali', 'holi', 'easter', 'thanksgiving',
  'halloween', 'ramadan', 'ramzan', 'navratri', 'dussehra', 'new year', "new year's",
  'valentine', "valentine's", 'hanukkah', 'onam', 'pongal', 'baisakhi', 'rakhi',
  'raksha bandhan', 'independence day', 'republic day'
]);

/**
 * Common languages and nationalities
 */
export const LANGUAGES_AND_NATIONALITIES = new Set([
  'english', 'hindi', 'urdu', 'spanish', 'french', 'german', 'arabic', 'bengali',
  'punjabi', 'marathi', 'tamil', 'telugu', 'gujarati', 'persian', 'chinese',
  'japanese', 'russian', 'italian', 'portuguese', 'korean', 'latin', 'sanskrit',
  'indian', 'pakistani', 'american', 'british', 'canadian', 'australian', 'european',
  'asian', 'african'
]);

/**
 * Common proper nouns: Notable countries, cities, people, and brands
 */
export const PROPER_NOUNS = new Set([
  // Countries and regions
  'india', 'pakistan', 'america', 'usa', 'uk', 'canada', 'australia', 'england',
  'germany', 'france', 'spain', 'italy', 'japan', 'china', 'russia', 'brazil',
  'uae', 'dubai', 'saudi arabia',
  // Prominent cities
  'delhi', 'new delhi', 'mumbai', 'bangalore', 'bengaluru', 'kolkata', 'chennai',
  'hyderabad', 'pune', 'karachi', 'lahore', 'islamabad', 'london', 'paris',
  'new york', 'tokyo', 'berlin', 'rome', 'madrid', 'beijing', 'sydney', 'toronto',
  // Common personal names & honorifics
  'john', 'david', 'michael', 'mary', 'sarah', 'emma', 'james', 'robert', 'william',
  'rahul', 'rohit', 'priya', 'ananya', 'ali', 'ahmed', 'fatima', 'zain', 'ayesha',
  'mohammed', 'muhammad',
  'allah', 'khuda', 'bhagwan', 'god', 'lord', 'jesus', 'krishna', 'ram', 'shiva',
  'mr', 'mrs', 'ms', 'dr', 'prof',
  // Tech / Global Brands
  'google', 'apple', 'microsoft', 'android', 'youtube', 'whatsapp', 'instagram',
  'facebook', 'twitter', 'amazon', 'netflix', 'spotify', 'github'
]);

/**
 * Acronyms that should remain uppercase
 */
export const KNOWN_ACRONYMS = new Set([
  'ai', 'usa', 'uk', 'uae', 'tv', 'ceo', 'cto', 'coo', 'id', 'url', 'api', 'stt', 'ui', 'ux', 'ok', 'nasa', 'fbi', 'cia'
]);

/**
 * Formats a single word according to sentence casing rules and exceptions:
 * - Standalone "I" and its contractions (I'm, I've, I'll, I'd)
 * - Known acronyms (AI, USA, UK, TV, etc.)
 * - Proper nouns: Days, months, holidays, languages, countries, cities, brands
 * - First word of a sentence: Capitalized first letter, rest lowercase
 * - Middle of a sentence: All lowercase
 */
export function formatWordByCasingRules(word, isStartOfSentence) {
  if (!word || typeof word !== 'string') return word;

  const lower = word.toLowerCase();

  // 1. Standalone English pronoun "I" and contractions
  if (/^i('(m|ve|ll|d|d've))?$/i.test(word)) {
    return 'I' + word.slice(1).toLowerCase();
  }

  // 2. Acronyms (e.g. AI, USA, UK, TV, OK)
  if (KNOWN_ACRONYMS.has(lower)) {
    return lower.toUpperCase();
  }

  // 3. Proper nouns (Names, cities, countries, languages, brands, days, months, holidays)
  const isProperNoun =
    PROPER_NOUNS.has(lower) ||
    DAYS_OF_WEEK.has(lower) ||
    MONTHS_OF_YEAR.has(lower) ||
    HOLIDAYS.has(lower) ||
    LANGUAGES_AND_NATIONALITIES.has(lower);

  if (isProperNoun) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  // 4. Start of a new sentence: Capitalize very first letter, rest lowercase
  if (isStartOfSentence) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  // 5. Normal word within a sentence: Small (lowercase) letters
  return word.toLowerCase();
}

/**
 * Formats full sentences according to proper wordsmithing rules:
 * - First Letter: Always capitalize the very first letter of the first word in a new sentence.
 * - Rest of the Sentence: Small (lowercase) letters, except:
 *   - Proper Nouns (John, Paris, English, India, Google)
 *   - Standalone Pronoun "I" (I, I'm, I've, I'll, I'd)
 *   - Days, Months, and Holidays (Monday, July, Christmas, Eid, Diwali)
 *   - Acronyms (AI, USA, UK, TV, OK)
 *
 * @param {string} text - The text to format.
 * @param {string} previousContext - Preceding text to determine if this text continues a sentence.
 * @returns {string} The properly wordsmithed text.
 */
export function formatProperSentenceCasing(text = '', previousContext = '') {
  if (!text || typeof text !== 'string') return text || '';
  if (!text.trim()) return text;

  // Determine if we begin at the start of a sentence based on previousContext
  let isStartOfSentence = true;
  if (previousContext && typeof previousContext === 'string' && previousContext.trim()) {
    const trimmedPrev = previousContext.trimEnd();
    // A sentence starts if previous context ended with terminal punctuation or newline
    isStartOfSentence = /[.!?।۔؟…]$|\n$/.test(trimmedPrev);
  }

  // Tokenize into words and non-words (preserving whitespace, punctuation, symbols)
  // Word regex matches sequences of Latin alphabetic letters including internal apostrophes
  const tokens = text.split(/([a-zA-Z\u00C0-\u024F]+(?:['’][a-zA-Z\u00C0-\u024F]+)*)/);

  const resultTokens = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    // Check if token is a word
    const isWord = /^[a-zA-Z\u00C0-\u024F]/.test(token);

    if (isWord) {
      const formatted = formatWordByCasingRules(token, isStartOfSentence);
      resultTokens.push(formatted);
      // Once a word has been placed, subsequent words within the sentence are NOT sentence starters
      isStartOfSentence = false;
    } else {
      resultTokens.push(token);
      // If this non-word token contains terminal sentence punctuation or newline,
      // the NEXT word begins a new sentence!
      if (/[.!?।۔؟…\n]/.test(token)) {
        isStartOfSentence = true;
      }
    }
  }

  return resultTokens.join('');
}

/**
 * Automatically capitalizes Latin-script sentences cleanly using wordsmithing rules.
 */
export function autoCapitalizeText(text = '', previousContext = '') {
  return formatProperSentenceCasing(text, previousContext);
}

/**
 * Detects the emotional tone, sensation, and syntactic posture of a sentence.
 * Returns { emotion, punctuation, confidence, matchedRule }
 *
 * Classified emotion categories:
 * - 'inquisitive': questions, curiosity, doubts, inquiries ('?', '؟')
 * - 'exclamative': awe, celebration, intense feeling, sudden grief, outrage ('!')
 * - 'contemplative': melancholic yearning, trailing thought, introspective pause ('...')
 * - 'declarative': peaceful reflection, grounded narrative closure ('.', '।', '۔')
 */
export function detectSentenceEmotion(sentence = '', language = 'en-US') {
  if (!sentence || typeof sentence !== 'string') {
    return { emotion: 'declarative', punctuation: '.', confidence: 0, matchedRule: 'empty' };
  }

  const trimmed = sentence.trim();
  const lower = trimmed.toLowerCase();
  const isDevanagari = /[\u0900-\u097F]/.test(trimmed);
  const isPersoArabic = /[\u0600-\u06FF]/.test(trimmed);
  const isUrduLang = language.startsWith('ur');
  const isArabicLang = language.startsWith('ar');
  const isSpanishLang = language.startsWith('es');

  // Script & language sensitive default characters
  const qMark = (isPersoArabic || isUrduLang || isArabicLang) ? '؟' : '?';
  const exMark = '!';
  const ellipsis = '...';
  const defaultPunct = isDevanagari
    ? '।'
    : (isPersoArabic && isUrduLang)
      ? '۔'
      : '.';

  // 1. EXCLAMATIVE / HIGH SENSATION (Checked first to prioritize emotional outcries like "what a...", "how lovely...")
  const enExclamationStarts = /^(what a|what an|how wonderful|how amazing|how beautiful|how lovely|how dare|how could you|how terrible|thank god|thank heavens|never again|so beautiful|so happy|so proud|so angry|can't believe|cannot believe|i love this|i hate this)\b/i;
  const enExclamations = /\b(wow|whoa|omg|oh my god|oh my goodness|good heavens|dear god|yay|hurrah|hurray|eureka|bravo|ouch|alas|damn|holy cow|yikes|hooray|my goodness|unbelievable|astonishing|incredible|terrifying|magnificent|heartbreaking|ecstatic)\b/i;
  const romanUrduExclamations = /\b(wah|waah|arre|arey|haye|hai re|shabash|afsos|ya rab|ya allah|ya khuda|kamaal hai|kamaal|zabardast|shandar|kitna pyara|kitni pyari|kitna khubsurat|kya baat hai|baap re|tauba|subhanallah|mashaallah)\b/i;
  const devanagariExclamations = /(?:^|[\s,।!?])(वाह|अरे|हे भगवान|हाय|शाबाश|अफ़सोस|या अल्लाह|या रब|कमाल है|ज़बरदस्त|कितना सुंदर|कितनी प्यारी|क्या बात है|अद्भुत|बाप रे|तौबा)(?:$|[\s,।!?])/;
  const persoArabicExclamations = /(?:^|[\s،۔!؟])(واہ|ارے|ہائے|شاباش|افسوس|یا اللہ|یا رب|کمال ہے|زبردست|کتنا پیارا|کتنی پیاری|کیا بات ہے|سبحان اللہ|ماشاء اللہ|توبہ)(?:$|[\s،۔!؟])/;
  const spanishExclamations = /\b(guau|dios mío|ay|caramba|vaya|olé|bravo|increíble|maravilloso|qué maravilla|qué horror|genial)\b/i;
  const arabicExclamations = /(سبحان الله|ما شاء الله|يا إلهي|يا الله|رائع|مدهش|يا للهول|عجبًا|ما أجمل)/;

  const isExclamation =
    enExclamationStarts.test(lower) ||
    enExclamations.test(lower) ||
    romanUrduExclamations.test(lower) ||
    devanagariExclamations.test(trimmed) ||
    persoArabicExclamations.test(trimmed) ||
    spanishExclamations.test(lower) ||
    arabicExclamations.test(trimmed);

  if (isExclamation) {
    return {
      emotion: 'exclamative',
      punctuation: exMark,
      confidence: 0.92,
      matchedRule: 'exclamative_sensation',
    };
  }

  // 2. INQUISITIVE / QUESTIONING (Doubt, inquiry, curiosity)
  const enQuestionStart = /^(why|what|where|when|who|whom|whose|which|how|is|are|am|was|were|do|does|did|can|could|would|should|will|won't|haven't|hasn't|hadn't|isn't|aren't|wasn't|weren't|don't|doesn't|didn't|may|might|shall)\b/i;
  const enQuestionPhrases = /\b(do you think|have you ever|what if|how come|is it possible|are you sure|how could|why would|what happened|am i|could it be|anyone there)\b/i;
  const enQuestionEndTags = /\b(right|really|isn't it|aren't you|don't you|won't you|can you|okay|ok)\s*$/i;

  const romanUrduQuestions = /\b(kya|kyun|kyu|kyon|kaise|kaisa|kaisi|kab|kahan|kidhar|kaun|kon|kisne|kisko|kisse|kitna|kitni|kitne|hai na|haina|sach me|kya ye|kya yeh)\b/i;
  const devanagariQuestions = /(?:^|[\s,।!?])(क्या|क्यों|क्यूँ|कैसे|कैसा|कैसी|कब|कहाँ|किधर|कौन|किसने|किसको|किससे|कितना|कितनी|कितने|है ना|सच में)(?:$|[\s,।!?])/;
  const persoArabicQuestions = /(?:^|[\s،۔!؟])(کیا|کیوں|کیسے|کیسا|کیسی|کب|کہاں|کدھر|کون|کس نے|کس کو|کس سے|کتنا|کتنی|کتنے|ہے نا|کیا یہ)(?:$|[\s،۔!؟])/;
  const arabicQuestions = /^(هل|لماذا|كيف|متى|أين|من|ماذا|ما|أ|كم|أي|أليس)\b/;
  const spanishQuestions = /^(¿|por qué|qué|cómo|cuándo|dónde|adónde|quién|quiénes|cuál|cuáles|cuánto|cuánta|acaso|será)\b/i;

  const isQuestion =
    enQuestionStart.test(lower) ||
    enQuestionPhrases.test(lower) ||
    enQuestionEndTags.test(lower) ||
    romanUrduQuestions.test(lower) ||
    devanagariQuestions.test(trimmed) ||
    persoArabicQuestions.test(trimmed) ||
    arabicQuestions.test(trimmed) ||
    spanishQuestions.test(lower);

  if (isQuestion) {
    return {
      emotion: 'inquisitive',
      punctuation: qMark,
      confidence: 0.94,
      matchedRule: 'inquisitive_syntax',
    };
  }

  // 3. CONTEMPLATIVE / MELANCHOLIC / LINGERING SENSATION (Introspective yearning, grief, trailing silence)
  const enContemplative = /^(i wish|if only|maybe one day|sometimes i wonder|sometimes i feel|perhaps|i don't know anymore|lost in thoughts|fading away|in the quiet|silence lingers|i still miss|deep down|remembering the times)\b/i;
  const enContemplativeEnd = /\b(and yet|who knows|just fading|lost forever|in vain|somewhere in time|if only|maybe)\s*$/i;
  const romanUrduContemplative = /\b(kaash|kash|kash ke|shayad|kya pata|tanha|khamosh|yaad aati hai|yaad aata hai|dil chahta hai|bas yun hi|sochta hoon|sochti hoon|kaash aisa hota|akelepan me)\b/i;
  const devanagariContemplative = /(?:^|[\s,।!?])(काश|काश कि|शायद|क्या पता|तन्हा|खामोश|याद आता है|याद आती है|बस यूँ ही|सोचता हूँ|सोचती हूँ|काश ऐसा होता|अकेले में)(?:$|[\s,।!?])/;
  const persoArabicContemplative = /(?:^|[\s،۔!؟])(کاش|کاش کہ|شاید|کیا پتہ|تنہا|خاموش|یاد آتا ہے|یاد آتی ہے|بس یوں ہی|سوچتا ہوں|سوچتی ہوں|کاش ایسا ہوتا|اکیلے پن میں)(?:$|[\s،۔!؟])/;

  const isContemplative =
    enContemplative.test(lower) ||
    enContemplativeEnd.test(lower) ||
    romanUrduContemplative.test(lower) ||
    devanagariContemplative.test(trimmed) ||
    persoArabicContemplative.test(trimmed);

  if (isContemplative) {
    return {
      emotion: 'contemplative',
      punctuation: ellipsis,
      confidence: 0.88,
      matchedRule: 'contemplative_sensation',
    };
  }

  // 4. DECLARATIVE / GROUNDED EMOTION
  return {
    emotion: 'declarative',
    punctuation: defaultPunct,
    confidence: 0.75,
    matchedRule: 'declarative_statement',
  };
}

/**
 * Punctuate a single clause or sentence intelligently based on its tone, syntax, and emotion.
 */
export function smartPunctuateSentence(sentence = '', language = 'en-US', options = {}) {
  if (!sentence || typeof sentence !== 'string') return '';

  let trimmed = sentence.trim();
  if (!trimmed) return '';

  const isDevanagari = /[\u0900-\u097F]/.test(trimmed);
  const isPersoArabic = /[\u0600-\u06FF]/.test(trimmed);
  const isLatin = !isDevanagari && !isPersoArabic;

  // Clean spacing before punctuation marks
  trimmed = trimmed.replace(/\s+([,.:;?!।۔؟،])/g, '$1');

  // Introductory & conversational interjections that take a comma pause
  const isUrdu = language.startsWith('ur') || isPersoArabic;
  const isArabic = language.startsWith('ar');

  if (isPersoArabic || isUrdu) {
    trimmed = trimmed.replace(/^(سچ کہوں تو|دراصل|دیکھو|سنو|ویسے|لیکن|ہاں|نہیں|خیر)\s*(?![,۔!؟:;،])/i, '$1، ');
  } else if (isArabic) {
    trimmed = trimmed.replace(/^(في الحقيقة|بصراحة|فجأة|مع ذلك|علاوة على ذلك|يا ترى)\s*(?![,.،؛؟!])/i, '$1، ');
  } else if (isDevanagari) {
    trimmed = trimmed.replace(/^(सच कहूँ तो|दरअसल|देखो|सुनो|वैसे|लेकिन|हाँ|नहीं|खैर)\s*(?![,।!?:;])/i, '$1, ');
  } else {
    // English / Roman Hindi / Urdu / Spanish
    trimmed = trimmed
      .replace(/^(sach kahun toh|asal mein|dekho|suno|waise|kher|khair|lekin|sach me)\b\s*(?![,!?:;])/i, '$1, ')
      .replace(/^(wow|whoa|omg|oh my god|alas|bravo|yay|arre|arey|wah|honestly|frankly|actually|well|look|listen|suddenly|meanwhile|in fact|to be honest|believe it or not|strangely|thankfully|unfortunately|fortunately|however|moreover|nevertheless|furthermore|by the way|after all|wait|hey|oh|dear diary)\b\s*(?![,!?:;])/i, '$1, ');
  }

  // Check if terminal punctuation already exists
  const hasTerminalPunct = /[.!?।۔؟…]$|\.\.\.$/.test(trimmed);

  if (!hasTerminalPunct) {
    const emotionData = detectSentenceEmotion(trimmed, language);
    trimmed = trimmed + emotionData.punctuation;
  }

  // Spanish opening inverted punctuation support
  if (language.startsWith('es')) {
    if (trimmed.endsWith('?') && !trimmed.startsWith('¿')) {
      trimmed = '¿' + trimmed;
    } else if (trimmed.endsWith('!') && !trimmed.startsWith('¡')) {
      trimmed = '¡' + trimmed;
    }
  }

  // Auto-capitalization for Latin scripts using wordsmithing rules
  if (isLatin && options.autoCapitalize !== false) {
    trimmed = autoCapitalizeText(trimmed, options.previousContext);
  }

  return trimmed;
}

/**
 * Splits run-on phrases that clearly transition into questions or emotional exclamations.
 */
function splitRunOnSentences(text = '') {
  if (!text || typeof text !== 'string') return [text];

  const trimmed = text.trim();
  if (!trimmed) return [];

  // Look for strong sentence starters occurring after at least 3 prior words
  // e.g. "I woke up early today why is it so cold outside"
  const tokens = trimmed.split(/\s+/);
  if (tokens.length <= 4) return [trimmed];

  const starters = /^(why|what|where|when|how|kya|kyun|honestly|suddenly|however|kash|काश|کیا|کاش|wow|wah|arre)$/i;
  const twoWordStarters = /^(i wish|if only|maybe one|sometimes i|kash ke|sach kahun|to be)$/i;
  const relativeClausePreceders = /^(know|see|tell|ask|wonder|understand|remember|decide|sure|reason|found)$/i;

  const resultSentences = [];
  let currentWords = [];

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];
    const nextWord = i < tokens.length - 1 ? tokens[i + 1] : '';
    const twoWords = (word + ' ' + nextWord).toLowerCase();
    const prevWord = i > 0 ? tokens[i - 1].toLowerCase().replace(/[^a-z0-9]/g, '') : '';

    const isStarterMatch = starters.test(word) || twoWordStarters.test(twoWords);

    if (
      currentWords.length >= 3 &&
      isStarterMatch &&
      !relativeClausePreceders.test(prevWord)
    ) {
      resultSentences.push(currentWords.join(' '));
      currentWords = [word];
    } else {
      currentWords.push(word);
    }
  }

  if (currentWords.length > 0) {
    resultSentences.push(currentWords.join(' '));
  }

  return resultSentences.length > 0 ? resultSentences : [trimmed];
}

/**
 * Smartly punctuates full text paragraphs according to emotion, syntax, and logical flow.
 */
export function smartPunctuateText(rawText = '', language = 'en-US', options = {}) {
  if (!rawText || typeof rawText !== 'string') return '';

  // 1. First convert explicit verbal commands (period, comma, new line, etc.)
  let processed = applyVoicePunctuation(rawText, language, { smart: false });

  // 2. Process line by line to preserve newlines and paragraphs
  const lines = processed.split(/\r?\n/);
  const punctuatedLines = lines.map((line) => {
    if (!line.trim()) return line;

    // Split on existing terminal punctuation while preserving boundaries
    const sentenceTokens = line.split(/(?<=[.!?।۔؟…])\s+/);

    const punctuatedTokens = sentenceTokens.map((chunk) => {
      if (!chunk.trim()) return chunk;

      // Check for unpunctuated run-on sentences with strong transitions
      const subChunks = splitRunOnSentences(chunk);
      return subChunks
        .map((subChunk) => smartPunctuateSentence(subChunk, language, options))
        .join(' ');
    });

    return punctuatedTokens.join(' ');
  });

  return punctuatedLines.join('\n');
}

/**
 * Converts spoken punctuation commands into punctuation symbols,
 * with optional smart emotion & sensation punctuation.
 *
 * Example (voice commands): "I love coding period" -> "I love coding."
 * Example (smart emotion): "Why did you do that" -> "Why did you do that?"
 */
export function applyVoicePunctuation(rawText = '', language = 'en-US', options = {}) {
  if (!rawText || typeof rawText !== 'string') return '';

  const isSmart = typeof options === 'boolean' ? options : Boolean(options?.smart);

  let processed = rawText;

  // English & general punctuation replacements
  if (language.startsWith('en')) {
    processed = processed
      .replace(/\s+(period|full stop)(\s*)/gi, '.$2')
      .replace(/\s+(comma)(\s*)/gi, ',$2')
      .replace(/\s+(question mark)(\s*)/gi, '?$2')
      .replace(/\s+(exclamation mark|exclamation point)(\s*)/gi, '!$2')
      .replace(/\s+(colon)(\s*)/gi, ':$2')
      .replace(/\s+(semicolon)(\s*)/gi, ';$2')
      .replace(/\s+(new line|next line)\s*/gi, '\n')
      .replace(/\s+(new paragraph)\s*/gi, '\n\n');
  } else if (language.startsWith('hi')) {
    // Hindi voice commands
    processed = processed
      .replace(/\s+(पूर्ण विराम|फुल स्टॉप)(\s*)/gi, '।$2')
      .replace(/\s+(कॉमा|अल्पविराम)(\s*)/gi, ',$2')
      .replace(/\s+(प्रश्नवाचक|क्वेश्चन मार्क)(\s*)/gi, '?$2')
      .replace(/\s+(नई लाइन|अगली लाइन)\s*/gi, '\n');
  } else if (language.startsWith('ur')) {
    // Urdu voice commands
    processed = processed
      .replace(/\s+(ختمہ|فل اسٹاپ)(\s*)/gi, '۔$2')
      .replace(/\s+(کوما|سکتہ)(\s*)/gi, '،$2')
      .replace(/\s+(سوالیہ نشان)(\s*)/gi, '؟$2')
      .replace(/\s+(نئی لائن)\s*/gi, '\n');
  }

  // If smart emotion-based punctuation is requested
  if (isSmart) {
    const opts = typeof options === 'object' ? options : { smart: true };
    processed = smartPunctuateText(processed, language, opts);
  }

  return processed;
}

/**
 * Normalizes text for comparison (lowercased, removes punctuation, collapses whitespace).
 */
export function normalizeSpeechText(text = '') {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[\u2000-\u206F\u2E00-\u2E7F\\'!"#$%&()*+,\-./:;<=>?@[\]^_`{|}~।۔؟،…]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deduplicates and cleans an incoming speech transcript chunk against
 * previous text to eliminate Android Chrome / Web Speech API repetitions.
 *
 * Prevents:
 * 1. Exact duplicate chunk re-emission (e.g. repeated isFinal events)
 * 2. Cumulative/prefix overlap (e.g. Android sends "kya", then "kya kar", then "kya kar rahe ho")
 * 3. Already existing phrases at the end of previous text
 *
 * @param {string} newChunk - The newly finalized speech chunk.
 * @param {string} previousText - The full transcript or editor content so far.
 * @param {string} lastFinalChunk - The immediately preceding finalized chunk.
 * @returns {string} The cleaned, non-duplicate chunk to append (or empty string if duplicate).
 */
export function deduplicateTranscriptChunk(newChunk = '', previousText = '', lastFinalChunk = '') {
  if (!newChunk || typeof newChunk !== 'string') return '';
  const trimmedChunk = newChunk.trim();
  if (!trimmedChunk) return '';

  const normNew = normalizeSpeechText(trimmedChunk);
  if (!normNew) return '';

  const normLast = normalizeSpeechText(lastFinalChunk);
  const normPrev = normalizeSpeechText(previousText);

  // 1. Direct duplicate of the last chunk
  if (normLast && normNew === normLast) {
    return '';
  }

  // 2. Previous text already ends with this exact chunk
  if (normPrev && (normPrev === normNew || normPrev.endsWith(' ' + normNew))) {
    return '';
  }

  // 3. Prefix overlap: Android Chrome cumulative bug
  // e.g. previous ended with "kya kar", newChunk is "kya kar rahe ho"
  const newWords = trimmedChunk.split(/\s+/);
  const normNewWords = normNew.split(/\s+/);

  if (normPrev && normNewWords.length > 0) {
    const prevWords = normPrev.split(/\s+/);
    const maxOverlap = Math.min(prevWords.length, normNewWords.length);

    // Check from largest possible overlap down to 1 word
    for (let overlapLen = maxOverlap; overlapLen >= 1; overlapLen--) {
      const prevTail = prevWords.slice(-overlapLen).join(' ');
      const newHead = normNewWords.slice(0, overlapLen).join(' ');

      if (prevTail === newHead) {
        // If the entire newChunk was already in the previous text
        if (overlapLen === normNewWords.length) {
          return '';
        }
        // Return only the non-overlapping remaining words
        const remainingWords = newWords.slice(overlapLen);
        return remainingWords.join(' ').trim();
      }
    }
  }

  return trimmedChunk;
}

/**
 * Personal Hinglish spelling groups used to learn each writer's own habits
 * directly from their current draft (100% local, zero server calls).
 */
const USER_SPELLING_GROUPS = [
  ['nhi', 'nahi', 'nahin', 'ni'],
  ['nind', 'neend'],
  ['achha', 'acha', 'accha'],
  ['subha', 'subah'],
  ['bahut', 'bhot', 'bohot', 'bht'],
  ['fr', 'phir', 'fir'],
  ['zyada', 'jyada', 'jyda'],
  ['galti', 'glti'],
  ['sukoon', 'sukun'],
  ['msg', 'message'],
  ['phn', 'phone'],
  ['kyoki', 'kyuki', 'kyunki'],
  ['mein', 'me'],
  ['kar', 'kr'],
  ['lag', 'lg'],
  ['pata', 'pta'],
  ['samajh', 'smjh', 'samjh'],
  ['wajah', 'wjh'],
  ['aur', 'or'],
  ['par', 'pr'],
];

const NARRATIVE_BREAK_RE = /^(aaj\s+sub(?:ah|ha)|kal\s+raat|sham\s+ko|shaam\s+ko|raat\s+ko|dopahar\s+(?:me|mein)|uske\s+baad|usk[ei]\s+baad|jab\s+(?:me|main)|next\s+morning|later\s+that\s+(?:day|evening|night)|in\s+the\s+evening|this\s+morning)\b/i;

const HINGLISH_CLAUSE_PAUSE_RE = /(?<![,;:.!?…\n])\s+\b(lekin|magar|kyoki|kyuki|kyunki|isliye|uske baad)\b/gi;

/**
 * Learns the writer's preferred Hinglish spelling variants and sentence rhythm
 * from their existing text in the editor.
 */
export function learnUserStyleProfile(sampleText = '') {
  const preferences = {};
  if (!sampleText || typeof sampleText !== 'string') {
    return { preferences, prefersCommaFlow: true, isHinglishContext: false };
  }

  const tokens = sampleText.toLowerCase().match(/[a-z]{2,}/g) || [];
  const freq = new Map();
  for (const t of tokens) {
    freq.set(t, (freq.get(t) || 0) + 1);
  }

  let hinglishHits = 0;
  for (const group of USER_SPELLING_GROUPS) {
    let bestWord = null;
    let bestCount = 0;
    let groupTotal = 0;
    for (const variant of group) {
      const c = freq.get(variant) || 0;
      groupTotal += c;
      if (c > bestCount) {
        bestCount = c;
        bestWord = variant;
      }
    }
    hinglishHits += groupTotal;
    if (bestWord && bestCount >= 1) {
      for (const variant of group) {
        if (variant !== bestWord) {
          preferences[variant] = bestWord;
        }
      }
    }
  }

  const commaCount = (sampleText.match(/,/g) || []).length;
  const periodCount = (sampleText.match(/[.!?]/g) || []).length;
  const prefersCommaFlow = commaCount >= periodCount;

  return {
    preferences,
    prefersCommaFlow,
    isHinglishContext: hinglishHits >= 2,
  };
}

function matchWordCasing(original, replacement) {
  if (!original || !replacement) return replacement;
  if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Formats an incoming voice transcript chunk to match the writer's natural
 * Hinglish/English writing pattern:
 * - Preserves personal spelling choices learned from existing draft text
 * - Adds gentle comma pauses before natural Hinglish conjunctions
 * - Inserts a clean paragraph break on time/scene shifts after 40+ words
 */
export function applyUserWritingStyle(chunk = '', previousContext = '', options = {}) {
  if (!chunk || typeof chunk !== 'string') return '';
  let text = chunk.trim();
  if (!text) return '';

  const isDevanagari = /[\u0900-\u097F]/.test(text);
  const isPersoArabic = /[\u0600-\u06FF]/.test(text);
  if (isDevanagari || isPersoArabic) {
    return text;
  }

  const styleSource = options.styleSample || previousContext || '';
  const lookup = buildVoiceLookup(styleSource, options.brainOverride || null);
  const lang = options.language || '';
  const isHinglish =
    lang === 'hi-Latn' ||
    lookup.isHinglishContext ||
    learnUserStyleProfile(text).isHinglishContext;

  // 1. Resolve every spoken word against the user's Voice Brain
  //    (explicit Hinglish variants + exact matches + phonetic matches on custom words)
  text = text.replace(/\b([a-zA-Z]+)\b/g, (word) => resolveWordWithBrain(word, lookup));

  // 2. Insert gentle comma pauses before Hinglish narrative conjunctions in longer spoken chunks
  const words = text.split(/\s+/).filter(Boolean);
  if (isHinglish && words.length >= 6) {
    text = text.replace(HINGLISH_CLAUSE_PAUSE_RE, (fullMatch, conj, offset) => {
      const wordsBefore = text.slice(0, offset).trim().split(/\s+/).filter(Boolean).length;
      if (wordsBefore < 3) return fullMatch;
      return `, ${conj}`;
    });
  }

  // 3. Apply clean sentence casing aware of preceding context
  text = formatProperSentenceCasing(text, previousContext);

  // 4. Insert a natural paragraph break when a new time/scene transition starts
  // after at least 40 words in the current paragraph
  if (previousContext && previousContext.trim()) {
    const paragraphs = previousContext.split(/\n\s*\n/);
    const lastParagraph = paragraphs[paragraphs.length - 1] || '';
    const lastParaWords = lastParagraph.trim().split(/\s+/).filter(Boolean).length;
    const alreadyNewline = /\n$/.test(previousContext);

    if (!alreadyNewline && lastParaWords >= 40 && NARRATIVE_BREAK_RE.test(text.trim())) {
      text = `\n\n${text.charAt(0).toUpperCase()}${text.slice(1)}`;
    }
  }

  return text;
}

/**
 * Cleanly merges a newly transcribed phrase into existing content.
 * Handles spacing, punctuation, deduplication, and optional user writing-style matching.
 */
export function appendTranscriptToContent(currentContent = '', newChunk = '', options = {}) {
  if (!newChunk || typeof newChunk !== 'string') return currentContent || '';
  const trimmedChunk = newChunk.trim();
  if (!trimmedChunk) return currentContent || '';

  const trimmedContent = currentContent || '';
  const matchUserStyle = Boolean(options?.matchUserStyle);

  if (!trimmedContent) {
    return matchUserStyle
      ? applyUserWritingStyle(trimmedChunk, '', options)
      : formatProperSentenceCasing(trimmedChunk);
  }

  // Guard against duplicate transcript chunk appending
  const cleanedChunk = deduplicateTranscriptChunk(trimmedChunk, trimmedContent);
  if (!cleanedChunk) {
    return currentContent;
  }

  // Wordsmith the newly appended chunk (or match the writer's personal Hinglish pattern)
  const casedChunk = matchUserStyle
    ? applyUserWritingStyle(cleanedChunk, trimmedContent, options)
    : formatProperSentenceCasing(cleanedChunk, trimmedContent);

  // If style formatter intentionally began a new paragraph, preserve the break directly
  if (casedChunk.startsWith('\n\n')) {
    return trimmedContent.trimEnd() + casedChunk;
  }

  // If content ends with newline, preserve newline
  if (/\n$/.test(trimmedContent)) {
    return trimmedContent + casedChunk;
  }

  // If content ends with space, append directly
  if (/\s$/.test(trimmedContent)) {
    return trimmedContent + casedChunk;
  }

  // If ends with sentence punctuation, separate with a single space
  if (/[.!?।۔؟…]$|\.\.\.$/.test(trimmedContent)) {
    return trimmedContent + ' ' + casedChunk;
  }

  // Otherwise separate with a single space
  return trimmedContent + ' ' + casedChunk;
}


