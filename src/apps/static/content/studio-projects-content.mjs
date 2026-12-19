export const studioPageContent = {
  hero: {
    pill: "Errl Studio",
    title: "Studio",
    subtitle: "Interactive tools, retro toys, and live theme labs.",
  },
  toolsSection: {
    title: "Interactive Tools & Toys",
  },
  projects: [
    {
      slug: "errl-designer",
      title: "Errl Designer",
      description:
        "Customize full-body Errl or face avatars with enamel finishes, live previews, SVG/PNG export, and Portal & Forum sync.",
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
    title: "Themes & Site Labs",
  },
  resources: [
    {
      slug: "theme-studio",
      title: "Theme Studio",
      description:
        "Live preview for real Forum & Portal themes: Rainbow, Mono, Custom Neon accents, Invert, and bubble FX.",
      preview: {
        src: "/shared/assets/studio/hue-sandbox-preview.jpg",
        alt: "Theme Studio showing interactive Forum & Portal theme previews and color controls",
        width: 1200,
        height: 750,
      },
      links: [{ label: "Open Theme Studio", href: "/fx/hue-examples.html" }],
    },
    {
      slug: "element-vault",
      title: "Element Vault",
      roles: ["admin", "drip_nomad"],
      description:
        "Curated Errl loaders, badges, and Forum UI building blocks for Admins and Drip Nomads.",
      preview: {
        src: "/shared/assets/studio/element-vault-preview.jpg",
        alt: "Element Vault grid displaying Errl Head Coin, Walking Errl, and animated Errl loaders",
        width: 1200,
        height: 750,
      },
      links: [{ label: "Open Vault", href: "/assets/" }],
    },
  ],
};
