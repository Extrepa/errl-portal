export const aboutPageContent = {
  // STAGE 1: Full-Viewport Hero ("Meet Errl")
  hero: {
    eyebrow: "Meet Errl",
    title: "So... what is Errl?",
    acronym: "Effervescent Remnant of Radical Liminality",
    subtitle:
      "A little drippy character born from an experiment with oil, water, light, and color. Around since 2015, showing up in art, music, gatherings, and friendships.",
    intro: [
      "Errl is about those moments when the right people, the right place, and the right music all line up. No grand master plan, just a lot of ideas, a little history, and plenty of room to get weird.",
    ],
    quickLinks: [
      { label: "The Origin", href: "#origin" },
      { label: "The Journey", href: "#journey" },
      { label: "Original Papers", href: "#archive" },
      { label: "Extrepa", href: "#extrepa" },
    ],
    scrollCue: "Scroll for the origin story",
    // PHOTO SLOT: Swap this with any preferred hero artwork or photo.
    visual: {
      src: "/assets/legacy/gallery/renders-3d/Errl_3DRender_FullOfStars.png",
      alt: "Errl with a glossy white face patch, mismatched black eyes, and starry cosmic body",
      caption: "Errl in orbit",
    },
  },

  // STAGE 2: The Origin + The Name
  origin: {
    id: "origin",
    eyebrow: "The Origin",
    title: "Born Between Oil and Water",
    stamp: "May 1, 2015 · Mayday Heyday · Outside Bend, Oregon",
    body: [
      "A crew of friends called the Nomads set up a renegade gathering in the woods outside Bend: a geodesic dome under a parachute, multiple stages, speakers, and a trailer-sized generator. After dark, Geoff pulled out an old school overhead projector, poured oil, water, and dye into a Petri dish, and let the colors swirl across the trees.",
      "Right in the middle of that projection, a small white shape appeared with a round head, droopy arms, wide mismatched eyes, and a little open mouth frozen in amazement. Nobody planned to invent a character that night. He just showed up, pulled together by chance and light.",
    ],
    quote: {
      text: "Errl was born out of light and chaos, and somehow he still holds us in orbit.",
      sourceLabel: "Between the Glow and the Gathering",
      sourceHref: "/about/between-the-glow/",
    },
    // PHOTO SLOT: Swap with a real Mayday Heyday dome or overhead projector photo when ready.
    visual: {
      src: "/assets/legacy/gallery/renders-3d/Errl_3DRender_RaindbowVeins.png",
      alt: "Colorful swirling Errl render inspired by oil, water, and overhead projection light",
      caption: "Oil, water, dye, and projector light",
    },
  },

  acronym: {
    id: "the-name",
    items: [
      {
        letter: "E",
        word: "Effervescent",
        meaning: "Bubbly energy, excitement, and spark.",
      },
      {
        letter: "R",
        word: "Remnant",
        meaning: "What stays when everything else fades away.",
      },
      {
        letter: "R",
        word: "Radical",
        meaning: "Community and the way people support each other.",
      },
      {
        letter: "L",
        word: "Liminality",
        meaning: "The in-between space: real and imagined, chaos and calm.",
      },
    ],
  },

  // STAGE 3: The Journey, Photo Scrapbook & The People
  journey: {
    id: "journey",
    eyebrow: "The Journey",
    title: "How he kept showing up",
    subtitle:
      "Creativity does not need a plan. Sometimes it just drips into view and sticks around.",
    milestones: [
      {
        tag: "2015",
        title: "First Projection",
        text: "Spotted in oil, water, and dye on Geoff's overhead projector at Mayday Heyday.",
      },
      {
        tag: "Stickers",
        title: "York Signs Vinyl",
        text: "Geoff printed the first vinyl stickers through York Signs for cars, laptops, and gear cases.",
      },
      {
        tag: "Handmade",
        title: "Plushies, Kandi & 3D",
        text: "Friends kept remixing him into crocheted plushies, Kandi bracelets, digital art, and 3D prints.",
      },
      {
        tag: "Keepsake",
        title: "Baby Shower Doll",
        text: "About a year later, Geoff gifted a small handmade Errl doll for Emery's baby shower.",
      },
      {
        tag: "Woods",
        title: "The Glowing Totem",
        text: "Errl grew into a glowing totem carried back out to another Nomads gathering.",
      },
      {
        tag: "Full Circle",
        title: "Errl Hunt & Errl Camp",
        text: "Ten years later at The Happening: Errl Hunt pamphlets, hidden art, and the first Errl Camp.",
      },
    ],
    // PHOTO SCRAPBOOK SLOTS: Add, reorder, or swap any entries here as you dig up real photos.
    photos: {
      heading: "Snapshots & Artifacts",
      note: "From the archive (more real gathering & artifact photos on the way).",
      items: [
        {
          src: "/assets/legacy/gallery/renders-3d/Errl_3DRender_RaindbowVeins.png",
          alt: "Swirling liquid color study of Errl",
          tag: "2015 Vibe",
          caption: "Overhead projector & liquid color",
        },
        {
          src: "/assets/legacy/gallery/renders-3d/3D Errl Based on OG.png",
          alt: "Purple 3D render of Errl based on the original silhouette",
          tag: "3D Form",
          caption: "Classic purple 3D Errl study",
        },
        {
          src: "/assets/legacy/gallery/errl-one-offs/Errl_Totem_Drippy Heads.png",
          alt: "Colorful stacked Errl totem artwork",
          tag: "Totem Energy",
          caption: "Festival totem & visual art",
        },
        {
          src: "/assets/legacy/gallery/renders-3d/Errl_3DRender_GlassPlatform.png",
          alt: "Purple 3D Errl figurine standing on a clear glass block",
          tag: "Physical Ideas",
          caption: "Pins, toys, plushies & 3D prints",
        },
      ],
    },
  },

  people: {
    id: "people",
    eyebrow: "The People",
    title: "Built by a crew, not a solo origin myth",
    body: [
      "Errl came out of a shared experience with the Nomads, a crew of friends who still circle back to the woods every summer. That history includes Geoff (the first projector, York Signs stickers, and The Clubhouse art space), Pat (Mayday Heyday), the GoonSquad from Portland, the Down 'n' Dirty crew, late nights mapping visuals at James's house and Geoff's warehouse, and everyone who has made or carried a piece of Errl since.",
    ],
    links: [
      { label: "Forum Lore & Memories", href: "https://forum.errl.wtf/lore-memories" },
      { label: "Art & Nostalgia", href: "https://forum.errl.wtf/art-nostalgia" },
      { label: "Gatherings & Events", href: "https://forum.errl.wtf/events" },
    ],
  },

  // STAGE 4: The Archive + Behind the Drips (Extrepa)
  archive: {
    id: "archive",
    eyebrow: "The Archive",
    title: "Original papers & community threads",
    cards: [
      {
        badge: "Original Paper · Oct 2025",
        title: "Between the Glow and the Gathering",
        description:
          "The full WR131 piece on Mayday Heyday, the Nomads, York Signs, the totem, The Happening, and The Clubhouse.",
        href: "/about/between-the-glow/",
        cta: "Read paper",
      },
      {
        badge: "Original Paper · Oct 2025",
        title: "Meaningful Object Revision",
        description:
          "A shorter personal piece on what Errl represents, how he evolved, and the four words in his name.",
        href: "/about/meaningful-object/",
        cta: "Read paper",
      },
      {
        badge: "Community · forum.errl.wtf",
        title: "Forum Lore & Memories",
        description:
          "Stories, memories, music shares, event threads, and ongoing projects from the crew.",
        href: "https://forum.errl.wtf/lore-memories",
        cta: "Open forum",
      },
      {
        badge: "Visual Archive",
        title: "Errl Gallery",
        description:
          "3D renders, one-offs, totems, and visual experiments collected across the site.",
        href: "/gallery/",
        cta: "Open gallery",
      },
    ],
  },

  extrepa: {
    id: "extrepa",
    eyebrow: "Behind the Drips",
    title: "I'm Extrepa",
    kicker: "Creator, curator, and person still tinkering with the orbit",
    // PHOTO SLOT: Swap this src/caption with a personal, studio, or physical artifact photo later.
    visual: {
      src: "/assets/legacy/gallery/renders-3d/3D Errl Based on OG.png",
      alt: "3D render of Errl based on the original character silhouette",
      caption: "From the studio archive",
    },
    body: [
      "Errl has been part of my life since 2015, and this site is where I collect that history, share stories, showcase art, and try out new ideas: pins, toys, totems, browser games, electronics, and weird little tools.",
      "I do not think everything needs to become a product. Sometimes it is enough to make something interesting, share it with friends, and see what happens next.",
    ],
    toolsNote: {
      title: "A quick note on tools & paid work",
      text: "I enjoy exploring creative tools and technology, including AI-assisted tools. They are part of experimenting, not Errl's identity. For anything paid or promoted publicly, human creativity, collaboration, and meaningful input stay central, with standards that feel right for the project and the people involved.",
    },
    links: [
      { label: "Portal", href: "/" },
      { label: "Studio", href: "/studio/" },
      { label: "Errl Designer", href: "/errl-designer/" },
      { label: "Forum", href: "https://forum.errl.wtf/" },
    ],
  },

  // STAGE 5: Where to Drift + Closing Line
  explore: {
    title: "Where to drift next",
    cards: [
      {
        title: "Forum",
        description: "Lore, memories, events, music, art & nostalgia, and devlogs at forum.errl.wtf.",
        href: "https://forum.errl.wtf/",
        cta: "Enter forum",
      },
      {
        title: "Gallery",
        description: "3D renders, Errl one-offs, totems, and visual experiments.",
        href: "/gallery/",
        cta: "Walk gallery",
      },
      {
        title: "Studio",
        description: "Interactive tools, toys, the Errl Designer, and lab bench builds.",
        href: "/studio/",
        cta: "Open studio",
      },
      {
        title: "Portal",
        description: "Return to the center where Errl and the orbiting bubbles live.",
        href: "/",
        cta: "Back to Errl",
      },
    ],
  },

  closingLine: "Keep it weird. Keep it drippy. Keep it Errl.",
};
