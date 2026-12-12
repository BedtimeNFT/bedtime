import type { Metadata } from "next";

import { BuilderScreen } from "@/components/builder-screen";
import { SiteFrame } from "@/components/site-frame";

export const metadata: Metadata = {
  title: "Avatar builder",
};

export default function BuilderPage() {
  return (
    <SiteFrame>
      <BuilderScreen />
    </SiteFrame>
  );
}
