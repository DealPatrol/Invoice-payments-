import type { Metadata } from 'next';
import { OfflineDrafts } from '@/components/native/OfflineDrafts';

export const metadata: Metadata = { title: 'Offline drafts | Invoice Jot', robots: { index: false } };

export default function IosDraftsPage() {
  return <OfflineDrafts />;
}
