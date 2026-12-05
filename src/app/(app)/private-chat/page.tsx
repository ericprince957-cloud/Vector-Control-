import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { requireProfile } from '@/lib/auth';
import { PageHeader } from '@/components/page-header';
import { PrivateChatRoom } from '@/components/private-chat-room';

export const metadata: Metadata = { title: 'Private chat', description: 'Private conversations between the founder and each staff member.' };
export const dynamic = 'force-dynamic';

export default async function PrivateChatPage({searchParams}:{searchParams:Promise<{staff?:string}>}) {
 const profile=await requireProfile();
 if(profile.role==='admin') return <div className="rounded-xl border border-line p-6 text-sm text-muted">Private founder messaging is available to the founder and staff members.</div>;
 const sp=await searchParams;
 const supabase=await createClient();
 const isFounder=profile.role==='founder';
 const selectedStaffId=isFounder?(sp.staff||null):profile.id;
 const [{data:staffRows},{data:messages},{data:unreadRows}] = await Promise.all([
  isFounder?supabase.from('profiles').select('id,full_name,email').eq('role','staff').eq('is_active',true).order('full_name'):Promise.resolve({data:[] as any[]}),
  selectedStaffId?supabase.from('staff_private_messages').select('id,staff_id,sender_id,body,created_at,read_at').eq('staff_id',selectedStaffId).order('created_at',{ascending:true}).limit(300):Promise.resolve({data:[] as any[]}),
  isFounder?supabase.from('staff_private_messages').select('staff_id').is('read_at',null).or(`sender_id.neq.${profile.id},lead_id.not.is.null`):Promise.resolve({data:[] as any[]})
 ]);
 const staff=(staffRows||[]) as {id:string;full_name:string;email:string}[];
 const unreadByStaff=(unreadRows||[]).reduce((counts:Record<string,number>,row:any)=>{counts[row.staff_id]=(counts[row.staff_id]||0)+1;return counts;},{});
 return <>
  <PageHeader title={isFounder?'Chat':'Message Admin'} description={isFounder?'Private one-to-one conversations with your staff.':'A private channel to contact the Vector Codes founder.'}/>
  <PrivateChatRoom me={profile.id} isFounder={isFounder} staff={staff} selectedStaffId={selectedStaffId} initial={(messages||[]) as any} unreadByStaff={unreadByStaff}/>
 </>;
}
