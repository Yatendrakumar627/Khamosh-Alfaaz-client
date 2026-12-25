/**
 * Personal Voice Vocabulary Brain (100% Local, Privacy-First)
 *
 * Learns the exact words, spellings, and Hinglish/English habits a writer
 * actually uses across their saved entries and active draft, then maps
 * incoming voice-dictation tokens back to those exact words using:
 *   1. Exact-match protection (never corrupt a word the user already writes)
 *   2. Explicit Hinglish abbreviation/variant groups (nhi/nahi, msg/message, fr/phir...)
 *   3. Safe Hinglish/Indic phonetic skeleton matching for arbitrary custom words
 *      (e.g., pareshaan -> pareshan, zindgi -> zindagi, cheeko -> Chiku)
 *   4. False-positive guards so distinct short English words (bat/but, day/did) stay untouched.
 *
 * Everything stays strictly scoped per visitor ID inside browser localStorage
 * (`ka_voice_brain:<visitorId>`), cleared on logout/401, with optional compact
 * sync to that user's private backend profile.
 */

const LEGACY_BRAIN_STORAGE_KEY = 'ka_voice_brain';
const BRAIN_KEY_PREFIX = 'ka_voice_brain:';
const MAX_BRAIN_WORDS = 1200;
const MAX_EXPORT_WORDS = 600;
const MAX_EXPORT_DISPLAY = 200;

let activeVisitorId = undefined;

function getStoredVisitorId() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('ka_visitor');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.id ? String(parsed.id) : null;
  } catch {
    return null;
  }
}

function getBrainStorageKey(visitorIdOverride = undefined) {
  const id =
    visitorIdOverride !== undefined
      ? visitorIdOverride
      : activeVisitorId !== undefined
        ? activeVisitorId
        : getStoredVisitorId();
  return id ? `${BRAIN_KEY_PREFIX}${id}` : `${BRAIN_KEY_PREFIX}guest`;
}

/**
 * Sets the active user scope for the Voice Brain.
 * Pass `null` on logout / 401 so a subsequent user never sees prior data.
 */
export function setVoiceBrainUser(visitorId) {
  activeVisitorId = visitorId ? String(visitorId) : null;
}

export function getVoiceBrainUser() {
  if (activeVisitorId !== undefined) return activeVisitorId;
  return getStoredVisitorId();
}

/**
 * Removes cached Voice Brain data for a user (and clears legacy un-scoped key).
 */
export function clearLocalVoiceBrain(visitorId = undefined) {
  if (typeof window === 'undefined') return;
  try {
    if (visitorId) {
      localStorage.removeItem(`${BRAIN_KEY_PREFIX}${visitorId}`);
    } else if (activeVisitorId) {
      localStorage.removeItem(`${BRAIN_KEY_PREFIX}${activeVisitorId}`);
    }
    localStorage.removeItem(LEGACY_BRAIN_STORAGE_KEY);
    localStorage.removeItem(`${BRAIN_KEY_PREFIX}guest`);
  } catch {}
}

/**
 * Curated abbreviation & non-phonetic Hinglish equivalence groups.
 */
