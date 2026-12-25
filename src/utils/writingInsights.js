/**
 * Local, privacy-preserving Multi-User Writing & Emotion Insights Engine
 * Runs 100% client-side in ~1-2ms with zero external API or LLM calls.
 *
 * Adapts to EACH user independently via:
 * 1. Script & language detection (English, Hinglish, Devanagari, Urdu, Arabic, Mixed)
 * 2. Negation-aware sentiment polarity (handles "achha nahi", "not happy", "sukoon nhi")
 * 3. Per-user rolling baseline comparison (relative z-score vs their own normal)
 * 4. Per-user Naive Bayes mood learning from their own confirmed mood labels
 * 5. Dismissible reflection prompts + gentle writing-skill craft tips
 */

export const ALLOWED_MOODS = [
  'Calm',
  'Reflective',
  'Mixed',
  'Tired',
  'Restless',
  'Heavy',
  'Grateful',
  'Hopeful',
];

export const MOOD_OPTIONS = ALLOWED_MOODS.map((value) => ({
  value,
  label: value,
}));

const HINGLISH_VARIANTS = {
  nind: 'neend',
  neend: 'neend',
  niind: 'neend',
  nhi: 'nahi',
  ni: 'nahi',
  nahin: 'nahi',
  acha: 'achha',
  accha: 'achha',
  achha: 'achha',
  subha: 'subah',
  subh: 'subah',
  bhot: 'bahut',
  bohot: 'bahut',
  bht: 'bahut',
  jyda: 'zyada',
  jyada: 'zyada',
  glti: 'galti',
  sukun: 'sukoon',
  sukon: 'sukoon',
  ummeed: 'umeed',
  tanha: 'tanhai',
  akela: 'tanhai',
  akele: 'tanhai',
  akeli: 'tanhai',
  pyar: 'pyaar',
  smjh: 'samajh',
  samjh: 'samajh',
  wjh: 'wajah',
  kyuki: 'kyoki',
  kyunki: 'kyoki',
  msg: 'message',
  phn: 'phone',
  bura: 'bura',
  kharab: 'kharab',
  pareshan: 'pareshan',
  pareshaan: 'pareshan',
  chot: 'chot',
  darr: 'dar',
  khamosh: 'khamoshi',
  khamoshi: 'khamoshi',
  thakan: 'thakan',
  thaka: 'thakan',
  thaki: 'thakan',
  tired: 'thakan',
  exhausted: 'thakan',
  khush: 'khush',
  khushi: 'khush',
  thik: 'theek',
  theek: 'theek',
};

const STOPWORDS = new Set([
  // English
  'the', 'and', 'for', 'that', 'this', 'with', 'was', 'were', 'are', 'but', 'not', 'you', 'your',
  'from', 'have', 'had', 'has', 'been', 'will', 'would', 'could', 'should', 'can', 'just', 'very',
  'really', 'about', 'into', 'when', 'what', 'which', 'their', 'there', 'them', 'then', 'than',
  'they', 'some', 'more', 'only', 'also', 'out', 'all', 'one', 'two', 'got', 'get', 'too', 'much',
  'feel', 'felt', 'feeling', 'today', 'yesterday', 'day', 'time', 'now', 'like', 'know', 'said',
  // Hinglish
  'hai', 'tha', 'thi', 'the', 'hu', 'hoon', 'hain', 'aur', 'par', 'kuch', 'koi', 'sab', 'bhi',
  'nahi', 'nahin', 'nhi', 'main', 'mai', 'mene', 'maine', 'mera', 'meri', 'mere', 'mujhe', 'apna',
  'apni', 'apne', 'uska', 'uski', 'uske', 'usne', 'usse', 'usko', 'kya', 'kyu', 'kyun', 'kyoki',
  'kar', 'kr', 'kiya', 'kiye', 'karna', 'rha', 'raha', 'rahi', 'rahe', 'gya', 'gaya', 'gyi', 'gayi',
  'gaye', 'hua', 'hui', 'hue', 'hota', 'hoti', 'bahut', 'zyada', 'thoda', 'fir', 'phir', 'aaj',
  'kal', 'abhi', 'tab', 'jab', 'wese', 'waise', 'mein', 'per', 'liye', 'wala', 'wali', 'wale',
  'lag', 'laga', 'lagi', 'lagta', 'baat', 'baje', 'bje', 'toh', 'woh', 'yeh', 'ye', 'wo', 'jo',
  'ek', 'do', 'se', 'ko', 'ka', 'ki', 'ke', 'ne', 'hi', 'to', 'me', 'pr', 'or', 'fr', 'ab', 'aj',
]);

