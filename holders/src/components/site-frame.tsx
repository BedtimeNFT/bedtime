import type { ReactNode } from "react";
import Link from "next/link";

import { WalletButton } from "@/components/wallet-button";
import {
  DISCORD_URL,
  OPENSEA_COLLECTION,
  STORY_SITE,
  X_URL,
} from "@/lib/creation";

const links = [
  { href: STORY_SITE, label: "Home", external: true },
  { href: "/", label: "Avatar", external: false },
  { href: OPENSEA_COLLECTION, label: "OpenSea", external: true },
  { href: DISCORD_URL, label: "Discord", external: true },
  { href: X_URL, label: "X", external: true },
];

export function SiteFrame({
  children,
  embed = false,
}: {
  children: ReactNode;
  embed?: boolean;
}) {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden>
        <span className="cloud left-[4%] top-[12%] h-14 w-40" />
        <span className="cloud right-[6%] top-[6%] h-16 w-48" />
        <span className="cloud top-[42%] left-[8%] hidden h-12 w-36 sm:block" />
        <span className="cloud right-[10%] bottom-[18%] h-14 w-44" />
        <span className="cloud bottom-[8%] left-[18%] h-10 w-32 opacity-80" />
      </div>

      <header className="sticky top-0 z-30 bg-[#bfeafd]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <Link href={embed ? "/embed" : "/"} className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo.png"
              alt=""
              className="h-12 w-12 shrink-0 object-contain sm:h-14 sm:w-14"
            />
            <span className="text-lg font-bold leading-tight tracking-wide text-primary sm:text-xl">
              Bedtime Creations
            </span>
          </Link>
          {embed ? null : (
            <nav className="order-last flex w-full flex-wrap gap-2 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1">
              {links.map((link) =>
                link.external ? (
                  <a
                    key={link.label}
                    href={link.href}
                    className="nav-pill shrink-0 text-sm"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link key={link.label} href={link.href} className="nav-pill shrink-0 text-sm" aria-current="page">
                    {link.label}
                  </Link>
                ),
              )}
            </nav>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {embed ? (
              <Link
                href="/"
                target="_top"
                className="hidden text-sm font-semibold text-primary underline-offset-4 hover:underline sm:inline"
              >
                Open full page
              </Link>
            ) : null}
            <WalletButton />
          </div>
        </div>
        {embed ? (
          <p className="px-4 pb-2 text-center text-sm text-[#0c6e93] sm:hidden">
            On a phone,{" "}
            <Link href="/" target="_top" className="font-semibold text-primary underline">
              open the full page
            </Link>{" "}
            so your wallet can pop up.
          </p>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28">{children}</main>

      {embed ? null : (
        <footer className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 pb-10 text-center text-sm text-[#0c6e93]">
          <p>A studio for Bedtime Creations in the Lucid Realm.</p>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
            <Link href="/add-to-site" className="font-semibold text-primary underline-offset-4 hover:underline">
              Add this to the website
            </Link>
            <a className="underline-offset-4 hover:underline" href={STORY_SITE}>
              bedtimecreations.com
            </a>
            <a className="underline-offset-4 hover:underline" href={OPENSEA_COLLECTION} target="_blank" rel="noreferrer">
              OpenSea
            </a>
          </div>
        </footer>
      )}
    </div>
  );
}
