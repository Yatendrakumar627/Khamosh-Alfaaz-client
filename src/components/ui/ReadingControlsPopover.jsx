import { useState, useRef, useEffect } from 'react';
import { Type, RotateCcw } from 'lucide-react';

const STORAGE_KEY = 'ka_reading_prefs';

export const DEFAULT_READING_PREFS = {
  fontSize: 16,
  lineHeight: 1.65,
  fontStyle: 'serif', // 'serif' | 'sans' | 'nastaliq'
};

const LINE_SPACING_OPTIONS = [
  { value: 1.45, label: 'Compact' },
  { value: 1.65, label: 'Normal' },
  { value: 2.0, label: 'Relaxed' },
];

const FONT_STYLE_OPTIONS = [
  { value: 'serif', label: 'Serif', preview: 'Aa' },
  { value: 'sans', label: 'Sans', preview: 'Aa' },
  { value: 'nastaliq', label: 'Urdu', preview: 'اُ' },
];

const FONT_FAMILY_MAP = {
  serif: 'var(--font-family-body)',
  sans: 'var(--font-family-ui)',
  nastaliq: "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', 'Noto Naskh Arabic', 'Noto Sans Arabic', serif",
};

export const loadReadingPrefs = () => {
  if (typeof window === 'undefined') return DEFAULT_READING_PREFS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_READING_PREFS;
    const parsed = JSON.parse(raw);
    const fontSize = Number(parsed.fontSize);
    const lineHeight = Number(parsed.lineHeight);
    const fontStyle = ['serif', 'sans', 'nastaliq'].includes(parsed.fontStyle)
      ? parsed.fontStyle
      : DEFAULT_READING_PREFS.fontStyle;
    return {
      fontSize: Number.isFinite(fontSize) ? Math.min(Math.max(fontSize, 13), 24) : DEFAULT_READING_PREFS.fontSize,
      lineHeight: Number.isFinite(lineHeight) ? Math.min(Math.max(lineHeight, 1.3), 2.5) : DEFAULT_READING_PREFS.lineHeight,
      fontStyle,
    };
  } catch {
    return DEFAULT_READING_PREFS;
  }
};

export const saveReadingPrefs = (prefs) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {}
};

export const getReadingContentStyle = (prefs = DEFAULT_READING_PREFS) => {
  const isNastaliq = prefs.fontStyle === 'nastaliq';
  return {
    fontSize: `${prefs.fontSize}px`,
    lineHeight: isNastaliq ? Math.max(prefs.lineHeight, 2.0) : prefs.lineHeight,
    fontFamily: FONT_FAMILY_MAP[prefs.fontStyle] || FONT_FAMILY_MAP.serif,
    textAlign: isNastaliq ? 'right' : 'justify',
  };
};

export const ReadingControlsPopover = ({ prefs = DEFAULT_READING_PREFS, onChange }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [open]);

  const update = (patch) => {
    const next = { ...prefs, ...patch };
    saveReadingPrefs(next);
    onChange?.(next);
  };

  const isModified =
    prefs.fontSize !== DEFAULT_READING_PREFS.fontSize ||
    prefs.lineHeight !== DEFAULT_READING_PREFS.lineHeight ||
    prefs.fontStyle !== DEFAULT_READING_PREFS.fontStyle;

  return (
    <div className="reading-controls-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`reading-controls-trigger ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Reading display settings"
        title="Customize font size, spacing, and style"
      >
        <Type size={13} />
        <span>Aa</span>
      </button>

      {open && (
        <div
          className="reading-controls-popover paper-texture"
          role="dialog"
          aria-label="Reading preferences"
        >
          <div className="reading-controls-header">
            <span className="reading-controls-title">Reading View</span>
            {isModified && (
              <button
                type="button"
                className="reading-controls-reset"
                onClick={() => update(DEFAULT_READING_PREFS)}
                title="Reset to defaults"
              >
                <RotateCcw size={11} />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Font Size Slider */}
          <div className="reading-control-group">
            <div className="reading-control-label-row">
              <span className="reading-control-label">Font Size</span>
              <span className="reading-control-value">{prefs.fontSize}px</span>
            </div>
            <div className="reading-slider-row">
              <span className="reading-slider-hint reading-slider-hint-sm">A</span>
              <input
                type="range"
                min={13}
                max={24}
                step={1}
                value={prefs.fontSize}
                onChange={(e) => update({ fontSize: Number(e.target.value) })}
                className="reading-size-slider"
                aria-label="Font size in pixels"
              />
              <span className="reading-slider-hint reading-slider-hint-lg">A</span>
            </div>
          </div>

          {/* Line Spacing */}
          <div className="reading-control-group">
            <span className="reading-control-label">Line Spacing</span>
            <div className="reading-segmented">
              {LINE_SPACING_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => update({ lineHeight: opt.value })}
                  className={`reading-seg-btn ${prefs.lineHeight === opt.value ? 'is-active' : ''}`}
                  aria-pressed={prefs.lineHeight === opt.value}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Style */}
          <div className="reading-control-group">
            <span className="reading-control-label">Font Style</span>
            <div className="reading-segmented">
              {FONT_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ fontStyle: opt.value })}
                  className={`reading-seg-btn reading-font-btn ${prefs.fontStyle === opt.value ? 'is-active' : ''}`}
                  aria-pressed={prefs.fontStyle === opt.value}
                  style={{ fontFamily: FONT_FAMILY_MAP[opt.value] }}
                >
                  <span className="reading-font-preview">{opt.preview}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReadingControlsPopover;
