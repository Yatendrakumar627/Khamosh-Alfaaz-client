import { useState, useEffect, useRef } from 'react';
import { Textarea } from '../ui/Textarea';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { DatePicker } from '../ui/DatePicker';
import { ENTRY_TYPES } from '../../constants';
import { parseTags, formatTags, validateEntry, getLocalDateString, classNames } from '../../utils/helpers';
import { analyzeDraft, MOOD_OPTIONS } from '../../utils/writingInsights';
import {
  loadWritingProfile,
  recordPromptDismissed,
  scheduleWritingProfileSync,
} from '../../utils/writingProfile';
import { learnVoiceCorrections } from '../../utils/voiceBrain';
import { sessionApi } from '../../services/api';
import { Tag, X, Plus, Star, Pin, Lock, Globe, BookOpen, Maximize2, Minimize2, Sparkles, Heart, Feather, ChevronDown } from 'lucide-react';
import { getNavIcon } from '../../constants/navIcons';
import { VoiceWritingToolbar } from './VoiceWritingToolbar';

export const EntryEditor = ({
  initialData = {},
  onSave,
  onCancel,
  saving = false,
  showTitle = true,
  showType = true,
  showTags = true,
  showFavorite = true,
  showPin = true,
  showVisibility = true,
  showCancel = true,
  showVoiceTyping = true,
  submitLabel = 'Save Entry',
  submitIcon = <Plus size={17} />,
  submitIconPosition = 'left',
  onChange,
  statusSlot = null,
}) => {
  const [formData, setFormData] = useState(() => {
    const today = getLocalDateString();
    return {
      title: '',
      content: '',
      type: 'diary',
      isFavorite: false,
      isPinned: false,
      visibility: 'private',
      mood: null,
      ...initialData,
      entryDate: initialData?.entryDate || today,
      tags: Array.isArray(initialData.tags) ? formatTags(initialData.tags) : (initialData.tags || ''),
    };
  });
  const [tags, setTags] = useState(() => {
    if (Array.isArray(initialData.tags)) return initialData.tags;
    if (typeof initialData.tags === 'string' && initialData.tags) return parseTags(initialData.tags);
    return [];
  });
  const [errors, setErrors] = useState({});
  const [zenMode, setZenMode] = useState(false);
  const [insights, setInsights] = useState(null);
  const [writingProfile, setWritingProfile] = useState(() => loadWritingProfile());
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [dismissedPromptKey, setDismissedPromptKey] = useState(null);
  const [dismissedTipKey, setDismissedTipKey] = useState(null);
  const TypeIcon = getNavIcon(formData.type, BookOpen);
  const prevInitialKeyRef = useRef(null);
  const formRef = useRef(null);
  const lastVoiceInsertRef = useRef(null);

  // Keep insights synced when user profile hydrates or updates (e.g. after login)
  useEffect(() => {
    const handleProfileUpdate = () => setWritingProfile(loadWritingProfile());
    window.addEventListener('writing-profile-updated', handleProfileUpdate);
    return () => window.removeEventListener('writing-profile-updated', handleProfileUpdate);
  }, []);

  // Debounced local, privacy-preserving per-user draft analysis
  useEffect(() => {
    const timer = setTimeout(() => {
      setInsights(
        analyzeDraft(formData.content, {
          existingTags: tags,
          profile: writingProfile,
          selectedMood: formData.mood || null,
        }),
      );
    }, 750);
    return () => clearTimeout(timer);
  }, [formData.content, tags, writingProfile, formData.mood]);

  const showTitleSuggestions =
    showTitle &&
    insights?.titleSuggestions?.length > 0 &&
    (!(formData.title || '').trim() || /^day,?\s*\d/i.test((formData.title || '').trim()));

  const activePrompt =
    insights?.prompt && dismissedPromptKey !== `${insights.prompt.type}:${insights.prompt.text}`
      ? insights.prompt
      : null;

  const activeTip =
    insights?.writingTip && dismissedTipKey !== `${insights.writingTip.type}:${insights.writingTip.text}`
      ? insights.writingTip
      : null;

  useEffect(() => {
    if (!zenMode) return;
    document.body.classList.add('zen-focus-mode');

    const handleGlobalKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setZenMode(false);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setZenMode(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);

    // Gently focus the writing textarea upon entering Zen Mode
    const focusTimer = setTimeout(() => {
      const textarea = formRef.current?.querySelector('textarea');
      if (textarea) {
        textarea.focus();
      }
    }, 50);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleGlobalKeyDown);
      document.body.classList.remove('zen-focus-mode');
    };
  }, [zenMode]);

  useEffect(() => {
    const handleShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setZenMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const currentKey = `${initialData?._id || initialData?.id || ''}_${initialData?.updatedAt || ''}_${initialData?.content ? initialData.content.slice(0, 30) : ''}`;
    // Only re-initialize if the underlying entry actually changed, preventing parent re-renders from wiping edits
    if (prevInitialKeyRef.current !== currentKey) {
      prevInitialKeyRef.current = currentKey;
      const parsedTags = Array.isArray(initialData.tags)
        ? initialData.tags
        : (typeof initialData.tags === 'string' ? parseTags(initialData.tags) : []);
      const today = getLocalDateString();
      setFormData({
        title: '',
        content: '',
        type: 'diary',
        isFavorite: false,
        isPinned: false,
        visibility: 'private',
        mood: null,
        ...initialData,
        entryDate: initialData?.entryDate || today,
        tags: Array.isArray(initialData.tags) ? formatTags(initialData.tags) : (initialData.tags || ''),
      });
      setTags(parsedTags);
      setErrors({});
      setShowMoodPicker(false);
      lastVoiceInsertRef.current = null;
    }
  }, [initialData]);

  const handleChange = (field, value) => {
    const next = { ...formData, [field]: value };
    setFormData(next);
    if (onChange) {
      onChange({ ...next, tags: field === 'tags' ? parseTags(value) : tags });
    }
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleTagInput = (e) => {
    handleChange('tags', e.target.value);
    setTags(parseTags(e.target.value));
  };

  const addTag = (tag) => {
    const trimmed = tag.trim().replace(/^#+/, '');
    if (trimmed && !tags.includes(trimmed) && tags.length < 20) {
      const nextTags = [...tags, trimmed];
      setTags(nextTags);
      handleChange('tags', formatTags(nextTags));
    }
  };

  const removeTag = (tag) => {
    const newTags = tags.filter(t => t !== tag);
    setTags(newTags);
    handleChange('tags', formatTags(newTags));
  };

  const flushVoiceCorrections = (latestContent) => {
    const pending = lastVoiceInsertRef.current;
    if (!pending) return;
    if (Date.now() - pending.at > 120000) {
      lastVoiceInsertRef.current = null;
      return;
    }
    const { prefix, insertedChunk } = pending;
    if (typeof latestContent !== 'string' || !latestContent.startsWith(prefix)) {
      lastVoiceInsertRef.current = null;
      return;
    }
    const currentSlice = latestContent.slice(prefix.length).trim();
    if (currentSlice && currentSlice !== insertedChunk) {
      const learned = learnVoiceCorrections(insertedChunk, currentSlice);
      if (learned.length > 0) {
        scheduleWritingProfileSync(sessionApi);
      }
      lastVoiceInsertRef.current = null;
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    flushVoiceCorrections(formData.content);
    const submitData = {
      ...formData,
      mood: formData.mood || null,
      tags,
      entryDate: formData.entryDate || getLocalDateString(),
    };
    const validation = validateEntry(submitData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }
    onSave(submitData);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const current = (formData.tags || '').trim();
      if (current && !current.endsWith(',')) {
        handleChange('tags', current + ', ');
      }
    }
  };

  const wordCount = formData.content ? formData.content.trim().split(/\s+/).filter(Boolean).length : 0;
  const charCount = formData.content ? formData.content.length : 0;

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={classNames('entry-form', zenMode && 'zen-mode')}>
      {/* Minimal hover-revealed bar shown only in Zen / Focus Mode */}
      {zenMode && (
        <div className="zen-topbar" role="toolbar" aria-label="Focus mode controls">
          <span className="zen-topbar-label">Zen Focus Mode</span>
          <div className="zen-topbar-actions">
            <Button
              className="btn-primary zen-save-btn"
              type="submit"
              loading={saving}
              leftIcon={submitIconPosition === 'left' ? submitIcon : null}
              rightIcon={submitIconPosition === 'right' ? submitIcon : null}
            >
              {submitLabel}
            </Button>
            <button
              type="button"
              className="zen-exit-btn"
              onClick={() => setZenMode(false)}
              title="Exit Zen Focus Mode (Esc)"
              aria-label="Exit Zen Focus Mode"
            >
              <Minimize2 size={15} />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}

      {/* 1. Header row: Title (optional) + Date side by side */}
      <div className="entry-header-row">
        {showTitle && (
          <div className="entry-title-col">
            <label className="entry-field-label" htmlFor="entry-title-input">
              Title <span className="entry-label-optional">(optional)</span>
            </label>
            <input
              id="entry-title-input"
              type="text"
              className="entry-field entry-title-input"
              placeholder={zenMode ? 'Untitled thought...' : 'Give your entry a title...'}
              value={formData.title}
              onChange={(e) => handleChange('title', e.target.value)}
              maxLength={200}
            />
            {errors.title && <span className="entry-field-error">{errors.title}</span>}
            {showTitleSuggestions && (
              <div className="writing-title-suggestions" role="group" aria-label="Suggested titles">
                <Sparkles size={11} className="writing-title-sug-icon" aria-hidden="true" />
                {insights.titleSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    className="writing-title-chip"
                    onClick={() => handleChange('title', sug)}
                    title={`Use title: ${sug}`}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="entry-date-col">
          <label className="entry-field-label" htmlFor="entry-date-input">
            Date
          </label>
          <DatePicker
            id="entry-date-input"
            value={formData.entryDate || getLocalDateString()}
            onChange={(dateStr) => handleChange('entryDate', dateStr || getLocalDateString())}
            maxDate={getLocalDateString()}
            ariaLabel="Entry date"
          />
        </div>
      </div>

      {/* 2. Textarea Canvas */}
      <div className="entry-content-col">
        <div className="entry-content-label-row">
          <label className="entry-field-label" htmlFor="entry-content-textarea">
            Your entry <span className="entry-label-required">*</span>
          </label>
          {!zenMode && (
            <button
              type="button"
              className="entry-zen-toggle-btn"
              onClick={() => setZenMode(true)}
              title="Enter Zen Focus Mode (Ctrl+Shift+F)"
              aria-label="Enter Zen Focus Mode"
            >
              <Maximize2 size={13} />
              <span>Focus Mode</span>
            </button>
          )}
        </div>

        {showVoiceTyping && (
          <VoiceWritingToolbar
            content={formData.content}
            onContentChange={(newContent) => handleChange('content', newContent)}
            onVoiceInsert={({ prevContent, prefix, insertedChunk }) => {
              lastVoiceInsertRef.current = {
                prefix: typeof prefix === 'string' ? prefix : (prevContent ? `${prevContent.trimEnd()} ` : ''),
                insertedChunk,
                at: Date.now(),
              };
            }}
          />
        )}

        <Textarea
          id="entry-content-textarea"
          placeholder="Begin writing here — a moment, a thought, or a line that stayed with you..."
          value={formData.content}
          onChange={(e) => handleChange('content', e.target.value)}
          onBlur={() => flushVoiceCorrections(formData.content)}
          error={errors.content}
          required
          minRows={8}
          maxRows={22}
          className="entry-textarea"
        />

        {/* Local, per-user mood confirmation, baseline insights, reflection prompt & craft tip */}
        {(insights?.mood || formData.mood || activePrompt || activeTip) && (
          <div className="writing-companion" aria-live="polite">
            {(insights?.mood || formData.mood) && (
              <div className="writing-pulse-row">
                <div className="writing-mood-group">
                  <button
                    type="button"
                    className={`writing-mood-pill mood-${(formData.mood || insights.mood).toLowerCase()} is-interactive`}
                    onClick={() => setShowMoodPicker((prev) => !prev)}
                    aria-expanded={showMoodPicker}
                    title="Tap to confirm or change how this entry feels — helps personalize insights just for you"
                  >
                    {insights?.isHeavyCue ? <Heart size={11} /> : <Sparkles size={11} />}
                    <span>{formData.mood || insights.mood}</span>
                    {insights?.themes?.length > 0 && (
                      <span className="writing-mood-themes">
                        · {insights.themes.slice(0, 2).map((t) => t.label).join(', ')}
                      </span>
                    )}
                    <ChevronDown size={11} className={`writing-mood-chevron ${showMoodPicker ? 'open' : ''}`} />
                  </button>

                  {insights?.relativeTone?.state && insights.relativeTone.state !== 'typical' && (
                    <span className={`writing-baseline-badge is-${insights.relativeTone.state}`}>
                      {insights.relativeTone.label}
                    </span>
                  )}
                  {!insights?.relativeTone && insights?.calibration && (
                    <span className="writing-calibration-hint" title="Learns your personal baseline locally as you write">
                      {insights.calibration.stage === 'personalized'
                        ? 'Personalized'
                        : `Calibrating ${insights.calibration.entryCount}/${insights.calibration.targetEntries}`}
                    </span>
                  )}
                </div>

                {showTags && insights?.suggestedTags?.length > 0 && (
                  <div className="writing-suggested-tags">
                    {insights.suggestedTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className={`writing-suggested-tag-btn ${tag === 'sensitive' ? 'is-sensitive' : ''}`}
                        onClick={() => addTag(tag)}
                        title={`Add #${tag} tag`}
                      >
                        + #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {showMoodPicker && (
              <div className="writing-mood-picker" role="group" aria-label="Confirm entry mood">
                <span className="writing-mood-picker-label">How does this entry feel?</span>
                <div className="writing-mood-picker-chips">
                  {MOOD_OPTIONS.map((opt) => {
                    const isSelected = formData.mood === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={classNames('writing-mood-option', isSelected && 'selected')}
                        aria-pressed={isSelected}
                        onClick={() => {
                          handleChange('mood', isSelected ? null : opt.value);
                          setShowMoodPicker(false);
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activePrompt && (
              <div className={`writing-prompt-card ${activePrompt.type === 'grounding' ? 'is-grounding' : ''}`}>
                <p className="writing-prompt-text">{activePrompt.text}</p>
                <button
                  type="button"
                  className="writing-prompt-dismiss"
                  onClick={() => {
                    setDismissedPromptKey(`${activePrompt.type}:${activePrompt.text}`);
                    recordPromptDismissed(activePrompt.type);
                    scheduleWritingProfileSync(sessionApi);
                  }}
                  aria-label="Dismiss reflection prompt"
                  title="Dismiss (shows this prompt style less often)"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {activeTip && (
              <div className="writing-tip-line">
                <Feather size={12} className="writing-tip-icon" aria-hidden="true" />
                <span className="writing-tip-text">{activeTip.text}</span>
                <button
                  type="button"
                  className="writing-prompt-dismiss"
                  onClick={() => setDismissedTipKey(`${activeTip.type}:${activeTip.text}`)}
                  aria-label="Dismiss writing tip"
                  title="Dismiss"
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Tier 1: Attributes & Metadata Strip */}
      {(showType || showTags || showFavorite || showPin || showVisibility) && (
        <div className="entry-attributes-bar">
          <div className="entry-attr-left">
            {showType && (
              <div className="entry-attr-type">
                <Select
                  placeholder="Type"
                  data={ENTRY_TYPES.map(t => ({ value: t.value, label: t.label }))}
                  value={formData.type}
                  onChange={(value) => handleChange('type', value)}
                  error={errors.type}
                  required
                  leftSection={<TypeIcon size={15} />}
                  className="entry-type-select"
                />
              </div>
            )}

            {showVisibility && (
              <div
                className="entry-visibility-toggle"
                role="group"
                aria-label="Entry visibility"
                title={formData.visibility === 'public' ? 'Public — visible in Explore' : 'Private — only you can see'}
              >
                <button
                  type="button"
                  onClick={() => handleChange('visibility', 'private')}
                  aria-pressed={formData.visibility === 'private'}
                  className={classNames('entry-visibility-btn', formData.visibility === 'private' && 'active')}
                >
                  <Lock size={13} />
                  <span>Private</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleChange('visibility', 'public')}
                  aria-pressed={formData.visibility === 'public'}
                  className={classNames('entry-visibility-btn', formData.visibility === 'public' && 'active')}
                >
                  <Globe size={13} />
                  <span>Public</span>
                </button>
              </div>
            )}

            {(showFavorite || showPin) && (
              <div className="entry-flags-group">
                {showFavorite && (
                  <button
                    type="button"
                    className={classNames('entry-flag-btn', formData.isFavorite && 'active')}
                    onClick={() => handleChange('isFavorite', !formData.isFavorite)}
                    aria-label={formData.isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
                    aria-pressed={formData.isFavorite}
                    title={formData.isFavorite ? 'Favorited' : 'Add to favorites'}
                  >
                    <Star size={16} fill={formData.isFavorite ? 'currentColor' : 'none'} />
                  </button>
                )}

                {showPin && (
                  <button
                    type="button"
                    className={classNames('entry-flag-btn', formData.isPinned && 'active')}
                    onClick={() => handleChange('isPinned', !formData.isPinned)}
                    aria-label={formData.isPinned ? 'Unpin entry' : 'Pin to top'}
                    aria-pressed={formData.isPinned}
                    title={formData.isPinned ? 'Pinned to top' : 'Pin to top'}
                  >
                    <Pin size={16} fill={formData.isPinned ? 'currentColor' : 'none'} />
                  </button>
                )}
              </div>
            )}
          </div>

          {showTags && (
            <div className="entry-attr-right">
              <div className="entry-tags-input-wrap">
                <Tag size={14} className="entry-tags-icon" />
                <input
                  type="text"
                  className="entry-field entry-tags-input"
                  placeholder="Add tags (press Enter)..."
                  aria-label="Tags"
                  value={formData.tags}
                  onChange={handleTagInput}
                  onKeyDown={handleKeyDown}
                />
                <span className={classNames('entry-tags-count', (tags?.length || 0) >= 20 && 'full')}>
                  {tags?.length || 0}/20
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tag chips */}
      {showTags && tags && tags.length > 0 && (
        <div className="entry-tag-chips">
          {tags.map(tag => (
            <span key={tag} className="entry-tag-chip">
              #{tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="entry-tag-remove"
                aria-label={`Remove tag ${tag}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* 4. Tier 2: Unified Telemetry & Action Footer */}
      <div className="entry-footer-bar">
        <div className="entry-footer-telemetry">
          {statusSlot}
          {statusSlot && <span className="entry-telemetry-dot" aria-hidden="true">•</span>}
          <span className="entry-stats">
            <span className="entry-stats-num">{wordCount}</span> words
            <span className="entry-stats-divider" aria-hidden="true">•</span>
            <span className="entry-stats-num">{charCount}</span> characters
          </span>
        </div>

        <div className="entry-footer-actions">
          {showCancel && (
            <button
              type="button"
              className="entry-btn-cancel"
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </button>
          )}

          <Button
            className="btn-primary entry-btn-submit"
            type="submit"
            loading={saving}
            leftIcon={submitIconPosition === 'left' ? submitIcon : null}
            rightIcon={submitIconPosition === 'right' ? submitIcon : null}
          >
            {submitLabel}
          </Button>
        </div>
      </div>

      {/* Subtle hover-revealed word count pill in Zen / Focus Mode */}
      {zenMode && (
        <div className="zen-wordcount-pill" aria-live="polite">
          <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
          <span className="zen-wordcount-dot" aria-hidden="true">•</span>
          <span>{charCount} chars</span>
        </div>
      )}
    </form>
  );
};

export default EntryEditor;