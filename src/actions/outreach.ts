'use server';

import { revalidatePath } from 'next/cache';
import { inflateRawSync } from 'node:zlib';
import { createClient } from '@/lib/supabase/server';
import { outreachSchema, parseOrError } from '@/lib/validators';
import { runAction, audit, blankToNull, withAuditWarning } from './helpers';
import { notifyPrivateChatEmails } from './private-chat';

const LEAD_STATUS_VALUES = ['new', 'contacted', 'responded', 'interested', 'converted', 'not_interested', 'on_hold'];

/** Create or update a lead (a person/business you message). One row = one lead. */
export async function saveOutreach(formData: FormData) {
  return runAction(async (profile) => {
    const { data, error } = parseOrError(outreachSchema, formData);
    if (error || !data) throw new Error(error || 'Invalid form data');
    const supabase = await createClient();
    const id = blankToNull(formData.get('id'));

    const values = {
      lead_name: data.lead_name,
      contact_name: data.contact_name ?? '',
      phone: data.phone ?? '',
      email: data.email ?? '',
      whatsapp_link: data.whatsapp_link ?? '',
      email_link: data.email_link ?? '',
      telegram_link: data.telegram_link ?? '',
      prefilled_message: data.prefilled_message ?? '',
      source: data.source ?? '',
      channel: data.channel,
      direction: data.direction,
      subject: data.subject ?? '',
      message_summary: data.message_summary ?? '',
      outcome: data.outcome,
      lead_status: data.lead_status,
      contacted_at: blankToNull(data.contacted_at as string) ?? new Date().toISOString(),
      next_follow_up_at: blankToNull(data.next_follow_up_at as string)
    };

    if (id) {
      const { error: upErr } = await supabase.from('outreach_activities').update(values).eq('id', id);
      if (upErr) throw upErr;
      revalidatePath('/outreach');
      revalidatePath('/overview');
      return withAuditWarning('Lead updated', await audit('update', 'outreach', id, { lead: data.lead_name }));
    }

    const { data: created, error: dbErr } = await supabase
      .from('outreach_activities')
      .insert({ ...values, created_by: profile.id })
      .select('id')
      .single();
    if (dbErr) throw dbErr;
    revalidatePath('/outreach');
    revalidatePath('/overview');
    return withAuditWarning('Lead added', await audit('create', 'outreach', created.id, { lead: data.lead_name, channel: data.channel }));
  });
}

/**
 * Quick status change (dropdown + contact buttons). With only_if_new=1 it only moves
 * "new" to "contacted", so clicking a chat button never overwrites a later stage.
 * Conversion is a separate founder-only step (convertLead).
 */
export async function updateLeadStatus(formData: FormData) {
  return runAction(async () => {
    const id = String(formData.get('id') ?? '').trim();
    const status = String(formData.get('status') ?? '').trim();
    const onlyIfNew = formData.get('only_if_new') === '1';
    if (!id) throw new Error('Lead is missing');
    if (!LEAD_STATUS_VALUES.includes(status) || status === 'converted') throw new Error('Invalid status');

    const supabase = await createClient();
    let query = supabase.from('outreach_activities').update({ lead_status: status }).eq('id', id);
    if (onlyIfNew) query = query.eq('lead_status', 'new');
    const { data, error } = await query.select('id');
    if (error) throw error;
    if (!data?.length) {
      if (onlyIfNew) return 'Status unchanged';
      throw new Error('Could not update this lead');
    }
    revalidatePath('/outreach');
    revalidatePath('/overview');
    const warning = await audit('status_change', 'outreach', id, { status });
    return withAuditWarning(onlyIfNew ? 'Marked as contacted' : `Status set to ${status.replace(/_/g, ' ')}.`, warning);
  });
}

/**
 * Convert a lead into a Live client (founder only). Creates the client and a WON deal at the
 * agreed price. No project is started and no money is added to the balance: that happens only
 * when the project is marked completed.
 */
