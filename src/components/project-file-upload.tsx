'use client';
import { ActionForm } from '@/components/action-form';
import { Button, Input } from '@/components/ui';
import type { ActionState } from '@/lib/validators';

export function ProjectFileUpload({ action, projectId }: { action: (formData: FormData) => Promise<ActionState>; projectId: string }) {
  return (
    <ActionForm action={action} className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <input type="hidden" name="project_id" value={projectId} />
      <Input name="file" type="file" required accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.zip,.docx,.xlsx" className="min-w-0 flex-1 file:mr-3 file:rounded file:border-0 file:bg-surface-3 file:px-3 file:py-1.5 file:text-xs" />
      <Button type="submit">Upload file</Button>
    </ActionForm>
  );
}
