'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, LoaderCircle, MessageSquareText, ShieldCheck, XCircle } from 'lucide-react';

export function TrustReviewForm({ requestId, disabled, disabledReason }: { requestId: string; disabled: boolean; disabledReason?: string }) {
  const router = useRouter();
  const [decision, setDecision] = useState<'approved' | 'rejected' | 'request_more_information'>('approved');
  const [notes, setNotes] = useState('');
  const [scopeSummary, setScopeSummary] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [publicCode, setPublicCode] = useState('');
  const [emailNotice, setEmailNotice] = useState('');

  async function submit() {
    setError('');
    setPublicCode('');
    setEmailNotice('');
    if ((decision !== 'approved') && !notes.trim()) { setError('Add a clear reason or instructions before continuing.'); return; }
    if (decision === 'approved' && !scopeSummary.trim()) { setError('Describe exactly what the verification covers.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/trust/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, decision, notes, scopeSummary, expiresAt: expiresAt || null })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'The review could not be saved.');
      setPublicCode(result.public_code || '');
      setEmailNotice(result.emailSent ? 'The applicant has been emailed about this decision.' : 'The decision was saved, but the applicant email could not be sent. Contact them manually and check Resend.');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The review could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-md border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2"><ShieldCheck size={17} className="text-gold" /><h2 className="text-sm font-semibold">Record review decision</h2></div>
      {disabled ? <div className="mt-3 rounded border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-5 text-amber-200">{disabledReason || 'This request cannot be reviewed by this account.'}</div> : (
        <>
          <label className="mt-4 block text-xs font-medium text-muted">Decision</label>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <button type="button" onClick={() => setDecision('approved')} className={`rounded border p-3 text-left text-xs ${decision === 'approved' ? 'border-gold/60 bg-gold/10 text-gold' : 'border-line text-muted'}`}><Check size={15} className="mb-2" />Approve &amp; issue badge</button>
            <button type="button" onClick={() => setDecision('request_more_information')} className={`rounded border p-3 text-left text-xs ${decision === 'request_more_information' ? 'border-gold/60 bg-gold/10 text-gold' : 'border-line text-muted'}`}><MessageSquareText size={15} className="mb-2" />Request more information</button>
            <button type="button" onClick={() => setDecision('rejected')} className={`rounded border p-3 text-left text-xs ${decision === 'rejected' ? 'border-danger/60 bg-danger/5 text-danger' : 'border-line text-muted'}`}><XCircle size={15} className="mb-2" />Reject request</button>
          </div>
          {decision === 'approved' ? <>
            <label className="mt-4 block text-xs font-medium text-muted">Verification scope (required)</label>
            <textarea value={scopeSummary} onChange={(e) => setScopeSummary(e.target.value)} rows={3} maxLength={500} placeholder="Example: Submitted vehicle documents and identifying details reviewed. No independent registry or ownership confirmation was performed." className="mt-2 w-full rounded border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-gold/60" />
            <label className="mt-4 block text-xs font-medium text-muted">Badge expiry (optional)</label>
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} min={new Date().toISOString().slice(0,10)} className="mt-2 rounded border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-gold/60" />
          </> : null}
          <label className="mt-4 block text-xs font-medium text-muted">{decision === 'approved' ? 'Reviewer notes (optional)' : 'Reason / instructions (required)'}</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} placeholder="Record what you checked, what was found and any limitations." className="mt-2 w-full rounded border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-gold/60" />
          {error ? <p role="alert" className="mt-3 text-xs text-danger">{error}</p> : null}
          {emailNotice ? <p role="status" className="mt-3 rounded border border-line bg-surface-2 p-3 text-xs">{emailNotice}</p> : null}
          {publicCode ? <p className="mt-3 rounded border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-300">Badge issued. Public verification code: <strong>{publicCode}</strong></p> : null}
          <button type="button" disabled={busy} onClick={submit} className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded bg-gold px-4 py-2 text-xs font-semibold text-black disabled:opacity-60">{busy ? <LoaderCircle size={14} className="animate-spin" /> : <ShieldCheck size={14} />}{busy ? 'Saving review…' : 'Save decision'}</button>
        </>
      )}
    </section>
  );
}