export async function convertLead(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can convert a lead and confirm the agreed price.');
    const id = String(formData.get('id') ?? '').trim();
    const price = Number(formData.get('agreed_price') ?? 0);
    if (!id) throw new Error('Lead is missing');
    if (!Number.isFinite(price) || price <= 0) throw new Error('Enter the final agreed price. It must be greater than ₦0.');

    const supabase = await createClient();
    const { data: lead, error: leadErr } = await supabase
      .from('outreach_activities')
      .select('id, lead_name, contact_name, phone, email, live_client_id, created_by')
      .eq('id', id)
      .maybeSingle();
    if (leadErr) throw leadErr;
    if (!lead) throw new Error('Lead not found or you do not have access.');
    if (lead.live_client_id) throw new Error('This lead has already been converted.');

    const { data: client, error: clientErr } = await supabase
      .from('live_clients')
      .insert({
        client_name: lead.lead_name,
        contact_name: lead.contact_name || null,
        phone: lead.phone || null,
        email: lead.email || null,
        notes: 'Converted from outreach.',
        created_by: profile.id
      })
      .select('id')
      .single();
    if (clientErr) throw clientErr;

    const { error: dealErr } = await supabase.from('deals').insert({
      title: lead.lead_name,
      live_client_id: client.id,
      description: 'Client accepted. Final agreed price confirmed when the lead was converted.',
      deal_value: price,
      currency: 'NGN',
      status: 'won',
      won_at: new Date().toISOString(),
      assigned_to: lead.created_by,
      created_by: profile.id
    });
    if (dealErr) {
      await supabase.from('live_clients').delete().eq('id', client.id);
      throw dealErr;
    }

    const { error: upErr } = await supabase.from('outreach_activities').update({ lead_status: 'converted', live_client_id: client.id }).eq('id', id);
    if (upErr) throw upErr;
    // The database trigger creates exactly one private review message, attributed to the lead's original staff owner.
    await notifyPrivateChatEmails();

    revalidatePath('/outreach');
    revalidatePath('/live-clients');
    revalidatePath('/deals');
    revalidatePath('/overview');
    return withAuditWarning('Converted to a live client with a won deal. Start the project from Deals when work begins.', await audit('convert', 'outreach', id, { client: lead.lead_name, price }));
  });
}

export async function deleteLead(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can delete leads.');
    const id = String(formData.get('id') ?? '');
    if (!id) throw new Error('Lead ID is required');
    const supabase = await createClient();
    const { error } = await supabase.from('outreach_activities').delete().eq('id', id);
    if (error) throw error;
    revalidatePath('/outreach');
    return withAuditWarning('Lead deleted', await audit('delete', 'outreach', id));
  });
}


function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim()); if (row.some((v) => v)) rows.push(row);
      row = []; cell = '';
    } else cell += ch;
  }
  row.push(cell.trim()); if (row.some((v) => v)) rows.push(row);
  return rows;
}

function readXlsx(buffer: Buffer): string[][] {
  const entries = new Map<string, Buffer>();
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This Excel file is not a valid .xlsx workbook.');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(offset + 10);
    const size = buffer.readUInt32LE(offset + 20);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLen);
    const localNameLen = buffer.readUInt16LE(localOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = buffer.subarray(dataStart, dataStart + size);
    if (method === 0) entries.set(name, compressed);
    else if (method === 8) entries.set(name, inflateRawSync(compressed));
    offset += 46 + nameLen + extraLen + commentLen;
  }
  const xml = (name: string) => entries.get(name)?.toString('utf8') ?? '';
  const decode = (v: string) => v.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  const shared = [...xml('xl/sharedStrings.xml').matchAll(/<si[^>]*>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decode(t[1])).join('')
  );
  const sheet = xml('xl/worksheets/sheet1.xml');
  if (!sheet) throw new Error('No first worksheet was found in this Excel file.');
  const colIndex = (ref: string) => {
    let n = 0;
    for (const c of ref.replace(/[0-9]/g, '')) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  };
  const rows: string[][] = [];
  for (const match of sheet.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cell of match[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const ref = cell[1].match(/\br="([^"]+)"/)?.[1] ?? '';
      const type = cell[1].match(/\bt="([^"]+)"/)?.[1] ?? '';
      const value = cell[2].match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '';
      const inline = [...cell[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decode(t[1])).join('');
      const index = colIndex(ref);
      row[index] = type === 's' ? (shared[Number(value)] ?? '') : type === 'inlineStr' ? inline : decode(value);
    }
    rows.push(row.map((v) => v ?? ''));
  }
  return rows;
}

const headerKey = (value: string) => value.toLowerCase().trim().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const aliases: Record<string, string[]> = {
  lead_name: ['company', 'company_name', 'companyname', 'business', 'business_name', 'business_name_company', 'lead', 'lead_name'],
  contact_name: ['contact', 'contact_name', 'contact_person', 'person', 'name'],
  phone: ['phone', 'telephone', 'mobile', 'phone_number', 'whatsapp_number'],
  email: ['email', 'email_address', 'contact_email'],
  whatsapp_link: ['whatsapp', 'whatsapp_link', 'whatsapp_url', 'wa_link'],
  email_link: ['email_link', 'email_url', 'mailto_link'],
  telegram_link: ['telegram', 'telegram_link', 'telegram_url', 'telegram_username'],
  prefilled_message: ['message', 'prefilled_message', 'message_template', 'outreach_message'],
  source: ['source', 'lead_source']
};

