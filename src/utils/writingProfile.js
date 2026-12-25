/**
 * Per-User Writing Profile & Rolling Baseline Manager
 *
 * Isolates each user's writing style, language preference, rolling emotional
 * baseline, confirmed mood word-weights, and prompt preferences inside a
 * visitor-scoped localStorage key (`ka_writing_profile:<visitorId>`), cleared
 * on logout / 401, with compact private server sync (`< 32 KB`).
 */

import {
  ALLOWED_MOODS,
  detectLanguageAndScript,
  extractInformativeTokens,
  extractSentimentMetrics,
} from './writingInsights';
import {
  exportVoiceBrainPayload,
  hydrateVoiceBrainFromServer,
  getVoiceBrainUser,
} from './voiceBrain';

const PROFILE_KEY_PREFIX = 'ka_writing_profile:';
const VOICE_LANG_KEY_PREFIX = 'ka_voice_lang:';
const LEGACY_VOICE_LANG_KEY = 'ka_voice_lang';
const MAX_WORDS_PER_MOOD = 120;
const MAX_PERSONAL_THEMES = 20;
const MAX_DISMISSED_PROMPTS = 20;
const SYNC_DEBOUNCE_MS = 2500;

let activeVisitorId = undefined;
let syncTimer = null;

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

function resolveUserId(override = undefined) {
  if (override !== undefined) return override ? String(override) : null;
  if (activeVisitorId !== undefined) return activeVisitorId;
  return getStoredVisitorId();
}

function getProfileStorageKey(override = undefined) {
  const id = resolveUserId(override);
  return id ? `${PROFILE_KEY_PREFIX}${id}` : `${PROFILE_KEY_PREFIX}guest`;
}

export function getVoiceLangStorageKey(override = undefined) {
  const id = resolveUserId(override);
  return id ? `${VOICE_LANG_KEY_PREFIX}${id}` : LEGACY_VOICE_LANG_KEY;
}

export function getDefaultWritingProfile() {
  return {
    version: 1,
    detectedLang: 'mixed',
    preferredVoiceLang: 'hi-Latn',
    baseline: {
      entryCount: 0,
      avgWords: 0,
      fpMean: 0,
      fpStd: 0,
      negRateMean: 0,
      negRateStd: 0,
      posRateMean: 0,
      peakHour: null,
    },
    personalThemes: [],
    moodCounts: {},
    moodWordWeights: {},
    dismissedPromptTypes: {},
    updatedAt: null,
  };
}

export function setWritingProfileUser(visitorId) {
  activeVisitorId = visitorId ? String(visitorId) : null;
}

export function getWritingProfileUser() {
  return resolveUserId();
}

export function loadWritingProfile(visitorIdOverride = undefined) {
  const empty = getDefaultWritingProfile();
  if (typeof window === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(getProfileStorageKey(visitorIdOverride));
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      ...empty,
      ...parsed,
      baseline: {
        ...empty.baseline,
        ...(parsed.baseline && typeof parsed.baseline === 'object' ? parsed.baseline : {}),
      },
      personalThemes: Array.isArray(parsed.personalThemes) ? parsed.personalThemes : [],
      moodCounts: parsed.moodCounts && typeof parsed.moodCounts === 'object' ? parsed.moodCounts : {},
      moodWordWeights:
        parsed.moodWordWeights && typeof parsed.moodWordWeights === 'object'
          ? parsed.moodWordWeights
          : {},
      dismissedPromptTypes:
        parsed.dismissedPromptTypes && typeof parsed.dismissedPromptTypes === 'object'
          ? parsed.dismissedPromptTypes
          : {},
    };
  } catch {
    return empty;
  }
}

