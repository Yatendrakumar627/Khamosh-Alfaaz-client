import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feather, EyeOff, Eye } from 'lucide-react';
import { formatDate, getEntryTypeLabel, truncate, countWords, isSensitiveEntry } from '../../utils/helpers';

export const PublicEntryCard = memo(({ entry }) => {
  const typeLabel = getEntryTypeLabel(entry.type);
  const sensitive = isSensitiveEntry(entry);
  const [revealed, setRevealed] = useState(false);

  const rawDate = entry.entryDate || entry.createdAt;
  const dateObj = new Date(rawDate);
  const isValidDate = !isNaN(dateObj.getTime());
  const weekdayShort = isValidDate ? dateObj.toLocaleDateString('en-US', { weekday: 'short' }) : '';
  const monthDay = isValidDate
    ? dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : formatDate(rawDate, 'SHORT');
  const fullDateLabel = formatDate(rawDate, 'SHORT');
  const words = countWords(entry.content);
  const readingMinutes = Math.max(1, Math.ceil(words / 200));

  const handleToggleReveal = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setRevealed((prev) => !prev);
  };

  return (
    <Link
      to={`/explore/${entry._id}`}
      className="public-card"
      style={{ textDecoration: 'none' }}
    >
      <div
        className="paper-texture"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          height: '100%',
          padding: '20px 22px',
          backgroundColor: 'var(--paper)',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          transition: 'border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease',
        }}
      >
        <div className="public-card-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.72rem',
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--gold)',
            }}
          >
            <Feather size={13} style={{ color: 'var(--gold)' }} />
            {typeLabel}
          </span>
          <span
            title={fullDateLabel}
            style={{
              fontSize: '0.73rem',
              color: 'var(--ink-muted)',
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {weekdayShort ? `${weekdayShort} · ` : ''}{monthDay} · {readingMinutes} min read
          </span>
        </div>

        {entry.title && (
          <h3
            style={{
              margin: 0,
              fontFamily: 'var(--font-family-heading)',
              fontSize: '1.15rem',
              fontWeight: 500,
              color: 'var(--ink)',
              lineHeight: 1.35,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {entry.title}
          </h3>
        )}

        <div style={{ position: 'relative' }}>
          <p
            style={{
              margin: 0,
              fontSize: '0.92rem',
              color: 'var(--ink-muted)',
              lineHeight: 1.5,
              display: '-webkit-box',
              WebkitLineClamp: 4,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              fontStyle: entry.type === 'quote' ? 'italic' : 'normal',
              fontFamily: entry.type === 'quote' ? 'var(--font-family-heading)' : 'var(--font-family-body)',
              filter: sensitive && !revealed ? 'blur(5.5px)' : 'none',
              userSelect: sensitive && !revealed ? 'none' : 'auto',
              transition: 'filter 0.22s ease',
            }}
          >
            {truncate(entry.content, 220)}
          </p>

          {sensitive && !revealed && (
            <button
              type="button"
              onClick={handleToggleReveal}
              aria-label="Reveal sensitive entry preview"
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '9999px',
                border: '1px solid var(--border)',
                backgroundColor: 'color-mix(in srgb, var(--paper) 92%, transparent)',
                color: 'var(--ink)',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
              }}
            >
              <EyeOff size={13} style={{ color: 'var(--gold)' }} />
              <span>Sensitive · Tap to reveal</span>
            </button>
          )}
        </div>

        {sensitive && revealed && (
          <button
            type="button"
            onClick={handleToggleReveal}
            style={{
              alignSelf: 'flex-start',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--ink-light)',
              fontSize: '0.72rem',
              cursor: 'pointer',
            }}
          >
            <Eye size={12} />
            <span>Hide preview</span>
          </button>
        )}

        {entry.tags?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: 'auto' }}>
            {entry.tags.slice(0, 4).map(tag => (
              <span
                key={tag}
                style={{
                  fontSize: '0.7rem',
                  padding: '3px 8px',
                  borderRadius: '20px',
                  backgroundColor: 'var(--input-bg)',
                  border: '1px solid var(--border)',
                  color: 'var(--ink-muted)',
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '0.8rem',
            fontWeight: 500,
            color: 'var(--gold)',
            marginTop: entry.tags?.length ? 0 : 'auto',
          }}
        >
          Read quietly
          <span aria-hidden="true">→</span>
        </span>
      </div>
    </Link>
  );
});

export default PublicEntryCard;
