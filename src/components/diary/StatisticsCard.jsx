import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen, Star, Calendar, Flame, Award, Globe, Lock,
  Feather, Sunrise, Sun, Sunset, Moon, Sparkles,
  TrendingUp, TrendingDown, Minus, CheckCircle2, ArrowUpRight, Hash, FileText,
  Brain, BarChart3, Heart
} from 'lucide-react';
import { formatDate, getEntryTypeLabel } from '../../utils/helpers';

const statIcons = {
  entries: BookOpen,
  words: Feather,
  avgWords: TrendingUp,
  quotes: Star,
  favorites: Star,
  streak: Flame,
  longestStreak: Award,
  monthEntries: Calendar,
  publicEntries: Globe,
  privateEntries: Lock,
  milestone: Sparkles,
};

const clampPct = (val) => Math.max(0, Math.min(100, Math.round(Number.isFinite(val) ? val : 0)));

const getMilestoneProgress = (current, tiers) => {
  const maxTier = tiers[tiers.length - 1];
  if (current >= maxTier) {
    return { nextTarget: maxTier, pct: 100, remaining: 0, maxed: true };
  }
  const nextTarget = tiers.find((m) => m > current) || maxTier;
  const prevTarget = [...tiers].reverse().find((m) => m <= current) || 0;
  const span = Math.max(1, nextTarget - prevTarget);
  const pct = clampPct(((current - prevTarget) / span) * 100);
  return { nextTarget, pct, remaining: Math.max(0, nextTarget - current), maxed: false };
};

