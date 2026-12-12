import type { Metadata } from "next";

import { Gate } from "@/components/gate";
import { SiteFrame } from "@/components/site-frame";

export const metadata: Metadata = {
  title: "Build your avatar",
};

export default function EmbedPage() {
  return (
    <SiteFrame embed>
      <Gate embed />
    </SiteFrame>
  );
}
