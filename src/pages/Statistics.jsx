import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  StatisticsGrid,
  StreakDisplay,
  PeriodMomentumStrip,
  ActivityHeatmap,
  WritingTrendChart,
  WritingRhythm,
  CategoryBreakdown,
  MilestoneTracker,
  MoodLandscape,
  WritingDepthPanel,
  PersonalMirrorCard,
  ThemesAndSpotlight,
} from '../components/diary';
import { LoadingState } from '../components/ui/LoadingState';
import { Feather, RefreshCw, Compass, AlertCircle } from 'lucide-react';
import { statisticsApi } from '../services/api';
import { formatDate } from '../utils/helpers';
import { getCache, setCache } from '../utils/cache';
import { loadWritingProfile } from '../utils/writingProfile';
import { getVoiceBrainStats } from '../utils/voiceBrain';

const STATS_CACHE_KEY = 'stats:overview';

const toLocalDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const RANGE_OPTIONS = [
  { id: '30d', label: '30 Days', days: 30 },
  { id: '90d', label: '90 Days', days: 90 },
  { id: '365d', label: '1 Year', days: 365 },
];

const pctDelta = (cur, prev) => {
  if (!prev || prev <= 0) return cur > 0 ? null : 0;
  return Math.round(((cur - prev) / prev) * 100);
};