const HINGLISH_MARKERS = new Set([
  'nahi', 'hai', 'tha', 'thi', 'bahut', 'aaj', 'kal', 'raat', 'subah', 'neend', 'dil', 'man',
  'mann', 'achha', 'bura', 'kyoki', 'wajah', 'samajh', 'lagta', 'raha', 'rahi', 'gaya', 'gayi',
  'mujhe', 'mera', 'meri', 'apna', 'apni', 'phir', 'zyada', 'thakan', 'sukoon', 'dard', 'khamoshi',
  'tanhai', 'umeed', 'shukriya', 'yaad', 'mohabbat', 'pyaar', 'baat', 'zindagi', 'hoon',
]);

const POSITIVE_TERMS = new Set([
  'sukoon', 'achha', 'shanti', 'peace', 'calm', 'grateful', 'gratitude', 'shukriya', 'thanks',
  'thankful', 'blessed', 'hope', 'umeed', 'happy', 'khush', 'relief', 'relax', 'relaxed', 'halka',
  'better', 'theek', 'smile', 'muskaan', 'light', 'lighter', 'proud', 'joy', 'warm', 'hopeful',
  'सुकून', 'शांति', 'खुश', 'उम्मीद', 'शुक्रिया', 'سکون', 'امید', 'شکریہ', 'خوش',
]);

const NEGATIVE_TERMS = new Set([
  'dard', 'pain', 'hurt', 'bura', 'kharab', 'sad', 'sadness', 'dukh', 'dukhi', 'udaas', 'anxiety',
  'anxious', 'overthinking', 'tension', 'stress', 'stressed', 'rona', 'rote', 'roya', 'cry',
  'crying', 'lonely', 'loneliness', 'tanhai', 'bechain', 'pareshan', 'thakan', 'chot', 'fear',
  'dar', 'scared', 'broken', 'toot', 'tut', 'guilt', 'shame', 'angry', 'gussa', 'frustrated',
  'hopeless', 'heavy', 'empty', 'numb', 'stressed', 'depressed', 'grief', 'miss',
  'दर्द', 'दुख', 'चिंता', 'बेचैनी', 'अकेला', 'तन्हाई', 'درد', 'پریشانی', 'تنہائی', 'اداس',
]);

const NEGATION_TOKENS = new Set([
  'nahi', 'not', 'no', 'never', 'neither', 'hardly', 'barely', 'without', 'cant', "can't",
  'dont', "don't", 'didnt', "didn't", 'doesnt', "doesn't", 'wasnt', "wasn't", 'isnt', "isn't",
  'arent', "aren't", 'wont', "won't", 'mat', 'na', 'bina', 'नहीं', 'नही', 'نہیں',
]);

const PRE_NEGATION_ONLY = new Set([
  'not', 'no', 'never', 'neither', 'hardly', 'barely', 'without', 'cant', "can't",
  'dont', "don't", 'didnt', "didn't", 'doesnt', "doesn't", 'wasnt', "wasn't", 'isnt', "isn't",
  'arent', "aren't", 'wont', "won't", 'bina',
]);

const HINGLISH_POST_NEGATIONS = new Set(['nahi', 'mat', 'नहीं', 'نہیں']);

/**
 * Normalizes common Roman Hindi/Hinglish spelling variants to canonical forms.
 */
export function normalizeHinglish(text = '') {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => HINGLISH_VARIANTS[token] || token)
    .join(' ');
}

/**
 * Detects the dominant language/script of a text sample.
 * Returns: 'en' | 'hi-Latn' | 'hi' | 'ur' | 'ar' | 'mixed'
 */
