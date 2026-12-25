import { useState, useEffect, useCallback, useRef } from 'react';
import { STORAGE_KEYS } from '../constants';

const AUTOSAVE_DELAY = 1000;

export const useDraft = (initialData = {}) => {
  const [draft, setDraftState] = useState(initialData);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const timeoutRef = useRef(null);
  const initialRef = useRef(initialData);
  const defaultInitialRef = useRef(initialData);
  const draftRef = useRef(initialData);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.DRAFT);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Object.keys(parsed).length > 0) {
          draftRef.current = parsed;
          setDraftState(parsed);
          initialRef.current = parsed;
          setHasUnsavedChanges(true);
        }
      }
    } catch (e) {
      console.warn('Failed to load draft:', e);
    }
  }, []);

  const setDraft = useCallback((updater) => {
    const prev = draftRef.current;
    const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
    draftRef.current = next;
    setDraftState(next);
    setHasUnsavedChanges(true);
    setSaving(true);
    setLastSaved(null);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(draftRef.current));
        setSaving(false);
        setLastSaved(new Date());
      } catch (e) {
        console.warn('Failed to save draft:', e);
        setSaving(false);
      }
    }, AUTOSAVE_DELAY);
  }, []);

  const clearDraft = useCallback(() => {
    const base = defaultInitialRef.current;
    draftRef.current = base;
    setDraftState(base);
    initialRef.current = base;
    setHasUnsavedChanges(false);
    setSaving(false);
    setLastSaved(null);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
  }, []);

  const resetDraft = useCallback((newInitial = {}) => {
    initialRef.current = newInitial;
    defaultInitialRef.current = newInitial;
    draftRef.current = newInitial;
    setDraftState(newInitial);
    setHasUnsavedChanges(false);
    setSaving(false);
    setLastSaved(null);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
  }, []);

  const getDraft = useCallback(() => draft, [draft]);

  const isDirty = useCallback(() => {
    const current = draft;
    const initial = initialRef.current;
    return JSON.stringify(current) !== JSON.stringify(initial);
  }, [draft]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return {
    draft,
    setDraft,
    clearDraft,
    resetDraft,
    getDraft,
    saving,
    lastSaved,
    hasUnsavedChanges,
    isDirty: isDirty(),
  };
};