export const Statistics = () => {
  const navigate = useNavigate();
  const initialCached = getCache(STATS_CACHE_KEY)?.data || null;
  const [stats, setStats] = useState(initialCached);
  const statsRef = useRef(initialCached);
  const [loading, setLoading] = useState(!initialCached);
  const [fetchError, setFetchError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [range, setRange] = useState('30d');
  const [writingProfile, setWritingProfile] = useState(() => loadWritingProfile());
  const [voiceBrainStats, setVoiceBrainStats] = useState(() => getVoiceBrainStats());

  const fetchServerStats = useCallback(async ({ silent = false } = {}) => {
    if (!silent && !statsRef.current) setLoading(true);
    setFetchError(null);
    try {
      const res = await statisticsApi.get();
      const data = res.data?.statistics || null;
      if (data) {
        statsRef.current = data;
        setStats(data);
        setCache(STATS_CACHE_KEY, data);
      }
    } catch {
      if (!statsRef.current) {
        setFetchError('Could not load your statistics right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServerStats({ silent: Boolean(initialCached) });
    const onEntriesUpdated = () => fetchServerStats({ silent: true });
    const onProfileUpdated = () => {
      setWritingProfile(loadWritingProfile());
      setVoiceBrainStats(getVoiceBrainStats());
    };
    window.addEventListener('entries-updated', onEntriesUpdated);
    window.addEventListener('writing-profile-updated', onProfileUpdated);
    return () => {
      window.removeEventListener('entries-updated', onEntriesUpdated);
      window.removeEventListener('writing-profile-updated', onProfileUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchServerStats]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchServerStats({ silent: true });
    setWritingProfile(loadWritingProfile());
    setVoiceBrainStats(getVoiceBrainStats());
    setIsRefreshing(false);
  };

  const computed = useMemo(() => {
    if (!stats) return null;

    const totalEntries = stats.totalEntries || 0;
    const totalWords = stats.totalWords || 0;
    const avgWords = stats.avgWords ?? (totalEntries > 0 ? Math.round(totalWords / totalEntries) : 0);
    const medianWords = stats.medianWords ?? avgWords;
    const readingTimeMinutes = stats.readingTimeMinutes ?? (totalWords > 0 ? Math.max(1, Math.ceil(totalWords / 200)) : 0);
    const pagesEquivalent = stats.pagesEquivalent ?? (totalWords > 0 ? Math.max(1, Math.round(totalWords / 250)) : 0);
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
    const daysSinceLastEntry = stats.daysSinceLastEntry ?? null;
    const longestGapDays = stats.longestGapDays || 0;
    const taggedPct = stats.taggedPct || 0;
    const moodTaggedCount = stats.moodTaggedCount || 0;
    const moodTaggedPct = stats.moodTaggedPct || 0;

    const timeOfDay = stats.timeOfDay || { morning: 0, afternoon: 0, evening: 0, night: 0 };
    const timeOfDayWords = stats.timeOfDayWords || { morning: 0, afternoon: 0, evening: 0, night: 0 };
    const timeBucketsSorted = [
      { key: 'morning', label: 'Morning Reflector', prose: 'morning light', count: timeOfDay.morning || 0, words: timeOfDayWords.morning || 0 },
      { key: 'afternoon', label: 'Afternoon Writer', prose: 'afternoon calm', count: timeOfDay.afternoon || 0, words: timeOfDayWords.afternoon || 0 },
      { key: 'evening', label: 'Twilight Contemplator', prose: 'evening dusk', count: timeOfDay.evening || 0, words: timeOfDayWords.evening || 0 },
      { key: 'night', label: 'Night Owl', prose: 'quiet night hours', count: timeOfDay.night || 0, words: timeOfDayWords.night || 0 },
    ].sort((a, b) => b.count - a.count);

    const topTimeBucket = timeBucketsSorted[0]?.count > 0 ? timeBucketsSorted[0] : null;
    const peakHourLabel = topTimeBucket ? `Mostly ${topTimeBucket.label}` : 'Anytime';

    const dayOfWeek = stats.dayOfWeek || { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
    const dayOfWeekWords = stats.dayOfWeekWords || { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
    const peakDayEntry = Object.entries(dayOfWeek).sort((a, b) => b[1] - a[1])[0];
    const peakDayLabel = peakDayEntry && peakDayEntry[1] > 0 ? `Peak on ${peakDayEntry[0]}s` : 'Balanced';

    // Build day-by-day series for selected range AND previous period comparison
    const dayMap = new Map((stats.byDay || []).map((d) => [d.date, d]));
    const rangeObj = RANGE_OPTIONS.find((r) => r.id === range) || RANGE_OPTIONS[0];
    const rangeDaysCount = rangeObj.days;
    const now = new Date();
    const heatmapDays = [];

    let curPeriodEntries = 0;
    let curPeriodWords = 0;
    let curPeriodActiveDays = 0;
    let prevPeriodEntries = 0;
    let prevPeriodWords = 0;
    let prevPeriodActiveDays = 0;

    for (let i = rangeDaysCount * 2 - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = toLocalDateKey(d);
      const item = dayMap.get(key);
      const count = item?.count || 0;
      const words = item?.words || 0;

      if (i < rangeDaysCount) {
        curPeriodEntries += count;
        curPeriodWords += words;
        if (count > 0) curPeriodActiveDays++;
        heatmapDays.push({
          date: key,
          dayNumber: d.getDate(),
          count,
          words,
          entryId: item?.entryId || null,
          mood: item?.mood || null,
        });
      } else {
        prevPeriodEntries += count;
        prevPeriodWords += words;
        if (count > 0) prevPeriodActiveDays++;
      }
    }

    const consistencyPct = Math.round((curPeriodActiveDays / rangeDaysCount) * 100);
    const curAvgWords = curPeriodEntries > 0 ? Math.round(curPeriodWords / curPeriodEntries) : 0;
    const prevAvgWords = prevPeriodEntries > 0 ? Math.round(prevPeriodWords / prevPeriodEntries) : 0;

    const periodStats = {
      entries: curPeriodEntries,
      prevEntries: prevPeriodEntries,
      entriesDeltaPct: pctDelta(curPeriodEntries, prevPeriodEntries),
      words: curPeriodWords,
      prevWords: prevPeriodWords,
      wordsDeltaPct: pctDelta(curPeriodWords, prevPeriodWords),
      activeDays: curPeriodActiveDays,
      prevActiveDays: prevPeriodActiveDays,
      totalDays: rangeDaysCount,
      consistencyPct,
      avgWords: curAvgWords,
      prevAvgWords,
      avgWordsDeltaPct: pctDelta(curAvgWords, prevAvgWords),
    };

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

    const byMood = stats.byMood || [];
    const lengthBuckets = stats.lengthBuckets || [
      { id: 'micro', label: 'Quick Notes', range: '< 50w', count: 0 },
      { id: 'short', label: 'Short', range: '50–199w', count: 0 },
      { id: 'medium', label: 'Medium', range: '200–499w', count: 0 },
      { id: 'deep', label: 'Deep', range: '500–999w', count: 0 },
      { id: 'long', label: 'Long-form', range: '1,000+w', count: 0 },
    ];

    // Generate concise, factual personal insights strictly from real numbers
    const smartInsights = [];
    if (totalEntries > 0) {
      if (periodStats.prevWords > 0 && periodStats.wordsDeltaPct !== 0) {
        smartInsights.push(
          periodStats.wordsDeltaPct > 0
            ? `Writing volume is up ${periodStats.wordsDeltaPct}% over the last ${rangeObj.label.toLowerCase()} (${curPeriodWords.toLocaleString()} vs ${prevPeriodWords.toLocaleString()} words).`
            : `Writing volume is ${Math.abs(periodStats.wordsDeltaPct)}% lighter over the last ${rangeObj.label.toLowerCase()} compared to the previous period.`
        );
      }

      const avgBuckets = timeBucketsSorted
        .filter((b) => b.count >= 2 && b.words > 0)
        .map((b) => ({ ...b, avg: Math.round(b.words / b.count) }))
        .sort((a, b) => b.avg - a.avg);
      if (avgBuckets.length >= 2 && avgBuckets[0].avg > avgBuckets[avgBuckets.length - 1].avg * 1.15) {
        const ratio = (avgBuckets[0].avg / Math.max(1, avgBuckets[avgBuckets.length - 1].avg)).toFixed(1);
        smartInsights.push(
          `Your ${avgBuckets[0].prose} sessions run ${ratio}× deeper on average (${avgBuckets[0].avg.toLocaleString()}w vs ${avgBuckets[avgBuckets.length - 1].avg.toLocaleString()}w).`
        );
      }

      if (byMood.length >= 2) {
        const deepestMood = [...byMood].sort((a, b) => b.avgWords - a.avgWords)[0];
        if (deepestMood) {
          smartInsights.push(
            `When you feel ${deepestMood.mood}, you tend to write the most (~${deepestMood.avgWords.toLocaleString()} words per entry).`
          );
        }
      }

      if (avgWords > 0 && medianWords > 0 && avgWords > medianWords * 1.25) {
        smartInsights.push(
          `Your typical entry is around ${medianWords.toLocaleString()} words (median), while longer reflections lift your average to ${avgWords.toLocaleString()} words.`
        );
      }

      if (totalEntries >= 5 && taggedPct < 20) {
        smartInsights.push(
          `Only ${taggedPct}% of your entries carry tags yet — adding 1–2 quick tags makes Recurring Themes much sharper.`
        );
      } else if (totalEntries >= 5 && moodTaggedPct < 20) {
        smartInsights.push(
          `Confirm the mood pill while writing to unlock Mood-in-Pixels on your heatmap and emotional correlations.`
        );
      }
    }

    return {
      totalEntries,
      totalWords,
      avgWords,
      medianWords,
      readingTimeMinutes,
      pagesEquivalent,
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
      rangeLabel: rangeObj.label,
      periodStats,
      timeOfDay,
      timeOfDayWords,
      topTimeBucket,
      peakHourLabel,
      dayOfWeek,
      dayOfWeekWords,
      peakDayLabel,
      heatmapDays,
      byMonth: stats.byMonth || [],
      byMood,
      moodTaggedCount,
      moodTaggedPct,
      taggedPct,
      daysSinceLastEntry,
      longestGapDays,
      lengthBuckets,
      categoryBreakdown,
      topCategory,
      topTags: stats.topTags || [],
      longestEntry: stats.longestEntry || null,
      firstDate,
      journalDays,
      smartInsights: smartInsights.slice(0, 4),
    };
  }, [stats, range]);

  if (loading) {
    return <LoadingState message="Measuring the depth of your pages..." />;
  }

  if (fetchError && !computed) {
    return (
      <div className="stats-page">
        <div className="stats-panel paper-texture" style={{ alignItems: 'center', textAlign: 'center', padding: '40px 24px', gap: '12px' }}>
          <AlertCircle size={28} style={{ color: 'var(--error)' }} />
          <h2 className="stats-panel__title">Unable to load statistics</h2>
          <p className="stats-panel__subtitle">{fetchError}</p>
          <button type="button" onClick={handleRefresh} className="stats-refresh-btn">
            <RefreshCw size={14} style={{ color: 'var(--gold)' }} /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (!computed) return null;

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
      badge: computed.pagesEquivalent > 0 ? `~${computed.pagesEquivalent.toLocaleString()} pages` : '0 pages',
      icon: 'words',
      subtitle: `${computed.avgWords.toLocaleString()} avg • ${computed.medianWords.toLocaleString()} median`,
      onClick: computed.longestEntry ? () => navigate(`/entries/${computed.longestEntry.id}`) : undefined,
    },
    {
      key: 'favorites',
      title: 'Starred & Resonant',
      value: computed.totalFavorites.toLocaleString(),
      badge: `${computed.totalQuotes} ${computed.totalQuotes === 1 ? 'Quote' : 'Quotes'}`,
      icon: 'favorites',
      subtitle: `${computed.totalPinned} pinned • ${computed.totalEntries > 0 ? Math.round((computed.totalFavorites / computed.totalEntries) * 100) : 0}% starred`,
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
            <span>The rhythm, depth, and emotional arc of your silent words.</span>
            {computed.firstDate && (
              <span>• Journaling since {formatDate(computed.firstDate, 'SHORT')}</span>
            )}
          </p>
        </div>

        <div className="stats-controls">
          <div className="stats-range-group" role="group" aria-label="Statistics time range">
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

      {computed.totalEntries === 0 ? (
        <section className="stats-panel paper-texture stats-empty-hero" aria-label="Empty statistics state">
          <Feather size={30} style={{ color: 'var(--gold)' }} aria-hidden="true" />
          <h2 style={{ fontFamily: 'var(--font-family-heading)', margin: 0, color: 'var(--ink)' }}>
            Your story starts with a single page
          </h2>
          <p style={{ margin: 0, color: 'var(--ink-muted)', maxWidth: '460px', fontSize: '0.9rem', lineHeight: 1.6 }}>
            Once you write your first entry, this page comes alive with writing streaks, period comparisons, mood patterns, deepest-entry trends, and private personal insights.
          </p>
          <Link to="/dashboard" className="stats-cta-link" style={{ padding: '9px 18px', fontSize: '0.84rem' }}>
            <Feather size={14} aria-hidden="true" /> Write your first page
          </Link>
        </section>
      ) : (
        <>
          {/* ── 1. Key Metrics Grid ── */}
          <section aria-label="Key writing metrics">
            <StatisticsGrid stats={statCards} />
          </section>

          {/* ── 2. Period-vs-Previous Momentum Strip ── */}
          <section aria-label="Selected period momentum">
            <PeriodMomentumStrip
              periodStats={computed.periodStats}
              rangeLabel={computed.rangeLabel}
            />
          </section>

          {/* ── 3. Habit Momentum / Streak Hero ── */}
          <section aria-label="Writing streak and consistency">
            <StreakDisplay
              currentStreak={computed.currentStreak}
              longestStreak={computed.longestStreak}
              wroteToday={computed.wroteToday}
              consistencyPct={computed.consistencyPct}
              consistencyLabel={`${computed.rangeLabel} Rhythm`}
            />
          </section>

          {/* ── 4. Interactive Activity & Mood-in-Pixels Heatmap ── */}
          <section aria-label="Writing activity heatmap">
            <ActivityHeatmap days={computed.heatmapDays} range={range} />
          </section>

          {/* ── 5. Personal Writing Mirror (100% Local Insights) ── */}
          <section aria-label="Personal writing mirror and insights">
            <PersonalMirrorCard
              profile={writingProfile}
              voiceBrainCount={voiceBrainStats.totalWords || 0}
              insights={computed.smartInsights}
            />
          </section>

          {/* ── 6. 12-Month Writing Volume Trend ── */}
          <section aria-label="Monthly writing volume trend">
            <WritingTrendChart months={computed.byMonth} />
          </section>

          {/* ── 7. Mood Landscape & Writing Depth Snapshot ── */}
          <section className="stats-two-col" aria-label="Mood landscape and writing depth">
            <MoodLandscape
              byMood={computed.byMood}
              moodTaggedCount={computed.moodTaggedCount}
              totalEntries={computed.totalEntries}
            />
            <WritingDepthPanel
              lengthBuckets={computed.lengthBuckets}
              totalEntries={computed.totalEntries}
              medianWords={computed.medianWords}
              pagesEquivalent={computed.pagesEquivalent}
              daysSinceLastEntry={computed.daysSinceLastEntry}
              longestGapDays={computed.longestGapDays}
              taggedPct={computed.taggedPct}
              moodTaggedPct={computed.moodTaggedPct}
            />
          </section>

          {/* ── 8. Reflection Hours & Weekly Cadence (Entries vs Depth) ── */}
          <section aria-label="Writing rhythm by hour and day of week">
            <WritingRhythm
              timeOfDay={computed.timeOfDay}
              timeOfDayWords={computed.timeOfDayWords}
              dayOfWeek={computed.dayOfWeek}
              dayOfWeekWords={computed.dayOfWeekWords}
              peakHourLabel={computed.peakHourLabel}
              peakDayLabel={computed.peakDayLabel}
            />
          </section>

          {/* ── 9. Expression Spectrum & Milestones ── */}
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
              longestStreak={computed.longestStreak}
            />
          </section>

          {/* ── 10. Recurring Themes & Deepest Reflection Spotlight ── */}
          <section aria-label="Top tags and deepest reflection">
            <ThemesAndSpotlight
              topTags={computed.topTags}
              longestEntry={computed.longestEntry}
            />
          </section>

          {/* ── 11. Poetic Narrative: "Your Story So Far" ── */}
          <section className="stats-chronicle paper-texture" aria-label="Chronicle summary">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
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
              Across <strong>{computed.journalDays} day{computed.journalDays === 1 ? '' : 's'}</strong> of contemplation, you have inscribed{' '}
              <strong>{computed.totalEntries.toLocaleString()} {computed.totalEntries === 1 ? 'page' : 'pages'}</strong> and{' '}
              <strong>{computed.totalWords.toLocaleString()} words</strong> (~{computed.pagesEquivalent.toLocaleString()} book pages • ~{computed.readingTimeMinutes} min read) into your sanctuary.
              {computed.firstDate && ` Your journey began on ${formatDate(computed.firstDate, 'DISPLAY')}.`}
              {computed.topTimeBucket ? ` You find your truest rhythm during the ${computed.topTimeBucket.prose}.` : ''}
              {` Most of your reflections center on `}
              <strong style={{ textTransform: 'capitalize' }}>{computed.topCategory}</strong>
              {computed.topTags[0] ? <> (frequently tagged <strong>#{computed.topTags[0].tag}</strong>)</> : null}.
              {computed.totalFavorites > 0 && ` ${computed.totalFavorites} of these memories shine as your personal favorites.`}
              {computed.currentStreak > 1 && ` You are currently holding a ${computed.currentStreak}-day uninterrupted writing streak.`}
              {' '}Each entry proves that silent words have their own enduring strength.
            </p>
          </section>
        </>
      )}
    </div>
  );
};

export default Statistics;