/** Import many leads from CSV/XLSX. They start as "new" (not messaged yet). */
export async function importLeadsCSV(formData: FormData) {
  return runAction(async (profile) => {
    const supabase = await createClient();
    const upload = formData.get('file');
    let matrix: string[][];
    if (upload instanceof File && upload.size > 0) {
      if (upload.size > 10 * 1024 * 1024) throw new Error('File is too large. Maximum import size is 10 MB.');
      const name = upload.name.toLowerCase();
      if (name.endsWith('.xlsx')) matrix = readXlsx(Buffer.from(await upload.arrayBuffer()));
      else if (name.endsWith('.csv')) matrix = parseCsv(await upload.text());
      else throw new Error('Upload a .csv or .xlsx file.');
    } else {
      const csv = String(formData.get('csv') ?? '').trim();
      if (!csv) throw new Error('Choose a CSV or Excel file first.');
      matrix = parseCsv(csv);
    }
    if (matrix.length < 2) throw new Error('The file must contain a header row and at least one data row.');
    const headers = matrix[0].map(headerKey);
    const find = (row: string[], field: string) => {
      const idx = headers.findIndex((h) => aliases[field]?.includes(h) || h === field);
      return idx < 0 ? '' : String(row[idx] ?? '').trim();
    };
    const rows = matrix.slice(1).map((row) => ({
      lead_name: find(row, 'lead_name'),
      contact_name: find(row, 'contact_name'),
      phone: find(row, 'phone'),
      email: find(row, 'email'),
      whatsapp_link: find(row, 'whatsapp_link'),
      email_link: find(row, 'email_link'),
      telegram_link: find(row, 'telegram_link'),
      prefilled_message: find(row, 'prefilled_message'),
      source: find(row, 'source') || 'csv_import',
      channel: 'whatsapp',
      direction: 'outbound',
      outcome: 'no_response',
      lead_status: 'new',
      created_by: profile.id
    })).filter((r) => r.lead_name);
    if (!rows.length) throw new Error('No valid rows found. Ensure your sheet has a Company Name column.');
    const { error } = await supabase.from('outreach_activities').insert(rows);
    if (error) throw error;
    revalidatePath('/outreach');
    return withAuditWarning(`Imported ${rows.length} leads`, await audit('import', 'outreach', null, { count: rows.length }));
  });
}


/** Staff ask the founder to confirm a lead as a client. */
export async function requestLeadConversion(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'staff') throw new Error('Only staff members can submit conversion requests.');
    const id = String(formData.get('id') ?? '').trim();
    const price = Number(formData.get('proposed_price') ?? 0);
    const note = String(formData.get('staff_note') ?? '').trim().slice(0, 2000);
    if (!id) throw new Error('Lead is missing.');
    if (!Number.isFinite(price) || price <= 0) throw new Error('Enter the price the prospect has agreed to discuss.');
    const supabase = await createClient();
    const { data: lead, error: leadError } = await supabase.from('outreach_activities')
      .select('id, lead_name, created_by, live_client_id, lead_status').eq('id', id).maybeSingle();
    if (leadError) throw leadError;
    if (!lead || lead.created_by !== profile.id) throw new Error('You can only request conversion for a lead you own.');
    if (lead.live_client_id || lead.lead_status === 'converted') throw new Error('This lead is already a live client.');
    const { data: existing } = await supabase.from('lead_conversion_requests').select('id,status').eq('outreach_id', id).in('status', ['pending','approved']).maybeSingle();
    if (existing?.status === 'pending') throw new Error('A conversion request is already awaiting founder review.');
    if (existing?.status === 'approved') throw new Error('This lead has already been approved.');
    const { error } = await supabase.from('lead_conversion_requests').insert({
      outreach_id: id, staff_id: profile.id, proposed_price: price, staff_note: note || null, status: 'pending'
    });
    if (error) throw error;
    revalidatePath('/outreach');
    revalidatePath('/staff');
    revalidatePath(`/staff/${profile.id}`);
    return withAuditWarning('Conversion request sent to the founder for approval.', await audit('conversion_requested', 'outreach', id, { lead: lead.lead_name, proposed_price: price }));
  });
}

