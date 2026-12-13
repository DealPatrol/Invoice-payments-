// Quote Pricing Engine: from DealPatrol/quote-pricing-engine (Angus The Tech Bro reel https://www.facebook.com/reel/2321003512030375).
// The tool is a dependency-free static app in public/tools/pricing-engine/, embedded here so it inherits this site's routing.
export const metadata = { title: "Quote Pricing Engine" };

export default function Page() {
  return (
    <main style={{ minHeight: "100vh", background: "#0f1115" }}>
      <iframe src="/tools/pricing-engine/index.html" title="Quote Pricing Engine" style={{ width: "100%", height: "100vh", border: 0 }} />
    </main>
  );
}
