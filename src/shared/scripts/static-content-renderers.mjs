function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderList(items, className) {
  if (!Array.isArray(items) || items.length === 0) return "";
  return `<ul class="${className}">${items
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("")}</ul>`;
}

export function mountAboutPage(root, content) {
  if (!root || !content) return;

  const renderParagraphs = (lines) =>
    (Array.isArray(lines) ? lines : [])
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join("");

  const renderLinks = (links, className = "about-inline-link") =>
    (Array.isArray(links) ? links : [])
      .map((link) => {
        const isExternal = /^https?:\/\//i.test(link.href || "");
        const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a class="${className}" href="${escapeHtml(link.href)}"${targetAttr}>${escapeHtml(link.label)}</a>`;
      })
      .join("");

  // Stage 1: Full-viewport Hero
  const hero = content.hero || {};
  const heroVisual = hero.visual || {};
  const heroMarkup = `
    <section class="about-hero drip-section fade-in is-visible" id="meet-errl">
      <div class="about-hero-grid">
        <div class="about-hero-copy">
          <p class="about-eyebrow">${escapeHtml(hero.eyebrow || "")}</p>
          <h1 class="about-hero-title">${escapeHtml(hero.title || "")}</h1>
          ${hero.acronym ? `<p class="about-acronym-pill">${escapeHtml(hero.acronym)}</p>` : ""}
          <p class="about-hero-subtitle">${escapeHtml(hero.subtitle || "")}</p>
          ${renderParagraphs(hero.intro)}
          ${
            hero.quickLinks?.length
              ? `<nav class="about-quick-nav" aria-label="About sections">${renderLinks(hero.quickLinks, "about-jump-pill")}</nav>`
              : ""
          }
        </div>
        <figure class="about-hero-visual errl-neon-card">
          <div class="about-hero-frame">
            <img
              src="${escapeHtml(heroVisual.src || "/assets/legacy/gallery/renders-3d/Errl_3DRender_FullOfStars.png")}"
              alt="${escapeHtml(heroVisual.alt || "Errl artwork")}"
              fetchpriority="high"
            />
          </div>
          ${heroVisual.caption ? `<figcaption>${escapeHtml(heroVisual.caption)}</figcaption>` : ""}
        </figure>
      </div>
      ${
        hero.scrollCue
          ? `<a class="about-scroll-cue" href="#origin"><span>${escapeHtml(hero.scrollCue)}</span><span class="about-scroll-arrow" aria-hidden="true">↓</span></a>`
          : ""
      }
    </section>
  `;

  // Stage 2: Origin + Compact E-R-R-L Acronym Strip
  const origin = content.origin || {};
  const originVisual = origin.visual || {};
  const originQuote = origin.quote || null;
  const acronym = content.acronym || {};
  const acronymCards = (acronym.items || [])
    .map(
      (item) => `
        <article class="acronym-card">
          <div class="acronym-head">
            <span class="acronym-letter" aria-hidden="true">${escapeHtml(item.letter)}</span>
            <h3 class="acronym-word">${escapeHtml(item.word)}</h3>
          </div>
          <p class="acronym-meaning">${escapeHtml(item.meaning)}</p>
        </article>
      `
    )
    .join("");

  const originMarkup = `
    <section id="${escapeHtml(origin.id || "origin")}" class="drip-section fade-in">
      <div class="about-origin-grid">
        <div class="about-origin-story">
          <p class="about-eyebrow">${escapeHtml(origin.eyebrow || "The Origin")}</p>
          <h2 class="subtitle about-section-heading">${escapeHtml(origin.title || "")}</h2>
          ${origin.stamp ? `<p class="about-origin-stamp">${escapeHtml(origin.stamp)}</p>` : ""}
          ${renderParagraphs(origin.body)}
          ${
            originQuote?.text
              ? `<blockquote class="about-pullquote">
                  <p>“${escapeHtml(originQuote.text)}”</p>
                  ${
                    originQuote.sourceHref
                      ? `<cite><a href="${escapeHtml(originQuote.sourceHref)}">${escapeHtml(originQuote.sourceLabel || "Read the original paper")} →</a></cite>`
                      : originQuote.sourceLabel
                        ? `<cite>${escapeHtml(originQuote.sourceLabel)}</cite>`
                        : ""
                  }
                </blockquote>`
              : ""
          }
        </div>
        <figure class="about-photo-slot errl-neon-card">
          <div class="about-photo-frame">
            <img
              src="${escapeHtml(originVisual.src || "")}"
              alt="${escapeHtml(originVisual.alt || "Origin artwork")}"
              loading="lazy"
            />
          </div>
          ${originVisual.caption ? `<figcaption>${escapeHtml(originVisual.caption)}</figcaption>` : ""}
        </figure>
      </div>
      ${
        acronymCards
          ? `<div id="${escapeHtml(acronym.id || "the-name")}" class="acronym-grid" aria-label="What ERRL stands for">${acronymCards}</div>`
          : ""
      }
    </section>
  `;

  // Stage 3: Journey, Photo Scrapbook & The People
  const journey = content.journey || {};
  const milestoneCards = (journey.milestones || [])
    .map(
      (m) => `
        <article class="milestone-card">
          <span class="milestone-tag">${escapeHtml(m.tag || "")}</span>
          <h3>${escapeHtml(m.title || "")}</h3>
          <p>${escapeHtml(m.text || "")}</p>
        </article>
      `
    )
    .join("");

  const photos = journey.photos || {};
  const photoCards = (photos.items || [])
    .map(
      (item) => `
        <figure class="scrapbook-card">
          <div class="scrapbook-frame">
            <img src="${escapeHtml(item.src || "")}" alt="${escapeHtml(item.alt || "")}" loading="lazy" />
          </div>
          <figcaption>
            ${item.tag ? `<span class="scrapbook-tag">${escapeHtml(item.tag)}</span>` : ""}
            <span class="scrapbook-caption">${escapeHtml(item.caption || "")}</span>
          </figcaption>
        </figure>
      `
    )
    .join("");

  const people = content.people || {};
  const journeyPeopleMarkup = `
    <section id="${escapeHtml(journey.id || "journey")}" class="drip-section fade-in">
      <div class="section-header-row">
        <div>
          <p class="about-eyebrow">${escapeHtml(journey.eyebrow || "The Journey")}</p>
          <h2 class="subtitle about-section-heading">${escapeHtml(journey.title || "")}</h2>
        </div>
        ${journey.subtitle ? `<p class="about-section-lead">${escapeHtml(journey.subtitle)}</p>` : ""}
      </div>
      <div class="milestone-grid">${milestoneCards}</div>

      ${
        photoCards
          ? `<div class="scrapbook-block">
              <div class="scrapbook-header">
                <h3>${escapeHtml(photos.heading || "Snapshots & Artifacts")}</h3>
                ${photos.note ? `<p>${escapeHtml(photos.note)}</p>` : ""}
              </div>
              <div class="scrapbook-grid">${photoCards}</div>
            </div>`
          : ""
      }

      <div id="${escapeHtml(people.id || "people")}" class="people-callout errl-neon-card">
        <p class="about-eyebrow">${escapeHtml(people.eyebrow || "The People")}</p>
        <h3 class="people-title">${escapeHtml(people.title || "")}</h3>
        ${renderParagraphs(people.body)}
        ${people.links?.length ? `<div class="extrepa-links">${renderLinks(people.links)}</div>` : ""}
      </div>
    </section>
  `;

  // Stage 4: The Archive + Behind the Drips (Extrepa)
  const archive = content.archive || {};
  const archiveCards = (archive.cards || [])
    .map((card) => {
      const isExternal = /^https?:\/\//i.test(card.href || "");
      const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `
        <a class="archive-card errl-neon-card" href="${escapeHtml(card.href)}"${targetAttr}>
          ${card.badge ? `<span class="archive-card-badge">${escapeHtml(card.badge)}</span>` : ""}
          <h3>${escapeHtml(card.title || "")}</h3>
          <p>${escapeHtml(card.description || "")}</p>
          <span class="archive-card-cta">${escapeHtml(card.cta || "Open")} →</span>
        </a>
      `;
    })
    .join("");
  const archiveMarkup = `
    <section id="${escapeHtml(archive.id || "archive")}" class="drip-section fade-in">
      <p class="about-eyebrow">${escapeHtml(archive.eyebrow || "The Archive")}</p>
      <h2 class="subtitle about-section-heading">${escapeHtml(archive.title || "")}</h2>
      <div class="archive-grid">${archiveCards}</div>
    </section>
  `;

  const extrepa = content.extrepa || {};
  const extrepaVisual = extrepa.visual || {};
  const toolsNote = extrepa.toolsNote || null;
  const extrepaMarkup = `
    <section id="${escapeHtml(extrepa.id || "extrepa")}" class="drip-section fade-in">
      <p class="about-eyebrow">${escapeHtml(extrepa.eyebrow || "Behind the Drips")}</p>
      <div class="extrepa-section">
        <div class="extrepa-panel-left">
          <figure class="extrepa-avatar-placeholder">
            <img
              src="${escapeHtml(extrepaVisual.src || "/assets/legacy/gallery/renders-3d/3D Errl Based on OG.png")}"
              alt="${escapeHtml(extrepaVisual.alt || "Errl artwork")}"
              loading="lazy"
            />
          </figure>
          ${extrepaVisual.caption ? `<p class="extrepa-visual-caption">${escapeHtml(extrepaVisual.caption)}</p>` : ""}
          <h2 class="extrepa-heading">${escapeHtml(extrepa.title || "Extrepa")}</h2>
          <p class="extrepa-kicker">${escapeHtml(extrepa.kicker || "")}</p>
          <div class="extrepa-links">${renderLinks(extrepa.links)}</div>
        </div>
        <div class="extrepa-panel-right">
          ${renderParagraphs(extrepa.body)}
          ${
            toolsNote?.text
              ? `<aside class="tools-footnote">
                  <h3>${escapeHtml(toolsNote.title || "A note on tools")}</h3>
                  <p>${escapeHtml(toolsNote.text)}</p>
                </aside>`
              : ""
          }
        </div>
      </div>
    </section>
  `;

  // Stage 5: Where to Drift + Closing Line
  const exploreCards = (content.explore?.cards || [])
    .map((card) => {
      const isExternal = /^https?:\/\//i.test(card.href || "");
      const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `
        <a class="explore-card" href="${escapeHtml(card.href)}"${targetAttr}>
          <h4>${escapeHtml(card.title)}</h4>
          <p>${escapeHtml(card.description)}</p>
          <span>${escapeHtml(card.cta || "Explore")} →</span>
        </a>
      `;
    })
    .join("");
  const exploreMarkup = `
    <section class="drip-section fade-in" id="explore">
      <h2 class="section-title">${escapeHtml(content.explore?.title || "")}</h2>
      <div class="explore-grid">${exploreCards}</div>
      ${
        content.closingLine
          ? `<p class="about-closing-line">${escapeHtml(content.closingLine)}</p>`
          : ""
      }
    </section>
  `;

  root.innerHTML = [
    heroMarkup,
    originMarkup,
    journeyPeopleMarkup,
    archiveMarkup,
    extrepaMarkup,
    exploreMarkup,
  ].join('<div class="drip-divider" data-effect="goo-fade"></div>');
}

export function mountStudioPage(root, content, options = {}) {
  if (!root || !content) return;
  const userRole = String(options?.userRole || "").toLowerCase();
  const isAllowedByRole = (item) => {
    if (!Array.isArray(item?.roles) || item.roles.length === 0) return true;
    return Boolean(userRole && item.roles.includes(userRole));
  };

  const renderPreview = (item, primaryHref, eager = false) => {
    if (!item.preview?.src) return "";
    const loadingAttr = eager ? 'fetchpriority="high"' : 'loading="lazy"';
    const widthAttr = item.preview.width ? ` width="${escapeHtml(item.preview.width)}"` : "";
    const heightAttr = item.preview.height ? ` height="${escapeHtml(item.preview.height)}"` : "";
    const img = `<img class="studio-card__preview-img" src="${escapeHtml(item.preview.src)}" alt="${escapeHtml(item.preview.alt || `${item.title} preview`)}" decoding="async" ${loadingAttr}${widthAttr}${heightAttr} />`;
    if (primaryHref) {
      return `<a class="studio-card__preview" href="${escapeHtml(primaryHref)}" tabindex="-1" aria-hidden="true">${img}</a>`;
    }
    return `<div class="studio-card__preview">${img}</div>`;
  };

  const renderActions = (links, isResource = false) => {
    if (!Array.isArray(links) || links.length === 0) return "";
    const primaryClass = isResource ? "studio-card__cta studio-card__cta--resource" : "studio-card__cta";
    return `<div class="studio-card__actions">${links
      .map((link, idx) => {
        const cls = idx === 0 ? primaryClass : "studio-card__cta studio-card__cta--secondary";
        return `<a class="${cls}" href="${escapeHtml(link.href)}">${escapeHtml(link.label || "Open")}</a>`;
      })
      .join("")}</div>`;
  };

  const projects = (content.projects || [])
    .filter(isAllowedByRole)
    .map((project, idx) => {
      const showReadiness =
        project.showReadiness === true ||
        (typeof project.readinessScore === "number" && project.readinessScore < 5);
      const readinessLabel = content.readinessScale?.[project.readinessScore] || "Unknown";
      const highlights = (project.highlights || [])
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("");
      const tags = (project.tags || []).map((tag) => `<li>${escapeHtml(tag)}</li>`).join("");
      const badgeVariant = project.statusVariant
        ? ` studio-card__badge--${escapeHtml(project.statusVariant)}`
        : "";
      const primaryHref = project.links?.[0]?.href || "";
      return `
        <article class="studio-card">
          ${renderPreview(project, primaryHref, idx < 2)}
          <div class="studio-card__body">
            <div class="studio-card__header">
              <h3 class="studio-card__title">${escapeHtml(project.title)}</h3>
            </div>
            <p class="studio-card__description">${escapeHtml(project.description)}</p>
            ${
              highlights
                ? `<div class="studio-card__meta studio-card__highlights">
                    <p class="studio-card__meta-title">Highlights</p>
                    <ul>${highlights}</ul>
                  </div>`
                : ""
            }
            ${
              showReadiness
                ? `<div class="studio-readiness">
                    <span class="studio-readiness__label">Readiness ${escapeHtml(project.readinessScore)}/5</span>
                    <div class="studio-readiness__meter" aria-hidden="true">
                      <span style="width:${Math.max(0, Math.min(100, project.readinessScore * 20))}%"></span>
                    </div>
                    <p class="studio-readiness__text">${escapeHtml(readinessLabel)}</p>
                  </div>`
                : ""
            }
            ${tags ? `<ul class="studio-chip-list">${tags}</ul>` : ""}
            <div class="studio-card__footer">
              ${renderActions(project.links, false)}
              ${
                project.lastUpdated
                  ? `<p class="studio-card__updated">Updated ${escapeHtml(project.lastUpdated)}</p>`
                  : ""
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  const resources = (content.resources || [])
    .filter(isAllowedByRole)
    .map((resource) => {
      const tags = (resource.tags || []).map((tag) => `<li>${escapeHtml(tag)}</li>`).join("");
      const primaryHref = resource.links?.[0]?.href || "";
      return `
        <article class="studio-card studio-card--resource">
          ${renderPreview(resource, primaryHref, false)}
          <div class="studio-card__body">
            <div class="studio-card__header">
              <h3 class="studio-card__title">${escapeHtml(resource.title)}</h3>
            </div>
            <p class="studio-card__description">${escapeHtml(resource.description)}</p>
            ${tags ? `<ul class="studio-chip-list">${tags}</ul>` : ""}
            <div class="studio-card__footer">
              ${renderActions(resource.links, true)}
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  const toolsSection = content.toolsSection || {};
  const hasToolsHeader = Boolean(toolsSection.eyebrow || toolsSection.title || toolsSection.subtitle);

  const resourcesSection = content.resourcesSection || {
    title: "Site Elements & Labs",
  };

  const hasHeroMeta = Boolean(content.hero?.metaTitle || content.hero?.metaText);

  root.innerHTML = `
    <header class="studio-header" id="studio">
      ${content.hero?.pill ? `<span class="studio-header__pill">${escapeHtml(content.hero.pill)}</span>` : ""}
      <div class="studio-header__body">
        <div class="studio-header__copy">
          <h1 class="studio-header__title">${escapeHtml(content.hero?.title || "")}</h1>
          ${content.hero?.subtitle ? `<p class="studio-header__subtitle">${escapeHtml(content.hero.subtitle)}</p>` : ""}
        </div>
        ${
          hasHeroMeta
            ? `<aside class="studio-header__meta">
                ${content.hero?.metaTitle ? `<p class="studio-header__meta-title">${escapeHtml(content.hero.metaTitle)}</p>` : ""}
                ${content.hero?.metaText ? `<p>${escapeHtml(content.hero.metaText)}</p>` : ""}
              </aside>`
            : ""
        }
      </div>
    </header>
    <section class="studio-section"${hasToolsHeader ? ' aria-labelledby="studio-tools-heading"' : ' aria-label="Studio tools"'}>
      ${
        hasToolsHeader
          ? `<div class="studio-section__header">
              ${toolsSection.eyebrow ? `<span class="studio-section__eyebrow">${escapeHtml(toolsSection.eyebrow)}</span>` : ""}
              ${toolsSection.title ? `<h2 class="studio-section__title" id="studio-tools-heading">${escapeHtml(toolsSection.title)}</h2>` : ""}
              ${toolsSection.subtitle ? `<p class="studio-section__subtitle">${escapeHtml(toolsSection.subtitle)}</p>` : ""}
            </div>`
          : ""
      }
      <div class="studio-card-grid">${projects}</div>
    </section>
    ${
      resources
        ? `
    <section class="studio-section studio-section--resources" aria-labelledby="studio-resources-heading">
      <div class="studio-section__header">
        ${resourcesSection.eyebrow ? `<span class="studio-section__eyebrow studio-section__eyebrow--resource">${escapeHtml(resourcesSection.eyebrow)}</span>` : ""}
        <h2 class="studio-section__title" id="studio-resources-heading">${escapeHtml(resourcesSection.title)}</h2>
        ${resourcesSection.subtitle ? `<p class="studio-section__subtitle">${escapeHtml(resourcesSection.subtitle)}</p>` : ""}
      </div>
      <div class="studio-card-grid studio-card-grid--resources">${resources}</div>
    </section>
    `
        : ""
    }
  `;
}

export function setupFadeInSections(scope = document) {
  const sections = scope.querySelectorAll(".drip-section.fade-in");
  if (typeof window.IntersectionObserver === "function") {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
      },
      { root: null, rootMargin: "0px 0px -20% 0px", threshold: 0.15 }
    );
    sections.forEach((section) => revealObserver.observe(section));
  } else {
    sections.forEach((section) => section.classList.add("is-visible"));
  }
}
