import type { Metadata } from "next";
import { Suspense } from "react";
import { Anek_Latin, Instrument_Serif } from "next/font/google";

import { MotionProvider } from "@/components/MotionProvider";
import { SplashScreen } from "@/components/SplashScreen";
import { LoginModal } from "@/components/auth/LoginModal";
import { SessionRefresh } from "@/components/auth/SessionRefresh";
import { LoginRedirect } from "@/components/auth/LoginRedirect";
import { Toaster } from "@/components/ui/Toaster";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { MobileTabs } from "@/components/layout/MobileTabs";
import { Navbar } from "@/components/layout/Navbar";
import { SPLASH_KEY } from "@/lib/splash";
import "./globals.css";

// One family (by Ek Type, Mumbai) with a width axis: wide headings, normal text, narrow prices.
const anek = Anek_Latin({
  variable: "--font-anek",
  subsets: ["latin"],
  axes: ["wdth"],
});

// Only for the hero's "Or challenge it."
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "DealBerg Select: employee prices on genuine products",
  description:
    "Shop genuine electronics, fashion and lifestyle products from top brands. Found it cheaper? Challenge the price — answer in under 2 hours.",
};

// Runs before paint: skip the splash on repeat visits in a session, or when reduced motion is preferred.
const splashScript = `try{if(sessionStorage.getItem("${SPLASH_KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.dataset.splash="seen"}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${anek.variable} ${instrument.variable} h-full scroll-smooth antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-white text-ink">
        <MotionProvider>
          <SplashScreen />
          <AnnouncementBar />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <MobileTabs />
          <LoginModal />
          <SessionRefresh />
          <Toaster />
          {/* useSearchParams needs a Suspense boundary so the rest of the page can still prerender. */}
          <Suspense fallback={null}>
            <LoginRedirect />
          </Suspense>
        </MotionProvider>
      </body>
    </html>
  );
}