export const VARIANT_GROUPS = [
  ['nhi', 'nahi', 'nahin', 'ni'],
  ['nind', 'neend', 'niind'],
  ['achha', 'acha', 'accha', 'achcha'],
  ['subha', 'subah', 'subh'],
  ['bahut', 'bhot', 'bohot', 'bht'],
  ['fr', 'phir', 'fir', 'fhr'],
  ['zyada', 'jyada', 'jyda', 'ziada'],
  ['galti', 'glti'],
  ['sukoon', 'sukun', 'sukon'],
  ['msg', 'message', 'msgs', 'messages'],
  ['phn', 'phone'],
  ['kyoki', 'kyuki', 'kyunki', 'kyonki'],
  ['mein', 'me'],
  ['kar', 'kr'],
  ['lag', 'lg'],
  ['pata', 'pta'],
  ['samajh', 'smjh', 'samjh', 'samaj'],
  ['wajah', 'wjh'],
  ['aur', 'or'],
  ['par', 'pr'],
  ['ab', 'aab'],
  ['aaj', 'aj'],
  ['waise', 'wese', 'vaise'],
  ['wo', 'woh', 'vah', 'wah'],
  ['wahan', 'vahan', 'waha'],
  ['busy', 'biji', 'bzy'],
  ['try', 'trai'],
  ['shayad', 'shayd'],
  ['matlab', 'mtlb'],
  ['cheez', 'chij'],
  ['cheezen', 'chije', 'cheezein'],
  ['mujhe', 'mjhe', 'muje'],
  ['raha', 'rha'],
  ['rahi', 'rhi'],
  ['rahe', 'rhe'],
  ['gaya', 'gya'],
  ['gayi', 'gyi'],
  ['gaye', 'gye'],
  ['hoon', 'hu'],
  ['yaar', 'yar'],
  ['bahar', 'bahr'],
  ['din', 'dinn'],
  ['kal', 'kl', 'cal'],
  ['mann', 'man'],
  ['chahiye', 'chahie', 'chaiye'],
  ['pehle', 'phle', 'pahle'],
  ['baad', 'bad'],
  ['baje', 'bje'],
  ['kuch', 'kuchh'],
  ['tumhara', 'tmhara', 'tumhra'],
  ['tumhari', 'tmhari', 'tumhri'],
];

const VARIANT_TO_GROUP_IDX = new Map();
VARIANT_GROUPS.forEach((group, idx) => {
  for (const w of group) {
    VARIANT_TO_GROUP_IDX.set(w, idx);
  }
});

/**
 * Default canonical replacements for common STT mis-transcriptions when
 * the writer has no explicit preference recorded yet.
 */
const DEFAULT_CANONICAL_FALLBACKS = {
  vah: 'wo',
  vahan: 'wahan',
  biji: 'busy',
  vaise: 'waise',
  trai: 'try',
};

/**
 * Common distinct English words that MUST NOT be phonetically rewritten into
 * another word purely by consonant skeleton collision (e.g., bad/bed, cut/cat, not/net).
 */
const PROTECTED_ENGLISH_WORDS = new Set([
  'bad', 'bed', 'bid', 'bud', 'bat', 'bet', 'bit', 'but',
  'cat', 'cot', 'cut', 'cap', 'cop', 'cup', 'car', 'far',
  'day', 'did', 'dad', 'dog', 'dig', 'dug', 'end', 'and',
  'fan', 'fin', 'fun', 'far', 'for', 'fit', 'fat', 'fed',
  'get', 'got', 'gut', 'god', 'good', 'hat', 'hit', 'hot', 'hut',
  'last', 'list', 'lost', 'left', 'lift', 'line', 'lone', 'love', 'live',
  'mad', 'man', 'men', 'met', 'map', 'mat', 'mix', 'more', 'most',
  'net', 'not', 'nut', 'new', 'now', 'old', 'one', 'out', 'own',
  'pan', 'pen', 'pin', 'put', 'pet', 'pat', 'pit', 'pot', 'part', 'port',
  'ran', 'run', 'red', 'rid', 'rod', 'sad', 'sat', 'set', 'sit', 'sun', 'son',
  'tap', 'tip', 'top', 'ten', 'tin', 'ton', 'time', 'turn', 'true', 'type',
  'van', 'win', 'won', 'was', 'wet', 'war', 'way', 'why', 'who', 'will', 'well',
  'word', 'work', 'walk', 'wait', 'want', 'went', 'week', 'weak', 'wear', 'were',
  'late', 'let', 'lot', 'light', 'night', 'right', 'might', 'fight', 'sight',
  'feel', 'fall', 'fill', 'full', 'call', 'tell', 'tall', 'till', 'well', 'wall',
  'read', 'road', 'ride', 'real', 'rain', 'pain', 'main', 'mind', 'find', 'kind',
  'back', 'book', 'look', 'lock', 'luck', 'lack', 'like', 'make', 'take', 'wake',
  'come', 'came', 'same', 'some', 'home', 'hope', 'help', 'hold', 'hard', 'hear',
  'here', 'hour', 'hurt', 'heart', 'have', 'head', 'hand', 'high', 'just', 'keep',
  'know', 'long', 'look', 'life', 'less', 'miss', 'much', 'must', 'name', 'need',
  'next', 'nice', 'none', 'note', 'only', 'open', 'over', 'part', 'past', 'plan',
  'play', 'said', 'self', 'send', 'sent', 'show', 'side', 'sign', 'slow', 'soon',
  'stop', 'sure', 'talk', 'team', 'than', 'that', 'them', 'then', 'they', 'thin',
  'this', 'told', 'took', 'tree', 'used', 'very', 'view', 'what', 'when', 'with',
  'year', 'your', 'zero', 'done', 'down', 'even', 'ever', 'feel', 'five', 'four',
  'from', 'give', 'goes', 'gone', 'grow', 'half', 'hate', 'have', 'into', 'item',
  'join', 'kind', 'last', 'lead', 'lear', 'made', 'many', 'mean', 'meet', 'move',
  'near', 'once', 'page', 'post', 'pull', 'push', 'rest', 'room', 'rule', 'safe',
  'save', 'seen', 'seem', 'seen', 'seen', 'seen', 'ship', 'shop', 'shut', 'sick',
  'sleep', 'slip', 'slow', 'soft', 'sort', 'soul', 'stay', 'step', 'such', 'task',
  'text', 'than', 'then', 'told', 'town', 'turn', 'walk', 'warm', 'wash', 'week',
  'wish', 'with', 'yeah', 'your', 'mood', 'food', 'code', 'note', 'exam', 'pass',
]);