export function saveWritingProfile(profile, visitorIdOverride = undefined) {
  if (typeof window === 'undefined' || !profile) return;
  try {
    const next = {
      ...profile,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(getProfileStorageKey(visitorIdOverride), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('writing-profile-updated', { detail: { visitorId: resolveUserId(visitorIdOverride) } }));
  } catch {}
}

export function clearLocalWritingProfile(visitorId = undefined) {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (typeof window === 'undefined') return;
  try {
    if (visitorId) {
      localStorage.removeItem(`${PROFILE_KEY_PREFIX}${visitorId}`);
      localStorage.removeItem(`${VOICE_LANG_KEY_PREFIX}${visitorId}`);
    } else if (activeVisitorId) {
      localStorage.removeItem(`${PROFILE_KEY_PREFIX}${activeVisitorId}`);
      localStorage.removeItem(`${VOICE_LANG_KEY_PREFIX}${activeVisitorId}`);
    }
    localStorage.removeItem(`${PROFILE_KEY_PREFIX}guest`);
    localStorage.removeItem(LEGACY_VOICE_LANG_KEY);
  } catch {}
}

function meanAndStd(values) {
  if (!values.length) return { mean: 0, std: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return {
    mean: Math.round(mean * 10000) / 10000,
    std: Math.round(Math.sqrt(variance) * 10000) / 10000,
  };
}

function capWordMap(map, limit) {
  const entries = Object.entries(map || {})
    .filter(([k, v]) => k && Number(v) > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
  const out = {};
  for (const [k, v] of entries) {
    out[k] = Math.trunc(Number(v));
  }
  return out;
}

/**
 * Maps a detected language to the best matching voice-dictation option.
 */
export function suggestedVoiceLangForDetected(detectedLang) {
  switch (detectedLang) {
    case 'en':
      return 'en-US';
    case 'hi':
      return 'hi-IN';
    case 'ur':
      return 'ur-PK';
    case 'ar':
      return 'ar-SA';
    case 'hi-Latn':
    default:
      return 'hi-Latn';
  }
}

/**
 * Computes a per-user rolling baseline across the writer's own entries.
 * Preserves existing dismissedPromptTypes & merges moodWordWeights cleanly.
 */
export function computeBaselineFromEntries(entries = [], existingProfile = null) {
  const base = existingProfile ? { ...existingProfile } : getDefaultWritingProfile();
  if (!Array.isArray(entries) || entries.length === 0) return base;

  const validEntries = entries.filter((e) => e && typeof e.content === 'string' && e.content.trim().length > 0);
  if (!validEntries.length) return base;

  const wordCounts = [];
  const fpRatios = [];
  const negRates = [];
  const posRates = [];
  const hourBuckets = new Array(24).fill(0);
  const langCounts = {};
  const docFreq = {};

  const freshMoodCounts = { ...(base.moodCounts || {}) };
  const freshMoodWeights = { ...(base.moodWordWeights || {}) };

  // Also rebuild mood weights directly from entries carrying explicit mood tags
  const entryMoodCounts = {};
  const entryMoodWeights = {};

  for (const entry of validEntries) {
    const content = entry.content;
    const metrics = extractSentimentMetrics(content);
    if (metrics.wordCount >= 5) {
      wordCounts.push(metrics.wordCount);
      fpRatios.push(metrics.fpRatio);
      negRates.push(metrics.negRate);
      posRates.push(metrics.posRate);
    }

    const lang = detectLanguageAndScript(content);
    langCounts[lang] = (langCounts[lang] || 0) + 1;

    const dt = entry.createdAt ? new Date(entry.createdAt) : (entry.entryDate ? new Date(entry.entryDate) : null);
    if (dt && !Number.isNaN(dt.getTime())) {
      hourBuckets[dt.getHours()] += 1;
    }

    // Track per-document token presence so personal themes reflect recurring life topics
    const tokens = extractInformativeTokens(content);
    const uniqueTokens = new Set(tokens);
    for (const tok of uniqueTokens) {
      docFreq[tok] = (docFreq[tok] || 0) + 1;
    }

    if (entry.mood && ALLOWED_MOODS.includes(entry.mood)) {
      entryMoodCounts[entry.mood] = (entryMoodCounts[entry.mood] || 0) + 1;
      entryMoodWeights[entry.mood] = entryMoodWeights[entry.mood] || {};
      const perEntrySet = new Set(tokens.slice(0, 80));
      for (const tok of perEntrySet) {
        entryMoodWeights[entry.mood][tok] = (entryMoodWeights[entry.mood][tok] || 0) + 1;
      }
    }
  }

  for (const mood of ALLOWED_MOODS) {
    if (entryMoodCounts[mood]) {
      freshMoodCounts[mood] = Math.max(freshMoodCounts[mood] || 0, entryMoodCounts[mood]);
    }
    if (entryMoodWeights[mood]) {
      const merged = { ...(freshMoodWeights[mood] || {}) };
      for (const [w, c] of Object.entries(entryMoodWeights[mood])) {
        merged[w] = Math.max(merged[w] || 0, c);
      }
      freshMoodWeights[mood] = capWordMap(merged, MAX_WORDS_PER_MOOD);
    }
  }

  const dominantLang =
    Object.entries(langCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || base.detectedLang || 'mixed';

  const avgWords = wordCounts.length
    ? Math.round((wordCounts.reduce((a, b) => a + b, 0) / wordCounts.length) * 100) / 100
    : 0;
  const fpStats = meanAndStd(fpRatios);
  const negStats = meanAndStd(negRates);
  const posStats = meanAndStd(posRates);

  let peakHour = null;
  let peakVal = 0;
  hourBuckets.forEach((count, hour) => {
    if (count > peakVal) {
      peakVal = count;
      peakHour = hour;
    }
  });

  // Personal themes: words appearing in at least 2 entries (or >= 20% for smaller libraries), excluding generic glue
  const minDocThreshold = validEntries.length >= 6 ? Math.max(2, Math.floor(validEntries.length * 0.25)) : 2;
  const personalThemes = Object.entries(docFreq)
    .filter(([word, df]) => word.length >= 4 && df >= minDocThreshold)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_PERSONAL_THEMES)
    .map(([word]) => word);

  const prevCount = Number(base.baseline?.entryCount) || 0;

  return {
    ...base,
    detectedLang: dominantLang,
    baseline: {
      entryCount: Math.max(prevCount, validEntries.length),
      avgWords: validEntries.length >= prevCount ? avgWords : base.baseline.avgWords,
      fpMean: validEntries.length >= prevCount ? fpStats.mean : base.baseline.fpMean,
      fpStd: validEntries.length >= prevCount ? fpStats.std : base.baseline.fpStd,
      negRateMean: validEntries.length >= prevCount ? negStats.mean : base.baseline.negRateMean,
      negRateStd: validEntries.length >= prevCount ? negStats.std : base.baseline.negRateStd,
      posRateMean: validEntries.length >= prevCount ? posStats.mean : base.baseline.posRateMean,
      peakHour: peakHour ?? base.baseline.peakHour,
    },
    personalThemes: personalThemes.length >= (base.personalThemes?.length || 0) ? personalThemes : base.personalThemes,
    moodCounts: freshMoodCounts,
    moodWordWeights: freshMoodWeights,
  };
}

/**
 * Updates the active user's baseline silently when entries load.
 */
export function updateBaselineFromEntries(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const current = loadWritingProfile();
  const next = computeBaselineFromEntries(entries, current);
  saveWritingProfile(next);
  return next;
}

/**
 * Records a user-confirmed mood label and strengthens word-to-mood weights
 * strictly for THIS user.
 */
export function recordConfirmedMood(content = '', mood = null) {
  if (!mood || !ALLOWED_MOODS.includes(mood)) return null;
  const profile = loadWritingProfile();
  const nextCounts = { ...(profile.moodCounts || {}) };
  nextCounts[mood] = (Number(nextCounts[mood]) || 0) + 1;

  const nextWeights = { ...(profile.moodWordWeights || {}) };
  const bucket = { ...(nextWeights[mood] || {}) };
  const tokens = Array.from(new Set(extractInformativeTokens(content))).slice(0, 80);
  for (const tok of tokens) {
    bucket[tok] = (Number(bucket[tok]) || 0) + 1;
  }
  nextWeights[mood] = capWordMap(bucket, MAX_WORDS_PER_MOOD);

  const next = {
    ...profile,
    moodCounts: nextCounts,
    moodWordWeights: nextWeights,
  };
  saveWritingProfile(next);
  return next;
}

/**
 * Records that the user dismissed a specific reflection prompt type so
 * the companion adapts and stops repeating unwanted prompts for THAT user.
 */
export function recordPromptDismissed(promptType) {
  if (!promptType || promptType === 'grounding') return null;
  const key = String(promptType).trim().toLowerCase().slice(0, 32);
  if (!key) return null;
  const profile = loadWritingProfile();
  const dismissed = { ...(profile.dismissedPromptTypes || {}) };
  dismissed[key] = (Number(dismissed[key]) || 0) + 1;
  const next = {
    ...profile,
    dismissedPromptTypes: capWordMap(dismissed, MAX_DISMISSED_PROMPTS),
  };
  saveWritingProfile(next);
  return next;
}

/**
 * Updates the user's preferred voice dictation language.
 */
export function setPreferredVoiceLang(langCode) {
  if (!langCode || typeof langCode !== 'string') return;
  const clean = langCode.trim().slice(0, 16);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(getVoiceLangStorageKey(), clean);
    } catch {}
  }
  const profile = loadWritingProfile();
  saveWritingProfile({ ...profile, preferredVoiceLang: clean });
}

export function getPreferredVoiceLang() {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(getVoiceLangStorageKey());
      if (stored) return stored;
    } catch {}
  }
  const profile = loadWritingProfile();
  if (profile.preferredVoiceLang) return profile.preferredVoiceLang;
  if (profile.detectedLang && profile.detectedLang !== 'mixed') {
    return suggestedVoiceLangForDetected(profile.detectedLang);
  }
  return 'hi-Latn';
}

