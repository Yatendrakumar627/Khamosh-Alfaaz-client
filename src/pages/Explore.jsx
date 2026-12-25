import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, Search, Tag, Heart, X } from 'lucide-react';
import { ENTRY_TYPES, EXPLORE_MOODS } from '../constants';
import { usePublicEntries } from '../hooks/usePublicEntries';
import { PublicEntryCard } from '../components/visitor/PublicEntryCard';
import { LoadingState } from '../components/ui/LoadingState';
import { debounce } from '../utils/helpers';

const findMood = (value) => EXPLORE_MOODS.find((m) => m.value === value) || null;

export const Explore = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialType = searchParams.get('type') || '';
  const initialMood = searchParams.get('mood') || '';
  const initialMoodObj = findMood(initialMood);

  const [localSearch, setLocalSearch] = useState(initialSearch);
  const { entries, loading, pagination, params, hasMore, loadMore, setFilters } = usePublicEntries({
    limit: 12,
    sort: 'newest',
    search: initialSearch || initialMoodObj?.query || undefined,
    type: initialType || undefined,
  });

  const activeMood = findMood(searchParams.get('mood') || '');

  useEffect(() => {
    const q = searchParams.get('search') || '';
    const type = searchParams.get('type') || undefined;
    const mood = findMood(searchParams.get('mood') || '');
    setLocalSearch(q);
    setFilters({
      search: q || mood?.query || undefined,
      type,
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

  return (
    <div className="visitor-explore" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <header>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px', fontFamily: 'var(--font-family-heading)', fontSize: '1.6rem', fontWeight: 600, color: 'var(--ink)', margin: '0 0 6px' }}>
          <Compass size={22} style={{ color: 'var(--gold)' }} />
          Explore the public diary
        </h1>
        <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
          Quiet thoughts, anonymous strangers. Every entry here was shared openly by its writer.
        </p>
      </header>

      <form onSubmit={(e) => e.preventDefault()} className="visitor-search" style={{ position: 'relative', maxWidth: '640px' }}>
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

      {/* Mood / Emotion Chips (inspired by Rekhta) */}
      <section aria-label="Browse by mood" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--ink-light)' }}>
            <Heart size={13} style={{ color: 'var(--gold)' }} />
            Browse by feeling
          </span>
          {activeMood && (
            <button
              type="button"
              onClick={() => handleMood('')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                background: 'none', border: 'none', color: 'var(--gold)',
                fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '2px 6px',
              }}
            >
              <span>Showing {activeMood.label} ({activeMood.subtitle})</span>
              <X size={13} />
            </button>
          )}
        </div>
        <div className="public-mood-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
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
      </section>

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
          <div className="public-grid" style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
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