import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import { requireFounder } from '@/lib/auth';
import { createTrustAdminClient, isTrustAdminConfigured } from '@/lib/trust/admin';
import { TrustReviewForm } from './review-form';
import { TrustBadgeManagement } from './badge-management';

export default async function VectorTrustRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireFounder();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  if (!isTrustAdminConfigured()) {
    return <div className="space-y-4"><Link href="/trust/requests" className="inline-flex items-center gap-2 text-xs text-muted hover:text-gold"><ArrowLeft size={14} /> Back to requests</Link><h1 className="text-2xl font-semibold">Request details</h1><p className="text-sm text-muted">The Vector Trust backend connection is not configured yet.</p></div>;
  }

  const supabase = createTrustAdminClient();
  const { data: request, error } = await supabase.from('verification_requests')
    .select('id,reference_code,requester_id,verification_type,status,submitted_at,created_at,applicant_notes,rejection_reason,verification_subjects(subject_name,subject_description,state,lga,locality,attributes),verification_evidence(id,evidence_type,storage_path,original_filename,mime_type,file_size_bytes,review_status,created_at),verification_checks(id,check_type,result,source_name,findings,checked_at)')
    .eq('id', id).maybeSingle();

  if (error || !request) notFound();

  const [requesterResult, reviewResult, badgeResult] = await Promise.all([
    supabase.auth.admin.getUserById(request.requester_id),
    supabase.from('verification_reviews').select('id,decision,notes,reviewer_email,reviewer_name,created_at').eq('request_id', id).order('created_at', { ascending: false }),
    supabase.from('verification_badges').select('id,public_code,public_status,expires_at,revoked_at').eq('request_id', id).maybeSingle()
  ]);
  const requesterEmail = requesterResult.data.user?.email || '';
  const selfReview = requesterEmail.toLowerCase() === profile.email.toLowerCase();
  const subject = Array.isArray(request.verification_subjects) ? request.verification_subjects[0] : request.verification_subjects;
  const evidence = await Promise.all((request.verification_evidence || []).map(async (item: any) => {
    const { data } = await supabase.storage.from('verification-evidence').createSignedUrl(item.storage_path, 600);
    return { ...item, signedUrl: data?.signedUrl || null };
  }));
  const canReview = ['submitted','under_review','additional_information_required'].includes(request.status);
  const badgeEffectiveStatus = badgeResult.data?.revoked_at || badgeResult.data?.public_status === 'revoked'
    ? 'revoked'
    : badgeResult.data?.expires_at && new Date(badgeResult.data.expires_at).getTime() <= Date.now()
      ? 'expired'
      : badgeResult.data?.public_status || 'active';

  return (
    <div className="space-y-6">
      <div><Link href="/trust/requests" className="mb-4 inline-flex items-center gap-2 text-xs text-muted hover:text-gold"><ArrowLeft size={14} /> Back to requests</Link><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><ShieldCheck size={14} /> Review file</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{subject?.subject_name || 'Unnamed subject'}</h1><p className="mt-1 text-xs text-muted">{request.reference_code} · {request.verification_type}</p></div><span className="rounded border border-line px-3 py-2 text-xs capitalize text-muted">{request.status.replaceAll('_',' ')}</span></div></div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          <section className="rounded-md border border-line bg-surface p-4 sm:p-5"><h2 className="text-sm font-semibold">Submitted subject details</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2">{[['Subject name',subject?.subject_name],['Verification type',request.verification_type],['State',subject?.state],['LGA',subject?.lga],['Town / locality',subject?.locality],['Description',subject?.subject_description]].map(([label,value])=><div key={label}><dt className="text-[10px] uppercase tracking-wider text-muted">{label}</dt><dd className="mt-1 break-words text-sm">{value || 'Not provided'}</dd></div>)}</dl>{request.applicant_notes ? <div className="mt-4 border-t border-line pt-3"><p className="text-[10px] uppercase tracking-wider text-muted">Applicant notes</p><p className="mt-1 whitespace-pre-wrap text-sm">{request.applicant_notes}</p></div> : null}<p className="mt-4 text-[10px] text-muted">Submitted {request.submitted_at ? new Date(request.submitted_at).toLocaleString('en-NG') : 'not yet submitted'} · Applicant account: {requesterEmail || 'Unavailable'}</p></section>

          <section className="rounded-md border border-line bg-surface"><div className="border-b border-line px-4 py-3"><h2 className="text-sm font-semibold">Evidence documents</h2><p className="text-xs text-muted">Private files · temporary review links expire after 10 minutes</p></div>{!evidence.length ? <p className="p-5 text-sm text-muted">No evidence has been uploaded.</p> : <div className="divide-y divide-line">{evidence.map((item:any)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded border border-line bg-surface-2 text-gold"><FileText size={16}/></span><div className="min-w-0"><p className="truncate text-sm font-medium">{item.original_filename || 'Evidence file'}</p><p className="mt-1 text-[10px] capitalize text-muted">{item.evidence_type.replaceAll('_',' ')} · {item.mime_type || 'Unknown format'} · {item.file_size_bytes ? `${(item.file_size_bytes/1024/1024).toFixed(2)} MB` : 'Size unavailable'}</p></div></div>{item.signedUrl ? <a href={item.signedUrl} target="_blank" rel="noreferrer" className="rounded border border-line px-3 py-2 text-[11px] text-gold hover:border-gold/50">Open file</a> : <span className="text-[10px] text-muted">Link unavailable</span>}</div>)}</div>}</section>

          <section className="rounded-md border border-line bg-surface p-4 sm:p-5"><h2 className="text-sm font-semibold">Review history</h2>{!reviewResult.data?.length ? <p className="mt-3 text-xs text-muted">No decisions recorded yet.</p> : <div className="mt-3 space-y-3">{reviewResult.data.map((item:any)=><div key={item.id} className="border-l-2 border-gold/50 pl-3"><p className="text-xs font-medium capitalize">{item.decision.replaceAll('_',' ')}</p><p className="mt-1 text-[10px] text-muted">{item.reviewer_name || item.reviewer_email || 'Reviewer'} · {new Date(item.created_at).toLocaleString('en-NG')}</p>{item.notes ? <p className="mt-1 whitespace-pre-wrap text-xs text-muted">{item.notes}</p> : null}</div>)}</div>}</section>
        </div>
        <div className="space-y-5"><TrustReviewForm requestId={id} disabled={!canReview || selfReview} disabledReason={selfReview ? 'You cannot review a request submitted using this same email address. Use a different authorized reviewer account.' : !canReview ? 'This request has already reached a final status and cannot be reviewed again.' : undefined}/>{badgeResult.data ? <TrustBadgeManagement badgeId={badgeResult.data.id} publicCode={badgeResult.data.public_code} status={badgeEffectiveStatus} expiresAt={badgeResult.data.expires_at} revokedAt={badgeResult.data.revoked_at} /> : null}<div className="rounded-md border border-line bg-surface p-4"><h2 className="text-xs font-semibold">Review standard</h2><p className="mt-2 text-xs leading-5 text-muted">Check the submitted evidence, compare it with the information provided, record the exact scope of your checks, and do not imply registry, ownership or physical inspection confirmation unless it was actually performed.</p></div></div>
      </div>
    </div>
  );
}
