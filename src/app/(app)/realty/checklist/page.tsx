import { redirect } from 'next/navigation';
import { requireProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createRealtyTask, deleteRealtyTask, toggleRealtyTask } from '@/actions/realty-tasks';
import { CheckCircle2, Circle, ClipboardCheck, Trash2, CalendarDays } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function RealtyChecklistPage() {
  const profile = await requireProfile();
  if (profile.role !== 'founder') redirect('/access-denied');
  const supabase = await createClient();
  const { data: tasks, error } = await supabase.from('realty_tasks').select('*').order('is_completed', { ascending: true }).order('due_date', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false });
  const rows = tasks ?? [];
  const completed = rows.filter((task) => task.is_completed).length;
  const pending = rows.length - completed;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold"><ClipboardCheck size={14} /> Realty workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Checklist</h1>
          <p className="mt-1 text-sm text-muted">Capture the next action, then tick it off when it is done.</p>
        </div>
        <div className="rounded border border-line bg-surface px-3 py-2 text-xs text-muted">{completed} of {rows.length} completed</div>
      </div>

      <section className="rounded-md border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Add a task</h2>
        <form action={createRealtyTask} className="mt-4 grid gap-3 sm:grid-cols-[1fr_170px_auto]">
          <div className="space-y-2 sm:col-span-3">
            <label htmlFor="realty-task-title" className="text-xs font-medium text-muted">Task title</label>
            <input id="realty-task-title" name="title" required maxLength={180} placeholder="e.g. Verify ownership documents for a property" className="vc-input w-full" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="realty-task-notes" className="text-xs font-medium text-muted">Notes (optional)</label>
            <input id="realty-task-notes" name="notes" maxLength={1000} placeholder="Add a short detail or next step" className="vc-input w-full" />
          </div>
          <div className="space-y-2">
            <label htmlFor="realty-task-due" className="text-xs font-medium text-muted">Due date</label>
            <input id="realty-task-due" name="due_date" type="date" className="vc-input w-full" />
          </div>
          <div className="sm:col-span-3">
            <button type="submit" className="inline-flex min-h-10 items-center justify-center rounded-md bg-gold px-5 text-xs font-semibold text-on-gold hover:bg-gold-light">Add to checklist</button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-md border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div><h2 className="text-sm font-semibold">Your tasks</h2><p className="text-xs text-muted">{pending} remaining · {completed} completed</p></div>
          <span className="text-xs tabular-nums text-muted">{rows.length} total</span>
        </div>
        {error ? <p className="p-5 text-sm text-danger">Could not load checklist tasks. Refresh and try again.</p> : !rows.length ? (
          <div className="px-5 py-14 text-center"><ClipboardCheck size={25} className="mx-auto text-muted" /><p className="mt-3 text-sm font-semibold">Your checklist is empty</p><p className="mt-1 text-xs text-muted">Add your first Realty task above.</p></div>
        ) : (
          <div className="divide-y divide-line">
            {rows.map((task) => {
              const overdue = !task.is_completed && task.due_date && task.due_date < today;
              return (
                <div key={task.id} className="flex items-start gap-3 px-4 py-4 sm:px-5">
                  <form action={toggleRealtyTask} className="pt-0.5">
                    <input type="hidden" name="id" value={task.id} />
                    <input type="hidden" name="completed" value={String(!task.is_completed)} />
                    <button type="submit" aria-label={task.is_completed ? 'Mark task as not done' : 'Mark task as done'} className="text-gold transition-transform hover:scale-110">
                      {task.is_completed ? <CheckCircle2 size={21} /> : <Circle size={21} />}
                    </button>
                  </form>
                  <div className="min-w-0 flex-1">
                    <p className={task.is_completed ? 'break-words text-sm text-muted line-through' : 'break-words text-sm font-medium'}>{task.title}</p>
                    {task.notes ? <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted">{task.notes}</p> : null}
                    {task.due_date ? <p className={`mt-2 flex items-center gap-1.5 text-[11px] ${overdue ? 'text-danger' : 'text-muted'}`}><CalendarDays size={12} /> Due {new Date(task.due_date + 'T00:00:00').toLocaleDateString('en-NG')}{overdue ? ' · overdue' : ''}</p> : null}
                  </div>
                  <form action={deleteRealtyTask}>
                    <input type="hidden" name="id" value={task.id} />
                    <button type="submit" aria-label="Delete task" className="rounded p-2 text-muted hover:bg-surface-2 hover:text-danger"><Trash2 size={15} /></button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
