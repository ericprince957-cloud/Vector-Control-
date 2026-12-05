'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Send, MessageCircle, ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { markPrivateMessagesRead, sendPrivateMessage } from '@/actions/private-chat';
import { useToast } from '@/components/toast';

type Message = { id:string; staff_id:string; sender_id:string; body:string; created_at:string; read_at?:string|null; lead_id?:string|null };
type Staff = { id:string; full_name:string; email:string };

export function PrivateChatRoom({ me, isFounder, staff, selectedStaffId, initial, unreadByStaff }:{
 me:string; isFounder:boolean; staff:Staff[]; selectedStaffId:string|null; initial:Message[]; unreadByStaff:Record<string,number>;
}) {
 const [messages,setMessages]=useState(initial);
 const [body,setBody]=useState('');
 const [active,setActive]=useState(selectedStaffId);
 const [unread,setUnread]=useState(unreadByStaff);
 const [pending,startTransition]=useTransition();
 const router=useRouter();
 const {notify}=useToast();
 const supabase=useRef(createClient()).current;
 const scroll=useRef<HTMLDivElement>(null);
 const selected=staff.find(s=>s.id===active);
 useEffect(()=>{setMessages(initial);},[initial,active]);
 useEffect(()=>{setUnread(unreadByStaff);},[unreadByStaff]);
 useEffect(()=>{
  if(!active)return;
  setUnread(old=>({...old,[active]:0}));
  void markPrivateMessagesRead(active).catch(err=>notify(false,err instanceof Error?err.message:'Could not update read status.'));
 },[active]);
 useEffect(()=>{
  if(!isFounder)return;
  const channel=supabase.channel('private-chat-unread-'+me)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'staff_private_messages'},payload=>{
    const message=payload.new as Message;
    if(message.sender_id===me&&!message.lead_id)return;
    if(message.staff_id===active){
     setUnread(old=>({...old,[message.staff_id]:0}));
     void markPrivateMessagesRead(message.staff_id).catch(()=>{});
    }else{
     setUnread(old=>({...old,[message.staff_id]:(old[message.staff_id]||0)+1}));
    }
   }).subscribe();
  return()=>{void supabase.removeChannel(channel);};
 },[isFounder,me,active,supabase]);
 useEffect(()=>{
  if(!active)return;
  const channel=supabase.channel('private-staff-chat-'+active)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'staff_private_messages',filter:'staff_id=eq.'+active},payload=>{
    setMessages(old=>old.some(m=>m.id===(payload.new as Message).id)?old:[...old,payload.new as Message]);
   }).subscribe();
  return()=>{void supabase.removeChannel(channel);};
 },[active,supabase]);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},[messages,active]);
 function send(e:React.FormEvent){
  e.preventDefault();
  const value=body.trim(); if(!value||!active||pending)return;
  const data=new FormData();data.set('body',value);data.set('staff_id',active);
  startTransition(async()=>{
   try{await sendPrivateMessage(data);setBody('');router.refresh();}
   catch(err){notify(false,err instanceof Error?err.message:'Message could not be sent.');}
  });
 }
 if(isFounder&&!active){
  return <div className="rounded-xl border border-line bg-surface p-4">
   <h2 className="mb-3 text-sm font-semibold">Staff conversations</h2>
   {!staff.length?<p className="py-10 text-center text-sm text-muted">No active staff members found.</p>:<div className="divide-y divide-line">{staff.map(s=><button key={s.id} onClick={()=>{setActive(s.id);router.push('/private-chat?staff='+s.id);}} className="flex w-full items-center gap-3 py-4 text-left hover:bg-surface-2">
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-nav text-nav-fg"><MessageCircle size={17}/></span>
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{s.full_name||s.email}</span><span className="block truncate text-xs text-muted">{s.email}</span></span>{(unread[s.id]||0)>0?<span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white" aria-label={(unread[s.id]||0)+' unread messages'}>{unread[s.id]>99?'99+':unread[s.id]}</span>:<span className="text-xs text-gold">Open chat →</span>}
   </button>)}</div>}
  </div>;
 }
 return <div className="flex h-[calc(100dvh-13rem)] min-h-[420px] flex-col overflow-hidden rounded-xl border border-line bg-surface">
  <div className="flex items-center gap-3 border-b border-line px-4 py-3">
   {isFounder?<button onClick={()=>{setActive(null);router.push('/private-chat');}} className="rounded p-1 text-muted hover:text-text" aria-label="Back to staff list"><ArrowLeft size={18}/></button>:null}
   <div><p className="text-sm font-semibold">{isFounder?(selected?.full_name||selected?.email||'Staff conversation'):'Message Admin'}</p><p className="text-xs text-muted">Private conversation · only you and the founder can see this chat</p></div>
  </div>
  <div ref={scroll} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
   {!messages.length?<p className="py-16 text-center text-sm text-muted">{isFounder?'No messages in this conversation yet.':'Send a private message to the founder.'}</p>:null}
   {messages.map(m=><div key={m.id} className={'flex '+(m.sender_id===me?'justify-end':'justify-start')}>
    <div className={'max-w-[88%] rounded-xl border px-3 py-2 '+(m.sender_id===me?'border-gold/40 bg-gold/10':'border-line bg-surface-2')}>
     <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
     <p className="mt-1 text-right text-[10px] text-muted">{new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Lagos',hour:'2-digit',minute:'2-digit'}).format(new Date(m.created_at))}</p>
    </div>
   </div>)}
  </div>
  <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
   <textarea value={body} onChange={e=>setBody(e.target.value)} rows={1} maxLength={5000} placeholder="Write a private message…" className="min-h-10 max-h-32 flex-1 resize-y rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-gold"/>
   <button disabled={pending||!body.trim()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold px-4 text-sm font-semibold text-black disabled:opacity-50"><Send size={15}/>Send</button>
  </form>
 </div>;
}