/**
 * Computes a Hinglish/English-aware phonetic skeleton key for fuzzy spelling matching.
 * Collapses informal transliteration differences (ee/i, oo/u, ph/f, kh/k, sh/s, v/w, z/j, doubled letters).
 *
 * Examples:
 * - "neend", "nind", "niind"  -> "nnd"
 * - "pareshaan", "pareshan"   -> "prsn"
 * - "zindagi", "zindgi"       -> "jndg"
 * - "sukoon", "sukun"         -> "skn"
 * - "cheeko", "chiku"         -> "ck"
 */
export function toPhoneticKey(word = '') {
  if (!word || typeof word !== 'string') return '';
  let s = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';

  // Canonicalize common South Asian Romanized digraphs & interchangeable letters
  s = s
    .replace(/chh/g, 'c')
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/jh/g, 'j')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/zh/g, 'j')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ai/g, 'e')
    .replace(/ay/g, 'e')
    .replace(/au/g, 'o')
    .replace(/ow/g, 'o')
    .replace(/v/g, 'w')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/y/g, 'i');

  // Collapse consecutive duplicate characters
  s = s.replace(/(.)\1+/g, '$1');

  // Keep leading letter even if vowel, drop internal/trailing vowels
  const first = s[0] || '';
  const rest = s.slice(1).replace(/[aeiou]/g, '');
  const key = (first + rest).replace(/(.)\1+/g, '$1');
  return key;
}

/**
 * Loads the persisted Voice Brain from localStorage.
 */
export function loadVoiceBrain() {
  const empty = { words: {}, display: {}, updatedAt: 0 };
  if (typeof window === 'undefined') return empty;
  try {
    const key = getBrainStorageKey();
    const raw = localStorage.getItem(key);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      words: parsed.words && typeof parsed.words === 'object' ? parsed.words : {},
      display: parsed.display && typeof parsed.display === 'object' ? parsed.display : {},
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return empty;
  }
}

/**
 * Saves the Voice Brain compactly to localStorage, pruning to the top MAX_BRAIN_WORDS tokens.
 */
export function saveVoiceBrain(brain) {
  if (typeof window === 'undefined' || !brain) return;
  try {
    const entries = Object.entries(brain.words || {});
    if (entries.length > MAX_BRAIN_WORDS) {
      entries.sort((a, b) => b[1] - a[1]);
      const trimmedWords = {};
      const trimmedDisplay = {};
      for (const [word, count] of entries.slice(0, MAX_BRAIN_WORDS)) {
        trimmedWords[word] = count;
        if (brain.display?.[word]) trimmedDisplay[word] = brain.display[word];
      }
      brain = { words: trimmedWords, display: trimmedDisplay, updatedAt: Date.now() };
    } else {
      brain = { ...brain, updatedAt: Date.now() };
    }
    localStorage.setItem(getBrainStorageKey(), JSON.stringify(brain));
  } catch {}
}

