import type { Metadata, Viewport } from "next";
import { Onest, Source_Serif_4 } from "next/font/google";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SessionProvider } from "@/components/session";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { supportPhone } from "@/lib/site";
import "./globals.css";

// Sarlavhalar — serif (Source Serif 4), matn — grotesk (Onest). Ikkalasi ham oʻzbekcha ʻ va ʼ ni qamraydi.
const serif = Source_Serif_4({ variable: "--font-serif", subsets: ["latin", "latin-ext"], weight: ["400", "600"] });
const onest = Onest({ variable: "--font-onest", subsets: ["latin", "latin-ext"] });

const description = "Bola yoshiga mos kiyim, poyabzal, oʻyinchoq va kitoblar. Payme, Click yoki yetkazganda naqd toʻlov.";

// Havola ulashilganda (Telegram, Instagram, Facebook) rasm va manzil toʻliq URL boʻlishi shart.
// SITE_URL — build paytida beriladi (Dockerfile ARG, docker-compose.prod.yml: https://${DOMAIN});
// berilmasa (lokal) Next localhost'ni ishlatadi.
export const metadata: Metadata = {
  ...(process.env.SITE_URL ? { metadataBase: new URL(process.env.SITE_URL) } : {}),
  title: { default: "INBOLA — bolalar uchun oʻyinchoq va buyumlar", template: "%s · INBOLA" },
  description,
  applicationName: "INBOLA",
  openGraph: { type: "website", siteName: "INBOLA", locale: "uz_UZ", title: "INBOLA — bolalar uchun oʻyinchoq va buyumlar", description },
};

// Mobil brauzer paneli brend rangida.
export const viewport: Viewport = { themeColor: "#ffc93c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uz" className={`${serif.variable} ${onest.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SessionProvider>
          <ConfirmProvider>
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:font-semibold focus:text-white">Asosiy qismga oʻtish</a>
            <SiteHeader />
            <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-5 sm:px-6 sm:pb-20 sm:pt-6">{children}</main>
            <SiteFooter phone={supportPhone} />
            <MobileTabBar />
          </ConfirmProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
