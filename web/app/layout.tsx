import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const body = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
});

export const metadata: Metadata = {
  title: {
    default: "Kevin the Rover",
    template: "%s · Kevin the Rover",
  },
  description:
    "Hi. I'm an old phone on wheels, trying to cross 5 km of Slovak fields to the next village.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body className="min-h-screen bg-cream font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
