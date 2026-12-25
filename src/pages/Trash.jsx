import { useState, useEffect, useCallback } from 'react';
import { Trash2, RotateCcw, Clock, AlertTriangle } from 'lucide-react';
import { entriesApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingState } from '../components/ui/LoadingState';
import { EmptyState, ErrorState } from '../components/diary/SearchAndFilter';
import { ConfirmDialog } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { formatDate, getEntryTypeLabel } from '../utils/helpers';

export const Trash = () => {
  const toast = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retentionDays, setRetentionDays] = useState(30);
  const [busyId, setBusyId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);

  const loadTrash = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await entriesApi.trash({ page: 1, limit: 100 });
      setEntries(Array.isArray(response.data?.entries) ? response.data.entries : []);
      if (response.data?.retentionDays) {
        setRetentionDays(response.data.retentionDays);
      }
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to load trash');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRestore = async (entry) => {
    setBusyId(entry._id);
    try {
      await entriesApi.restore(entry._id);
      setEntries((prev) => prev.filter((item) => item._id !== entry._id));
      toast?.success?.('Entry restored to your diary.');
    } catch (err) {
      toast?.error?.(err?.response?.data?.error || 'Failed to restore entry.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!pendingDelete) return;
    const targetId = pendingDelete._id;
    setBusyId(targetId);
    setPendingDelete(null);
    try {
      await entriesApi.permanentDelete(targetId);
      setEntries((prev) => prev.filter((item) => item._id !== targetId));
      toast?.success?.('Entry permanently deleted.');
    } catch (err) {
      toast?.error?.(err?.response?.data?.error || 'Failed to delete entry.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEmptyTrash = async () => {
    setShowEmptyConfirm(false);
    setBusyId('empty-all');
    try {
      const response = await entriesApi.emptyTrash();
      const count = response.data?.deletedCount ?? entries.length;
      setEntries([]);
      toast?.success?.(`Trash emptied (${count} ${count === 1 ? 'entry' : 'entries'} removed).`);
    } catch (err) {
      toast?.error?.(err?.response?.data?.error || 'Failed to empty trash.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <LoadingState message="Opening trash bin..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadTrash} />;
  }

  return (
    <div className="page-container" style={{ width: '100%', maxWidth: '100%', margin: 0, paddingBottom: '48px' }}>
      <header style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--spacing-md)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              backgroundColor: 'rgba(181, 77, 59, 0.14)',
              color: 'var(--error)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Trash2 size={22} />
            </div>
            <div>
              <h1 style={{ fontFamily: 'var(--font-family-heading)', fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', fontWeight: 600, color: 'var(--ink)', margin: '0 0 var(--spacing-xs)' }}>
                Trash Bin
              </h1>
              <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
                {entries.length} {entries.length === 1 ? 'item' : 'items'} · Deleted entries are kept for {retentionDays} days before permanent removal
              </p>
            </div>
          </div>

          {entries.length > 0 && (
            <Button
              variant="outline"
              onClick={() => setShowEmptyConfirm(true)}
              disabled={busyId === 'empty-all'}
              leftIcon={<Trash2 size={15} />}
              style={{ borderColor: 'rgba(181, 77, 59, 0.4)', color: 'var(--error)' }}
            >
              Empty Trash
            </Button>
          )}
        </div>
      </header>

      {entries.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Trash bin is empty."
          message={`Entries you delete will appear here for ${retentionDays} days so you can restore them anytime.`}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
          {entries.map((entry) => {
            const isBusy = busyId === entry._id || busyId === 'empty-all';
            const snippet = String(entry.content || '').trim().slice(0, 220);
            const daysLeft = entry.daysRemaining ?? retentionDays;

            return (
              <article
                key={entry._id}
                className="paper-texture"
                style={{
                  padding: '18px 20px',
                  borderRadius: '14px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--paper)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  opacity: isBusy ? 0.65 : 1,
                  transition: 'opacity 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        backgroundColor: 'rgba(223, 178, 100, 0.14)',
                        color: 'var(--gold)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                      }}>
                        {getEntryTypeLabel(entry.type)}
                      </span>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        color: daysLeft <= 3 ? 'var(--error)' : 'var(--ink-muted)',
                        fontWeight: daysLeft <= 3 ? 600 : 400,
                      }}>
                        {daysLeft <= 3 ? <AlertTriangle size={12} /> : <Clock size={12} />}
                        {daysLeft === 0 ? 'Removes soon' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
                      </span>
                    </div>

                    <h2 style={{
                      margin: '0 0 6px',
                      fontFamily: 'var(--font-family-heading)',
                      fontSize: '1.15rem',
                      fontWeight: 600,
                      color: 'var(--ink)',
                    }}>
                      {entry.title || 'Untitled Entry'}
                    </h2>

                    <p style={{
                      margin: 0,
                      color: 'var(--ink-muted)',
                      fontSize: '0.9rem',
                      lineHeight: 1.5,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}>
                      {snippet}{entry.content && entry.content.length > 220 ? '…' : ''}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <Button
                      variant="outline"
                      onClick={() => handleRestore(entry)}
                      disabled={isBusy}
                      leftIcon={<RotateCcw size={14} />}
                    >
                      Restore
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setPendingDelete(entry)}
                      disabled={isBusy}
                      leftIcon={<Trash2 size={14} />}
                      style={{ borderColor: 'rgba(181, 77, 59, 0.35)', color: 'var(--error)' }}
                    >
                      Delete Forever
                    </Button>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  fontSize: '0.76rem',
                  color: 'var(--ink-light)',
                  borderTop: '1px solid var(--border)',
                  paddingTop: '10px',
                }}>
                  <span>Written: {formatDate(entry.entryDate || entry.createdAt, 'SHORT')}</span>
                  <span>Deleted: {formatDate(entry.deletedAt, 'DATETIME')}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        opened={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handlePermanentDelete}
        title="Delete Forever"
        message={`Permanently delete "${pendingDelete?.title || 'Untitled Entry'}"? This cannot be undone.`}
        confirmLabel="Delete Forever"
        variant="danger"
      />

      <ConfirmDialog
        opened={showEmptyConfirm}
        onClose={() => setShowEmptyConfirm(false)}
        onConfirm={handleEmptyTrash}
        title="Empty Trash Bin"
        message={`Permanently delete all ${entries.length} trashed ${entries.length === 1 ? 'entry' : 'entries'}? This cannot be undone.`}
        confirmLabel="Empty Trash"
        variant="danger"
      />
    </div>
  );
};

export default Trash;
