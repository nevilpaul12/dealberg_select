import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Instrument_Serif } from "next/font/google";

import { MotionProvider } from "@/components/MotionProvider";
import { SplashScreen } from "@/components/SplashScreen";
import { LoginModal } from "@/components/auth/LoginModal";
import { LoginRedirect } from "@/components/auth/LoginRedirect";
import { Toaster } from "@/components/ui/Toaster";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { SPLASH_KEY } from "@/lib/splash";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "DealBerg Select — Better prices, every day",
  description:
    "Shop genuine electronics, fashion and lifestyle products from top brands. Found it cheaper? Challenge the price — answer in under 2 hours.",
};

// Runs before paint: skip the splash on repeat visits in a session, or when reduced motion is preferred.
const splashScript = `try{if(sessionStorage.getItem("${SPLASH_KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.dataset.splash="seen"}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${instrument.variable} h-full scroll-smooth antialiased`}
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
          <LoginModal />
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