export function detectLanguageAndScript(text = '') {
  const raw = String(text || '').trim();
  if (!raw) return 'mixed';

  const devanagariMatches = raw.match(/[\u0900-\u097F]/g)?.length || 0;
  const urduSpecificMatches = raw.match(/[ٹڈڑںےۓہھپچژگ]/g)?.length || 0;
  const arabicScriptMatches = raw.match(/[\u0600-\u06FF]/g)?.length || 0;
  const latinMatches = raw.match(/[a-zA-Z]/g)?.length || 0;
  const totalAlpha = devanagariMatches + arabicScriptMatches + latinMatches;

  if (totalAlpha === 0) return 'mixed';

  if (devanagariMatches / totalAlpha > 0.45) return 'hi';
  if (arabicScriptMatches / totalAlpha > 0.45) {
    return urduSpecificMatches > 0 ? 'ur' : 'ar';
  }
  if (latinMatches / totalAlpha > 0.7) {
    const tokens = normalizeHinglish(raw).split(/\s+/).filter(Boolean);
    if (!tokens.length) return 'en';
    const hinglishHits = tokens.filter((t) => HINGLISH_MARKERS.has(t)).length;
    const ratio = hinglishHits / tokens.length;
    if (ratio >= 0.08 || (tokens.length >= 6 && hinglishHits >= 2)) {
      return 'hi-Latn';
    }
    return 'en';
  }
  return 'mixed';
}

/**
 * Extracts informative content tokens for per-user mood weights & personal themes.
 */
export function extractInformativeTokens(text = '') {
  const normalized = normalizeHinglish(text);
  if (!normalized) return [];
  return normalized
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && tok.length <= 32 && !STOPWORDS.has(tok) && !/^\d+$/.test(tok));
}

const THEME_DEFS = [
  {
    id: 'sleep',
    label: 'Sleep & Rest',
    tag: 'sleep',
    terms: ['neend', 'sleep', 'insomnia', 'soya', 'soti', 'utha', 'late', 'raat', 'subah', 'thakan', 'drained', 'नींद', 'रात', 'نیند'],
    prompt: 'What kept your mind busy before you tried to fall asleep?',
    titles: ['After a restless night', 'A slow morning after late sleep', 'Between sleep and quiet thoughts'],
  },
  {
    id: 'relationships',
    label: 'Relationships',
    tag: 'relationships',
    terms: ['call', 'message', 'reply', 'usne', 'uska', 'uski', 'usse', 'usko', 'baat', 'batein', 'pyaar', 'mohabbat', 'ishq', 'love', 'dil', 'miss', 'yaad', 'yaadein', 'chhod', 'chor', 'family', 'friend', 'partner', 'रिश्ता', 'याद', 'محبت'],
    prompt: 'If you could say one honest sentence without worrying about their reply, what would it be?',
    titles: ['Unanswered messages & quiet thoughts', 'Things left unsaid between us', 'Reflecting on distance and closeness'],
  },
  {
    id: 'solitude',
    label: 'Solitude',
    tag: 'solitude',
    terms: ['tanhai', 'alone', 'lonely', 'loneliness', 'solitude', 'khamoshi', 'silence', 'silent', 'koi nahi', 'no one', 'अकेला', 'तन्हाई', 'تنہائی'],
    prompt: 'Does being alone right now feel heavy, or is part of it asking for quiet space?',
    titles: ['Sitting with solitude', 'Notes from a quiet room', 'When silence feels louder'],
  },
  {
    id: 'anxiety',
    label: 'Overthinking',
    tag: 'overthinking',
    terms: ['anxiety', 'overthinking', 'tension', 'stress', 'dar', 'ghabra', 'dimag', 'pareshan', 'bechain', 'chain', 'restless', 'worried', 'worrying', 'चिंता', 'बेचैनी', 'پریشانی'],
    prompt: 'Which one thought is taking up the most space right now — and is it fact or fear?',
    titles: ['Untangling a crowded mind', 'Thoughts that kept looping', 'Trying to find stillness in the noise'],
  },
  {
    id: 'pain',
    label: 'Heavy Feelings',
    tag: 'reflection',
    terms: ['dard', 'pain', 'chot', 'hurt', 'bura', 'kharab', 'toot', 'tut', 'rona', 'rote', 'roya', 'cry', 'crying', 'dukh', 'dukhi', 'sad', 'sadness', 'udaas', 'दर्द', 'दुख', 'درد'],
    prompt: 'You have carried a lot into this page. What part of it felt hardest to put into words?',
    titles: ['A heavy page to put down', 'Writing through the ache', 'Letting the weight out in words'],
  },
  {
    id: 'gratitude',
    label: 'Gratitude',
    tag: 'gratitude',
    terms: ['shukriya', 'thanks', 'thank', 'grateful', 'gratitude', 'blessed', 'dua', 'upar wala', 'bhagwan', 'allah', 'khuda', 'शुक्रिया', 'شکریہ'],
    prompt: 'What small detail made this moment feel lighter? Capture it so future-you can return to it.',
    titles: ['Small things worth keeping', 'A quiet moment of gratitude', 'What felt good today'],
  },
  {
    id: 'peace',
    label: 'Peace',
    tag: 'peace',
    terms: ['sukoon', 'shanti', 'peace', 'calm', 'quiet', 'serene', 'relax', 'achha', 'halka', 'better', 'relief', 'सुकून', 'शांति', 'سکون'],
    prompt: 'What helped bring even a little calm today? Notice what worked for you.',
    titles: ['A moment of sukoon', 'Finding a calmer rhythm', 'When things felt a bit lighter'],
  },
  {
    id: 'hope',
    label: 'Hope',
    tag: 'hope',
    terms: ['umeed', 'hope', 'dream', 'sapna', 'future', 'koshish', 'kosis', 'himmat', 'strength', 'tomorrow', 'hopeful', 'उम्मीद', 'امید'],
    prompt: 'What is one gentle step forward that feels possible tomorrow?',
    titles: ['Holding onto a small hope', 'Looking past today', 'A quiet step forward'],
  },
  {
    id: 'work',
    label: 'Work & Study',
    tag: 'life',
    terms: ['exam', 'study', 'padhai', 'college', 'office', 'job', 'work', 'kaam', 'kam', 'project', 'career', 'meeting', 'deadline', 'team'],
    prompt: 'Which part of your day drained your energy, and which part gave you focus?',
    titles: ['Balancing work and headspace', 'Between deadlines and feelings', 'A day of effort and distraction'],
  },
];

