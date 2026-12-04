import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/features/lexforge/workspace";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LexForge — Regulatory Conflict Workbench" },
      {
        name: "description",
        content:
          "Evidence-backed cross-jurisdictional feature analysis, conflict matrices, and rights-preserving architecture drafts.",
      },
      { property: "og:title", content: "LexForge — Regulatory Conflict Workbench" },
      {
        property: "og:description",
        content:
          "Trace product decisions to exact statute passages and simulate regulatory amendments.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workspace,
});
