import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { CategoryLookup } from '@/components/books/CategoryLookup';
import { BOOK_CATEGORIES } from '@/lib/books/categories';
import { SITE_URL, faqJsonLd, freeToolJsonLd, socialMeta } from '@/lib/seo/site';
import { ToolFunnel } from '@/components/seo/ToolFunnel';

export const metadata: Metadata = {
  title: 'Schedule C Expense Categories | Invoice Jot',
  description: 'Free Schedule C category lookup for sole proprietors. Type a merchant or expense and see the matching line, from advertising and supplies to meals and utilities.',
  alternates: { canonical: `${SITE_URL}/schedule-c-categories` },
  ...socialMeta('Schedule C Expense Categories | Invoice Jot', 'Free Schedule C category lookup for sole proprietors. Type a merchant or expense and see the matching line, from advertising and supplies to meals and utilities.', '/schedule-c-categories'),
};

const FAQS = [
  { q: 'Which Schedule C lines does this cover?', a: 'Advertising, car and truck, contract labor, insurance, legal and professional, office expense, rent, repairs, supplies, taxes and licenses, travel, meals, utilities, software and subscriptions, bank fees, plus income, transfers, and personal or uncategorized.' },
  { q: 'Does the lookup upload what I type?', a: 'No. The match runs in your browser with a fixed list of merchant keywords.' },
  { q: 'Where do I categorize a whole statement?', a: 'Upload the CSV on the Books page. You can approve each row and export a category summary.' },
];

export default function ScheduleCCategoriesPage() {
  return (
    <SiteShell>
      <JsonLd data={freeToolJsonLd({ name: 'Schedule C Expense Category Lookup', path: '/schedule-c-categories', description: 'Type a merchant or an expense and see the Schedule C line a sole proprietor would usually use. Runs in your browser.' })} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Free tool · Schedule C</div>
        <h1>Schedule C expense category lookup</h1>
        <p className="lead">Type a merchant or an expense. Invoice Jot shows the Schedule C line a sole proprietor would usually use. For a full statement, <Link href="/books">upload a CSV in Books</Link>. To estimate a quarterly payment from net income, use the <Link href="/quarterly-estimated-tax-calculator">quarterly estimated tax calculator</Link>.</p>
        <section style={{ borderTop: 0, paddingTop: 12 }}>
          <CategoryLookup />
        </section>
        <section>
          <h2>Categories</h2>
          <div className="books-table-wrap">
            <table className="sheet">
              <thead>
                <tr><th>Category</th><th>Schedule C</th><th>Examples</th></tr>
              </thead>
              <tbody>
                {BOOK_CATEGORIES.map((category) => (
                  <tr key={category.id}>
                    <td style={{ whiteSpace: 'normal' }}>{category.label}</td>
                    <td>{category.scheduleC}</td>
                    <td style={{ whiteSpace: 'normal' }}>{category.examples}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine">Line numbers follow the common Schedule C for sole proprietors. They are not tax advice, and they are not a filing. Meals are often only partly deductible; this lookup only names the line.</p>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
          <p><Link href="/quickbooks-alternative-for-self-employed">QuickBooks alternative for the self-employed</Link></p>
        </section>
        <ToolFunnel current="/schedule-c-categories" heading="Self-employed? Send the invoice and get paid by tap." />
      </main>
    </SiteShell>
  );
}
