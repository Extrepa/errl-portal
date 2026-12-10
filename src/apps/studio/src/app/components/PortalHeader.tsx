import { useEffect } from 'react';
import { Link } from 'react-router-dom';
// @ts-expect-error — shared scroll helper ships as .mjs
import { bindHeaderScroll } from '../../../../../shared/scripts/portal-header-scroll.mjs';
import { resolvePortalPageUrl } from '../utils/portalPaths';
import './portal-header.css';

type NavItemKey = 'about' | 'forum' | 'gallery' | 'studio';

export type PortalNavKey = NavItemKey | 'code-lab';

type PortalHeaderProps = {
  activeKey?: PortalNavKey;
};

type NavItem =
  | {
      key: NavItemKey;
      label: string;
      shortLabel: string;
      to: string;
      type: 'internal';
    }
  | {
      key: NavItemKey;
      label: string;
      shortLabel: string;
      href: string;
      type: 'external';
    };

function NavLabel({ label, shortLabel }: { label: string; shortLabel: string }) {
  return (
    <>
      <span className="errl-nav-label errl-nav-label--full">{label}</span>
      <span className="errl-nav-label errl-nav-label--short" aria-hidden="true">
        {shortLabel}
      </span>
    </>
  );
}

export default function PortalHeader({ activeKey }: PortalHeaderProps) {
  // Landing page is at root, not under /portal
  const portalHome = '/';

  const derivedKeyFromLocation = (): NavItemKey | undefined => {
    if (typeof window === 'undefined') return undefined;
    const { pathname, href } = window.location;
    const normalizedPath = pathname.toLowerCase();
    const normalizedHref = href.toLowerCase();

    if (normalizedHref.includes('/pages/gallery/')) return 'gallery';
    if (normalizedHref.includes('/pages/about/')) return 'about';
    if (
      normalizedPath === '/studio' ||
      normalizedPath === '/studio/' ||
      normalizedPath.endsWith('/studio/index.html') ||
      normalizedPath.startsWith('/studio/')
    ) {
      return 'studio';
    }
    return undefined;
  };

  const highlightKey: NavItemKey | undefined = (() => {
    if (activeKey === 'code-lab') return 'studio';
    if (activeKey) return activeKey as NavItemKey;
    return derivedKeyFromLocation();
  })();

  const navItems: NavItem[] = [
    { key: 'forum', label: 'Forum', shortLabel: 'F', href: 'https://forum.errl.wtf/', type: 'external' },
    {
      key: 'about',
      label: 'About',
      shortLabel: 'A',
      href: resolvePortalPageUrl('pages/about/index.html'),
      type: 'external',
    },
    {
      key: 'gallery',
      label: 'Gallery',
      shortLabel: 'G',
      href: resolvePortalPageUrl('pages/gallery/index.html'),
      type: 'external',
    },
    { key: 'studio', label: 'Studio', shortLabel: 'S', to: '/', type: 'internal' },
  ];
  const visibleNavItems = navItems;

  useEffect(() => bindHeaderScroll(), []);

  return (
    <header className="errl-header">
      <div className="errl-header-content">
        <a className="errl-home-btn" href={portalHome} aria-label="Back to portal">
          <span className="chevron" aria-hidden>
            ←
          </span>
          <span className="errl-home-btn__label">Portal</span>
        </a>

        <nav className="errl-nav" aria-label="Errl primary">
          {visibleNavItems.map((item) => {
            const isActive = highlightKey === item.key;
            const className = ['errl-bubble-btn', isActive ? 'active' : ''].filter(Boolean).join(' ');

            if (item.type === 'internal') {
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  className={className}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <NavLabel label={item.label} shortLabel={item.shortLabel} />
                </Link>
              );
            }

            return (
              <a
                key={item.key}
                href={item.href}
                className={className}
                aria-label={item.label}
              >
                <NavLabel label={item.label} shortLabel={item.shortLabel} />
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}