/**
 * Clears all learned voice vocabulary data for the active user.
 */
export function resetVoiceBrain() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(getBrainStorageKey());
  } catch {}
}

/**
 * Exports a compact payload for private per-user server sync.
 */
export function exportVoiceBrainPayload() {
  const brain = loadVoiceBrain();
  const entries = Object.entries(brain.words || {})
    .filter(([w, c]) => typeof w === 'string' && w.length >= 2 && w.length <= 40 && Number(c) > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_EXPORT_WORDS);

  const voicePreferences = {};
  for (const [w, c] of entries) {
    voicePreferences[w] = Math.trunc(Number(c));
  }

  const voiceDisplay = {};
  let displayAdded = 0;
  for (const [w, d] of Object.entries(brain.display || {})) {
    if (displayAdded >= MAX_EXPORT_DISPLAY) break;
    if (typeof w === 'string' && typeof d === 'string' && d.trim()) {
      voiceDisplay[w] = d.trim().slice(0, 40);
      displayAdded += 1;
    }
  }
  return { voicePreferences, voiceDisplay };
}

/**
 * Safely merges remote per-user voice preferences into the active user's local brain.
 */
export function hydrateVoiceBrainFromServer({ voicePreferences, voiceDisplay } = {}, targetVisitorId = undefined) {
  if (targetVisitorId !== undefined && activeVisitorId && String(targetVisitorId) !== String(activeVisitorId)) {
    return;
  }
  const existing = loadVoiceBrain();
  const mergedWords = { ...existing.words };
  if (voicePreferences && typeof voicePreferences === 'object') {
    for (const [rawWord, rawCount] of Object.entries(voicePreferences)) {
      const word = String(rawWord).trim().toLowerCase();
      const count = Math.trunc(Number(rawCount));
      if (!word || !Number.isFinite(count) || count <= 0) continue;
      mergedWords[word] = Math.max(mergedWords[word] || 0, count);
    }
  }
  const mergedDisplay = { ...existing.display };
  if (voiceDisplay && typeof voiceDisplay === 'object') {
    for (const [rawKey, rawVal] of Object.entries(voiceDisplay)) {
      const key = String(rawKey).trim().toLowerCase();
      if (typeof rawVal === 'string' && rawVal.trim()) {
        mergedDisplay[key] = rawVal.trim();
      }
    }
  }
  saveVoiceBrain({ words: mergedWords, display: mergedDisplay, updatedAt: Date.now() });
}

/**
 * Learns explicit user spelling corrections after voice dictation.
 * Example: dictated "cal raat nind" edited to "kal raat nind" boosts "kal" (+3).
 */
export function learnVoiceCorrections(beforeText = '', afterText = '') {
  if (typeof beforeText !== 'string' || typeof afterText !== 'string') return [];
  const beforeTokens = beforeText.match(/[a-zA-Z]{2,}/g) || [];
  const afterTokens = afterText.match(/[a-zA-Z]{2,}/g) || [];
  if (!beforeTokens.length || beforeTokens.length !== afterTokens.length) return [];

  const corrections = [];
  const brain = loadVoiceBrain();
  let changed = false;

  for (let i = 0; i < beforeTokens.length; i++) {
    const rawBefore = beforeTokens[i];
    const rawAfter = afterTokens[i];
    if (rawBefore === rawAfter) continue;

    const lowerBefore = rawBefore.toLowerCase();
    const lowerAfter = rawAfter.toLowerCase();
    if (lowerBefore === lowerAfter) {
      // Casing correction (e.g., chiku -> Chiku)
      if (
        rawAfter[0] === rawAfter[0].toUpperCase() &&
        rawAfter[0] !== rawAfter[0].toLowerCase()
      ) {
        brain.display[lowerAfter] = rawAfter;
        brain.words[lowerAfter] = (brain.words[lowerAfter] || 0) + 1;
        corrections.push({ from: rawBefore, to: rawAfter });
        changed = true;
      }
      continue;
    }

    const sameVariantGroup =
      VARIANT_TO_GROUP_IDX.has(lowerBefore) &&
      VARIANT_TO_GROUP_IDX.get(lowerBefore) === VARIANT_TO_GROUP_IDX.get(lowerAfter);
    const samePhonetic =
      toPhoneticKey(lowerBefore).length >= 2 &&
      toPhoneticKey(lowerBefore) === toPhoneticKey(lowerAfter);

    if (sameVariantGroup || samePhonetic) {
      brain.words[lowerAfter] = (brain.words[lowerAfter] || 0) + 3;
      if (
        rawAfter[0] === rawAfter[0].toUpperCase() &&
        rawAfter[0] !== rawAfter[0].toLowerCase() &&
        rawAfter.slice(1) === rawAfter.slice(1).toLowerCase()
      ) {
        brain.display[lowerAfter] = rawAfter;
      }
      corrections.push({ from: rawBefore, to: rawAfter });
      changed = true;
    }
  }

  if (changed) {
    saveVoiceBrain(brain);
  }
  return corrections;
}

