import type { Metadata } from "next";
import { Archivo, Baloo_2, Inter } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PageTransition } from "@/components/page-transition";
import { StoreInitializer } from "@/components/store-initializer";
import { MenuProvider } from "@/lib/menu";
import { readMenuData } from "@/lib/menu-server";
import { BAKERY } from "@bakery/shared";

// The storefront reads its live menu from Supabase on every request.
export const instant = false;

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const baloo = Baloo_2({
  subsets: ["latin"],
  variable: "--font-baloo",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${BAKERY.name} - Puddings, cookies & cinnamon rolls, boxed in Doha, Qatar`,
    template: `%s · ${BAKERY.name}`,
  },
  description:
    "Gotta Love Dough bakes Basque-style puddings, cookies and cinnamon rolls to order in Doha, Qatar. Build a box of 4, 6 or 12 - Lotus Biscoff, Classic Basque, Oreo or Toasted Almond - and send it straight to the kitchen.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const menu = await readMenuData().catch(() => null);
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} ${inter.variable} ${baloo.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(sessionStorage.getItem('pc-intro-seen')==='1')document.documentElement.classList.add('intro-skip')}catch(e){}",
          }}
        />
        <MenuProvider menu={menu}>
          <StoreInitializer />
          <Suspense fallback={<div className="h-20 border-b border-ink/10 bg-cream lg:h-[72px]" />}>
            <SiteHeader />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Suspense fallback={<div className="h-48 bg-brown" />}>
            <SiteFooter />
          </Suspense>
          <Suspense fallback={null}>
            <PageTransition />
          </Suspense>
        </MenuProvider>
      </body>
    </html>
  );
}
