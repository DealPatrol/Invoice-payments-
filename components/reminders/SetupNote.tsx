'use client';

import { useEffect, useState } from 'react';

const INACTIVE = 'Automatic reminders are inactive until RESEND_API_KEY and RESEND_FROM_EMAIL are set.';

/** Tells the signed-in user whether reminder email can actually send. */
export function ReminderSetupNote() {
  const [active, setActive] = useState(false);
  const [note, setNote] = useState(INACTIVE);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/reminders/status')
      .then(async (response) => (response.ok ? response.json() : null))
      .then((data: { active?: boolean; note?: string } | null) => {
        if (cancelled || !data) return;
        setActive(Boolean(data.active));
        if (data.note) setNote(data.note);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <p role="status" className={`rounded-lg px-3 py-2 text-sm ${active ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--warning-soft)] text-[var(--warning)]'}`}>
      {note}
    </p>
  );
}
