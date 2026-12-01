"use client";

import { ContentImage, useSiteContent } from "@/components/SiteEditor";
import { contentValue } from "@/lib/site-content";

export default function BotanicalAccent({ placement }: { placement: "portrait" | "invitation" | "services" | "journal" | "about" | "intro-left" | "intro-right" }) {
  const content = useSiteContent();
  if (contentValue(content, "botanical", "visibility") === "hidden") return null;

  return (
    <span className={`botanical-accent botanical-accent--${placement}`} data-cms-section="botanical" aria-hidden="true">
      <ContentImage section="botanical" alt="" width={768} height={1152} loading="lazy" decoding="async" />
    </span>
  );
}