const HEAVY_CUE_RE = /\b(zinda|marne|khatam|bach hi na|give up|no point|end it|self harm|suicide)\b/i;
const COGNITIVE_RE = /\b(kyoki|because|reason|samajh|realize|socha|soch|lagta|wajah|matlab|mtlb|perhaps|maybe|wonder)\b/gi;
const FIRST_PERSON_RE = /\b(i|me|my|mine|myself|main|mai|mene|maine|mera|meri|mere|mujhe|mujhse|mujhko|apna|apni|apne|khud)\b/gi;

function countTermHits(normalized, terms) {
  let hits = 0;
  for (const term of terms) {
    if (term.includes(' ')) {
      if (normalized.includes(term)) hits += 2;
      continue;
    }
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const isAscii = /^[a-z0-9']+$/i.test(term);
    const re = isAscii ? new RegExp(`\\b${escaped}\\b`, 'g') : new RegExp(escaped, 'g');
    const matches = normalized.match(re);
    if (matches) hits += matches.length;
  }
  return hits;
}

/**
 * Negation-aware sentiment & pronoun metric extraction.
 * Correctly handles both English pre-negation ("not happy", "no peace") and
 * Hinglish post-negation ("achha nahi", "sukoon nhi", "neend nahi aayi").
 */
export function extractSentimentMetrics(text = '') {
  const normalized = normalizeHinglish(text);
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const wordCount = tokens.length;

  let posHits = 0;
  let negHits = 0;
  let negatedPosCount = 0;
  let negatedNegCount = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const isPos = POSITIVE_TERMS.has(tok);
    const isNeg = NEGATIVE_TERMS.has(tok);
    if (!isPos && !isNeg) continue;

    // Look back 1..2 tokens for English/generic pre-negation ("not very happy", "no peace")
    let isPreNegated = false;
    for (let j = Math.max(0, i - 2); j < i; j++) {
      if (PRE_NEGATION_ONLY.has(tokens[j])) {
        isPreNegated = true;
        break;
      }
    }

    // Look forward 1..2 tokens for Hinglish/Hindi/Urdu post-negation ("achha nahi laga", "sukoon hi nahi")
    let isPostNegated = false;
    if (!isPreNegated) {
      for (let j = i + 1; j <= Math.min(tokens.length - 1, i + 2); j++) {
        if (HINGLISH_POST_NEGATIONS.has(tokens[j]) || NEGATION_TOKENS.has(tokens[j]) && !PRE_NEGATION_ONLY.has(tokens[j])) {
          isPostNegated = true;
          break;
        }
      }
    }

    const negated = isPreNegated || isPostNegated;
    if (isPos) {
      if (negated) {
        // "achha nahi" / "not calm" flips polarity toward negative weight
        negHits += 1;
        negatedPosCount += 1;
      } else {
        posHits += 1;
      }
    } else if (isNeg) {
      if (negated) {
        // "bura nahi" / "not sad" softens negative instead of adding negative
        posHits += 0.5;
        negatedNegCount += 1;
      } else {
        negHits += 1;
      }
    }
  }

  const cogHits = normalized.match(COGNITIVE_RE)?.length || 0;
  const fpHits = normalized.match(FIRST_PERSON_RE)?.length || 0;

  return {
    wordCount,
    posHits,
    negHits,
    negatedPosCount,
    negatedNegCount,
    cogHits,
    fpHits,
    posRate: wordCount > 0 ? posHits / wordCount : 0,
    negRate: wordCount > 0 ? negHits / wordCount : 0,
    fpRatio: wordCount > 0 ? fpHits / wordCount : 0,
  };
}

