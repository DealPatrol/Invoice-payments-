import { LAB_PLANS } from '@/lib/config';
import { PlanButton } from './PlanButton';

export function PricingCards() {
  return (
    <div className="grid3">
      {LAB_PLANS.map((p) => (
        <div key={p.id} className={`card price${p.featured ? ' feat' : ''}`} data-plan={p.id}>
          <h3>{p.name}</h3>
          <p className="muted" style={{ fontSize: 14 }}>{p.blurb}</p>
          <div className="amt">${p.price}{p.price > 0 && <small>/mo</small>}</div>
          <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
          <PlanButton plan={p.id} label={p.cta} featured={p.featured} />
          {p.note && <p className="fine">{p.note}</p>}
        </div>
      ))}
    </div>
  );
}