// ─── Individual Metric Card ──────────────────────────────────────────────────
export const StatisticsCard = ({
  title,
  value,
  subtitle,
  icon = 'entries',
  highlight = false,
  badge,
  onClick,
}) => {
  const Icon = statIcons[icon] || BookOpen;
  const classes = [
    'stats-card',
    'paper-texture',
    'fade-in',
    highlight ? 'stats-card--highlight' : '',
    onClick ? 'stats-card--interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <div className="stats-card__top">
        <div style={{ minWidth: 0 }}>
          <p className="stats-card__label">{title}</p>
          <div className="stats-card__value-row">
            <span className="stats-card__value">{value}</span>
            {badge && <span className="stats-card__badge">{badge}</span>}
          </div>
        </div>
        <div className="stats-card__icon" aria-hidden="true">
          <Icon size={20} />
        </div>
      </div>

      {subtitle && (
        <p className="stats-card__subtitle">
          <span>{subtitle}</span>
          {onClick && <ArrowUpRight size={14} style={{ color: 'var(--gold)', flexShrink: 0 }} aria-hidden="true" />}
        </p>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
};

// ─── Responsive Grid of Key Stats ─────────────────────────────────────────────
export const StatisticsGrid = ({ stats = [], loading = false }) => {
  if (loading) {
    return (
      <div className="stats-grid" aria-busy="true">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="stats-card paper-texture" style={{ height: '112px' }}>
            <div style={{ width: '42%', height: '12px', backgroundColor: 'var(--border)', borderRadius: '4px' }} />
            <div style={{ width: '64%', height: '26px', backgroundColor: 'var(--border)', borderRadius: '4px' }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="stats-grid">
      {stats.map(({ key, ...stat }) => (
        <StatisticsCard key={key} {...stat} />
      ))}
    </div>
  );
};

// ─── Streak Banner with Habit Momentum ────────────────────────────────────────
export const StreakDisplay = ({
  currentStreak = 0,
  longestStreak = 0,
  wroteToday = false,
  consistencyPct = 0,
  consistencyLabel = '30-Day Rhythm',
}) => {
  const isStreakActive = currentStreak > 0;

  return (
    <div className="stats-streak-hero paper-texture">
      <div className="stats-streak-hero__flare" aria-hidden="true" />

      <div className="stats-streak-hero__left">
        <div
          className={`stats-streak-hero__flame ${isStreakActive ? 'stats-streak-hero__flame--active' : ''}`}
          aria-hidden="true"
        >
          <Flame
            size={28}
            style={{ filter: isStreakActive ? 'drop-shadow(0 2px 6px rgba(223, 178, 100, 0.4))' : 'none' }}
          />
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="stats-card__label">Current Streak</span>
            {wroteToday ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  color: 'var(--success)',
                  backgroundColor: 'rgba(92, 138, 69, 0.14)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  border: '1px solid rgba(92, 138, 69, 0.25)',
                }}
              >
                <CheckCircle2 size={11} aria-hidden="true" /> Active today
              </span>
            ) : (
              <Link to="/dashboard" className="stats-cta-link">
                <Feather size={11} aria-hidden="true" /> Pencil in today
              </Link>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
            <span
              style={{
                fontFamily: 'var(--font-family-heading)',
                fontSize: '2.45rem',
                fontWeight: 700,
                color: 'var(--ink)',
                lineHeight: 1,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {currentStreak}
            </span>
            <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
              {currentStreak === 1 ? 'consecutive day' : 'consecutive days'}
            </span>
          </div>
        </div>
      </div>

      <div className="stats-streak-hero__right">
        <div>
          <p className="stats-card__label">{consistencyLabel}</p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginTop: '4px' }}>
            <span
              style={{
                fontFamily: 'var(--font-family-heading)',
                fontSize: '1.35rem',
                fontWeight: 700,
                color: 'var(--ink)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {consistencyPct}%
            </span>
            <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>active days</span>
          </div>
        </div>

        <div>
          <p className="stats-card__label">All-Time Best</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
            <Award size={16} style={{ color: 'var(--gold)' }} aria-hidden="true" />
            <span
              style={{
                fontFamily: 'var(--font-family-heading)',
                fontSize: '1.35rem',
                fontWeight: 700,
                color: 'var(--ink)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: '0.82rem',
            color: 'var(--ink-muted)',
            maxWidth: '230px',
            lineHeight: 1.45,
            fontStyle: 'italic',
          }}
        >
          {isStreakActive
            ? wroteToday
              ? 'Flame burning bright. Your thoughts were captured today.'
              : 'One quiet reflection today keeps your chain alive.'
            : 'Begin a new streak today with a single honest reflection.'}
        </p>
      </div>
    </div>
  );
};

const MOOD_COLORS = {
  Calm: '#5d9b72',
  Grateful: '#6b9d5f',
  Hopeful: '#8ea84f',
  Reflective: '#c89b4f',
  Mixed: '#a58c6c',
  Tired: '#7c8594',
  Restless: '#c98249',
  Heavy: '#b56352',
};

// ─── Period-vs-Previous-Period Momentum Strip ────────────────────────────────
export const PeriodMomentumStrip = ({ periodStats = null, rangeLabel = '30 Days' }) => {
  if (!periodStats) return null;

  const renderDelta = (pct, suffix = '') => {
    if (pct === null || pct === undefined) return <span className="stats-delta stats-delta--flat">New</span>;
    if (pct === 0) {
      return (
        <span className="stats-delta stats-delta--flat">
          <Minus size={11} aria-hidden="true" /> 0%{suffix}
        </span>
      );
    }
    const isUp = pct > 0;
    return (
      <span className={`stats-delta ${isUp ? 'stats-delta--up' : 'stats-delta--down'}`}>
        {isUp ? <TrendingUp size={11} aria-hidden="true" /> : <TrendingDown size={11} aria-hidden="true" />}
        {isUp ? '+' : ''}{pct}%{suffix}
      </span>
    );
  };

  const items = [
    {
      key: 'words',
      label: `Words (${rangeLabel})`,
      value: periodStats.words.toLocaleString(),
      delta: renderDelta(periodStats.wordsDeltaPct),
      sub: `vs ${periodStats.prevWords.toLocaleString()} prior`,
    },
    {
      key: 'entries',
      label: `Entries (${rangeLabel})`,
      value: periodStats.entries.toLocaleString(),
      delta: renderDelta(periodStats.entriesDeltaPct),
      sub: `vs ${periodStats.prevEntries.toLocaleString()} prior`,
    },
    {
      key: 'active',
      label: 'Active Days',
      value: `${periodStats.activeDays}/${periodStats.totalDays}`,
      delta: <span className="stats-delta stats-delta--gold">{periodStats.consistencyPct}%</span>,
      sub: `vs ${periodStats.prevActiveDays} prior`,
    },
    {
      key: 'depth',
      label: 'Avg Depth',
      value: `${periodStats.avgWords.toLocaleString()}w`,
      delta: renderDelta(periodStats.avgWordsDeltaPct),
      sub: `vs ${periodStats.prevAvgWords.toLocaleString()}w prior`,
    },
  ];

  return (
    <div className="stats-momentum-strip paper-texture" role="region" aria-label={`${rangeLabel} momentum comparison`}>
      {items.map((item) => (
        <div key={item.key} className="stats-momentum-item">
          <span className="stats-momentum-label">{item.label}</span>
          <div className="stats-momentum-val-row">
            <strong className="stats-momentum-value">{item.value}</strong>
            {item.delta}
          </div>
          <span className="stats-momentum-sub">{item.sub}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Activity Heatmap (30d Tiles or 90d / 365d Week Matrix + Mood Pixels) ────
const getHeatLevel = (count) => {
  if (!count || count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  return 3;
};

export const ActivityHeatmap = ({ days = [], range = '30d' }) => {
  const navigate = useNavigate();
  const [selectedDay, setSelectedDay] = useState(null);
  const [mode, setMode] = useState('volume'); // 'volume' | 'mood'

  const hasMoods = useMemo(
    () => days.some((d) => typeof d.mood === 'string' && d.mood.length > 0),
    [days]
  );

  const effectiveMode = mode === 'mood' && hasMoods ? 'mood' : 'volume';

  const handleDayActivate = (day) => {
    setSelectedDay(day);
    if ((day.count || 0) === 1 && day.entryId) {
      navigate(`/entries/${day.entryId}`);
    } else if ((day.count || 0) > 0) {
      navigate(`/entries?date=${day.date}`);
    }
  };

  const getDayTargetUrl = (day) => {
    if (!day || (day.count || 0) <= 0) return null;
    if (day.count === 1 && day.entryId) return `/entries/${day.entryId}`;
    return `/entries?date=${day.date}`;
  };

  const activeDaysInRange = useMemo(
    () => days.filter((d) => (d.count || 0) > 0).length,
    [days]
  );

  const totalWordsInRange = useMemo(
    () => days.reduce((sum, d) => sum + (d.words || 0), 0),
    [days]
  );

  const moodsPresent = useMemo(
    () => Array.from(new Set(days.map((d) => d.mood).filter(Boolean))).slice(0, 8),
    [days]
  );

  const matrix = useMemo(() => {
    if (range === '30d' || days.length === 0) return null;

    const firstDate = new Date(`${days[0].date}T00:00:00`);
    const leadingBlanks = firstDate.getDay(); // 0=Sun..6=Sat
    const padded = [
      ...Array.from({ length: leadingBlanks }, (_, idx) => ({ empty: true, key: `pad-${idx}` })),
      ...days,
    ];

    const weekCount = Math.ceil(padded.length / 7);
    const monthLabels = [];
    let lastMonth = '';
    for (let w = 0; w < weekCount; w++) {
      const slice = padded.slice(w * 7, w * 7 + 7);
      const firstReal = slice.find((item) => !item.empty);
      if (firstReal) {
        const d = new Date(`${firstReal.date}T00:00:00`);
        const mLabel = d.toLocaleDateString('en-US', { month: 'short' });
        if (mLabel !== lastMonth) {
          monthLabels.push({ week: w, label: mLabel });
          lastMonth = mLabel;
        }
      }
    }

    return { padded, weekCount, monthLabels };
  }, [days, range]);

  const titleLabel =
    range === '365d'
      ? '365-Day Writing Cadence'
      : range === '90d'
        ? '90-Day Writing Cadence'
        : '30-Day Writing Cadence';

  const getMoodCellStyle = (d) => {
    if (effectiveMode !== 'mood' || !d.mood) return undefined;
    const color = MOOD_COLORS[d.mood] || 'var(--gold)';
    return {
      backgroundColor: color,
      borderColor: color,
      color: '#ffffff',
    };
  };

  return (
    <div className="stats-panel paper-texture">
      <div className="stats-panel__header">
        <div>
          <h3 className="stats-panel__title">
            {effectiveMode === 'mood' ? `${titleLabel.replace('Writing Cadence', 'Mood in Pixels')}` : titleLabel}
          </h3>
          <p className="stats-panel__subtitle">
            {activeDaysInRange} active {activeDaysInRange === 1 ? 'day' : 'days'} •{' '}
            {totalWordsInRange.toLocaleString()} words in this window
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {hasMoods && (
            <div className="stats-range-group" role="group" aria-label="Heatmap display mode">
              <button
                type="button"
                className="stats-range-btn"
                aria-pressed={effectiveMode === 'volume'}
                onClick={() => setMode('volume')}
              >
                Volume
              </button>
              <button
                type="button"
                className="stats-range-btn"
                aria-pressed={effectiveMode === 'mood'}
                onClick={() => setMode('mood')}
              >
                Mood
              </button>
            </div>
          )}

          {effectiveMode === 'mood' ? (
            <div className="stats-mood-legend" aria-label="Mood color legend">
              {moodsPresent.map((m) => (
                <span key={m} className="stats-mood-legend-item">
                  <span
                    className="stats-mood-dot"
                    style={{ backgroundColor: MOOD_COLORS[m] || 'var(--gold)' }}
                    aria-hidden="true"
                  />
                  {m}
                </span>
              ))}
            </div>
          ) : (
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.7rem', color: 'var(--ink-muted)' }}
              aria-label="Activity intensity legend"
            >
              <span>Less</span>
              {[0, 1, 2, 3].map((lvl) => (
                <span
                  key={lvl}
                  className="stats-heatmap-cell"
                  data-level={lvl}
                  style={{ width: '11px', height: '11px', borderRadius: '3px', cursor: 'default', pointerEvents: 'none' }}
                  aria-hidden="true"
                />
              ))}
              <span>More (3+)</span>
            </div>
          )}
        </div>
      </div>

      {range === '30d' ? (
        <div className="stats-heatmap-30" role="group" aria-label="Last 30 days activity">
          {days.map((d) => {
            const count = d.count || 0;
            const words = d.words || 0;
            const level = effectiveMode === 'mood' && d.mood ? 0 : getHeatLevel(count);
            const isSelected = selectedDay?.date === d.date;
            const dateLabel = formatDate(`${d.date}T00:00:00`, 'SHORT');
            const moodText = d.mood ? `, mood: ${d.mood}` : '';

            return (
              <button
                key={d.date}
                type="button"
                className="stats-heatmap-cell stats-heatmap-cell--30"
                data-level={level}
                style={getMoodCellStyle(d)}
                aria-pressed={isSelected}
                aria-label={`${dateLabel}: ${count} ${count === 1 ? 'entry' : 'entries'}, ${words} words${moodText}${count > 0 ? '. Tap to open' : ''}`}
                onMouseEnter={() => setSelectedDay(d)}
                onFocus={() => setSelectedDay(d)}
                onClick={() => handleDayActivate(d)}
              >
                {d.dayNumber}
              </button>
            );
          })}
        </div>
      ) : (
        matrix && (
          <div className="stats-heatmap-matrix-wrap">
            <div
              className="stats-heatmap-months"
              style={{ gridTemplateColumns: `repeat(${matrix.weekCount}, 15px)` }}
              aria-hidden="true"
            >
              {Array.from({ length: matrix.weekCount }, (_, w) => {
                const match = matrix.monthLabels.find((m) => m.week === w);
                return <span key={w}>{match ? match.label : ''}</span>;
              })}
            </div>

            <div className="stats-heatmap-matrix-body">
              <div className="stats-heatmap-dow-labels" aria-hidden="true">
                <span></span>
                <span>M</span>
                <span></span>
                <span>W</span>
                <span></span>
                <span>F</span>
                <span></span>
              </div>

              <div className="stats-heatmap-weeks" role="group" aria-label={`${titleLabel} matrix`}>
                {matrix.padded.map((cell) => {
                  if (cell.empty) {
                    return <span key={cell.key} className="stats-heatmap-cell--compact stats-heatmap-cell--empty" />;
                  }
                  const count = cell.count || 0;
                  const words = cell.words || 0;
                  const level = effectiveMode === 'mood' && cell.mood ? 0 : getHeatLevel(count);
                  const isSelected = selectedDay?.date === cell.date;
                  const dateLabel = formatDate(`${cell.date}T00:00:00`, 'SHORT');
                  const moodText = cell.mood ? `, mood: ${cell.mood}` : '';

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      className="stats-heatmap-cell stats-heatmap-cell--compact"
                      data-level={level}
                      style={getMoodCellStyle(cell)}
                      aria-pressed={isSelected}
                      aria-label={`${dateLabel}: ${count} ${count === 1 ? 'entry' : 'entries'}, ${words} words${moodText}${count > 0 ? '. Tap to open' : ''}`}
                      onMouseEnter={() => setSelectedDay(cell)}
                      onFocus={() => setSelectedDay(cell)}
                      onClick={() => handleDayActivate(cell)}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )
      )}

      <div className="stats-heatmap-footer" aria-live="polite">
        {selectedDay ? (
          <>
            <span>
              <strong style={{ color: 'var(--ink)' }}>{formatDate(`${selectedDay.date}T00:00:00`, 'DISPLAY')}:</strong>{' '}
              {selectedDay.count === 0
                ? 'No entries recorded'
                : `${selectedDay.count} ${selectedDay.count === 1 ? 'entry' : 'entries'} • ${(selectedDay.words || 0).toLocaleString()} words${selectedDay.mood ? ` • ${selectedDay.mood}` : ''}`}
            </span>
            {selectedDay.count > 0 && (
              <Link to={getDayTargetUrl(selectedDay)} className="stats-cta-link">
                {selectedDay.count === 1 && selectedDay.entryId ? 'Open entry' : 'View day'} <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            )}
          </>
        ) : (
          <span>Tap any active day to open its entry, or hover to inspect word count{hasMoods ? ' & mood' : ''}</span>
        )}
      </div>
    </div>
  );
};

// ─── Monthly Writing Volume SVG Trend Chart ───────────────────────────────────
export const WritingTrendChart = ({ months = [] }) => {
  const [metric, setMetric] = useState('words'); // 'words' | 'count'
  const [activeIdx, setActiveIdx] = useState(null);

  const series = useMemo(() => {
    const now = new Date();
    const map = new Map(months.map((m) => [m.month, m]));
    const list = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const match = map.get(key);
      list.push({
        month: key,
        shortLabel: d.toLocaleDateString('en-US', { month: 'short' }),
        fullLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        count: match?.count || 0,
        words: match?.words || 0,
      });
    }
    return list;
  }, [months]);

  const values = series.map((s) => (metric === 'words' ? s.words : s.count));
  const maxVal = Math.max(...values, 1);
  const totalInWindow = values.reduce((a, b) => a + b, 0);
  const peakPoint = series.reduce(
    (best, cur) => ((metric === 'words' ? cur.words : cur.count) > (metric === 'words' ? best.words : best.count) ? cur : best),
    series[0] || { shortLabel: '—', words: 0, count: 0 }
  );

  const width = 640;
  const height = 150;
  const padX = 22;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const points = series.map((item, idx) => {
    const val = metric === 'words' ? item.words : item.count;
    const x = padX + (series.length > 1 ? (idx / (series.length - 1)) * plotW : plotW / 2);
    const y = padTop + plotH - (val / maxVal) * plotH;
    return { ...item, val, x, y, idx };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const inspected = activeIdx !== null ? points[activeIdx] : null;

  return (
    <div className="stats-panel paper-texture">
      <div className="stats-panel__header">
        <div>
          <h3 className="stats-panel__title">12-Month Writing Volume</h3>
          <p className="stats-panel__subtitle">
            {totalInWindow.toLocaleString()} {metric === 'words' ? 'words' : 'entries'} across the past year
            {peakPoint && (metric === 'words' ? peakPoint.words : peakPoint.count) > 0
              ? ` • Peak in ${peakPoint.shortLabel}`
              : ''}
          </p>
        </div>

        <div className="stats-range-group" role="group" aria-label="Trend chart metric">
          <button
            type="button"
            className="stats-range-btn"
            aria-pressed={metric === 'words'}
            onClick={() => setMetric('words')}
          >
            Words
          </button>
          <button
            type="button"
            className="stats-range-btn"
            aria-pressed={metric === 'count'}
            onClick={() => setMetric('count')}
          >
            Entries
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="stats-trend-svg"
        role="img"
        aria-label={`12-month ${metric === 'words' ? 'word count' : 'entry count'} trend chart`}
      >
        <defs>
          <linearGradient id="statsGoldArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((frac) => {
          const y = padTop + plotH * (1 - frac);
          return (
            <line
              key={frac}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeDasharray={frac === 0 ? undefined : '3 4'}
              strokeWidth="1"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#statsGoldArea)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--gold)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((p) => {
          const isActive = activeIdx === p.idx;
          return (
            <g
              key={p.month}
              className="stats-trend-node"
              tabIndex={0}
              role="button"
              aria-label={`${p.fullLabel}: ${p.count} entries, ${p.words.toLocaleString()} words`}
              onMouseEnter={() => setActiveIdx(p.idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(p.idx)}
              onBlur={() => setActiveIdx(null)}
            >
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? 5.5 : p.val > 0 ? 3.5 : 2.2}
                fill={isActive || p.val > 0 ? 'var(--gold)' : 'var(--paper-dark)'}
                stroke={isActive ? 'var(--ink)' : 'var(--paper)'}
                strokeWidth={isActive ? 2 : 1.5}
              />
              <text
                x={p.x}
                y={height - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isActive ? '700' : '500'}
                fill={isActive ? 'var(--ink)' : 'var(--ink-muted)'}
              >
                {p.shortLabel}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="stats-heatmap-footer" aria-live="polite">
        {inspected ? (
          <span>
            <strong style={{ color: 'var(--ink)' }}>{inspected.fullLabel}:</strong>{' '}
            {inspected.count} {inspected.count === 1 ? 'entry' : 'entries'} •{' '}
            {inspected.words.toLocaleString()} words
            {inspected.count > 0 ? ` (~${Math.round(inspected.words / inspected.count)} avg)` : ''}
          </span>
        ) : (
          <span>Hover or focus any month node to view monthly entries and word volume</span>
        )}
      </div>
    </div>
  );
};

// ─── Writing Rhythm: Time of Day & Day of Week (Entries vs Avg Words) ────────
export const WritingRhythm = ({
  timeOfDay = {},
  timeOfDayWords = {},
  dayOfWeek = {},
  dayOfWeekWords = {},
  peakHourLabel = '',
  peakDayLabel = '',
}) => {
  const [hoveredDow, setHoveredDow] = useState(null);
  const [metric, setMetric] = useState('count'); // 'count' | 'avgWords'

  const hasWordData =
    Object.values(timeOfDayWords || {}).some((v) => v > 0) ||
    Object.values(dayOfWeekWords || {}).some((v) => v > 0);
  const activeMetric = metric === 'avgWords' && hasWordData ? 'avgWords' : 'count';

  const timeBuckets = [
    { key: 'morning', label: 'Dawn & Morning', time: '5 AM – 12 PM', icon: Sunrise, count: timeOfDay.morning || 0, words: timeOfDayWords.morning || 0 },
    { key: 'afternoon', label: 'Afternoon', time: '12 PM – 5 PM', icon: Sun, count: timeOfDay.afternoon || 0, words: timeOfDayWords.afternoon || 0 },
    { key: 'evening', label: 'Evening Dusk', time: '5 PM – 9 PM', icon: Sunset, count: timeOfDay.evening || 0, words: timeOfDayWords.evening || 0 },
    { key: 'night', label: 'Night Owl', time: '9 PM – 5 AM', icon: Moon, count: timeOfDay.night || 0, words: timeOfDayWords.night || 0 },
  ].map((b) => ({
    ...b,
    avgWords: b.count > 0 ? Math.round(b.words / b.count) : 0,
  }));

  const totalTimeEntries = timeBuckets.reduce((acc, t) => acc + t.count, 0);
  const maxTimeAvg = Math.max(...timeBuckets.map((t) => t.avgWords), 1);

  const daysList = [
    { label: 'Sun', full: 'Sunday', count: dayOfWeek.Sun || 0, words: dayOfWeekWords.Sun || 0 },
    { label: 'Mon', full: 'Monday', count: dayOfWeek.Mon || 0, words: dayOfWeekWords.Mon || 0 },
    { label: 'Tue', full: 'Tuesday', count: dayOfWeek.Tue || 0, words: dayOfWeekWords.Tue || 0 },
    { label: 'Wed', full: 'Wednesday', count: dayOfWeek.Wed || 0, words: dayOfWeekWords.Wed || 0 },
    { label: 'Thu', full: 'Thursday', count: dayOfWeek.Thu || 0, words: dayOfWeekWords.Thu || 0 },
    { label: 'Fri', full: 'Friday', count: dayOfWeek.Fri || 0, words: dayOfWeekWords.Fri || 0 },
    { label: 'Sat', full: 'Saturday', count: dayOfWeek.Sat || 0, words: dayOfWeekWords.Sat || 0 },
  ].map((d) => ({
    ...d,
    avgWords: d.count > 0 ? Math.round(d.words / d.count) : 0,
  }));

  const totalDowEntries = daysList.reduce((acc, d) => acc + d.count, 0);
  const maxDayMetric = Math.max(...daysList.map((d) => (activeMetric === 'avgWords' ? d.avgWords : d.count)), 1);

  const peakTimeAvg = [...timeBuckets].sort((a, b) => b.avgWords - a.avgWords)[0];
  const peakDayAvg = [...daysList].sort((a, b) => b.avgWords - a.avgWords)[0];

  return (
    <div className="stats-two-col">
      {/* Left: Time of Day */}
      <div className="stats-panel paper-texture">
        <div>
          <div className="stats-panel__header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="stats-panel__title">Reflection Hours</h3>
              <span style={{ fontSize: '0.72rem', color: 'var(--gold)', fontWeight: 600 }}>
                {activeMetric === 'avgWords'
                  ? peakTimeAvg?.avgWords > 0
                    ? `Deepest in ${peakTimeAvg.label.split(' ')[0]} (~${peakTimeAvg.avgWords}w)`
                    : 'Anytime'
                  : peakHourLabel}
              </span>
            </div>

            {hasWordData && (
              <div className="stats-range-group" role="group" aria-label="Rhythm metric">
                <button
                  type="button"
                  className="stats-range-btn"
                  aria-pressed={activeMetric === 'count'}
                  onClick={() => setMetric('count')}
                >
                  Entries
                </button>
                <button
                  type="button"
                  className="stats-range-btn"
                  aria-pressed={activeMetric === 'avgWords'}
                  onClick={() => setMetric('avgWords')}
                >
                  Depth
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
            {timeBuckets.map((bucket) => {
              const Icon = bucket.icon;
              const pct =
                activeMetric === 'avgWords'
                  ? Math.round((bucket.avgWords / maxTimeAvg) * 100)
                  : totalTimeEntries > 0
                    ? Math.round((bucket.count / totalTimeEntries) * 100)
                    : 0;

              return (
                <div key={bucket.key} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.77rem', gap: '8px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--ink)', fontWeight: 500 }}>
                      <Icon size={14} style={{ color: 'var(--gold)' }} aria-hidden="true" />
                      {bucket.label}
                      <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>({bucket.time})</span>
                    </span>
                    <span style={{ color: 'var(--ink-muted)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {activeMetric === 'avgWords' ? (
                        <>
                          <strong style={{ color: 'var(--ink)' }}>{bucket.avgWords.toLocaleString()}w</strong> avg
                        </>
                      ) : (
                        <>
                          <strong style={{ color: 'var(--ink)' }}>{bucket.count}</strong> ({pct}%)
                        </>
                      )}
                    </span>
                  </div>

                  <div
                    className="stats-progress-track"
                    role="progressbar"
                    aria-label={`${bucket.label} writing ${activeMetric === 'avgWords' ? 'depth' : 'share'}`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="stats-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p
          style={{
            margin: '14px 0 0',
            paddingTop: '10px',
            borderTop: '1px solid var(--border)',
            fontSize: '0.72rem',
            color: 'var(--ink-muted)',
            lineHeight: 1.4,
            fontStyle: 'italic',
          }}
        >
          {activeMetric === 'avgWords'
            ? 'Average words written per entry during each window of your day.'
            : 'Based on the local timestamps of your writing sessions.'}
        </p>
      </div>

      {/* Right: Days of Week */}
      <div className="stats-panel paper-texture">
        <div>
          <div className="stats-panel__header" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="stats-panel__title">Weekly Cadence</h3>
              <span style={{ fontSize: '0.72rem', color: 'var(--gold)', fontWeight: 600 }}>
                {activeMetric === 'avgWords'
                  ? peakDayAvg?.avgWords > 0
                    ? `Deepest on ${peakDayAvg.label}s (~${peakDayAvg.avgWords}w)`
                    : 'Balanced'
                  : peakDayLabel}
              </span>
            </div>
          </div>

          <div className="stats-dow-grid" role="group" aria-label="Entries by day of week">
            {daysList.map((d) => {
              const value = activeMetric === 'avgWords' ? d.avgWords : d.count;
              const heightPct = Math.round((value / maxDayMetric) * 100);
              const isPeak = value === maxDayMetric && value > 0;
              const isActive = hoveredDow?.label === d.label;

              return (
                <button
                  key={d.label}
                  type="button"
                  className="stats-dow-col"
                  aria-label={`${d.full}: ${d.count} ${d.count === 1 ? 'entry' : 'entries'}, ${d.avgWords} average words`}
                  onMouseEnter={() => setHoveredDow(d)}
                  onMouseLeave={() => setHoveredDow(null)}
                  onFocus={() => setHoveredDow(d)}
                  onBlur={() => setHoveredDow(null)}
                >
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                      color: isPeak || isActive ? 'var(--gold)' : 'var(--ink-muted)',
                    }}
                  >
                    {activeMetric === 'avgWords' ? `${d.avgWords}w` : d.count}
                  </span>

                  <div
                    style={{
                      width: '100%',
                      maxWidth: '30px',
                      height: `${Math.max(heightPct, 7)}%`,
                      backgroundColor: isPeak
                        ? 'var(--gold)'
                        : isActive
                          ? 'rgba(223, 178, 100, 0.52)'
                          : 'rgba(223, 178, 100, 0.25)',
                      borderRadius: '6px 6px 2px 2px',
                      transition: 'height 0.4s var(--ease-out), background-color 0.16s ease',
                      border: isPeak ? '1px solid var(--gold-dark)' : '1px solid transparent',
                    }}
                  />

                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: isPeak || isActive ? 700 : 500,
                      color: isPeak || isActive ? 'var(--ink)' : 'var(--ink-muted)',
                      marginTop: '2px',
                    }}
                  >
                    {d.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p
          style={{
            margin: '14px 0 0',
            fontSize: '0.73rem',
            color: 'var(--ink-muted)',
            lineHeight: 1.4,
            fontStyle: hoveredDow ? 'normal' : 'italic',
          }}
        >
          {hoveredDow ? (
            <>
              <strong style={{ color: 'var(--ink)' }}>{hoveredDow.full}:</strong>{' '}
              {hoveredDow.count} {hoveredDow.count === 1 ? 'entry' : 'entries'} (
              {totalDowEntries > 0 ? Math.round((hoveredDow.count / totalDowEntries) * 100) : 0}% share)
              {hoveredDow.count > 0 ? ` • ~${hoveredDow.avgWords.toLocaleString()}w avg` : ''}
            </>
          ) : (
            'Which days invite your deepest contemplation.'
          )}
        </p>
      </div>
    </div>
  );
};

// ─── Category Distribution ───────────────────────────────────────────────────
export const CategoryBreakdown = ({ categories = [], totalEntries = 0, onSelectType }) => (
  <div className="stats-panel paper-texture">
    <div>
      <div className="stats-panel__header">
        <div>
          <h3 className="stats-panel__title">Expression Spectrum</h3>
          <p className="stats-panel__subtitle">Distribution across categories and writing styles</p>
        </div>
        <span className="stats-card__badge">{categories.length} {categories.length === 1 ? 'Type' : 'Types'}</span>
      </div>

      {categories.length === 0 ? (
        <p style={{ margin: '12px 0', fontSize: '0.82rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
          Your categories will appear once you pen your first reflection.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {categories.map((cat) => {
            const pctNum = totalEntries ? Number(((cat.count / totalEntries) * 100).toFixed(1)) : 0;
            const pctLabel = cat.percentage ?? pctNum.toFixed(1);
            const label = getEntryTypeLabel(cat.name) || cat.name;

            const inner = (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                  <span style={{ textTransform: 'capitalize', fontWeight: 600, color: 'var(--ink)' }}>
                    {label}
                  </span>
                  <span style={{ color: 'var(--ink-muted)', fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem' }}>
                    <strong style={{ color: 'var(--ink)' }}>{cat.count}</strong> ({pctLabel}%)
                    {cat.words ? ` • ${cat.words.toLocaleString()}w` : ''}
                  </span>
                </div>

                <div
                  className="stats-progress-track"
                  role="progressbar"
                  aria-label={`${label} entries share`}
                  aria-valuenow={Math.round(pctNum)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="stats-progress-fill" style={{ width: `${Math.min(100, pctNum)}%` }} />
                </div>
              </>
            );

            if (onSelectType) {
              return (
                <button
                  key={cat.name}
                  type="button"
                  className="stats-cat-row stats-cat-row--interactive"
                  onClick={() => onSelectType(cat.name)}
                >
                  {inner}
                </button>
              );
            }

            return (
              <div key={cat.name} className="stats-cat-row">
                {inner}
              </div>
            );
          })}
        </div>
      )}
    </div>
  </div>
);

// ─── Milestones Progress Bar ──────────────────────────────────────────────────
export const MilestoneTracker = ({ totalEntries = 0, totalWords = 0, streak = 0, longestStreak = 0 }) => {
  const bestStreak = Math.max(streak, longestStreak || 0);
  const entryGoal = getMilestoneProgress(totalEntries, [10, 50, 100, 250, 500, 1000, 2500, 5000]);
  const wordGoal = getMilestoneProgress(totalWords, [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000]);
  const streakGoal = getMilestoneProgress(bestStreak, [7, 14, 30, 60, 100, 365, 730, 1000]);

  const tracks = [
    {
      key: 'entries',
      label: entryGoal.maxed ? 'Master Chronicler (5,000+ Entries)' : `Next Goal: ${entryGoal.nextTarget.toLocaleString()} Entries`,
      stat: entryGoal.maxed
        ? `${totalEntries.toLocaleString()} entries (100%)`
        : `${totalEntries.toLocaleString()} / ${entryGoal.nextTarget.toLocaleString()} (${entryGoal.pct}%)`,
      pct: entryGoal.pct,
      color: 'var(--gold)',
      hint: entryGoal.maxed
        ? 'You have surpassed every entry milestone!'
        : `${entryGoal.remaining.toLocaleString()} more ${entryGoal.remaining === 1 ? 'entry' : 'entries'} to unlock this tier.`,
    },
    {
      key: 'words',
      label: wordGoal.maxed ? 'Master Novelist (1,000,000+ Words)' : `Next Goal: ${wordGoal.nextTarget.toLocaleString()} Words`,
      stat: wordGoal.maxed
        ? `${totalWords.toLocaleString()} words (100%)`
        : `${totalWords.toLocaleString()} / ${wordGoal.nextTarget.toLocaleString()} (${wordGoal.pct}%)`,
      pct: wordGoal.pct,
      color: 'var(--brown)',
      hint: wordGoal.maxed
        ? 'An extraordinary library of silent wisdom inscribed!'
        : `${wordGoal.remaining.toLocaleString()} more words to reach your next writing tier.`,
    },
    {
      key: 'streak',
      label: streakGoal.maxed ? 'Enduring Habit (1,000+ Days)' : `Streak Target: ${streakGoal.nextTarget.toLocaleString()} Days`,
      stat: streakGoal.maxed
        ? `${bestStreak.toLocaleString()} days (100%)`
        : `${bestStreak.toLocaleString()} / ${streakGoal.nextTarget.toLocaleString()} (${streakGoal.pct}%)`,
      pct: streakGoal.pct,
      color: 'var(--success)',
      hint: streakGoal.maxed
        ? 'An unbroken legacy of quiet reflection!'
        : `${streakGoal.remaining.toLocaleString()} more ${streakGoal.remaining === 1 ? 'day' : 'days'} to beat your all-time milestone.`,
    },
  ];

  return (
    <div className="stats-panel paper-texture">
      <div>
        <div className="stats-panel__header">
          <div>
            <h3 className="stats-panel__title">Writer&apos;s Milestones</h3>
            <p className="stats-panel__subtitle">Steps on your authorial journey</p>
          </div>
          <Sparkles size={18} style={{ color: 'var(--gold)' }} aria-hidden="true" />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {tracks.map((track) => (
            <div key={track.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem', marginBottom: '5px' }}>
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{track.label}</span>
                <span style={{ color: 'var(--gold)', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                  {track.stat}
                </span>
              </div>
              <div
                className="stats-progress-track"
                role="progressbar"
                aria-label={track.label}
                aria-valuenow={track.pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="stats-progress-fill"
                  style={{ width: `${track.pct}%`, backgroundColor: track.color }}
                />
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{track.hint}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── Recurring Themes (Top Tags) & Longest Reflection Spotlight ───────────────
export const ThemesAndSpotlight = ({ topTags = [], longestEntry = null }) => (
  <div className="stats-two-col">
    {/* Recurring Themes */}
    <div className="stats-panel paper-texture">
      <div>
        <div className="stats-panel__header">
          <div>
            <h3 className="stats-panel__title">Recurring Themes</h3>
            <p className="stats-panel__subtitle">Most frequent tags woven through your journal</p>
          </div>
          <Hash size={17} style={{ color: 'var(--gold)' }} aria-hidden="true" />
        </div>

        {topTags.length === 0 ? (
          <p style={{ margin: '8px 0', fontSize: '0.82rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
            Add tags to your reflections to discover recurring motifs over time.
          </p>
        ) : (
          <div className="stats-tags-cloud">
            {topTags.map((item) => (
              <Link
                key={item.tag}
                to={`/entries?q=${encodeURIComponent(item.tag)}`}
                className="stats-tag-pill"
              >
                <span>#{item.tag}</span>
                <span className="stats-tag-pill__count">{item.count}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>

    {/* Longest Reflection Spotlight */}
    <div className="stats-panel stats-spotlight paper-texture">
      <div>
        <div className="stats-panel__header">
          <div>
            <h3 className="stats-panel__title">Deepest Reflection</h3>
            <p className="stats-panel__subtitle">Your longest single journal entry</p>
          </div>
          <FileText size={17} style={{ color: 'var(--gold)' }} aria-hidden="true" />
        </div>

        {longestEntry ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-family-heading)',
                  fontSize: '1.15rem',
                  fontWeight: 600,
                  color: 'var(--ink)',
                  lineHeight: 1.3,
                }}
              >
                {longestEntry.title || 'Untitled Entry'}
              </p>
              <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                {formatDate(longestEntry.entryDate, 'DISPLAY')} •{' '}
                <span style={{ textTransform: 'capitalize' }}>{getEntryTypeLabel(longestEntry.type)}</span>
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginTop: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="stats-card__badge">
                  {longestEntry.wordCount.toLocaleString()} words
                </span>
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  ~{Math.max(1, Math.ceil(longestEntry.wordCount / 200))} min read
                </span>
              </div>

              <Link to={`/entries/${longestEntry.id}`} className="stats-cta-link">
                Read reflection <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <p style={{ margin: '8px 0', fontSize: '0.82rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
            Your longest reflection will be highlighted here once you begin writing.
          </p>
        )}
      </div>
    </div>
  </div>
);

// ─── Mood Landscape & Emotional Correlations ──────────────────────────────────
export const MoodLandscape = ({ byMood = [], moodTaggedCount = 0, totalEntries = 0 }) => {
  const totalTagged = byMood.reduce((acc, m) => acc + (m.count || 0), 0);
  const deepestMood = [...byMood].sort((a, b) => (b.avgWords || 0) - (a.avgWords || 0))[0];
  const pctTracked = totalEntries > 0 ? Math.round((moodTaggedCount / totalEntries) * 100) : 0;

  return (
    <div className="stats-panel paper-texture">
      <div>
        <div className="stats-panel__header">
          <div>
            <h3 className="stats-panel__title">Mood Landscape</h3>
            <p className="stats-panel__subtitle">
              {totalTagged > 0
                ? `${moodTaggedCount} of ${totalEntries} entries mood-tagged (${pctTracked}%)`
                : 'Confirmed feelings & how deeply you write in each mood'}
            </p>
          </div>
          <Heart size={17} style={{ color: 'var(--gold)' }} aria-hidden="true" />
        </div>

        {byMood.length === 0 ? (
          <div className="stats-empty-inline">
            <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              Tap the mood pill below your draft in the editor to confirm how an entry feels. Over time, your emotional patterns and word-count correlations appear right here — privately on your account.
            </p>
            <Link to="/dashboard" className="stats-cta-link">
              <Feather size={11} aria-hidden="true" /> Write &amp; tag a mood
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {byMood.map((item) => {
              const pct = totalTagged > 0 ? Math.round((item.count / totalTagged) * 100) : 0;
              const color = MOOD_COLORS[item.mood] || 'var(--gold)';
              return (
                <div key={item.mood} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', gap: '8px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'var(--ink)' }}>
                      <span className="stats-mood-dot" style={{ backgroundColor: color }} aria-hidden="true" />
                      {item.mood}
                    </span>
                    <span style={{ color: 'var(--ink-muted)', fontVariantNumeric: 'tabular-nums', fontSize: '0.73rem' }}>
                      <strong style={{ color: 'var(--ink)' }}>{item.count}</strong> ({pct}%) • ~{item.avgWords.toLocaleString()}w avg
                    </span>
                  </div>
                  <div className="stats-progress-track">
                    <div
                      className="stats-progress-fill"
                      style={{ width: `${Math.max(pct, item.count > 0 ? 4 : 0)}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {deepestMood && deepestMood.count >= 1 && (
        <p
          style={{
            margin: '14px 0 0',
            paddingTop: '10px',
            borderTop: '1px solid var(--border)',
            fontSize: '0.73rem',
            color: 'var(--ink-muted)',
            fontStyle: 'italic',
          }}
        >
          You write longest when feeling <strong style={{ color: 'var(--ink)' }}>{deepestMood.mood}</strong> (~{deepestMood.avgWords.toLocaleString()} words/entry).
        </p>
      )}
    </div>
  );
};

// ─── Entry Depth Histogram & Honest Journal Snapshot ──────────────────────────
export const WritingDepthPanel = ({
  lengthBuckets = [],
  totalEntries = 0,
  medianWords = 0,
  pagesEquivalent = 0,
  daysSinceLastEntry = null,
  longestGapDays = 0,
  taggedPct = 0,
  moodTaggedPct = 0,
}) => {
  const maxCount = Math.max(...lengthBuckets.map((b) => b.count || 0), 1);
  const lastWriteLabel =
    daysSinceLastEntry === null
      ? '—'
      : daysSinceLastEntry === 0
        ? 'Today'
        : daysSinceLastEntry === 1
          ? 'Yesterday'
          : `${daysSinceLastEntry}d ago`;

  return (
    <div className="stats-panel paper-texture">
      <div>
        <div className="stats-panel__header">
          <div>
            <h3 className="stats-panel__title">Writing Depth &amp; Snapshot</h3>
            <p className="stats-panel__subtitle">Entry length distribution and honest baseline records</p>
          </div>
          <BarChart3 size={17} style={{ color: 'var(--gold)' }} aria-hidden="true" />
        </div>

        <div className="stats-depth-grid" role="group" aria-label="Entry length distribution">
          {lengthBuckets.map((b) => {
            const pctHeight = Math.round(((b.count || 0) / maxCount) * 100);
            const share = totalEntries > 0 ? Math.round(((b.count || 0) / totalEntries) * 100) : 0;
            return (
              <div key={b.id} className="stats-depth-col" title={`${b.label} (${b.range}): ${b.count} entries (${share}%)`}>
                <span className="stats-depth-count">{b.count}</span>
                <div className="stats-depth-track">
                  <div
                    className="stats-depth-bar"
                    style={{ height: `${b.count > 0 ? Math.max(pctHeight, 10) : 4}%`, opacity: b.count > 0 ? 1 : 0.35 }}
                  />
                </div>
                <span className="stats-depth-label">{b.range}</span>
              </div>
            );
          })}
        </div>

        <div className="stats-snapshot-grid">
          <div className="stats-snapshot-cell">
            <span className="stats-snapshot-label">Median Length</span>
            <strong className="stats-snapshot-val">{medianWords.toLocaleString()}w</strong>
          </div>
          <div className="stats-snapshot-cell">
            <span className="stats-snapshot-label">Book Pages (~250w)</span>
            <strong className="stats-snapshot-val">~{pagesEquivalent.toLocaleString()}</strong>
          </div>
          <div className="stats-snapshot-cell">
            <span className="stats-snapshot-label">Last Entry</span>
            <strong className="stats-snapshot-val">{lastWriteLabel}</strong>
          </div>
          <div className="stats-snapshot-cell">
            <span className="stats-snapshot-label">Longest Pause</span>
            <strong className="stats-snapshot-val">{longestGapDays}d</strong>
          </div>
          <div className="stats-snapshot-cell">
            <span className="stats-snapshot-label">Tagged Entries</span>
            <strong className="stats-snapshot-val">{taggedPct}%</strong>
          </div>
          <div className="stats-snapshot-cell">
            <span className="stats-snapshot-label">Mood Tagged</span>
            <strong className="stats-snapshot-val">{moodTaggedPct}%</strong>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Personal Writing Profile & Smart Factual Insights ───────────────────────
const LANG_LABELS = {
  'hi-Latn': 'Hinglish',
  en: 'English',
  hi: 'Hindi (Devanagari)',
  ur: 'Urdu',
  ar: 'Arabic',
  mixed: 'Multilingual',
};

export const PersonalMirrorCard = ({ profile = null, voiceBrainCount = 0, insights = [] }) => {
  const entryCount = Number(profile?.baseline?.entryCount) || 0;
  const langLabel = LANG_LABELS[profile?.detectedLang] || 'Multilingual';
  const themes = Array.isArray(profile?.personalThemes) ? profile.personalThemes.slice(0, 6) : [];
  const isPersonalized = entryCount >= 15;

  return (
    <div className="stats-panel stats-mirror paper-texture">
      <div className="stats-panel__header">
        <div>
          <h3 className="stats-panel__title">Personal Writing Mirror</h3>
          <p className="stats-panel__subtitle">
            Private, rule-based observations built only from your own journal
          </p>
        </div>
        <Brain size={17} style={{ color: 'var(--gold)' }} aria-hidden="true" />
      </div>

      <div className="stats-mirror-pills">
        <span className="stats-card__badge">Voice: {langLabel}</span>
        <span className="stats-card__badge">
          {isPersonalized ? 'Baseline Personalized' : `Calibrating (${entryCount}/15)`}
        </span>
        <span className="stats-card__badge">
          Voice Brain: {voiceBrainCount.toLocaleString()} words
        </span>
      </div>

      {themes.length > 0 && (
        <div className="stats-mirror-themes">
          <span className="stats-mirror-themes-label">Your recurring words:</span>
          <div className="stats-tags-cloud">
            {themes.map((t) => (
              <Link
                key={t}
                to={`/entries?q=${encodeURIComponent(t)}`}
                className="stats-tag-pill"
              >
                {t}
              </Link>
            ))}
          </div>
        </div>
      )}

      {insights.length > 0 && (
        <ul className="stats-insights-list">
          {insights.map((text, idx) => (
            <li key={idx} className="stats-insights-item">
              <Sparkles size={13} style={{ color: 'var(--gold)', flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
