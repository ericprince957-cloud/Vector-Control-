'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function RealtimeDashboardSync() {
  const router = useRouter();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let refreshQueued = false;
    const channel = supabase.channel('vector-control-money-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deals' }, () => {
        if (!refreshQueued) { refreshQueued = true; router.refresh(); setTimeout(() => { refreshQueued = false; }, 800); }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => {
        if (!refreshQueued) { refreshQueued = true; router.refresh(); setTimeout(() => { refreshQueued = false; }, 800); }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => {
        if (!refreshQueued) { refreshQueued = true; router.refresh(); setTimeout(() => { refreshQueued = false; }, 800); }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () => {
        if (!refreshQueued) { refreshQueued = true; router.refresh(); setTimeout(() => { refreshQueued = false; }, 800); }
      })
      .subscribe((status) => setConnected(status === 'SUBSCRIBED'));

    return () => { void supabase.removeChannel(channel); };
  }, [router]);

  return <span className="inline-flex items-center gap-1.5 text-[11px] text-muted"><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />{connected ? 'Live updates on' : 'Connecting live updates…'}</span>;
}