/**
 * Merges a remote server writingProfile with the local one cleanly.
 */
export function mergeWritingProfiles(local, remote) {
  const base = getDefaultWritingProfile();
  const l = local && typeof local === 'object' ? local : base;
  const r = remote && typeof remote === 'object' ? remote : base;

  const lEntries = Number(l.baseline?.entryCount) || 0;
  const rEntries = Number(r.baseline?.entryCount) || 0;
  const preferredBaseline = rEntries > lEntries ? { ...base.baseline, ...r.baseline } : { ...base.baseline, ...l.baseline };

  const moodCounts = {};
  for (const mood of ALLOWED_MOODS) {
    const val = Math.max(Number(l.moodCounts?.[mood]) || 0, Number(r.moodCounts?.[mood]) || 0);
    if (val > 0) moodCounts[mood] = val;
  }

  const moodWordWeights = {};
  for (const mood of ALLOWED_MOODS) {
    const merged = { ...(r.moodWordWeights?.[mood] || {}) };
    for (const [k, v] of Object.entries(l.moodWordWeights?.[mood] || {})) {
      merged[k] = Math.max(Number(merged[k]) || 0, Number(v) || 0);
    }
    const capped = capWordMap(merged, MAX_WORDS_PER_MOOD);
    if (Object.keys(capped).length > 0) moodWordWeights[mood] = capped;
  }

  const dismissedPromptTypes = capWordMap(
    Object.fromEntries(
      Array.from(
        new Set([
          ...Object.keys(l.dismissedPromptTypes || {}),
          ...Object.keys(r.dismissedPromptTypes || {}),
        ]),
      ).map((k) => [
        k,
        Math.max(Number(l.dismissedPromptTypes?.[k]) || 0, Number(r.dismissedPromptTypes?.[k]) || 0),
      ]),
    ),
    MAX_DISMISSED_PROMPTS,
  );

  const personalThemes = Array.from(
    new Set([...(l.personalThemes || []), ...(r.personalThemes || [])]),
  ).slice(0, MAX_PERSONAL_THEMES);

  return {
    version: 1,
    detectedLang: lEntries >= rEntries ? (l.detectedLang || r.detectedLang || 'mixed') : (r.detectedLang || l.detectedLang || 'mixed'),
    preferredVoiceLang: l.preferredVoiceLang || r.preferredVoiceLang || 'hi-Latn',
    baseline: preferredBaseline,
    personalThemes,
    moodCounts,
    moodWordWeights,
    dismissedPromptTypes,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Builds the compact sync payload combining writingProfile + voiceBrain.
 */
export function buildSyncPayload() {
  const profile = loadWritingProfile();
  const { voicePreferences, voiceDisplay } = exportVoiceBrainPayload();
  return {
    version: 1,
    detectedLang: profile.detectedLang,
    preferredVoiceLang: profile.preferredVoiceLang,
    baseline: profile.baseline,
    personalThemes: profile.personalThemes,
    moodCounts: profile.moodCounts,
    moodWordWeights: profile.moodWordWeights,
    dismissedPromptTypes: profile.dismissedPromptTypes,
    voicePreferences,
    voiceDisplay,
  };
}

/**
 * Debounced fire-and-forget sync to authenticated user's private backend profile.
 * Never throws or blocks offline writing.
 */
export function scheduleWritingProfileSync(sessionApi, { immediate = false } = {}) {
  const visitorId = resolveUserId();
  if (!visitorId || !sessionApi?.updateWritingProfile) return;

  const push = () => {
    const currentId = resolveUserId();
    if (!currentId || currentId !== visitorId) return;
    const payload = buildSyncPayload();
    Promise.resolve(sessionApi.updateWritingProfile(payload)).catch(() => {});
  };

  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }

  if (immediate) {
    push();
    return;
  }

  syncTimer = setTimeout(() => {
    syncTimer = null;
    push();
  }, SYNC_DEBOUNCE_MS);
}

/**
 * Hydrates active user's profile & Voice Brain from the server.
 * Guards against race conditions if the user switches accounts mid-request.
 */
export async function hydrateWritingProfileFromServer(sessionApi, expectedVisitorId) {
  if (!expectedVisitorId || !sessionApi?.getWritingProfile) return null;
  const targetId = String(expectedVisitorId);
  try {
    const res = await sessionApi.getWritingProfile();
    // Abort if user logged out or switched accounts while request was in flight
    if (resolveUserId() !== targetId || (getVoiceBrainUser() && getVoiceBrainUser() !== targetId)) {
      return null;
    }
    const remote = res?.data?.profile;
    if (!remote) return null;

    const merged = mergeWritingProfiles(loadWritingProfile(targetId), remote);
    saveWritingProfile(merged, targetId);
    hydrateVoiceBrainFromServer(
      {
        voicePreferences: remote.voicePreferences,
        voiceDisplay: remote.voiceDisplay,
      },
      targetId,
    );
    if (remote.preferredVoiceLang && typeof window !== 'undefined') {
      try {
        localStorage.setItem(`${VOICE_LANG_KEY_PREFIX}${targetId}`, remote.preferredVoiceLang);
      } catch {}
    }
    return merged;
  } catch {
    return null;
  }
}
