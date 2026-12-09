'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';

type Item = { id: number; description: string; quantity: number; rate: number };
const money = (n: number, currency: string) => new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);
const today = new Date().toISOString().slice(0, 10);
const nextMonth = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

export function InvoiceGenerator() {
  const [invoiceNo, setInvoiceNo] = useState(() => \`VC-\${new Date().getFullYear()}-\${String(Date.now()).slice(-6)}\`);
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(nextMonth);
  const [currency, setCurrency] = useState('NGN');
  const [client, setClient] = useState({ company: '', contact: '', email: '', address: '' });
  const [notes, setNotes] = useState('Thank you for choosing Vector Codes. We appreciate your business.');
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [items, setItems] = useState<Item[]>([{ id: 1, description: 'Software development services', quantity: 1, rate: 0 }]);
  const [deposit, setDeposit] = useState(0);
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.rate), 0), [items]);
  const taxable = Math.max(0, subtotal - Math.max(0, discount));
  const tax = taxable * Math.max(0, taxRate) / 100;
  const total = taxable + tax;
  const balance = Math.max(0, total - Math.max(0, deposit));
  const updateItem = (id: number, patch: Partial<Item>) => setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item));
  const addItem = () => setItems(current => [...current, { id: Date.now(), description: '', quantity: 1, rate: 0 }]);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(420px,0.9fr)]">
      <section className="no-print space-y-4">
        <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Invoice details</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-muted">Invoice number<input value={invoiceNo} onChange={e=>setInvoiceNo(e.target.value)} className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Currency<select value={currency} onChange={e=>setCurrency(e.target.value)} className="vc-input mt-1 w-full"><option value="NGN">NGN — Nigerian naira</option><option value="USD">USD — US dollar</option><option value="GBP">GBP — British pound</option><option value="EUR">EUR — Euro</option></select></label>
            <label className="text-xs text-muted">Issue date<input type="date" value={issueDate} onChange={e=>setIssueDate(e.target.value)} className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Due date<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} className="vc-input mt-1 w-full" /></label>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Bill to</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-muted">Company / client name<input value={client.company} onChange={e=>setClient({...client,company:e.target.value})} placeholder="Client or company name" className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Contact person<input value={client.contact} onChange={e=>setClient({...client,contact:e.target.value})} placeholder="Contact name" className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Email<input type="email" value={client.email} onChange={e=>setClient({...client,email:e.target.value})} placeholder="client@example.com" className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Address<input value={client.address} onChange={e=>setClient({...client,address:e.target.value})} placeholder="Client address" className="vc-input mt-1 w-full" /></label>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">Items & services</h2><button type="button" onClick={addItem} className="rounded-lg border border-gold/40 px-3 py-2 text-xs font-semibold text-gold hover:bg-gold/10">+ Add item</button></div>
          <div className="mt-4 space-y-3">
            {items.map((item,index)=><div key={item.id} className="grid gap-2 rounded-lg border border-line/70 p-3 sm:grid-cols-[minmax(0,1fr)_82px_120px_32px]">
              <label className="text-[11px] text-muted sm:col-span-1">Description<input value={item.description} onChange={e=>updateItem(item.id,{description:e.target.value})} placeholder="Service or deliverable" className="vc-input mt-1 w-full" /></label>
              <label className="text-[11px] text-muted">Qty<input type="number" min="0" value={item.quantity} onChange={e=>updateItem(item.id,{quantity:Number(e.target.value)})} className="vc-input mt-1 w-full" /></label>
              <label className="text-[11px] text-muted">Rate<input type="number" min="0" value={item.rate} onChange={e=>updateItem(item.id,{rate:Number(e.target.value)})} className="vc-input mt-1 w-full" /></label>
              <button type="button" disabled={items.length===1} onClick={()=>setItems(current=>current.filter(x=>x.id!==item.id))} aria-label={\`Remove item \${index+1}\`} className="mt-5 h-9 rounded-lg text-muted hover:bg-red-500/10 hover:text-red-400 disabled:opacity-30">×</button>
            </div>)}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-muted">Discount ({currency})<input type="number" min="0" value={discount} onChange={e=>setDiscount(Number(e.target.value))} className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Tax / VAT (%)<input type="number" min="0" max="100" value={taxRate} onChange={e=>setTaxRate(Number(e.target.value))} className="vc-input mt-1 w-full" /></label>
            <label className="text-xs text-muted">Amount already paid<input type="number" min="0" value={deposit} onChange={e=>setDeposit(Number(e.target.value))} className="vc-input mt-1 w-full" /></label>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Notes & payment instructions</h2>
          <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3} className="vc-input mt-3 w-full" />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={()=>window.print()} className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-black hover:bg-gold/90">Download / Print PDF</button>
            <button type="button" onClick={()=>{setClient({company:'',contact:'',email:'',address:''});setItems([{id:Date.now(),description:'',quantity:1,rate:0}]);setDiscount(0);setTaxRate(0);setDeposit(0);}} className="rounded-lg border border-line px-4 py-2.5 text-sm text-muted hover:text-text">Clear form</button>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-muted">Use your browser's print dialog and choose “Save as PDF”. This generator creates a printable invoice; it does not record payments or change the finance ledger.</p>
        </div>
      </section>

      <section className="min-w-0">
        <div className="mb-2 flex items-center justify-between gap-2"><p className="text-xs font-medium uppercase tracking-wider text-muted">Live invoice preview</p><span className="no-print rounded-full border border-line px-2.5 py-1 text-[10px] text-muted">A4 · Print ready</span></div>
        <article className="invoice-print min-h-[760px] bg-white p-5 text-[#171717] shadow-xl sm:p-9">
          <header className="flex flex-wrap items-start justify-between gap-5 border-b-2 border-[#D4AF37] pb-6">
            <div className="flex items-center gap-3">
              <Image src="/logo.png" alt="Vector Codes logo" width={68} height={68} className="h-16 w-16 object-contain" />
              <div><h2 className="text-lg font-extrabold tracking-wide">VECTOR CODES</h2><p className="text-[9px] uppercase tracking-[0.16em] text-[#777]">Technology · Software · Digital Solutions</p><p className="mt-2 text-[10px] text-[#555]">vectorcodes15@gmail.com</p><p className="text-[10px] text-[#555]">www.vectorcodes.com.ng</p></div>
            </div>
            <div className="sm:text-right"><h1 className="text-3xl font-black tracking-[0.12em]">INVOICE</h1><p className="mt-2 text-xs text-[#555]">Invoice no. <strong>{invoiceNo || '—'}</strong></p><p className="text-xs text-[#555]">Issued: {issueDate || '—'}</p><p className="text-xs text-[#555]">Due: {dueDate || '—'}</p></div>
          </header>
          <div className="grid gap-5 py-7 sm:grid-cols-2">
            <div><p className="mb-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#9A7B19]">Billed to</p><p className="text-sm font-bold">{client.company || 'Client / Company name'}</p>{client.contact&&<p className="text-xs text-[#555]">{client.contact}</p>}{client.email&&<p className="text-xs text-[#555]">{client.email}</p>}{client.address&&<p className="whitespace-pre-line text-xs text-[#555]">{client.address}</p>}</div>
            <div className="sm:text-right"><p className="mb-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#9A7B19]">From</p><p className="text-sm font-bold">Vector Codes</p><p className="text-xs text-[#555]">Nigeria</p><p className="text-xs text-[#555]">www.vectorcodes.com.ng</p><p className="text-xs text-[#555]">vectorcodes15@gmail.com</p></div>
          </div>
          <table className="w-full border-collapse text-xs">
            <thead><tr className="border-y border-[#ddd] text-left text-[9px] uppercase tracking-wider text-[#666]"><th className="py-3 pr-2">Description</th><th className="py-3 text-right">Qty</th><th className="py-3 text-right">Rate</th><th className="py-3 text-right">Amount</th></tr></thead>
            <tbody>{items.map(item=><tr key={item.id} className="border-b border-[#eee]"><td className="py-4 pr-2 font-medium">{item.description || 'Service description'}</td><td className="py-4 text-right tabular-nums">{item.quantity}</td><td className="py-4 text-right tabular-nums">{money(item.rate,currency)}</td><td className="py-4 text-right font-semibold tabular-nums">{money(item.quantity*item.rate,currency)}</td></tr>)}</tbody>
          </table>
          <div className="ml-auto mt-6 w-full max-w-[260px] space-y-2 text-xs">
            <div className="flex justify-between gap-3 text-[#555]"><span>Subtotal</span><span>{money(subtotal,currency)}</span></div>
            {discount>0&&<div className="flex justify-between gap-3 text-[#555]"><span>Discount</span><span>−{money(discount,currency)}</span></div>}
            {taxRate>0&&<div className="flex justify-between gap-3 text-[#555]"><span>Tax ({taxRate}%)</span><span>{money(tax,currency)}</span></div>}
            <div className="flex justify-between gap-3 border-t border-[#D4AF37] pt-3 text-sm font-extrabold"><span>Total</span><span>{money(total,currency)}</span></div>
            {deposit>0&&<><div className="flex justify-between gap-3 text-[#555]"><span>Paid</span><span>{money(deposit,currency)}</span></div><div className="flex justify-between gap-3 text-sm font-extrabold"><span>Balance due</span><span>{money(balance,currency)}</span></div></>}
          </div>
          <footer className="mt-14 border-t border-[#eee] pt-5"><p className="whitespace-pre-wrap text-[10px] leading-5 text-[#666]">{notes}</p><p className="mt-5 text-center text-[9px] font-semibold uppercase tracking-[0.14em] text-[#9A7B19]">Thank you for doing business with Vector Codes</p></footer>
        </article>
      </section>
    </div>
  );
}
