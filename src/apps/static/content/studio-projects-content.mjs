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
      slug: "svg-colorer",
      title: "SVG Color Customizer",
      description:
        "Fast full-body Errl colorizer with solid and animated gradient fills, metallic plating outlines, glow/glitter effects, and shareable #preset URLs.",
      readinessScore: 5,
      status: "Complete",
      statusVariant: "complete",
      highlights: [
        "Use on Portal Home or extract the face straight to your Forum avatar",
        "Pull your current Forum avatar face back onto any full Errl body",
        "Export PNG, SVG, JSON, or copy a shareable preset link",
      ],
      links: [{ label: "Open Color Customizer", href: "/studio/svg-colorer/" }],
      lastUpdated: "2026-12-10",
    },
    {
      slug: "pin-designer",
      title: "Pin Designer",
      description:
        "Full enamel pin studio for crafting custom Errl colorways with metallic plating, glitter/glow finishes, and a built-in Full Errl / Face Avatar view toggle.",
      readinessScore: 5,
      status: "Complete",
      statusVariant: "complete",
      highlights: [
        "Switch between Full Errl and Face / Avatar framing without losing body colors",
        "Two-way sync with Portal Home and your Forum avatar",
        "Save to local library and export Full or Face-only SVG & PNG proofs",
      ],
      links: [{ label: "Open Pin Designer", href: "/pin-designer/" }],
      lastUpdated: "2026-12-10",
    },
    {
      slug: "face-designer",
      title: "Face Designer",
      description:
        "Dedicated Errl face, eyes, and mouth studio framed specifically for crisp Forum avatars and quick expression studies.",
      readinessScore: 5,
      status: "Complete",
      statusVariant: "complete",
      highlights: [
        "Pull your face from Portal Home or your live Forum avatar in one click",
        "Apply face edits back onto your full Home Errl body or save to Forum",
        "Clean face-only SVG and PNG exports with glitter, glow, and enamel finishes",
      ],
      links: [{ label: "Open Face Designer", href: "/pin-designer-face-only/" }],
      lastUpdated: "2026-12-10",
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
      kind: "Reusable Site Elements",
      description:
        "Animated Errl loaders (Walking Errl, Face Popout, Shatter), Head Coin v4, Errl-styled buttons/cards/text, reusable Forum UI elements, and 24 drop-in CSS UI primitives with source inspect & download.",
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