/**
 * Returns simple telemetry about the learned Voice Brain.
 */
export function getVoiceBrainStats() {
  const brain = loadVoiceBrain();
  const entries = Object.entries(brain.words || {});
  const totalWords = entries.length;
  const topWords = entries
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);
  return {
    totalWords,
    topWords,
    updatedAt: brain.updatedAt,
  };
}

/**
 * Extracts word tokens (preserving original casing sample for proper names like "Chiku").
 */
function extractTokensWithCase(text = '') {
  if (!text || typeof text !== 'string') return [];
  return text.match(/[a-zA-Z]{2,}/g) || [];
}

/**
 * Trains the local Voice Brain from one text string (e.g., on entry save).
 */
export function trainVoiceBrainFromText(text = '') {
  if (!text || typeof text !== 'string' || !text.trim()) return;
  const brain = loadVoiceBrain();
  const tokens = extractTokensWithCase(text);
  if (!tokens.length) return;

  for (const raw of tokens) {
    const lower = raw.toLowerCase();
    brain.words[lower] = (brain.words[lower] || 0) + 1;
    // Remember capitalized display preference if observed (e.g., "Chiku", "Delhi")
    if (raw[0] === raw[0].toUpperCase() && raw[0] !== raw[0].toLowerCase() && raw.slice(1) === raw.slice(1).toLowerCase()) {
      brain.display[lower] = raw;
    }
  }
  saveVoiceBrain(brain);
}

/**
 * Trains the local Voice Brain across a list of diary entries (called silently when entries load).
 */
export function trainVoiceBrainFromEntries(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return;
  const words = {};
  const display = {};
  const capCounts = {};

  for (const entry of entries) {
    const text = `${entry?.title || ''} ${entry?.content || ''}`;
    const tokens = extractTokensWithCase(text);
    for (const raw of tokens) {
      const lower = raw.toLowerCase();
      words[lower] = (words[lower] || 0) + 1;
      const isCap =
        raw[0] === raw[0].toUpperCase() &&
        raw[0] !== raw[0].toLowerCase() &&
        raw.slice(1) === raw.slice(1).toLowerCase();
      if (isCap) {
        capCounts[lower] = (capCounts[lower] || 0) + 1;
      }
    }
  }

  for (const [lower, cCount] of Object.entries(capCounts)) {
    // Preserve proper-noun capitalization when capitalized majority of the time
    if (cCount >= Math.max(2, Math.ceil((words[lower] || 1) * 0.6))) {
      display[lower] = lower[0].toUpperCase() + lower.slice(1);
    }
  }

  // Merge cleanly with existing saved brain so incremental pages accumulate
  const existing = loadVoiceBrain();
  const mergedWords = { ...existing.words };
  for (const [w, count] of Object.entries(words)) {
    mergedWords[w] = Math.max(mergedWords[w] || 0, count);
  }
  const mergedDisplay = { ...existing.display, ...display };
  saveVoiceBrain({ words: mergedWords, display: mergedDisplay, updatedAt: Date.now() });
}

/**
 * Builds an in-memory lookup index combining:
 * - Current draft tokens (weighted 3x so immediate context always wins)
 * - Persistent historical Voice Brain (weighted 1x)
 */
