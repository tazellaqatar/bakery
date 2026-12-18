import type { Metadata } from "next";
import { Fraunces, Inter, Pacifico } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { StoreInitializer } from "@/components/store-initializer";
import { BAKERY } from "@bakery/shared";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const pacifico = Pacifico({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pacifico",
});

export const metadata: Metadata = {
  title: {
    default: `${BAKERY.name} · ${BAKERY.tagline}`,
    template: `%s · ${BAKERY.name}`,
  },
  description:
    "The Pudding Cult makes small-batch puddings in Portland, Oregon with a brand-new lineup every 10 days. Order delivery or pickup.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${pacifico.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <StoreInitializer />
        <Suspense fallback={<div className="h-24 border-b border-line/70" />}>
          <SiteHeader />
        </Suspense>
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