/**
 * Per-user Naive Bayes mood scorer trained ONLY on that user's confirmed moods.
 * Activates when the user has >= 2 confirmed mood entries with matching words.
 */
function scorePersonalMood(tokens, profile) {
  const moodCounts = profile?.moodCounts;
  const weights = profile?.moodWordWeights;
  if (!moodCounts || !weights || !tokens.length) return null;

  const activeMoods = ALLOWED_MOODS.filter((m) => Number(moodCounts[m]) > 0 && weights[m]);
  const totalConfirmed = activeMoods.reduce((sum, m) => sum + Number(moodCounts[m] || 0), 0);
  if (totalConfirmed < 2 || activeMoods.length < 1) return null;

  // Build shared vocabulary for Laplace smoothing
  const vocab = new Set();
  const moodTotals = {};
  for (const m of activeMoods) {
    const bucket = weights[m] || {};
    let total = 0;
    for (const [word, c] of Object.entries(bucket)) {
      const count = Number(c) || 0;
      if (count > 0) {
        vocab.add(word);
        total += count;
      }
    }
    moodTotals[m] = total;
  }
  const vocabSize = vocab.size;
  if (vocabSize === 0) return null;

  let overlapCount = 0;
  for (const tok of tokens) {
    if (vocab.has(tok)) overlapCount += 1;
  }
  if (overlapCount < 1) return null;

  const scores = activeMoods.map((mood) => {
    const prior = (Number(moodCounts[mood]) + 0.5) / (totalConfirmed + 0.5 * activeMoods.length);
    let logProb = Math.log(prior);
    const bucket = weights[mood] || {};
    const denom = (moodTotals[mood] || 0) + vocabSize;
    for (const tok of tokens) {
      if (!vocab.has(tok)) continue;
      const count = Number(bucket[tok]) || 0;
      logProb += Math.log((count + 1) / denom);
    }
    return { mood, logProb };
  });

  scores.sort((a, b) => b.logProb - a.logProb);
  // Compute softmax confidence delta over active moods
  const maxLog = scores[0].logProb;
  const expSum = scores.reduce((acc, s) => acc + Math.exp(s.logProb - maxLog), 0);
  const probability = expSum > 0 ? 1 / expSum : 0;

  return {
    mood: scores[0].mood,
    probability,
    totalConfirmed,
    overlapCount,
  };
}

