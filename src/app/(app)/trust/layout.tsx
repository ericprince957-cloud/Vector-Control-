import { requireFounder } from '@/lib/auth';

export default async function TrustWorkspaceLayout({ children }: { children: React.ReactNode }) {
  await requireFounder();
  return children;
}
