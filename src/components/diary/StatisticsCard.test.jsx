import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  MilestoneTracker,
  ActivityHeatmap,
  WritingTrendChart,
  WritingRhythm,
  ThemesAndSpotlight,
  StatisticsCard,
  PeriodMomentumStrip,
  MoodLandscape,
  WritingDepthPanel,
  PersonalMirrorCard,
} from './StatisticsCard';

describe('StatisticsCard & Analytics Components', () => {
  it('MilestoneTracker progresses cleanly past 100k words and handles max tier without NaN or negative text', () => {
    const { rerender } = render(
      <MilestoneTracker totalEntries={169} totalWords={126313} streak={12} />
    );

    expect(screen.getByText(/Next Goal: 250,000 Words/i)).toBeTruthy();
    expect(screen.getByText(/123,687 more words to reach your next writing tier/i)).toBeTruthy();
    expect(document.body.textContent).not.toContain('-26,313');

    rerender(<MilestoneTracker totalEntries={5250} totalWords={1250000} streak={1100} />);

    expect(screen.getByText(/Master Chronicler/i)).toBeTruthy();
    expect(screen.getByText(/Master Novelist/i)).toBeTruthy();
    expect(screen.getByText(/Enduring Habit/i)).toBeTruthy();
    expect(document.body.textContent).not.toContain('NaN');
    expect(document.body.textContent).not.toContain('-');
  });

  it('ActivityHeatmap opens single entry directly or day list on tap, and updates footer on focus', () => {
    const days = [
      { date: '2026-12-15', dayNumber: 15, count: 0, words: 0, entryId: null },
      { date: '2026-12-16', dayNumber: 16, count: 1, words: 180, entryId: 'entry-16' },
      { date: '2026-12-17', dayNumber: 17, count: 2, words: 340, entryId: null },
    ];

    render(
      <MemoryRouter>
        <ActivityHeatmap days={days} range="30d" />
      </MemoryRouter>
    );

    const multiCell = screen.getByRole('button', { name: /Dec 17, 2026: 2 entries, 340 words/i });
    fireEvent.focus(multiCell);

    expect(screen.getByText(/2 entries • 340 words/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /View day/i }).getAttribute('href')).toBe('/entries?date=2026-12-17');

    const singleCell = screen.getByRole('button', { name: /Dec 16, 2026: 1 entry, 180 words/i });
    fireEvent.focus(singleCell);
    expect(screen.getByRole('link', { name: /Open entry/i }).getAttribute('href')).toBe('/entries/entry-16');
  });

  it('WritingTrendChart toggles between Words and Entries', () => {
    const months = [{ month: '2026-12', count: 4, words: 820 }];
    render(<WritingTrendChart months={months} />);

    expect(screen.getByText(/820 words across the past year/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entries' }));
    expect(screen.getByText(/4 entries across the past year/i)).toBeTruthy();
  });

  it('ThemesAndSpotlight links top tags to search and deepest entry to detail view', () => {
    render(
      <MemoryRouter>
        <ThemesAndSpotlight
          topTags={[{ tag: 'silence', count: 5 }]}
          longestEntry={{
            id: 'abc123',
            title: 'Midnight Letter',
            type: 'diary',
            entryDate: '2026-12-10T12:00:00Z',
            wordCount: 950,
          }}
        />
      </MemoryRouter>
    );

    const tagLink = screen.getByRole('link', { name: /#silence/i });
    expect(tagLink.getAttribute('href')).toBe('/entries?q=silence');
    const entryLink = screen.getByRole('link', { name: /Read reflection/i });
    expect(entryLink.getAttribute('href')).toBe('/entries/abc123');
  });

  it('StatisticsCard renders as a button when onClick is provided', () => {
    const handleClick = vi.fn();
    render(
      <StatisticsCard title="Total Entries" value={12} subtitle="View all" onClick={handleClick} />
    );
    const btn = screen.getByRole('button', { name: /Total Entries/i });
    fireEvent.click(btn);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('MilestoneTracker preserves all-time best streak progress when current streak resets', () => {
    render(<MilestoneTracker totalEntries={20} totalWords={4000} streak={0} longestStreak={25} />);
    expect(screen.getByText(/Streak Target: 30 Days/i)).toBeTruthy();
    expect(screen.getByText(/25 \/ 30/i)).toBeTruthy();
  });

  it('ActivityHeatmap toggles to Mood-in-Pixels mode when mood-tagged days exist', () => {
    const days = [
      { date: '2026-12-16', dayNumber: 16, count: 1, words: 220, entryId: 'e1', mood: 'Calm' },
      { date: '2026-12-17', dayNumber: 17, count: 1, words: 450, entryId: 'e2', mood: 'Heavy' },
    ];
    render(
      <MemoryRouter>
        <ActivityHeatmap days={days} range="30d" />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mood' }));
    expect(screen.getByText(/30-Day Mood in Pixels/i)).toBeTruthy();
    const cell = screen.getByRole('button', { name: /Dec 16, 2026: 1 entry, 220 words, mood: Calm/i });
    fireEvent.focus(cell);
    expect(screen.getByText(/220 words • Calm/i)).toBeTruthy();
  });

  it('WritingRhythm toggles between Entries and Depth (avg words)', () => {
    render(
      <WritingRhythm
        timeOfDay={{ morning: 4, night: 2 }}
        timeOfDayWords={{ morning: 1200, night: 1000 }}
        dayOfWeek={{ Sun: 2, Mon: 4 }}
        dayOfWeekWords={{ Sun: 1200, Mon: 1000 }}
        peakHourLabel="Mostly Morning Reflector"
        peakDayLabel="Peak on Mons"
      />
    );
    expect(screen.getByText(/Mostly Morning Reflector/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Depth' }));
    expect(screen.getByText(/Deepest in Night/i)).toBeTruthy();
    expect(screen.getByText(/Deepest on Suns/i)).toBeTruthy();
  });

  it('renders PeriodMomentumStrip, MoodLandscape, WritingDepthPanel, and PersonalMirrorCard cleanly', () => {
    render(
      <MemoryRouter>
        <PeriodMomentumStrip
          rangeLabel="30 Days"
          periodStats={{
            words: 3000,
            prevWords: 2000,
            wordsDeltaPct: 50,
            entries: 6,
            prevEntries: 4,
            entriesDeltaPct: 50,
            activeDays: 6,
            prevActiveDays: 4,
            totalDays: 30,
            consistencyPct: 20,
            avgWords: 500,
            prevAvgWords: 500,
            avgWordsDeltaPct: 0,
          }}
        />
        <MoodLandscape
          moodTaggedCount={4}
          totalEntries={10}
          byMood={[
            { mood: 'Calm', count: 2, words: 400, avgWords: 200 },
            { mood: 'Reflective', count: 2, words: 1200, avgWords: 600 },
          ]}
        />
        <WritingDepthPanel
          totalEntries={10}
          medianWords={320}
          pagesEquivalent={12}
          daysSinceLastEntry={0}
          longestGapDays={3}
          taggedPct={40}
          moodTaggedPct={40}
          lengthBuckets={[
            { id: 'micro', label: 'Quick Notes', range: '< 50w', count: 1 },
            { id: 'medium', label: 'Medium', range: '200–499w', count: 9 },
          ]}
        />
        <PersonalMirrorCard
          profile={{ detectedLang: 'hi-Latn', baseline: { entryCount: 18 }, personalThemes: ['chai'] }}
          voiceBrainCount={120}
          insights={['Writing volume is up 50% over the last 30 days.']}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/\+50%/i).length).toBe(2);
    expect(screen.getByText(/You write longest when feeling/i)).toBeTruthy();
    expect(screen.getByText(/320w/i)).toBeTruthy();
    expect(screen.getByText(/Baseline Personalized/i)).toBeTruthy();
    expect(screen.getByText(/Voice Brain: 120 words/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'chai' }).getAttribute('href')).toBe('/entries?q=chai');
  });
});
