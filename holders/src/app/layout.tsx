import type { Metadata } from "next";
import { DynaPuff } from "next/font/google";

import { Providers } from "@/components/providers";
import "./globals.css";
import "@rainbow-me/rainbowkit/styles.css";

const dynapuff = DynaPuff({
  variable: "--font-dynapuff",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Create your avatar · Bedtime Creations",
    template: "%s · Bedtime Creations",
  },
  description:
    "Holders of a Bedtime Creation can choose their NFT, prove they hold it, and open the avatar builder.",
  referrer: "no-referrer",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dynapuff.variable} h-full antialiased`}>
      <body className="min-h-full font-sans text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
