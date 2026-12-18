import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Providers from "@/components/Providers";
import type { ReactNode } from "react";

export const metadata = { metadataBase: new URL("https://idea-marketplace-zama.vercel.app"), title: "IDEA MARKETPLACE — The Global Exchange of Human Ideas", description: "Discover, protect, value and trade human ideas with confidential FHE auctions on BNB Chain.", icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }], shortcut: "/favicon.svg", apple: "/logo.svg" }, openGraph: { title: "IDEA MARKETPLACE — Sealed Ideas · FHE Auctions", description: "Discover, protect, value and trade human ideas with confidential FHE auctions on BNB Chain.", type: "website", images: [{ url: "/og.svg", width: 1200, height: 630, alt: "IDEA MARKETPLACE idea tree" }] }, twitter: { card: "summary_large_image", title: "IDEA MARKETPLACE — Sealed Ideas · FHE Auctions", description: "Confidential FHE auctions for human ideas.", images: ["/og.svg"] } };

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