/** Founder-only decision. Approval creates the client and won deal; never a project or payment. */
export async function reviewLeadConversionRequest(formData: FormData) {
  return runAction(async (profile) => {
    if (profile.role !== 'founder') throw new Error('Only the founder can review conversion requests.');
    const requestId = String(formData.get('request_id') ?? '').trim();
    const decision = String(formData.get('decision') ?? '').trim();
    const founderNote = String(formData.get('founder_note') ?? '').trim().slice(0, 2000);
    if (!requestId || !['approve','reject'].includes(decision)) throw new Error('Invalid review request.');
    const supabase = await createClient();
    const { data: request, error: requestError } = await supabase.from('lead_conversion_requests')
      .select('id,outreach_id,staff_id,proposed_price,status').eq('id', requestId).maybeSingle();
    if (requestError) throw requestError;
    if (!request || request.status !== 'pending') throw new Error('This request has already been reviewed or is unavailable.');
    if (decision === 'reject') {
      const { data, error } = await supabase.from('lead_conversion_requests').update({
        status: 'rejected', reviewed_by: profile.id, reviewed_at: new Date().toISOString(), founder_note: founderNote || null
      }).eq('id', requestId).eq('status', 'pending').select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('This request was already reviewed.');
      revalidatePath(`/staff/${request.staff_id}`);
      revalidatePath('/staff');
      return withAuditWarning('Conversion request rejected.', await audit('conversion_rejected', 'lead_conversion_request', requestId, { outreach_id: request.outreach_id, note: founderNote }));
    }

    const { data: lead, error: leadError } = await supabase.from('outreach_activities')
      .select('id,lead_name,contact_name,phone,email,live_client_id,created_by')
      .eq('id', request.outreach_id).maybeSingle();
    if (leadError) throw leadError;
    if (!lead || lead.live_client_id) throw new Error('The lead is missing or has already been converted.');
    const { data: client, error: clientError } = await supabase.from('live_clients').insert({
      client_name: lead.lead_name, contact_name: lead.contact_name || null, phone: lead.phone || null,
      email: lead.email || null, notes: 'Conversion approved by founder from staff request.', created_by: profile.id
    }).select('id').single();
    if (clientError) throw clientError;
    const { error: dealError } = await supabase.from('deals').insert({
      title: lead.lead_name, live_client_id: client.id,
      description: 'Client conversion approved by founder. Project and payment are not yet recorded.',
      deal_value: request.proposed_price, currency: 'NGN', status: 'won',
      won_at: new Date().toISOString(), assigned_to: request.staff_id, created_by: profile.id
    });
    if (dealError) {
      await supabase.from('live_clients').delete().eq('id', client.id);
      throw dealError;
    }
    const { error: leadUpdateError } = await supabase.from('outreach_activities')
      .update({ lead_status: 'converted', live_client_id: client.id }).eq('id', lead.id).is('live_client_id', null);
    if (leadUpdateError) {
      await supabase.from('deals').delete().eq('live_client_id', client.id);
      await supabase.from('live_clients').delete().eq('id', client.id);
      throw leadUpdateError;
    }
    const { data: reviewed, error: reviewError } = await supabase.from('lead_conversion_requests').update({
      status: 'approved', reviewed_by: profile.id, reviewed_at: new Date().toISOString(), founder_note: founderNote || null
    }).eq('id', requestId).eq('status', 'pending').select('id');
    if (reviewError || !reviewed?.length) {
      await supabase.from('outreach_activities').update({ lead_status: 'interested', live_client_id: null }).eq('id', lead.id).eq('live_client_id', client.id);
      await supabase.from('deals').delete().eq('live_client_id', client.id);
      await supabase.from('live_clients').delete().eq('id', client.id);
      if (reviewError) throw reviewError;
      throw new Error('This request was reviewed elsewhere. No conversion was kept.');
    }
    await notifyPrivateChatEmails();
    revalidatePath('/outreach');
    revalidatePath('/live-clients');
    revalidatePath('/deals');
    revalidatePath('/overview');
    revalidatePath('/staff');
    revalidatePath(`/staff/${request.staff_id}`);
    return withAuditWarning('Approved. The lead is now a live client and a won deal. No project or payment was created.', await audit('conversion_approved', 'outreach', lead.id, { client: lead.lead_name, price: request.proposed_price, staff_id: request.staff_id }));
  });
}
