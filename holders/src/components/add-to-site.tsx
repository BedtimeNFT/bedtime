"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RECOMMENDED_HOST } from "@/lib/creation";

function snippet(origin: string) {
  const button = `<link href="https://fonts.googleapis.com/css2?family=DynaPuff:wght@600;700&display=swap" rel="stylesheet">
<a class="bedtime-avatar-button" href="${origin}">Build your avatar</a>
<style>
  .bedtime-avatar-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 52px;
    padding: 0 22px;
    border-radius: 999px;
    background: #2e307d;
    color: white;
    font-family: "DynaPuff", sans-serif;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-decoration: none;
  }
</style>`;

  const react = `<a href="${origin}" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 52, padding: "0 22px", borderRadius: 999, background: "#2e307d", color: "white", fontWeight: 700, textDecoration: "none" }}>
  Build your avatar
</a>`;

  const iframe = `<iframe
  src="${origin}/embed"
  title="Build your Bedtime avatar"
  style="width: 100%; min-height: 920px; border: 3px solid #2e307d; border-radius: 16px; background: #bfeafd;"
  allow="clipboard-write"
></iframe>`;

  return { button, react, iframe };
}

function CopyBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">{label}</h3>
        <Button
          variant="outline"
          className="border-2 border-primary bg-white"
          onClick={() => {
            void navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-[10px] bg-[#062247] p-3 text-left text-xs leading-5 text-white">
        {code}
      </pre>
    </div>
  );
}

export function AddToSite() {
  const recommended = `https://${RECOMMENDED_HOST}`;
  const blocks = snippet(recommended);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="text-center">
        <h1 className="story-title text-3xl font-bold sm:text-4xl">Add this to the website</h1>
        <p className="mt-3 text-base leading-7 text-[#0c6e93]">
          The storybook site stays where it is. This studio lives at{" "}
          <strong>{RECOMMENDED_HOST}</strong>. Paste a button on bedtimecreations.com that opens it.
          On a phone, the button works better than a window inside the page.
        </p>
      </div>

      <Card className="border-[3px] border-primary bg-white ring-0">
        <CardHeader>
          <CardTitle>Button for the website</CardTitle>
          <CardDescription>
            Paste this where you want “Build your avatar” to appear. It matches the navy bedtime button.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CopyBlock label="Website button" code={blocks.button} />
        </CardContent>
      </Card>

      <Card className="border-[3px] border-primary bg-white ring-0">
        <CardHeader>
          <CardTitle>If someone is editing the React site</CardTitle>
          <CardDescription>
            bedtimecreations.com is a React site. A developer can drop this link into the top menu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CopyBlock label="React link" code={blocks.react} />
        </CardContent>
      </Card>

      <Card className="border-[3px] border-primary bg-white ring-0">
        <CardHeader>
          <CardTitle>Show it inside a page</CardTitle>
          <CardDescription>
            This puts the studio in a frame. Phone wallets often cannot pop up inside a frame, so
            keep the button above for phones. The frame page on the studio is /embed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CopyBlock label="Frame" code={blocks.iframe} />
        </CardContent>
      </Card>
    </div>
  );
}
