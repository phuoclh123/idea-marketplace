import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Providers from "@/components/Providers";
import type { ReactNode } from "react";

export const metadata = { title: "IDEA MARKETPLACE — The Global Exchange of Human Ideas", description: "Discover, protect, value and trade human ideas with confidential FHE auctions on BNB Chain.", icons: { icon: "/favicon.svg", apple: "/favicon.svg" } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en"><body>
      <Providers>
        <Nav />
        <main className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 pb-16 pt-8 sm:pt-10">{children}</main>
        <Footer />
      </Providers>
    </body></html>
  );
}
