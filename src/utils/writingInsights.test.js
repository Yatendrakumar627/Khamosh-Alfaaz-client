import { describe, it, expect } from 'vitest';
import {
  normalizeHinglish,
  detectLanguageAndScript,
  extractSentimentMetrics,
  analyzeDraft,
} from './writingInsights';

describe('writingInsights (Layer 1)', () => {
  it('normalizes common Hinglish spelling variants cleanly', () => {
    expect(normalizeHinglish('Kal raat nind nhi aayi, subha acha nhi lga')).toBe(
      'kal raat neend nahi aayi subah achha nahi lga',
    );
    expect(normalizeHinglish('bahut bhot jyda glti sukun ummeed')).toBe(
      'bahut bahut zyada galti sukoon umeed',
    );
  });

  it('returns empty insights for very short drafts', () => {
    const res = analyzeDraft('Just starting...');
    expect(res.mood).toBeNull();
    expect(res.themes).toEqual([]);
    expect(res.suggestedTags).toEqual([]);
    expect(res.prompt).toBeNull();
    expect(res.titleSuggestions).toEqual([]);
  });

  it('detects Hinglish sleep and relationship themes and suggests missing tags', () => {
    const draft =
      'Kal raat nind nhi aayi aur subha late utha. Phn dekha to uska koi msg ya call nahi tha, man bahut udaas aur bura lag raha tha.';
    const res = analyzeDraft(draft, { existingTags: ['sleep'] });

    const themeIds = res.themes.map((t) => t.id);
    expect(themeIds).toContain('sleep');
    expect(themeIds).toContain('relationships');
    expect(res.suggestedTags).not.toContain('sleep');
    expect(res.suggestedTags).toContain('relationships');
    expect(res.titleSuggestions.length).toBeGreaterThan(0);
  });

  it('detects gratitude and calm moods cleanly', () => {
    const draft =
      'Aaj ka din bahut achha aur sukoon bhara raha. Upar wale ka shukriya, dil halka laga aur calm feel hua sab kuch dekh kar.';
    const res = analyzeDraft(draft);
    expect(res.mood).toBe('Calm');
    expect(res.suggestedTags).toContain('gratitude');
  });

  it('provides a grounding prompt and sensitive tag suggestion on heavy cues after 80+ words', () => {
    const base =
      'Aaj bahut dard aur thakan thi aur nind nhi aayi. Mujhe lagta hai main bas thak gaya hoon aur sab kuch khatam ho jaaye. ';
    const longDraft = base.repeat(5);
    const res = analyzeDraft(longDraft);

    expect(res.wordCount).toBeGreaterThanOrEqual(80);
    expect(res.isHeavyCue).toBe(true);
    expect(res.isSensitive).toBe(true);
    expect(res.mood).toBe('Heavy');
    expect(res.suggestedTags).toContain('sensitive');
    expect(res.prompt?.type).toBe('grounding');
  });

  it('generates contextual prompts for non-heavy long drafts', () => {
    const draft =
      'Aaj raat nind nhi aayi aur subha bahut late utha. Thakan ho rahi thi aur dimag mein kaafi cheezein ghoom rahi thi. '.repeat(
        5,
      );
    const res = analyzeDraft(draft);

    expect(res.wordCount).toBeGreaterThanOrEqual(80);
    expect(res.prompt).not.toBeNull();
    expect(res.prompt?.type).not.toBe('grounding');
  });

  it('handles Hinglish post-negation and English pre-negation accurately', () => {
    const negHinglish = extractSentimentMetrics('Aaj bilkul achha nahi laga, sukoon bhi nhi mila');
    expect(negHinglish.negatedPosCount).toBe(2);
    expect(negHinglish.negHits).toBe(2);

    const negEnglish = extractSentimentMetrics('I am not happy and feel no peace today');
    expect(negEnglish.negatedPosCount).toBe(2);
    expect(negEnglish.negHits).toBe(2);

    const softened = extractSentimentMetrics('Aaj ka din bura nahi tha');
    expect(softened.negatedNegCount).toBe(1);
    expect(softened.negHits).toBe(0);
  });

  it('detects dominant language and script across users', () => {
    expect(detectLanguageAndScript('Today I walked in the park and enjoyed the morning breeze.')).toBe('en');
    expect(detectLanguageAndScript('Aaj subah mujhe neend nahi aayi aur dil bahut bhari tha.')).toBe('hi-Latn');
    expect(detectLanguageAndScript('आज सुबह मन बहुत शांत और खुश था')).toBe('hi');
    expect(detectLanguageAndScript('آج خاموش رات میں سکون ملا')).toBe('ur');
  });

  it('disambiguates personal word meanings per user via Naive Bayes weights', () => {
    const profileA = {
      baseline: { entryCount: 12 },
      moodCounts: { Calm: 5, Heavy: 2 },
      moodWordWeights: {
        Calm: { chup: 6, chai: 5, balcony: 5 },
        Heavy: { exam: 4, deadline: 4 },
      },
    };
    const profileB = {
      baseline: { entryCount: 12 },
      moodCounts: { Calm: 2, Heavy: 5 },
      moodWordWeights: {
        Calm: { coffee: 4, music: 4 },
        Heavy: { chup: 6, balcony: 5, chai: 4 },
      },
    };
    const draft = 'Aaj shaam ko balcony par baith kar chai pee aur bilkul chup raha bas dekhta raha.';
    const resA = analyzeDraft(draft, { profile: profileA });
    const resB = analyzeDraft(draft, { profile: profileB });
    expect(resA.mood).toBe('Calm');
    expect(resA.moodSource).toBe('personal');
    expect(resB.mood).toBe('Heavy');
    expect(resB.moodSource).toBe('personal');
  });

  it('flags tone shifts relative to each user rolling baseline and respects dismissed prompts', () => {
    const upbeatProfile = {
      baseline: {
        entryCount: 20,
        fpMean: 0.04,
        fpStd: 0.015,
        negRateMean: 0.005,
        negRateStd: 0.005,
        posRateMean: 0.03,
      },
      dismissedPromptTypes: { sleep: 4 },
    };
    const draft =
      'Aaj subah mujhe neend aayi par dard aur tension tha bahut zyada aur dimag ruk nahi raha. '.repeat(
        4,
      );
    const res = analyzeDraft(draft, { profile: upbeatProfile });
    expect(res.relativeTone?.state).toBe('heavier');
    expect(res.calibration.stage).toBe('personalized');
    expect(res.prompt?.type).not.toBe('sleep');
  });

  it('surfaces gentle writing-skill tips for long run-on sentences', () => {
    const runOn =
      'I woke up early and walked outside thinking about everything that happened last week with work and friends and family and how I wanted to slow down and breathe more clearly without rushing through every single conversation or feeling pressured to fix everything at once right now even when nobody asked me to carry all of that weight alone every morning';
    const res = analyzeDraft(runOn);
    expect(res.wordCount).toBeGreaterThanOrEqual(60);
    expect(res.writingTip?.type).toBe('pacing');
  });
});
