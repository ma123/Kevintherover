import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Inter, Space_Grotesk } from "next/font/google";
import { homeDescription, homeTitle, resolveSiteUrl, siteName } from "@/lib/site";
import "./globals.css";

const body = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
});

export const viewport: Viewport = {
  themeColor: "#2e5e3e",
};

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: {
    default: homeTitle,
    template: `%s · ${siteName}`,
  },
  description: homeDescription,
  applicationName: siteName,
  openGraph: {
    type: "website",
    siteName,
    title: homeTitle,
    description: homeDescription,
    locale: "en",
  },
  twitter: {
    card: "summary_large_image",
    title: homeTitle,
    description: homeDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`} data-scroll-behavior="smooth">
      <body className="min-h-screen bg-cream font-sans text-ink antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
