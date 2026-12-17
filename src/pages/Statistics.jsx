import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  StatisticsGrid,
  StreakDisplay,
  ActivityHeatmap,
  WritingTrendChart,
  WritingRhythm,
  CategoryBreakdown,
  MilestoneTracker,
  ThemesAndSpotlight,
} from '../components/diary';
import { LoadingState } from '../components/ui/LoadingState';
import { Feather, RefreshCw, Compass } from 'lucide-react';
import { statisticsApi } from '../services/api';
import { formatDate } from '../utils/helpers';
import { getCache, setCache } from '../utils/cache';

const STATS_CACHE_KEY = 'stats:overview';

const toLocalDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const RANGE_OPTIONS = [
  { id: '30d', label: '30 Days', days: 30 },
  { id: '90d', label: '90 Days', days: 90 },
  { id: '365d', label: '1 Year', days: 365 },
];

export const Statistics = () => {
  const navigate = useNavigate();
  const initialCached = getCache(STATS_CACHE_KEY)?.data || null;
  const [stats, setStats] = useState(initialCached);
  const [loading, setLoading] = useState(!initialCached);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [range, setRange] = useState('30d');

  const fetchServerStats = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading((prev) => prev && !stats);
    try {
      const res = await statisticsApi.get();
      const data = res.data?.statistics || null;
      if (data) {
        setStats(data);
        setCache(STATS_CACHE_KEY, data);
      }
    } catch {
      // Keep cached data if network fails
    } finally {
      setLoading(false);
    }
  }, [stats]);

  useEffect(() => {
    fetchServerStats({ silent: Boolean(initialCached) });
    const onEntriesUpdated = () => fetchServerStats({ silent: true });
    window.addEventListener('entries-updated', onEntriesUpdated);
    return () => window.removeEventListener('entries-updated', onEntriesUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchServerStats({ silent: true });
    setIsRefreshing(false);
  };

  const computed = useMemo(() => {
    if (!stats) return null;

    const totalEntries = stats.totalEntries || 0;
    const totalWords = stats.totalWords || 0;
    const avgWords = stats.avgWords ?? (totalEntries > 0 ? Math.round(totalWords / totalEntries) : 0);
    const readingTimeMinutes = stats.readingTimeMinutes ?? (totalWords > 0 ? Math.max(1, Math.ceil(totalWords / 200)) : 0);
    const totalQuotes = stats.totalQuotes || 0;
    const totalFavorites = stats.favorites || 0;
    const totalPinned = stats.pinned || 0;
    const publicEntries = stats.publicEntries || 0;
    const privateEntries = stats.privateEntries ?? Math.max(0, totalEntries - publicEntries);
    const entriesThisMonth = stats.entriesThisMonth || 0;
    const entriesThisWeek = stats.entriesThisWeek || 0;
    const currentStreak = stats.currentStreak || 0;
    const longestStreak = stats.longestStreak || 0;
    const wroteToday = Boolean(stats.wroteToday);

    const timeOfDay = stats.timeOfDay || { morning: 0, afternoon: 0, evening: 0, night: 0 };
    const timeBucketsSorted = [
      { key: 'morning', label: 'Morning Reflector', count: timeOfDay.morning || 0 },
      { key: 'afternoon', label: 'Afternoon Writer', count: timeOfDay.afternoon || 0 },
      { key: 'evening', label: 'Twilight Contemplator', count: timeOfDay.evening || 0 },
      { key: 'night', label: 'Night Owl', count: timeOfDay.night || 0 },
    ].sort((a, b) => b.count - a.count);

    const peakHourLabel =
      timeBucketsSorted[0]?.count > 0 ? `Mostly ${timeBucketsSorted[0].label}` : 'Anytime';

    const dayOfWeek = stats.dayOfWeek || { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
    const peakDayEntry = Object.entries(dayOfWeek).sort((a, b) => b[1] - a[1])[0];
    const peakDayLabel = peakDayEntry && peakDayEntry[1] > 0 ? `Peak on ${peakDayEntry[0]}s` : 'Balanced';

    // Build day-by-day series for selected range (30d / 90d / 365d)
    const dayMap = new Map((stats.byDay || []).map((d) => [d.date, d]));
    const rangeDaysCount = RANGE_OPTIONS.find((r) => r.id === range)?.days || 30;
    const now = new Date();
    const heatmapDays = [];
    let activeLast30 = 0;

    for (let i = rangeDaysCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = toLocalDateKey(d);
      const item = dayMap.get(key);
      const count = item?.count || 0;
      if (i < 30 && count > 0) activeLast30++;
      heatmapDays.push({
        date: key,
        dayNumber: d.getDate(),
        count,
        words: item?.words || 0,
        entryId: item?.entryId || null,
      });
    }

    const consistencyPct = Math.round((activeLast30 / 30) * 100);

    const categoryBreakdown = (stats.byType || [])
      .map((t) => ({
        name: t.type || 'diary',
        count: t.count || 0,
        words: t.words || 0,
        percentage: totalEntries > 0 ? ((t.count / totalEntries) * 100).toFixed(1) : '0.0',
      }))
      .sort((a, b) => b.count - a.count);

    const topCategory = categoryBreakdown[0]?.name || 'diary';
    const firstDate = stats.firstEntry ? new Date(stats.firstEntry) : null;
    const journalDays = firstDate
      ? Math.max(1, Math.round((now.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

    return {
      totalEntries,
      totalWords,
      avgWords,
      readingTimeMinutes,
      totalQuotes,
      totalFavorites,
      totalPinned,
      publicEntries,
      privateEntries,
      entriesThisMonth,
      entriesThisWeek,
      currentStreak,
      longestStreak,
      wroteToday,
      consistencyPct,
      timeOfDay,
      peakHourLabel,
      dayOfWeek,
      peakDayLabel,
      heatmapDays,
      byMonth: stats.byMonth || [],
      categoryBreakdown,
      topCategory,
      topTags: stats.topTags || [],
      longestEntry: stats.longestEntry || null,
      firstDate,
      journalDays,
    };
  }, [stats, range]);

  if (loading || !computed) {
    return <LoadingState message="Measuring the depth of your pages..." />;
  }

  const statCards = [
    {
      key: 'entries',
      title: 'Total Entries',
      value: computed.totalEntries.toLocaleString(),
      badge: `${computed.entriesThisMonth} this month`,
      icon: 'entries',
      highlight: computed.entriesThisWeek > 0,
      subtitle:
        computed.totalEntries > 0
          ? `${computed.entriesThisWeek} this week • ${computed.journalDays}d span`
          : 'Ready for your first reflection',
      onClick: () => navigate('/entries'),
    },
    {
      key: 'words',
      title: 'Total Words',
      value: computed.totalWords.toLocaleString(),
      badge: computed.readingTimeMinutes > 0 ? `~${computed.readingTimeMinutes} min read` : '0 min read',
      icon: 'words',
      subtitle: `${computed.avgWords.toLocaleString()} avg words per entry`,
      onClick: computed.longestEntry ? () => navigate(`/entries/${computed.longestEntry.id}`) : undefined,
    },
    {
      key: 'favorites',
      title: 'Starred & Resonant',
      value: computed.totalFavorites.toLocaleString(),
      badge: `${computed.totalQuotes} ${computed.totalQuotes === 1 ? 'Quote' : 'Quotes'}`,
      icon: 'favorites',
      subtitle: `${computed.totalPinned} pinned to your journal`,
      onClick: () => navigate('/favorites'),
    },
    {
      key: 'privacy',
      title: 'Sanctuary Ratio',
      value: `${computed.totalEntries > 0 ? Math.round((computed.privateEntries / computed.totalEntries) * 100) : 100}%`,
      badge: `${computed.publicEntries} Public`,
      icon: 'privateEntries',
      subtitle: `${computed.privateEntries.toLocaleString()} kept strictly private`,
      onClick: () => navigate('/entries'),
    },
  ];

  const handleSelectCategoryType = (type) => {
    navigate(`/entries?type=${encodeURIComponent(type)}`);
  };

  return (
    <div className="stats-page">
      {/* ── Editorial Header ── */}
      <header className="stats-header">
        <div>
          <div className="stats-eyebrow">
            <Compass size={14} aria-hidden="true" /> Writing Analytics &amp; Insights
          </div>
          <h1 className="stats-title">Statistics &amp; Reflections</h1>
          <p className="stats-subtitle">
            <span>The rhythm, dedication, and cadence of your silent words.</span>
            {computed.firstDate && (
              <span>• Journaling since {formatDate(computed.firstDate, 'SHORT')}</span>
            )}
          </p>
        </div>

        <div className="stats-controls">
          <div className="stats-range-group" role="group" aria-label="Heatmap time range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="stats-range-btn"
                aria-pressed={range === opt.id}
                onClick={() => setRange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="stats-refresh-btn"
            aria-label="Refresh statistics"
          >
            <RefreshCw
              size={14}
              style={{
                color: 'var(--gold)',
                animation: isRefreshing ? 'spin 1s linear infinite' : 'none',
              }}
              aria-hidden="true"
            />
            {isRefreshing ? 'Recalculating...' : 'Refresh'}
          </button>
        </div>
      </header>

      {/* ── 1. Key Metrics Grid ── */}
      <section aria-label="Key writing metrics">
        <StatisticsGrid stats={statCards} />
      </section>

      {/* ── 2. Habit Momentum / Streak Hero ── */}
      <section aria-label="Writing streak and consistency">
        <StreakDisplay
          currentStreak={computed.currentStreak}
          longestStreak={computed.longestStreak}
          wroteToday={computed.wroteToday}
          consistencyPct={computed.consistencyPct}
        />
      </section>

      {/* ── 3. Interactive Activity Heatmap ── */}
      <section aria-label="Writing activity heatmap">
        <ActivityHeatmap days={computed.heatmapDays} range={range} />
      </section>

      {/* ── 4. 12-Month Writing Volume Trend ── */}
      <section aria-label="Monthly writing volume trend">
        <WritingTrendChart months={computed.byMonth} />
      </section>

      {/* ── 5. Reflection Hours & Weekly Cadence ── */}
      <section aria-label="Writing rhythm by hour and day of week">
        <WritingRhythm
          timeOfDay={computed.timeOfDay}
          dayOfWeek={computed.dayOfWeek}
          peakHourLabel={computed.peakHourLabel}
          peakDayLabel={computed.peakDayLabel}
        />
      </section>

      {/* ── 6. Expression Spectrum & Milestones ── */}
      <section className="stats-two-col" aria-label="Category breakdown and writer milestones">
        <CategoryBreakdown
          categories={computed.categoryBreakdown}
          totalEntries={computed.totalEntries}
          onSelectType={handleSelectCategoryType}
        />
        <MilestoneTracker
          totalEntries={computed.totalEntries}
          totalWords={computed.totalWords}
          streak={computed.currentStreak}
        />
      </section>

      {/* ── 7. Recurring Themes & Deepest Reflection Spotlight ── */}
      <section aria-label="Top tags and deepest reflection">
        <ThemesAndSpotlight
          topTags={computed.topTags}
          longestEntry={computed.longestEntry}
        />
      </section>

      {/* ── 8. Poetic Narrative: "Your Story So Far" ── */}
      <section className="stats-chronicle paper-texture" aria-label="Chronicle summary">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Feather size={18} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <h3
              style={{
                fontFamily: 'var(--font-family-heading)',
                fontSize: '1.18rem',
                fontWeight: 600,
                margin: 0,
                color: 'var(--ink)',
              }}
            >
              Chronicle of Your Quiet Thoughts
            </h3>
          </div>

          {computed.totalEntries === 0 && (
            <Link to="/dashboard" className="stats-cta-link">
              Write your first page
            </Link>
          )}
        </div>

        <p
          style={{
            margin: 0,
            color: 'var(--ink-muted)',
            lineHeight: 1.65,
            fontSize: '0.94rem',
            fontFamily: 'var(--font-family-heading)',
            fontStyle: 'italic',
          }}
        >
          {computed.totalEntries === 0 ? (
            'Your journal lies open, pristine and waiting for its first brush of ink. Begin whenever you are ready.'
          ) : (
            <>
              Across <strong>{computed.journalDays} day{computed.journalDays === 1 ? '' : 's'}</strong> of contemplation, you have inscribed{' '}
              <strong>{computed.totalEntries.toLocaleString()} {computed.totalEntries === 1 ? 'page' : 'pages'}</strong> and{' '}
              <strong>{computed.totalWords.toLocaleString()} words</strong> (~{computed.readingTimeMinutes} min read) into your sanctuary.
              {computed.firstDate && ` Your journey began on ${formatDate(computed.firstDate, 'DISPLAY')}.`}
              {computed.timeOfDay.night > computed.timeOfDay.morning && computed.timeOfDay.night > computed.timeOfDay.afternoon
                ? ' You seem to find your truest clarity during the quiet night hours.'
                : ' You prefer reflecting with the morning light and daytime calm.'}
              {` Most of your reflections center on `}
              <strong style={{ textTransform: 'capitalize' }}>{computed.topCategory}</strong>
              {computed.topTags[0] ? <> (frequently tagged <strong>#{computed.topTags[0].tag}</strong>)</> : null}.
              {computed.totalFavorites > 0 && ` ${computed.totalFavorites} of these memories shine as your personal favorites.`}
              {computed.currentStreak > 1 && ` You are currently holding a ${computed.currentStreak}-day uninterrupted writing streak.`}
              {' '}Each entry proves that silent words have their own enduring strength.
            </>
          )}
        </p>
      </section>
    </div>
  );
};

export default Statistics;
