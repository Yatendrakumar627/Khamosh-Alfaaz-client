import { describe, it, expect, beforeEach } from 'vitest';
import {
  toPhoneticKey,
  setVoiceBrainUser,
  clearLocalVoiceBrain,
  trainVoiceBrainFromText,
  trainVoiceBrainFromEntries,
  getVoiceBrainStats,
  resetVoiceBrain,
  buildVoiceLookup,
  resolveWordWithBrain,
  learnVoiceCorrections,
  exportVoiceBrainPayload,
  hydrateVoiceBrainFromServer,
} from './voiceBrain';

describe('voiceBrain (Personal Vocabulary Brain)', () => {
  beforeEach(() => {
    setVoiceBrainUser(null);
    clearLocalVoiceBrain('userA');
    clearLocalVoiceBrain('userB');
    resetVoiceBrain();
  });

  it('builds stable Hinglish/Indic phonetic keys across spelling variants', () => {
    expect(toPhoneticKey('neend')).toBe(toPhoneticKey('nind'));
    expect(toPhoneticKey('pareshan')).toBe(toPhoneticKey('pareshaan'));
    expect(toPhoneticKey('zindagi')).toBe(toPhoneticKey('zindgi'));
    expect(toPhoneticKey('sukoon')).toBe(toPhoneticKey('sukun'));
    expect(toPhoneticKey('achha')).toBe(toPhoneticKey('acha'));
  });

  it('trains persistently from past entries and remembers exact user words', () => {
    trainVoiceBrainFromEntries([
      {
        title: 'Day, 12-Oct-2026',
        content: 'Kal raat nind nhi aayi, pareshaan tha, Chiku ka msg dekha aur zindagi ke bare me socha. Chiku ne call kiya.',
      },
      {
        title: 'Day, 11-Oct-2026',
        content: 'Aaj bhi nind nhi aayi aur Chiku se baat hui, sukoon mila.',
      },
    ]);

    const stats = getVoiceBrainStats();
    expect(stats.totalWords).toBeGreaterThan(10);

    const lookup = buildVoiceLookup('');
    // Explicit Hinglish variant mapping from history
    expect(resolveWordWithBrain('nahi', lookup)).toBe('nhi');
    expect(resolveWordWithBrain('neend', lookup)).toBe('nind');
    expect(resolveWordWithBrain('message', lookup)).toBe('msg');
    expect(resolveWordWithBrain('Cal', lookup)).toBe('Kal');
    expect(resolveWordWithBrain('cal', lookup)).toBe('kal');
    // Phonetic fuzzy matching for custom words outside hardcoded list
    expect(resolveWordWithBrain('pareshan', lookup)).toBe('pareshaan');
    expect(resolveWordWithBrain('zindgi', lookup)).toBe('zindagi');
    expect(resolveWordWithBrain('sukun', lookup)).toBe('sukoon');
    // Proper-name casing preserved when user consistently capitalized it
    expect(resolveWordWithBrain('chiku', lookup)).toBe('Chiku');
  });

  it('lets current draft spelling override older historical preference', () => {
    trainVoiceBrainFromText('nahi nahi nahi neend neend neend');
    const lookup = buildVoiceLookup('Kal raat nind nhi aayi');
    // Draft is weighted 3x, so current draft wins immediately
    expect(resolveWordWithBrain('nahi', lookup)).toBe('nhi');
    expect(resolveWordWithBrain('neend', lookup)).toBe('nind');
  });

  it('protects distinct common English words from false-positive phonetic rewrites', () => {
    trainVoiceBrainFromEntries([
      { content: 'cat cat cat bat bat bat list list list work work work' },
    ]);
    const lookup = buildVoiceLookup('');
    expect(resolveWordWithBrain('cut', lookup)).toBe('cut');
    expect(resolveWordWithBrain('but', lookup)).toBe('but');
    expect(resolveWordWithBrain('lost', lookup)).toBe('lost');
    expect(resolveWordWithBrain('walk', lookup)).toBe('walk');
  });

  it('resets learned vocabulary cleanly', () => {
    trainVoiceBrainFromText('sukoon zindagi chiku');
    expect(getVoiceBrainStats().totalWords).toBe(3);
    resetVoiceBrain();
    expect(getVoiceBrainStats().totalWords).toBe(0);
  });

  it('strictly isolates learned vocabulary per user ID on shared devices', () => {
    setVoiceBrainUser('userA');
    trainVoiceBrainFromText('Kal nhi nind Chiku Chiku');
    expect(getVoiceBrainStats().totalWords).toBe(4);

    // Switch to User B — must see zero words from User A
    setVoiceBrainUser('userB');
    expect(getVoiceBrainStats().totalWords).toBe(0);
    trainVoiceBrainFromText('nahi neend');
    const lookupB = buildVoiceLookup('');
    expect(resolveWordWithBrain('nhi', lookupB)).toBe('nahi');
    expect(resolveWordWithBrain('chiku', lookupB)).toBe('chiku');

    // Switch back to User A — User A's brain stays intact
    setVoiceBrainUser('userA');
    const lookupA = buildVoiceLookup('');
    expect(resolveWordWithBrain('nahi', lookupA)).toBe('nhi');
    expect(resolveWordWithBrain('chiku', lookupA)).toBe('Chiku');

    // Clearing User A wipes User A only
    clearLocalVoiceBrain('userA');
    expect(getVoiceBrainStats().totalWords).toBe(0);
    setVoiceBrainUser('userB');
    expect(getVoiceBrainStats().totalWords).toBe(2);
  });

  it('learns explicit spelling corrections after voice dictation', () => {
    setVoiceBrainUser('userA');
    const corrections = learnVoiceCorrections('cal raat neend', 'kal raat nind');
    expect(corrections.length).toBe(2);
    const lookup = buildVoiceLookup('');
    expect(resolveWordWithBrain('cal', lookup)).toBe('kal');
    expect(resolveWordWithBrain('neend', lookup)).toBe('nind');
  });

  it('exports and hydrates compact preferences without cross-user overwrite', () => {
    setVoiceBrainUser('userA');
    trainVoiceBrainFromText('kal kal sukoon Chiku Chiku');
    const exported = exportVoiceBrainPayload();
    expect(exported.voicePreferences.kal).toBe(2);

    clearLocalVoiceBrain('userA');
    expect(getVoiceBrainStats().totalWords).toBe(0);
    hydrateVoiceBrainFromServer(exported, 'userA');
    expect(getVoiceBrainStats().totalWords).toBe(3);

    // Guard: stale response for userA must not write into userB
    setVoiceBrainUser('userB');
    hydrateVoiceBrainFromServer(exported, 'userA');
    expect(getVoiceBrainStats().totalWords).toBe(0);
  });

  it('replaces vah, vahan, biji, Vaise, and trai with preferred spellings', () => {
    const emptyLookup = buildVoiceLookup('');
    expect(resolveWordWithBrain('vah', emptyLookup)).toBe('wo');
    expect(resolveWordWithBrain('vahan', emptyLookup)).toBe('wahan');
    expect(resolveWordWithBrain('biji', emptyLookup)).toBe('busy');
    expect(resolveWordWithBrain('Vaise', emptyLookup)).toBe('Waise');
    expect(resolveWordWithBrain('vaise', emptyLookup)).toBe('waise');
    expect(resolveWordWithBrain('trai', emptyLookup)).toBe('try');

    // Also resolves via explicit variant groups when user already writes preferred forms
    trainVoiceBrainFromText('wo wahan busy waise try');
    const trainedLookup = buildVoiceLookup('');
    expect(resolveWordWithBrain('vah', trainedLookup)).toBe('wo');
    expect(resolveWordWithBrain('vahan', trainedLookup)).toBe('wahan');
    expect(resolveWordWithBrain('biji', trainedLookup)).toBe('busy');
    expect(resolveWordWithBrain('vaise', trainedLookup)).toBe('waise');
    expect(resolveWordWithBrain('trai', trainedLookup)).toBe('try');
  });
});
