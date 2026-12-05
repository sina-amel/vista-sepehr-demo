import type { Metadata } from 'next';
import TeamWorkspace from '@/components/technician-v4/team-c';

export const metadata: Metadata = { title: 'Technician workspace — live demo' };

// The production diagnosis workspace, running entirely on bundled sample data.
// The UI is in Persian (the technicians' language); see the English guide on the home page.
export default function DemoPage() {
  return <TeamWorkspace />;
}
