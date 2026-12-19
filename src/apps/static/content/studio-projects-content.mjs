export const studioPageContent = {
  hero: {
    pill: "Errl Studio",
    title: "Studio",
    subtitle: "Interactive tools, retro toys, and reusable site elements.",
  },
  toolsSection: {
    title: "Interactive Tools & Toys",
  },
  projects: [
    {
      slug: "errl-designer",
      title: "Errl Designer",
      status: "Tool",
      statusVariant: "complete",
      description:
        "Customize full-body Errl or face avatars with enamel finishes, SVG/PNG export, and Portal & Forum sync.",
      preview: {
        src: "/shared/assets/studio/errl-designer-preview.jpg",
        alt: "Errl Designer workspace showing plating, glitter finish controls, and a purple Errl canvas",
        width: 1200,
        height: 750,
      },
      links: [
        { label: "Open Designer", href: "/errl-designer/" },
        { label: "Face Mode", href: "/errl-designer/?mode=face" },
      ],
    },
    {
      slug: "limewire-simulator",
      title: "LimeWire Simulator",
      status: "Toy",
      statusVariant: "toy",
      description:
        "Retro Windows XP desktop with draggable apps, classic LimeWire PRO, and early-2000s nostalgia.",
      preview: {
        src: "/shared/assets/studio/limewire-simulator-preview.jpg",
        alt: "LimeWire Simulator showing a Windows XP desktop and LimeWire PRO library window",
        width: 1200,
        height: 750,
      },
      links: [{ label: "Launch", href: "/studio/limewire-simulator/" }],
    },
  ],
  resourcesSection: {
    title: "Site Elements & Labs",
  },
  resources: [
    {
      slug: "element-vault",
      title: "Element Vault",
      kind: "Admin / Nomad",
      description:
        "Curated Errl loaders, badges, and Forum UI building blocks.",
      preview: {
        src: "/shared/assets/studio/element-vault-preview.jpg",
        alt: "Element Vault grid displaying Errl Head Coin, Walking Errl, and animated Errl loaders",
        width: 1200,
        height: 750,
      },
      links: [{ label: "Open Vault", href: "/assets/" }],
    },
    {
      slug: "hue-sandbox",
      title: "Hue Filter Sandbox",
      kind: "FX Lab",
      description:
        "Live playground for testing hue rotation, saturation, and color presets.",
      preview: {
        src: "/shared/assets/studio/hue-sandbox-preview.jpg",
        alt: "Hue Filter Sandbox showing interactive hue sliders, color swatch, and theme presets",
        width: 1200,
        height: 750,
      },
      links: [{ label: "Open Sandbox", href: "/fx/hue-examples.html" }],
    },
  ],
};
