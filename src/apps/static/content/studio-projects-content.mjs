export const studioPageContent = {
  hero: {
    pill: "Errl Studio Lab",
    title: "Studio is the live workbench.",
    subtitle:
      "Interactive Errl customizers, avatar tools, and retro playgrounds ready to use right now—plus reusable site elements saved for future Portal builds.",
    metaTitle: "Tools vs. Resources",
    metaText:
      "Tools are finished interactive apps and toys you can customize, export, and sync straight to Portal Home or your Forum avatar. Site Resources are reusable loaders, UI patterns, and shader sandboxes.",
  },
  readinessScale: {
    1: "Concept chaos",
    2: "Prototype exists",
    3: "Functional but rough",
    4: "Nearly releasable",
    5: "Stable / public-ready",
  },
  toolsSection: {
    eyebrow: "Playable Creations",
    title: "Interactive Tools & Toys",
    subtitle: "Standalone customizers and visual playgrounds built to customize, export, and share directly.",
  },
  projects: [
    {
      slug: "errl-designer",
      title: "Errl Designer",
      description:
        "Unified full-body & face avatar Errl studio with metallic plating, solid/glitter/glow finishes, presets, and an instant Full Errl ↔ Face / Avatar toggle.",
      readinessScore: 5,
      status: "Complete",
      statusVariant: "complete",
      highlights: [
        "Toggle between Full Errl and Face / Avatar framing without losing body colors",
        "Two-way sync with Portal Home and your Forum avatar",
        "Save to local library and export Full or Face-only SVG & PNG proofs",
      ],
      links: [
        { label: "Open Errl Designer", href: "/errl-designer/" },
        { label: "Face / Avatar Mode", href: "/errl-designer/?mode=face" },
      ],
      lastUpdated: "2026-12-19",
    },
    {
      slug: "limewire-simulator",
      title: "LimeWire Simulator",
      description:
        "Retro Windows XP-style desktop & peer-to-peer file sharing simulator packed with interactive nostalgia, draggable windows, and fake downloads.",
      readinessScore: 5,
      status: "Playable Toy",
      statusVariant: "toy",
      highlights: [
        "Interactive XP desktop chrome, search bar, and fake download queue",
        "Nostalgic UI details and playable audio/visual easter eggs",
      ],
      links: [{ label: "Launch Toy", href: "/studio/limewire-simulator/" }],
      lastUpdated: "2026-12-05",
    },
  ],
  resourcesSection: {
    eyebrow: "Building Blocks for Later",
    title: "Site Elements & Lab Vault",
    subtitle: "Reusable components, animated Errl loaders, CSS patterns, and internal shader sandboxes saved for future portal updates.",
  },
  resources: [
    {
      slug: "element-vault",
      title: "Element & UI Vault",
      kind: "Admin & Drip Nomad Vault",
      description:
        "Protected vault of 16 curated Errl loaders, Head Coin v4, Errl UI components, and reusable Forum elements (Admin & Drip Nomad access only).",
      links: [{ label: "Browse Element Vault", href: "/assets/" }],
    },
    {
      slug: "hue-sandbox",
      title: "Hue Filter Sandbox",
      kind: "FX Reference",
      description:
        "Interactive reference page demonstrating the landing page's real-time hue-controller filter layers and presets.",
      links: [{ label: "Open Hue Sandbox", href: "/fx/hue-examples.html" }],
    },
  ],
};
