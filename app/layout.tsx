import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter, Fraunces } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { PwaSupport } from "@/components/PwaSupport";
import { themeScript } from "@/components/ThemeToggle";
import { NativeBridge } from "@/components/native/NativeBridge";
import { NATIVE_FLAG_SCRIPT } from "@/lib/native/platform";
import { SITE_URL } from "@/lib/seo/site";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", variable: "--font-serif" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Invoice Jot",
  description: "Invoices and estimates for contractors and service pros. Make the invoice on site, add your own payment link, and let clients pay with one tap.",
  applicationName: "Invoice Jot",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Invoice Jot",
    statusBarStyle: "default",
  },
  icons: {
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Invoice Jot",
    description: "Make the invoice on site. Your client taps Pay. Free to start, no card.",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Invoice Jot" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Invoice Jot",
    description: "Make the invoice on site. Your client taps Pay. Free to start, no card.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f3efe6" }, { media: "(prefers-color-scheme: dark)", color: "#14110e" }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${fraunces.variable} bg-[var(--background)] text-[var(--foreground)]`}>
      <head>
        {/* Next.js emits mobile-web-app-capable; iOS still honors the Apple-prefixed tag. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: NATIVE_FLAG_SCRIPT }} />
      </head>
      <body>
        {/* Query-string hooks bail the whole page out of server rendering if they share a Suspense boundary with the page. */}
        <Suspense fallback={null}>
          <PwaSupport />
        </Suspense>
        <NativeBridge />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
