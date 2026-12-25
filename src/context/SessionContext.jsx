import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { sessionApi, healthApi } from '../services/api';
import { STORAGE_KEYS } from '../constants';
import { clearAllCache } from '../utils/cache';
import { setVoiceBrainUser, clearLocalVoiceBrain } from '../utils/voiceBrain';
import {
  setWritingProfileUser,
  clearLocalWritingProfile,
  hydrateWritingProfileFromServer,
} from '../utils/writingProfile';

const SessionContext = createContext(null);

const getErrorMessage = (err) => err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Request failed';

const getInitialVisitor = () => {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('ka_token');
  if (!token) return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.VISITOR);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
};

export const SessionProvider = ({ children }) => {
  const initialVisitor = getInitialVisitor();
  const [visitor, setVisitor] = useState(initialVisitor);
  const visitorIdRef = useRef(initialVisitor?.id || null);
  useEffect(() => {
    const nextId = visitor?.id || null;
    visitorIdRef.current = nextId;
    setVoiceBrainUser(nextId);
    setWritingProfileUser(nextId);
  }, [visitor?.id]);
  const [name, setNameState] = useState(() => {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(STORAGE_KEYS.NAME) || initialVisitor?.name || '';
  });
  const hasStoredToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('ka_token'));
  const [loading, setLoading] = useState(false);
  const [isValidating, setIsValidating] = useState(hasStoredToken);
  // If no token, or if we have token and cached visitor profile, session is checked immediately (non-blocking)
  const [sessionChecked, setSessionChecked] = useState(!hasStoredToken || Boolean(initialVisitor));
  const [error, setError] = useState(null);

  const fetchSession = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('ka_token') : null;
    if (!token) {
      setLoading(false);
      setIsValidating(false);
      setSessionChecked(true);
      healthApi.check().catch(() => {});
      return;
    }

    try {
      setIsValidating(true);
      const response = await sessionApi.get();
      const { visitor: visitorData, name: visitorName } = response.data;
      setVisitor(visitorData);
      setNameState(visitorName || '');
      setError(null);
      if (visitorData && typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEYS.VISITOR, JSON.stringify(visitorData));
          if (visitorName) localStorage.setItem(STORAGE_KEYS.NAME, visitorName);
        } catch {}
        if (visitorData.id) {
          visitorIdRef.current = visitorData.id;
          setVoiceBrainUser(visitorData.id);
          setWritingProfileUser(visitorData.id);
          hydrateWritingProfileFromServer(sessionApi, visitorData.id).catch(() => {});
        }
      }
    } catch (err) {
      if (err?.response?.status === 401 && typeof window !== 'undefined') {
        clearSession();
      }
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setIsValidating(false);
      setSessionChecked(true);
    }
  }, []);

  const setAuthenticatedVisitor = useCallback((visitorData, visitorName) => {
    // Isolate previous account's cached brain/profile when switching users in-place
    const prevId = visitorIdRef.current;
    const nextId = visitorData?.id || null;
    if (prevId && nextId && String(prevId) !== String(nextId)) {
      clearLocalVoiceBrain(prevId);
      clearLocalWritingProfile(prevId);
    }
    visitorIdRef.current = nextId;
    setVoiceBrainUser(nextId);
    setWritingProfileUser(nextId);
    setVisitor(visitorData);
    setNameState(visitorName || visitorData?.name || '');
    setError(null);
    if (visitorData && typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEYS.VISITOR, JSON.stringify(visitorData));
        if (visitorName) localStorage.setItem(STORAGE_KEYS.NAME, visitorName);
      } catch {}
      if (nextId) {
        hydrateWritingProfileFromServer(sessionApi, nextId).catch(() => {});
      }
    }
  }, []);

  const initializeSession = useCallback(async (credentials) => {
    try {
      setLoading(true);
      const response = await sessionApi.create(credentials);
      const { visitor: visitorData, name: visitorName } = response.data;
      setAuthenticatedVisitor(visitorData, visitorName);
      return { success: true, name: visitorName };
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      return { success: false, error: message, details: err?.response?.data?.details };
    } finally {
      setLoading(false);
    }
  }, [setAuthenticatedVisitor]);

  const login = useCallback(async (username, pin) => {
    try {
      setLoading(true);
      const response = await sessionApi.login({ username, pin });
      const { visitor: visitorData, name: visitorName } = response.data;
      setAuthenticatedVisitor(visitorData, visitorName);
      return { success: true, name: visitorName };
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  }, [setAuthenticatedVisitor]);

  const clearSession = useCallback(() => {
    const prevId = visitorIdRef.current;
    visitorIdRef.current = null;
    setVisitor(null);
    setNameState('');
    clearLocalVoiceBrain(prevId);
    setVoiceBrainUser(null);
    clearLocalWritingProfile(prevId);
    setWritingProfileUser(null);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEYS.NAME);
        localStorage.removeItem(STORAGE_KEYS.VISITOR);
        localStorage.removeItem('ka_token');
        localStorage.removeItem(STORAGE_KEYS.DRAFT);
        // Clear any orphaned edit drafts from storage
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && key.startsWith('khamosh_alfaaz_edit_draft_')) {
            localStorage.removeItem(key);
          }
        }
      } catch {}
    }
    clearAllCache();
  }, []);

  const deleteSession = useCallback(async () => {
    try {
      await sessionApi.delete();
      return { success: true };
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      return { success: false, error: message };
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateName = useCallback(async (newName) => {
    try {
      setError(null);
      const response = await sessionApi.updateName(newName);
      const updatedVisitor = response.data?.visitor;
      const resolvedName = updatedVisitor?.name || response.data?.name || newName;
      setNameState(resolvedName);
      setVisitor(prev => {
        const nextVisitor = updatedVisitor
          ? { ...prev, ...updatedVisitor }
          : prev
            ? { ...prev, name: resolvedName }
            : prev;
        if (nextVisitor && typeof window !== 'undefined') {
          try {
            localStorage.setItem(STORAGE_KEYS.VISITOR, JSON.stringify(nextVisitor));
          } catch {}
        }
        return nextVisitor;
      });
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEYS.NAME, resolvedName);
        } catch {}
      }
      return { success: true };
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      return { success: false, error: message };
    }
  }, []);

  useEffect(() => {
    const storedName = localStorage.getItem(STORAGE_KEYS.NAME);
    if (storedName) setNameState(storedName);
    fetchSession();
  }, [fetchSession]);

  // Keep-alive heartbeat: Prevents Render free-tier backend from spinning down
  // while the user is actively composing or reading, and immediately wakes it
  // up when the user returns to the tab after their mobile screen was locked.
  useEffect(() => {
    let lastPing = Date.now();
    const pingBackend = async () => {
      try {
        lastPing = Date.now();
        await healthApi.check();
      } catch {
        // Silently ignore ping errors
      }
    };

    // Ping every 3.5 minutes (Render sleep threshold is 15 minutes)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        pingBackend();
      }
    }, 210000);

    const handleVisibilityOrFocus = () => {
      // If returning to tab and more than 2 minutes elapsed since last ping, warm up server
      if (document.visibilityState === 'visible' && Date.now() - lastPing > 120000) {
        pingBackend();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, []);

  const value = {
    visitor,
    name,
    loading,
    isValidating,
    sessionChecked,
    error,
    initializeSession,
    login,
    updateName,
    clearSession,
    deleteSession,
    isAuthenticated: Boolean(visitor?.hasCredentials),
    refreshSession: fetchSession,
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = () => {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
};
