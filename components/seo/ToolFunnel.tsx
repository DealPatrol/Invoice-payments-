import Link from 'next/link';
import { FREE_TOOLS } from '@/lib/seo/site';
import { AppCta } from './AppCta';

/** Other free tools, so search visitors can move between them (and so crawlers can find them). */
export function MoreFreeTools({ current }: { current: string }) {
  const tools = FREE_TOOLS.filter((t) => t.path !== current);
  return (
    <section id="tools">
      <div className="eyebrow">Free, no account</div>
      <h2>{current === '/' ? 'Free tools for the paperwork' : 'More free tools'}</h2>
      <ul className="tiles">
        {tools.map((t) => (
          <li key={t.path}>
            <Link href={t.path}>
              {t.name}
              <small>{t.blurb}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Bottom of every free tool page: a signup call to action, then links to the other tools. */
export function ToolFunnel({ current, heading }: { current: string; heading?: string }) {
  return (
    <>
      <AppCta heading={heading} hideGenerator={current === '/free-invoice-generator'} />
      <MoreFreeTools current={current} />
    </>
  );
}
