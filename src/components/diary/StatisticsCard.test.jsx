import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  MilestoneTracker,
  ActivityHeatmap,
  WritingTrendChart,
  ThemesAndSpotlight,
  StatisticsCard,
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
});
