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
  const sectionMarkup = (content.sections || [])
    .map((section) => {
      const body = (section.body || [])
        .map((line) => `<p>${escapeHtml(line)}</p>`)
        .join("");
      const tools = renderList(section.tools || [], "about-tools-list");
      return `
        <section id="${escapeHtml(section.id)}" class="drip-section fade-in">
          <h2 class="section-title">${escapeHtml(section.title)}</h2>
          <h3 class="subtitle">${escapeHtml(section.kicker || "")}</h3>
          ${body}
          ${tools}
        </section>
      `;
    })
    .join('<div class="drip-divider" data-effect="goo-fade"></div>');

  const extrepa = content.extrepa || {};
  const extrepaLinks = (extrepa.links || [])
    .map(
      (link) =>
        `<a class="about-inline-link" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`
    )
    .join("");

  const extrepaObsessions = renderList(extrepa.obsessions || [], "extrepa-obsessions");
  const intro = (content.hero?.intro || []).map((line) => `<p>${escapeHtml(line)}</p>`).join("");

  const exploreCards = (content.explore?.cards || [])
    .map(
      (card) => `
        <a class="explore-card" href="${escapeHtml(card.href)}">
          <h4>${escapeHtml(card.title)}</h4>
          <p>${escapeHtml(card.description)}</p>
          <span>${escapeHtml(card.cta || "Explore")}</span>
        </a>
      `
    )
    .join("");

  root.innerHTML = `
    <section class="about-hero drip-section fade-in">
      <p class="about-eyebrow">${escapeHtml(content.hero?.eyebrow || "")}</p>
      <h1 class="about-hero-title">${escapeHtml(content.hero?.title || "")}</h1>
      <p class="about-hero-subtitle">${escapeHtml(content.hero?.subtitle || "")}</p>
      ${intro}
    </section>
    <div class="drip-divider" data-effect="light-fade"></div>
    ${sectionMarkup}
    <div class="drip-divider" data-effect="light-fade"></div>
    <section class="drip-section fade-in extrepa-section">
      <div class="extrepa-panel-left">
        <div class="extrepa-avatar-placeholder">
          <img src="/shared/assets/portal/L4_Central/errl-body-with-limbs.svg" alt="${escapeHtml(extrepa.imageAlt || "Errl artwork")}" loading="lazy" />
        </div>
        <p class="section-title">${escapeHtml(extrepa.title || "About Extrepa")}</p>
        <p class="extrepa-kicker">${escapeHtml(extrepa.kicker || "")}</p>
        <p class="extrepa-status">${escapeHtml(extrepa.currentlyBuilding || "")}</p>
        <div class="extrepa-links">${extrepaLinks}</div>
      </div>
      <div class="extrepa-panel-right">
        <p>${escapeHtml(extrepa.bio || "")}</p>
        ${extrepaObsessions}
      </div>
    </section>
    <div class="drip-divider" data-effect="goo-fade"></div>
    <section class="drip-section fade-in">
      <h2 class="section-title">${escapeHtml(content.explore?.title || "")}</h2>
      <h3 class="subtitle">${escapeHtml(content.explore?.subtitle || "")}</h3>
      <div class="explore-grid">${exploreCards}</div>
    </section>
  `;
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

  const toolsSection = content.toolsSection || {
    title: "Interactive Tools & Toys",
  };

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
    <section class="studio-section" aria-labelledby="studio-tools-heading">
      <div class="studio-section__header">
        ${toolsSection.eyebrow ? `<span class="studio-section__eyebrow">${escapeHtml(toolsSection.eyebrow)}</span>` : ""}
        <h2 class="studio-section__title" id="studio-tools-heading">${escapeHtml(toolsSection.title)}</h2>
        ${toolsSection.subtitle ? `<p class="studio-section__subtitle">${escapeHtml(toolsSection.subtitle)}</p>` : ""}
      </div>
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
