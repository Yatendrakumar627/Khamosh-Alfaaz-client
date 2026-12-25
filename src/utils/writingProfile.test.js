import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  setWritingProfileUser,
  clearLocalWritingProfile,
  loadWritingProfile,
  computeBaselineFromEntries,
  recordConfirmedMood,
  recordPromptDismissed,
  mergeWritingProfiles,
  hydrateWritingProfileFromServer,
  getPreferredVoiceLang,
  setPreferredVoiceLang,
} from './writingProfile';
import { setVoiceBrainUser, clearLocalVoiceBrain } from './voiceBrain';

describe('writingProfile (Multi-User Baseline & Isolation)', () => {
  beforeEach(() => {
    setWritingProfileUser(null);
    setVoiceBrainUser(null);
    clearLocalWritingProfile('userA');
    clearLocalWritingProfile('userB');
    clearLocalVoiceBrain('userA');
    clearLocalVoiceBrain('userB');
  });

  it('computes distinct rolling baselines and personal themes for different writers', () => {
    const entriesA = Array.from({ length: 6 }, (_, i) => ({
      content: `Aaj subah neend nhi aayi aur balcony chai poetry ke bare me socha day ${i}.`,
      entryDate: '2026-10-10T03:30:00.000Z',
      mood: i < 4 ? 'Calm' : 'Tired',
    }));
    const entriesB = Array.from({ length: 6 }, (_, i) => ({
      content: `Today I went hiking near the mountain trail and enjoyed painting landscapes day ${i}.`,
      entryDate: '2026-10-10T18:00:00.000Z',
      mood: 'Hopeful',
    }));

    const profA = computeBaselineFromEntries(entriesA);
    const profB = computeBaselineFromEntries(entriesB);

    expect(profA.detectedLang).toBe('hi-Latn');
    expect(profA.personalThemes).toContain('poetry');
    expect(profA.moodCounts.Calm).toBe(4);

    expect(profB.detectedLang).toBe('en');
    expect(profB.personalThemes).toContain('mountain');
    expect(profB.moodCounts.Hopeful).toBe(6);
  });

  it('isolates profiles, voice languages, confirmed moods, and dismissed prompts per user', () => {
    setWritingProfileUser('userA');
    setPreferredVoiceLang('ur-PK');
    recordConfirmedMood('Aaj sukoon aur shanti thi chai ke saath', 'Calm');
    recordPromptDismissed('work');

    setWritingProfileUser('userB');
    expect(loadWritingProfile().moodCounts).toEqual({});
    expect(loadWritingProfile().dismissedPromptTypes).toEqual({});
    expect(getPreferredVoiceLang()).not.toBe('ur-PK');
    setPreferredVoiceLang('en-US');

    setWritingProfileUser('userA');
    expect(loadWritingProfile().moodCounts.Calm).toBe(1);
    expect(loadWritingProfile().dismissedPromptTypes.work).toBe(1);
    expect(getPreferredVoiceLang()).toBe('ur-PK');
  });

  it('merges local and remote profiles without losing counts', () => {
    const merged = mergeWritingProfiles(
      {
        detectedLang: 'hi-Latn',
        baseline: { entryCount: 15, avgWords: 400 },
        moodCounts: { Calm: 5 },
        moodWordWeights: { Calm: { chai: 3 } },
        dismissedPromptTypes: { sleep: 2 },
        personalThemes: ['poetry'],
      },
      {
        detectedLang: 'hi-Latn',
        baseline: { entryCount: 10, avgWords: 320 },
        moodCounts: { Calm: 2, Heavy: 4 },
        moodWordWeights: { Calm: { chai: 1, rain: 4 }, Heavy: { exam: 2 } },
        dismissedPromptTypes: { sleep: 3, work: 1 },
        personalThemes: ['music'],
      },
    );

    expect(merged.baseline.entryCount).toBe(15);
    expect(merged.moodCounts.Calm).toBe(5);
    expect(merged.moodCounts.Heavy).toBe(4);
    expect(merged.moodWordWeights.Calm.chai).toBe(3);
    expect(merged.moodWordWeights.Calm.rain).toBe(4);
    expect(merged.dismissedPromptTypes.sleep).toBe(3);
    expect(merged.personalThemes).toEqual(['poetry', 'music']);
  });

  it('guards hydrateWritingProfileFromServer against account-switch race conditions', async () => {
    setWritingProfileUser('userA');
    setVoiceBrainUser('userA');

    const mockApi = {
      getWritingProfile: vi.fn(async () => {
        // User switches account mid-request!
        setWritingProfileUser('userB');
        setVoiceBrainUser('userB');
        return {
          data: {
            profile: {
              detectedLang: 'hi-Latn',
              preferredVoiceLang: 'hi-IN',
              voicePreferences: { secretword: 10 },
            },
          },
        };
      }),
    };

    const res = await hydrateWritingProfileFromServer(mockApi, 'userA');
    expect(res).toBeNull();
    expect(loadWritingProfile('userB').preferredVoiceLang).toBe('hi-Latn');
    expect(loadWritingProfile('userA').detectedLang).toBe('mixed');
  });
});
