'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CalendarClock, ShieldOff } from 'lucide-react';

type Props = { badgeId: string; publicCode: string; status: string; expiresAt: string | null; revokedAt: string | null };

export function TrustBadgeManagement({ badgeId, publicCode, status, expiresAt, revokedAt }: Props) {
  const router = useRouter();
  const [expiry, setExpiry] = useState(expiresAt ? new Date(expiresAt).toISOString().slice(0, 10) : '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(action: 'revoke' | 'update_expiry') {
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch('/api/trust/badges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badgeId, action, reason, expiresAt: expiry })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Badge update failed.');
      setMessage(action === 'revoke' ? 'Badge revoked. Its public record now shows the revoked status.' : 'Badge expiry updated.');
      setReason('');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update badge.');
    } finally {
      setBusy(false);
    }
  }

  const revoked = status === 'revoked' || Boolean(revokedAt);
  const publicUrl = 'https://vector-trust-vector-8c31.vercel.app/verify/' + encodeURIComponent(publicCode);
  return (
    <section className="rounded-md border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-gold">Issued badge</p><h2 className="mt-1 text-sm font-semibold">Certificate lifecycle</h2><p className="mt-1 break-all font-mono text-[10px] text-muted">{publicCode}</p><a href={publicUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-[11px] text-gold hover:underline">Open public certificate ↗</a></div>
        <span className={revoked ? 'rounded border border-danger/30 px-2.5 py-1 text-[10px] text-danger' : 'rounded border border-success/30 px-2.5 py-1 text-[10px] text-success'}>{revoked ? 'Revoked' : status === 'expired' ? 'Expired' : 'Active / issued'}</span>
      </div>
      {message ? <p className="mt-4 rounded border border-success/25 bg-success/5 p-3 text-xs text-success">{message}</p> : null}
      {error ? <p role="alert" className="mt-4 rounded border border-danger/25 bg-danger/5 p-3 text-xs text-danger">{error}</p> : null}
      <div className="mt-5 space-y-3">
        <label className="block text-xs text-muted">Certificate expiry date <span className="text-muted/70">(leave blank for no expiry)</span>
          <input type="date" value={expiry} onChange={e => setExpiry(e.target.value)} className="mt-2 w-full rounded border border-line bg-surface-2 px-3 py-2.5 text-sm text-text" />
        </label>
        <button disabled={busy || revoked} onClick={() => submit('update_expiry')} className="inline-flex w-full items-center justify-center gap-2 rounded border border-line px-3 py-2.5 text-xs font-medium text-text hover:border-gold/50 disabled:opacity-40"><CalendarClock size={14} /> {busy ? 'Saving…' : 'Update expiry'}</button>
      </div>
      {!revoked ? <div className="mt-5 border-t border-line pt-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-danger"><ShieldOff size={14} /> Revoke this badge</div>
        <p className="mt-1 text-[11px] leading-5 text-muted">Revocation is immediate and visible on the public verification page. This action cannot be undone from this screen.</p>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} placeholder="Record the reason for revocation" className="mt-3 w-full rounded border border-line bg-surface-2 px-3 py-2.5 text-xs text-text" />
        <button disabled={busy || !reason.trim()} onClick={() => { if (window.confirm('Revoke this Vector Trust badge? The public status will change immediately.')) void submit('revoke'); }} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded border border-danger/30 bg-danger/5 px-3 py-2.5 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-40"><AlertTriangle size={14} /> Revoke badge</button>
      </div> : <p className="mt-4 text-xs text-muted">Revoked {revokedAt ? new Date(revokedAt).toLocaleString('en-NG') : 'badge'}. Public status is permanently marked revoked.</p>}
    </section>
  );
}
