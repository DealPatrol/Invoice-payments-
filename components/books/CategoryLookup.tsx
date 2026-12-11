'use client';

import { useMemo, useState } from 'react';
import { bookCategory } from '@/lib/books/categories';
import { suggestCategory } from '@/lib/books/categorize';

export function CategoryLookup() {
  const [query, setQuery] = useState('Home Depot');
  const [moneyIn, setMoneyIn] = useState(false);
  const category = useMemo(() => bookCategory(suggestCategory(query, moneyIn ? 100 : -100)), [query, moneyIn]);

  return (
    <div className="card books">
      <h2 style={{ fontSize: 28, marginTop: 0 }}>Look up a Schedule C category</h2>
      <label>
        Merchant or expense
        <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Merchant or expense" />
      </label>
      <label className="fine" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={moneyIn} onChange={(e) => setMoneyIn(e.target.checked)} />
        This was money in (a customer payment or payout)
      </label>
      <p className="answer" aria-live="polite">
        <b>{category.label}</b> · {category.scheduleC}
        <br />
        <span className="muted">{category.examples}</span>
      </p>
      <p className="fine">Matched with the same on-device rules as Books. Nothing is uploaded. Not tax advice — confirm the current IRS Schedule C.</p>
    </div>
  );
}
