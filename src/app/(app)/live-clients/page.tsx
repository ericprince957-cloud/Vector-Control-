import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';
import { formatDate } from '@/lib/utils';
import { Card, CardHeader, Table, TH, TD, EmptyState, Badge } from '@/components/ui';
import { PageHeader } from '@/components/page-header';
import { LiveClientDialog } from '@/components/forms';
import { saveLiveClient, archiveLiveClient } from '@/actions/clients';

export const metadata: Metadata = { title: 'Live clients', description: 'Registered clients eligible for project creation.' };
export const dynamic = 'force-dynamic';

export default async function LiveClientsPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: clients, error } = await supabase.from('live_clients')
    .select('id, client_name, contact_name, phone, email, notes, is_active, created_at')
    .order('created_at', { ascending: false });
  const rows = clients ?? [];

  return (
    <>
      <PageHeader title="Live clients" description="Only registered live clients can be selected when creating a project.">
        {profile.role === 'founder' ? <LiveClientDialog action={saveLiveClient} /> : null}
      </PageHeader>
      {error ? <Card><p className="p-4 text-sm text-danger">Could not load live clients: {error.message}</p></Card> : null}
      <Card>
        <CardHeader title="Client register" subtitle={`${rows.length} registered clients`} />
        {!rows.length && !error ? <EmptyState title="No live clients yet" hint="Add your first real client here. Project creation stays locked until a client is registered." /> : (
          <Table minWidth={760}>
            <thead><tr><TH>Client</TH><TH>Contact</TH><TH>Phone</TH><TH>Email</TH><TH>Added</TH><TH>Status</TH>{profile.role === 'founder' ? <TH>Action</TH> : null}</tr></thead>
            <tbody>
              {rows.map((client) => (
                <tr key={client.id}>
                  <TD><span className="font-medium">{client.client_name}</span>{client.notes ? <p className="mt-1 max-w-xs truncate text-xs text-muted">{client.notes}</p> : null}</TD>
                  <TD>{client.contact_name || '—'}</TD>
                  <TD>{client.phone || '—'}</TD>
                  <TD>{client.email || '—'}</TD>
                  <TD className="whitespace-nowrap text-xs text-muted">{formatDate(client.created_at)}</TD>
                  <TD><Badge tone={client.is_active ? 'green' : 'neutral'}>{client.is_active ? 'Live' : 'Archived'}</Badge></TD>
                  {profile.role === 'founder' ? <TD>{client.is_active ? <form action={archiveLiveClient}><input type="hidden" name="id" value={client.id} /><button className="text-xs text-danger hover:underline" type="submit">Archive</button></form> : <span className="text-xs text-muted">Archived</span>}</TD> : null}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