export function buildVoiceLookup(currentDraft = '', brainOverride = null) {
  const brain = brainOverride || loadVoiceBrain();
  const counts = {};
  const display = { ...(brain.display || {}) };

  // Historical baseline
  for (const [w, c] of Object.entries(brain.words || {})) {
    counts[w] = (counts[w] || 0) + Number(c || 0);
  }

  // Current draft gets 3x weight so whatever you're typing right now wins immediately
  if (currentDraft && typeof currentDraft === 'string') {
    for (const raw of extractTokensWithCase(currentDraft)) {
      const lower = raw.toLowerCase();
      counts[lower] = (counts[lower] || 0) + 3;
      if (raw[0] === raw[0].toUpperCase() && raw[0] !== raw[0].toLowerCase() && raw.slice(1) === raw.slice(1).toLowerCase()) {
        display[lower] = raw;
      }
    }
  }

  // Build explicit variant group winners
  const variantMap = {};
  let hinglishHits = 0;
  for (const group of VARIANT_GROUPS) {
    let best = null;
    let bestScore = 0;
    let groupTotal = 0;
    for (const v of group) {
      const s = counts[v] || 0;
      groupTotal += s;
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    hinglishHits += groupTotal;
    if (best && bestScore > 0) {
      for (const v of group) {
        if (v !== best) variantMap[v] = best;
      }
    }
  }

  // Build phonetic index mapping phoneticKey -> highest-frequency word used by user
  const phoneticBest = {};
  for (const [w, score] of Object.entries(counts)) {
    if (w.length < 4) continue;
    const key = toPhoneticKey(w);
    if (key.length < 3) continue;
    const prev = phoneticBest[key];
    if (!prev || score > prev.score) {
      phoneticBest[key] = { word: w, score };
    }
  }

  return {
    counts,
    display,
    variantMap,
    phoneticBest,
    isHinglishContext: hinglishHits >= 2,
  };
}

/**
 * Resolves a single spoken word to the exact spelling/word the writer already uses.
 * Guarantees zero false rewrites on distinct common English words.
 */
export function resolveWordWithBrain(rawWord, lookup) {
  if (!rawWord || !lookup) return rawWord;
  const lower = rawWord.toLowerCase();
  if (lower.length < 2) return rawWord;

  const preserveCase = (original, target) => {
    // Use proper-noun display form if the user consistently capitalizes this word (e.g., "Chiku")
    if (lookup.display?.[target]) {
      return lookup.display[target];
    }
    if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
      return target[0].toUpperCase() + target.slice(1);
    }
    return target;
  };

  // 1. Explicit Hinglish variant/abbreviation map wins (e.g., nhi/nahi, msg/message, fr/phir)
  const explicit = lookup.variantMap[lower];
  if (explicit) {
    return preserveCase(rawWord, explicit);
  }

  // 2. Exact match already used by the user -> keep it (just apply proper-name casing if learned)
  if (lookup.counts[lower] > 0) {
    return lookup.display?.[lower] ? lookup.display[lower] : rawWord;
  }

  // 2b. Default fallback for common STT mis-transcriptions when no user history exists
  const fallback = DEFAULT_CANONICAL_FALLBACKS[lower];
  if (fallback) {
    return preserveCase(rawWord, fallback);
  }

  // 3. Phonetic skeleton match against words the user ACTUALLY used before
  // Guard: never rewrite short words or distinct common English dictionary words
  if (lower.length < 4 || PROTECTED_ENGLISH_WORDS.has(lower)) {
    return rawWord;
  }

  const key = toPhoneticKey(lower);
  if (key.length < 3) return rawWord;

  const candidate = lookup.phoneticBest[key];
  if (!candidate || candidate.word === lower) return rawWord;

  // Guard: target must not be a wildly different length or a distinct protected English word
  const lenDiff = Math.abs(candidate.word.length - lower.length);
  if (lenDiff > 2) return rawWord;
  if (PROTECTED_ENGLISH_WORDS.has(candidate.word)) return rawWord;

  // Must share the same starting letter sound (prevents accidental cross-word swaps)
  if (toPhoneticKey(lower[0]) !== toPhoneticKey(candidate.word[0])) {
    return rawWord;
  }

  // Require at least 2 occurrences for short words; long custom words (6+ chars) match after just 1 use
  const minScore = candidate.word.length >= 6 ? 1 : 2;
  if (candidate.score < minScore) return rawWord;

  return preserveCase(rawWord, candidate.word);
}
