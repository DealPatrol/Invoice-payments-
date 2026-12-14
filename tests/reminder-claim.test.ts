import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  studioDocument: { findFirst: vi.fn(), updateMany: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));

import { claimReminder, releaseReminder } from '@/lib/studio-server';

const stamp = new Date('2026-12-14T00:00:00Z');

function row(remindersSent: string[]) {
  return {
    id: 'doc_1',
    userId: 'user_1',
    updatedAt: stamp,
    data: { id: 'doc_1', kind: 'invoice', number: 'INV-1', remindersSent },
  };
}

describe('studio reminder claims', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('claims a schedule day once, and a second claim does not write again', async () => {
    db.studioDocument.findFirst.mockResolvedValueOnce(row([]));
    db.studioDocument.updateMany.mockResolvedValue({ count: 1 });
    await expect(claimReminder('doc_1', 'user_1', 'overdue+7@2026-12-14')).resolves.toBe(true);
    expect(db.studioDocument.updateMany).toHaveBeenCalledTimes(1);

    db.studioDocument.findFirst.mockResolvedValueOnce(row(['overdue+7@2026-12-14']));
    await expect(claimReminder('doc_1', 'user_1', 'overdue+7@2026-12-15')).resolves.toBe(false);
    expect(db.studioDocument.updateMany).toHaveBeenCalledTimes(1);
  });

  it('releases a claim so a failed send can be retried', async () => {
    db.studioDocument.findFirst.mockResolvedValue(row(['overdue+3@2026-12-14']));
    db.studioDocument.updateMany.mockResolvedValue({ count: 1 });
    await releaseReminder('doc_1', 'user_1', 'overdue+3@2026-12-14');
    const written = db.studioDocument.updateMany.mock.calls[0][0].data.data as { remindersSent: string[] };
    expect(written.remindersSent).toEqual([]);
  });
});