/**
 * Compares the current draft against the user's own rolling baseline.
 */
function computeRelativeTone(metrics, baseline) {
  const entryCount = Number(baseline?.entryCount) || 0;
  if (entryCount < 10) return null;

  const negStd = Math.max(Number(baseline?.negRateStd) || 0, 0.008);
  const fpStd = Math.max(Number(baseline?.fpStd) || 0, 0.02);
  const zNeg = (metrics.negRate - (Number(baseline?.negRateMean) || 0)) / negStd;
  const zFp = (metrics.fpRatio - (Number(baseline?.fpMean) || 0)) / fpStd;

  if (zNeg >= 1.2 || (zNeg >= 0.8 && zFp >= 1.0)) {
    return { state: 'heavier', label: 'Heavier than your usual', zNeg, zFp };
  }
  if (zNeg <= -0.9 && metrics.posRate >= (Number(baseline?.posRateMean) || 0)) {
    return { state: 'lighter', label: 'Lighter than your usual', zNeg, zFp };
  }
  return { state: 'typical', label: 'Your usual rhythm', zNeg, zFp };
}

/**
 * Generates at most 1 calm, practical writing-skill tip when clearly helpful.
 */
function getWritingSkillTip(raw, wordCount) {
  if (wordCount < 60) return null;

  // 1. Long run-on sentence check (helps readability & emotional pacing)
  const sentences = raw.split(/[.!?।\n]+/).map((s) => s.trim()).filter(Boolean);
  const longestSentence = sentences.reduce(
    (max, s) => Math.max(max, s.split(/\s+/).filter(Boolean).length),
    0,
  );
  if (longestSentence >= 48) {
    return {
      type: 'pacing',
      text: `One sentence runs ${longestSentence} words — splitting it with a full stop can help the emotion land clearer.`,
    };
  }

  // 2. Wall of text check
  const paragraphs = raw.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const longestPara = paragraphs.reduce(
    (max, p) => Math.max(max, p.split(/\s+/).filter(Boolean).length),
    0,
  );
  if (longestPara >= 160 && paragraphs.length <= 1) {
    return {
      type: 'structure',
      text: 'Adding a paragraph break where your thought or time shifts makes this easier to revisit later.',
    };
  }

  // 3. Repeated filler word check in longer drafts
  if (wordCount >= 100) {
    const fillerWords = new Set(['fr', 'phir', 'and', 'but', 'like', 'very', 'actually', 'basically', 'just']);
    const counts = {};
    for (const tok of raw.toLowerCase().match(/[a-z]{2,}/g) || []) {
      if (fillerWords.has(tok)) counts[tok] = (counts[tok] || 0) + 1;
    }
    const topFiller = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (topFiller && topFiller[1] >= Math.max(6, Math.ceil(wordCount * 0.05))) {
      return {
        type: 'repetition',
        text: `Gentle polish: "${topFiller[0]}" appears ${topFiller[1]} times — varying transitions can sharpen your voice.`,
      };
    }
  }

  return null;
}

/**
 * Analyzes a draft locally and returns mood, personal baseline comparison,
 * themes (global + user's own recurring life topics), suggested tags,
 * contextual prompt, smart title suggestions, and optional writing-skill tip.
 *
 * Fully backward-compatible with `analyzeDraft(content, { existingTags })`.
 */
