import { useEffect, useState, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, Search, Tag, X, ChevronDown, Check, ArrowUpDown } from 'lucide-react';
import { ENTRY_TYPES, EXPLORE_MOODS } from '../constants';
import { usePublicEntries } from '../hooks/usePublicEntries';
import { PublicEntryCard } from '../components/visitor/PublicEntryCard';
import { LoadingState } from '../components/ui/LoadingState';
import { debounce } from '../utils/helpers';

const findMood = (value) => EXPLORE_MOODS.find((m) => m.value === value) || null;

const EXPLORE_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'az', label: 'Title A–Z' },
];

export const Explore = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialType = searchParams.get('type') || '';
  const initialMood = searchParams.get('mood') || '';
  const initialSort = searchParams.get('sort') || 'newest';
  const initialMoodObj = findMood(initialMood);

  const [localSearch, setLocalSearch] = useState(initialSearch);
  const [sortOpen, setSortOpen] = useState(false);
  const sortMenuRef = useRef(null);

  useEffect(() => {
    if (!sortOpen) return;
    const handleOutside = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setSortOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [sortOpen]);
  const { entries, loading, pagination, params, hasMore, loadMore, setFilters } = usePublicEntries({
    limit: 12,
    sort: initialSort,
    search: initialSearch || initialMoodObj?.query || undefined,
    type: initialType || undefined,
  });

  const activeMood = findMood(searchParams.get('mood') || '');
  const activeSort = searchParams.get('sort') || 'newest';
  const hasAnyFilter = Boolean(localSearch || activeMood || params.type || activeSort !== 'newest');

  useEffect(() => {
    const q = searchParams.get('search') || '';
    const type = searchParams.get('type') || undefined;
    const sort = searchParams.get('sort') || 'newest';
    const mood = findMood(searchParams.get('mood') || '');
    setLocalSearch(q);
    setFilters({
      search: q || mood?.query || undefined,
      type,
      sort,
      cursor: undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSearchChange = useMemo(
    () =>
      debounce((value) => {
        const next = value.trim() || undefined;
        const query = new URLSearchParams(searchParams);
        if (next) {
          query.set('search', next);
          query.delete('mood');
        } else {
          query.delete('search');
        }
        query.delete('page');
        setSearchParams(query, { replace: true });
      }, 350),
    [searchParams, setSearchParams]
  );

  const handleType = (value) => {
    const query = new URLSearchParams(searchParams);
    if (value && value !== params.type) {
      query.set('type', value);
    } else if (value === params.type) {
      query.delete('type');
    }
    query.delete('page');
    setSearchParams(query, { replace: true });
  };

  const handleMood = (moodValue) => {
    const query = new URLSearchParams(searchParams);
    if (moodValue && moodValue !== activeMood?.value) {
      query.set('mood', moodValue);
      query.delete('search');
      setLocalSearch('');
    } else {
      query.delete('mood');
    }
    query.delete('page');
    setSearchParams(query, { replace: true });
  };

  const handleSort = (sortValue) => {
    const query = new URLSearchParams(searchParams);
    if (sortValue && sortValue !== 'newest') {
      query.set('sort', sortValue);
    } else {
      query.delete('sort');
    }
    query.delete('page');
    setSearchParams(query, { replace: true });
  };

  const handleClearAll = () => {
    setLocalSearch('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="visitor-explore" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <header>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px', fontFamily: 'var(--font-family-heading)', fontSize: '1.6rem', fontWeight: 600, color: 'var(--ink)', margin: 0 }}>
          <Compass size={22} style={{ color: 'var(--gold)' }} />
          Explore
        </h1>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', width: '100%' }}>
        <form onSubmit={(e) => e.preventDefault()} className="visitor-search" style={{ position: 'relative', flex: '1 1 320px', maxWidth: 'none' }}>
          <Search size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-light)', pointerEvents: 'none' }} />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => { setLocalSearch(e.target.value); handleSearchChange(e.target.value); }}
            placeholder="Search words, feelings, or tags..."
            aria-label="Search public entries"
            style={{
              width: '100%', height: '48px', padding: '0 16px 0 44px',
              backgroundColor: 'var(--paper)', border: '1px solid var(--border)', borderRadius: '10px',
              color: 'var(--ink)', fontSize: '0.92rem', fontFamily: 'var(--font-family-ui)', outline: 'none',
            }}
          />
        </form>

        {/* Custom themed Sort Dropdown (replaces harsh native OS select) */}
        <div ref={sortMenuRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setSortOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={sortOpen}
            aria-label="Sort public entries"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              height: '48px',
              minWidth: '154px',
              padding: '0 14px',
              borderRadius: '10px',
              border: sortOpen ? '1px solid var(--gold)' : '1px solid var(--border)',
              backgroundColor: 'var(--paper)',
              color: 'var(--ink)',
              fontSize: '0.86rem',
              fontFamily: 'var(--font-family-ui)',
              fontWeight: 500,
              cursor: 'pointer',
              boxShadow: sortOpen ? '0 0 0 3px rgba(216,168,91,0.14)' : 'none',
              transition: 'border-color 0.18s ease, box-shadow 0.18s ease',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <ArrowUpDown size={14} style={{ color: 'var(--gold)' }} />
              <span>{EXPLORE_SORT_OPTIONS.find((o) => o.value === activeSort)?.label || 'Newest first'}</span>
            </span>
            <ChevronDown
              size={14}
              style={{
                color: 'var(--ink-muted)',
                transform: sortOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.18s ease',
              }}
            />
          </button>

          {sortOpen && (
            <div
              role="listbox"
              aria-label="Sort options"
              className="paper-texture"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                zIndex: 80,
                minWidth: '100%',
                width: '176px',
                padding: '6px',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--paper)',
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.34)',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
              }}
            >
              {EXPLORE_SORT_OPTIONS.map((opt) => {
                const selected = activeSort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      handleSort(opt.value);
                      setSortOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '9px 11px',
                      border: 'none',
                      borderRadius: '8px',
                      backgroundColor: selected ? 'rgba(216,168,91,0.16)' : 'transparent',
                      color: selected ? 'var(--gold)' : 'var(--ink)',
                      fontSize: '0.84rem',
                      fontFamily: 'var(--font-family-ui)',
                      fontWeight: selected ? 600 : 400,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.14s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!selected) e.currentTarget.style.backgroundColor = 'var(--hover-bg, rgba(255,255,255,0.06))';
                    }}
                    onMouseLeave={(e) => {
                      if (!selected) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={14} style={{ color: 'var(--gold)' }} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {hasAnyFilter && (
          <button
            type="button"
            onClick={handleClearAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              height: '48px',
              padding: '0 14px',
              borderRadius: '10px',
              border: '1px solid rgba(216,168,91,0.28)',
              backgroundColor: 'rgba(216,168,91,0.06)',
              color: 'var(--gold)',
              fontSize: '0.84rem',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.16s ease',
            }}
          >
            <X size={14} />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Mood / Emotion Chips */}
      <div className="public-mood-chips" aria-label="Browse by feeling" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {EXPLORE_MOODS.map((mood) => {
          const active = activeMood?.value === mood.value;
          return (
            <button
              key={mood.value}
              type="button"
              onClick={() => handleMood(mood.value)}
              aria-pressed={active}
              title={`Explore entries about ${mood.label} (${mood.subtitle})`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '20px',
                border: active ? '1px solid var(--gold)' : '1px solid var(--border)',
                cursor: 'pointer',
                backgroundColor: active ? 'rgba(216,168,91,0.18)' : 'var(--paper)',
                color: active ? 'var(--gold)' : 'var(--ink)',
                fontSize: '0.82rem',
                fontFamily: 'var(--font-family-heading)',
                fontWeight: active ? 600 : 500,
                transition: 'all 0.18s ease',
              }}
            >
              <span>{mood.label}</span>
              <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-family-ui)', opacity: 0.72, fontWeight: 400 }}>
                {mood.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      <div className="public-type-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button
          type="button"
          onClick={() => handleType('')}
          style={{
            padding: '7px 14px', borderRadius: '20px', border: '1px solid var(--border)', cursor: 'pointer',
            backgroundColor: !params.type ? 'rgba(216,168,91,0.16)' : 'var(--input-bg)',
            color: !params.type ? 'var(--gold)' : 'var(--ink-muted)',
            fontSize: '0.8rem', fontWeight: 500, fontFamily: 'var(--font-family-ui)',
          }}
        >
          All
        </button>
        {ENTRY_TYPES.map(t => {
          const active = params.type === t.value;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => handleType(t.value)}
              style={{
                padding: '7px 14px', borderRadius: '20px', border: '1px solid var(--border)', cursor: 'pointer',
                backgroundColor: active ? 'rgba(216,168,91,0.16)' : 'var(--input-bg)',
                color: active ? 'var(--gold)' : 'var(--ink-muted)',
                fontSize: '0.8rem', fontWeight: 500, fontFamily: 'var(--font-family-ui)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {loading && entries.length === 0 ? (
        <LoadingState message="Searching the quiet pages..." centered={false} />
      ) : entries.length === 0 ? (
        <div className="paper-texture" style={{ padding: '34px 20px', textAlign: 'center', backgroundColor: 'var(--paper)', border: '1px solid var(--border)', borderRadius: '10px' }}>
          <Tag size={22} style={{ color: 'var(--ink-light)', marginBottom: '8px' }} />
          <p style={{ margin: 0, fontFamily: 'var(--font-family-heading)', fontStyle: 'italic', fontSize: '1.05rem', color: 'var(--ink)' }}>
            Nothing found — yet.
          </p>
          <p style={{ margin: '8px 0 0', fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
            {activeMood
              ? `No public entries match ${activeMood.label} (${activeMood.subtitle}) yet.`
              : 'Try a different word, or come back another day.'}
          </p>
        </div>
      ) : (
        <>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-light)' }}>
            {pagination.total} public {pagination.total === 1 ? 'entry' : 'entries'}
            {activeMood ? ` for ${activeMood.label}` : ''}
          </p>
          <div className="public-grid" style={{ display: 'grid', gap: '18px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 310px), 1fr))' }}>
            {entries.map(entry => (
              <PublicEntryCard key={entry._id} entry={entry} />
            ))}
          </div>
          {hasMore && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={loadMore}
                disabled={loading}
                style={{
                  padding: '11px 26px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                  backgroundColor: 'var(--gold)', color: 'var(--paper-dark)', fontWeight: 600, fontSize: '0.9rem',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'Loading...' : 'Read more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Explore;