import { requireFounder } from '@/lib/auth';

export default async function SolarWorkspaceLayout({ children }: { children: React.ReactNode }) {
  await requireFounder();
  return children;
}