export function analyzeDraft(content = '', { existingTags = [], profile = null, selectedMood = null } = {}) {
  const raw = String(content || '').trim();
  const wordCount = raw ? raw.split(/\s+/).filter(Boolean).length : 0;

  if (wordCount < 8) {
    return {
      wordCount,
      mood: selectedMood || null,
      moodSource: selectedMood ? 'confirmed' : null,
      confidence: selectedMood ? 1 : 0,
      language: detectLanguageAndScript(raw),
      relativeTone: null,
      calibration: {
        entryCount: Number(profile?.baseline?.entryCount) || 0,
        targetEntries: 15,
        stage: (Number(profile?.baseline?.entryCount) || 0) >= 15 ? 'personalized' : 'calibrating',
      },
      themes: [],
      suggestedTags: [],
      prompt: null,
      titleSuggestions: [],
      writingTip: null,
      isSensitive: false,
      isHeavyCue: false,
    };
  }

  const normalized = normalizeHinglish(raw);
  const language = detectLanguageAndScript(raw);
  const metrics = extractSentimentMetrics(raw);
  const infoTokens = extractInformativeTokens(raw);

  // Score built-in global themes
  const scoredThemes = THEME_DEFS.map((def) => ({
    ...def,
    score: countTermHits(normalized, def.terms),
  }))
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score);

  // Also check user's personal learned life themes (if calibrated)
  const personalMatches = [];
  if (Array.isArray(profile?.personalThemes) && profile.personalThemes.length > 0) {
    for (const term of profile.personalThemes) {
      const hits = countTermHits(normalized, [term]);
      if (hits > 0 && !scoredThemes.some((t) => t.tag === term || t.id === term)) {
        personalMatches.push({
          id: `personal:${term}`,
          label: term[0].toUpperCase() + term.slice(1),
          tag: term,
          score: hits,
          isPersonal: true,
        });
      }
    }
    personalMatches.sort((a, b) => b.score - a.score);
  }

  const topThemes = [...scoredThemes.slice(0, 3)];
  if (topThemes.length < 3 && personalMatches.length > 0) {
    topThemes.push(...personalMatches.slice(0, 3 - topThemes.length));
  }

  // Heavy cue & rate-normalized sensitivity (scales fairly across 40-word quotes & 900-word diaries)
  const isHeavyCue = HEAVY_CUE_RE.test(normalized);
  const relativeTone = computeRelativeTone(metrics, profile?.baseline);
  const isSensitive =
    isHeavyCue ||
    metrics.negHits >= 5 ||
    (wordCount >= 35 && metrics.negRate >= 0.08 && metrics.negHits >= 3) ||
    Boolean(relativeTone?.state === 'heavier' && metrics.negHits >= 2);

  // Lexicon-based baseline mood estimate (now negation-aware!)
  let lexiconMood = 'Reflective';
  if (isHeavyCue) {
    lexiconMood = 'Heavy';
  } else if (scoredThemes[0]?.id === 'anxiety' && metrics.negHits >= 1) {
    lexiconMood = 'Restless';
  } else if (scoredThemes[0]?.id === 'gratitude' && metrics.posHits >= metrics.negHits) {
    lexiconMood = 'Calm';
  } else if (metrics.posHits > metrics.negHits + 1) {
    lexiconMood = 'Calm';
  } else if (metrics.negHits > metrics.posHits + 1) {
    lexiconMood = 'Heavy';
  } else if (metrics.posHits > 0 && metrics.negHits > 0) {
    lexiconMood = 'Mixed';
  } else if (scoredThemes[0]?.id === 'hope' && metrics.posHits >= metrics.negHits) {
    lexiconMood = 'Hopeful';
  } else if (metrics.cogHits >= 2) {
    lexiconMood = 'Reflective';
  } else if (scoredThemes[0]?.id === 'sleep') {
    lexiconMood = 'Tired';
  }

  // Personal Naive Bayes override (strictly from THIS user's confirmed mood tags!)
  const personalNB = scorePersonalMood(infoTokens, profile);
  let mood = lexiconMood;
  let moodSource = 'baseline';
  let confidence = 0.55;

  if (selectedMood && ALLOWED_MOODS.includes(selectedMood)) {
    mood = selectedMood;
    moodSource = 'confirmed';
    confidence = 1;
  } else if (isHeavyCue) {
    // Safety-critical grounding cues always stay visible regardless of calibration
    mood = 'Heavy';
    moodSource = 'baseline';
    confidence = 0.9;
  } else if (personalNB && personalNB.overlapCount >= 2 && personalNB.probability >= 0.58) {
    mood = personalNB.mood;
    moodSource = 'personal';
    confidence = Math.min(0.95, Number(personalNB.probability.toFixed(2)));
  } else if (relativeTone?.state === 'heavier' && lexiconMood === 'Reflective' && metrics.negHits >= 2) {
    mood = 'Heavy';
    moodSource = 'personal';
    confidence = 0.72;
  } else if (relativeTone?.state === 'lighter' && lexiconMood === 'Reflective' && metrics.posHits >= 1) {
    mood = 'Calm';
    moodSource = 'personal';
    confidence = 0.7;
  }

  // Suggest up to 4 tags not already added
  const existingSet = new Set(
    (Array.isArray(existingTags) ? existingTags : []).map((t) => String(t).toLowerCase().replace(/^#+/, '')),
  );
  const suggestedTags = [];
  for (const theme of topThemes) {
    if (theme.tag && !existingSet.has(theme.tag) && !suggestedTags.includes(theme.tag)) {
      suggestedTags.push(theme.tag);
    }
  }
  if (isSensitive && !existingSet.has('sensitive') && !suggestedTags.includes('sensitive')) {
    suggestedTags.push('sensitive');
  }

  // Pick 1 calm, contextual prompt (respects prompt types THIS user repeatedly dismisses)
  const dismissedCounts = profile?.dismissedPromptTypes || {};
  let prompt = null;
  if (wordCount >= 80) {
    if (isHeavyCue) {
      prompt = {
        type: 'grounding',
        text: 'This feels like a lot to carry alone. Pause for one slow breath — and consider reaching out to someone you trust today.',
      };
    } else {
      const fpBaseline = Number(profile?.baseline?.entryCount) >= 10
        ? (Number(profile?.baseline?.fpMean) || 0.06) + Math.max(Number(profile?.baseline?.fpStd) || 0.02, 0.015) * 1.1
        : 0.085;
      if (
        metrics.fpRatio > fpBaseline &&
        metrics.negHits >= 2 &&
        topThemes[0]?.id === 'pain' &&
        (Number(dismissedCounts.perspective) || 0) < 3
      ) {
        prompt = {
          type: 'perspective',
          text: 'You have poured a lot into these lines. If a close friend wrote this page today, what gentle thing would you tell them?',
        };
      } else {
        const candidateTheme = scoredThemes.find(
          (t) => t.prompt && (Number(dismissedCounts[t.id]) || 0) < 3,
        );
        if (candidateTheme) {
          prompt = {
            type: candidateTheme.id,
            text: candidateTheme.prompt,
          };
        }
      }
    }
  }

  // Smart title suggestions (up to 3 distinct, editable lines)
  const titleSuggestions = [];
  if (wordCount >= 25 && scoredThemes.length > 0) {
    if (scoredThemes.length >= 2) {
      const a = scoredThemes[0].id;
      const b = scoredThemes[1].id;
      if ((a === 'sleep' && b === 'relationships') || (a === 'relationships' && b === 'sleep')) {
        titleSuggestions.push('Late night & unanswered thoughts');
      } else if ((a === 'sleep' && b === 'pain') || (a === 'pain' && b === 'sleep')) {
        titleSuggestions.push('A heavy morning after little sleep');
      } else if ((a === 'anxiety' && b === 'work') || (a === 'work' && b === 'anxiety')) {
        titleSuggestions.push('Overthinking through a busy day');
      }
    }
    for (const theme of scoredThemes) {
      for (const candidate of theme.titles || []) {
        if (!titleSuggestions.includes(candidate) && titleSuggestions.length < 3) {
          titleSuggestions.push(candidate);
          break;
        }
      }
    }
  }

  const entryCount = Number(profile?.baseline?.entryCount) || 0;
  const writingTip = isHeavyCue ? null : getWritingSkillTip(raw, wordCount);

  return {
    wordCount,
    mood,
    moodSource,
    confidence,
    language,
    relativeTone,
    calibration: {
      entryCount,
      targetEntries: 15,
      stage: entryCount >= 15 || (personalNB?.totalConfirmed || 0) >= 5 ? 'personalized' : 'calibrating',
    },
    themes: topThemes.map((t) => ({ id: t.id, label: t.label, score: t.score, isPersonal: Boolean(t.isPersonal) })),
    suggestedTags: suggestedTags.slice(0, 4),
    prompt,
    titleSuggestions: titleSuggestions.slice(0, 3),
    writingTip,
    isSensitive,
    isHeavyCue,
  };
}
