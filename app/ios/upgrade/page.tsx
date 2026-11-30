import type { Metadata } from 'next';
import { NativePaywall } from '@/components/native/NativePaywall';

export const metadata: Metadata = { title: 'Invoice Jot Pro', robots: { index: false } };

export default function IosUpgradePage() {
  return <NativePaywall />;
}
