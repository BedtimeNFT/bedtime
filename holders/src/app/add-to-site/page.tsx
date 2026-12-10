import type { Metadata } from "next";

import { AddToSite } from "@/components/add-to-site";
import { SiteFrame } from "@/components/site-frame";

export const metadata: Metadata = {
  title: "Add this to the website",
};

export default function AddToSitePage() {
  return (
    <SiteFrame>
      <AddToSite />
    </SiteFrame>
  );
}
