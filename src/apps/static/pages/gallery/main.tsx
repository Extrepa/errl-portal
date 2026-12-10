import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import GalleryCollectionHeader from '../../../gallery/GalleryCollectionHeader';
import GalleryAmbient from '../../../gallery/GalleryAmbient';
import GalleryCirclesView from '../../../gallery/GalleryCirclesView';
import GalleryDensitySlider, { tileSizePx } from '../../../gallery/GalleryDensitySlider';
import GalleryGridView from '../../../gallery/GalleryGridView';
import GalleryLightbox from '../../../gallery/GalleryLightbox';
import GalleryOrbitView from '../../../gallery/GalleryOrbitView';
import GalleryViewDial, { type GalleryViewMode } from '../../../gallery/GalleryViewDial';
import {
  fetchGalleryManifest,
  type GalleryAlbum,
  type GalleryItem,
} from '../../../gallery/useGalleryManifest';
import '../../../gallery/gallery.css';

const VIEW_KEY = 'errl_gallery_view';
const DENSITY_CIRCLES_KEY = 'errl_gallery_density_circles';
const DENSITY_GRID_KEY = 'errl_gallery_density_grid';
const DEFAULT_CIRCLES_DENSITY = 58;
const DEFAULT_GRID_DENSITY = 42;

function readStoredView(): GalleryViewMode {
  try {
    const v = sessionStorage.getItem(VIEW_KEY);
    if (v === 'scroll') return 'grid';
    if (v === 'circles' || v === 'orbit' || v === 'grid') return v;
  } catch (_) {}
  return 'grid';
}

function readStoredDensity(mode: GalleryViewMode): number {
  const key = mode === 'grid' ? DENSITY_GRID_KEY : DENSITY_CIRCLES_KEY;
  const fallback = mode === 'grid' ? DEFAULT_GRID_DENSITY : DEFAULT_CIRCLES_DENSITY;
  try {
    const legacy = sessionStorage.getItem('errl_gallery_density');
    const v = Number(sessionStorage.getItem(key) ?? legacy);
    if (Number.isFinite(v) && v >= 0 && v <= 100) return v;
  } catch (_) {}
  return fallback;
}

function pickInitialSelection(
  albums: GalleryAlbum[],
  fallbackId: string,
): { albumId: string; item: GalleryItem | null } {
  if (albums.length === 0) return { albumId: fallbackId, item: null };
  try {
    const params = new URLSearchParams(window.location.search);
    const requestedAlbum = params.get('album');
    const requestedItem = params.get('item');
    if (requestedAlbum) {
      const foundAlbum = albums.find((a) => a.id === requestedAlbum);
      if (foundAlbum) {
        const foundItem = requestedItem
          ? foundAlbum.items.find((it) => it.title === requestedItem || it.src.endsWith(requestedItem)) ?? null
          : null;
        return { albumId: foundAlbum.id, item: foundItem };
      }
    }
    if (requestedItem) {
      for (const a of albums) {
        const foundItem = a.items.find((it) => it.title === requestedItem || it.src.endsWith(requestedItem));
        if (foundItem) return { albumId: a.id, item: foundItem };
      }
    }
  } catch (_) {}
  return { albumId: albums[Math.floor(Math.random() * albums.length)].id, item: null };
}

function buildItemShareUrl(albumId: string, item: GalleryItem): string {
  try {
    const u = new URL(window.location.href);
    u.searchParams.set('album', albumId);
    u.searchParams.set('item', item.title);
    return u.toString();
  } catch (_) {
    return window.location.href;
  }
}

function GalleryApp() {
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [activeAlbumId, setActiveAlbumId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<GalleryViewMode>(readStoredView);
  const [circlesDensity, setCirclesDensity] = useState(() => readStoredDensity('circles'));
  const [gridDensity, setGridDensity] = useState(() => readStoredDensity('grid'));
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  useEffect(() => {
    fetchGalleryManifest()
      .then(({ defaultAlbumId, albums: loaded }) => {
        setAlbums(loaded);
        const initial = pickInitialSelection(loaded, defaultAlbumId);
        setActiveAlbumId(initial.albumId);
        if (initial.item) setLightboxItem(initial.item);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load gallery');
        setLoading(false);
      });
  }, []);

  const totalCount = useMemo(
    () => albums.reduce((sum, album) => sum + album.items.length, 0),
    [albums],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const items = useMemo(() => {
    if (!normalizedQuery) {
      const album = albums.find((a) => a.id === activeAlbumId);
      return album?.items ?? [];
    }
    const matches: GalleryItem[] = [];
    for (const album of albums) {
      const albumHit = album.title.toLowerCase().includes(normalizedQuery) || album.id.toLowerCase().includes(normalizedQuery);
      for (const item of album.items) {
        if (albumHit || item.title.toLowerCase().includes(normalizedQuery)) {
          matches.push(item);
        }
      }
    }
    return matches;
  }, [albums, activeAlbumId, normalizedQuery]);

  const lightboxAlbumId = useMemo(() => {
    if (!lightboxItem) return activeAlbumId;
    const owner = albums.find((a) => a.items.some((it) => it.src === lightboxItem.src));
    return owner?.id ?? activeAlbumId;
  }, [albums, activeAlbumId, lightboxItem]);

  useEffect(() => {
    if (!activeAlbumId) return;
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('album', lightboxAlbumId || activeAlbumId);
      if (lightboxItem) {
        u.searchParams.set('item', lightboxItem.title);
      } else {
        u.searchParams.delete('item');
      }
      window.history.replaceState(null, '', u.toString());
    } catch (_) {}
  }, [activeAlbumId, lightboxAlbumId, lightboxItem]);

  const density = viewMode === 'grid' ? gridDensity : circlesDensity;
  const orbSizePx = useMemo(() => tileSizePx('circles', circlesDensity), [circlesDensity]);
  const gridCellPx = useMemo(() => tileSizePx('grid', gridDensity), [gridDensity]);

  const handleViewChange = useCallback((mode: GalleryViewMode) => {
    setViewMode(mode);
    try {
      sessionStorage.setItem(VIEW_KEY, mode);
    } catch (_) {}
  }, []);

  const handleDensityChange = useCallback(
    (value: number) => {
      if (viewMode === 'grid') {
        setGridDensity(value);
        try {
          sessionStorage.setItem(DENSITY_GRID_KEY, String(value));
        } catch (_) {}
      } else {
        setCirclesDensity(value);
        try {
          sessionStorage.setItem(DENSITY_CIRCLES_KEY, String(value));
        } catch (_) {}
      }
    },
    [viewMode],
  );

  const handleAlbumChange = useCallback((albumId: string) => {
    setSearchQuery('');
    setActiveAlbumId(albumId);
  }, []);

  const handleSelect = useCallback((item: GalleryItem) => {
    setLightboxItem(item);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('errl-gallery-orbit-active', viewMode === 'orbit');
    document.body.classList.toggle('errl-gallery-circles-active', viewMode === 'circles');
    document.body.classList.toggle('errl-gallery-grid-active', viewMode === 'grid');
    if (viewMode === 'orbit') window.scrollTo(0, 0);
    return () => {
      document.body.classList.remove('errl-gallery-orbit-active');
      document.body.classList.remove('errl-gallery-circles-active');
      document.body.classList.remove('errl-gallery-grid-active');
    };
  }, [viewMode]);

  if (loading) {
    return <div className="gallery-loading" role="status">Loading gallery…</div>;
  }

  if (error) {
    return (
      <div className="gallery-loading gallery-loading--error" role="alert">
        {error}
      </div>
    );
  }

  return (
    <div className="gallery-shell" data-gallery-view={viewMode} data-gallery-ready="true">
      <GalleryAmbient />
      <div className="gallery-chrome">
        <GalleryCollectionHeader albums={albums} activeId={activeAlbumId} onChange={handleAlbumChange} />
        <div className="gallery-toolbar">
          <div className="gallery-search">
            <input
              type="search"
              className="gallery-search__input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search all ${totalCount} works…`}
              aria-label="Search gallery artworks and collections"
            />
            {normalizedQuery ? (
              <span className="gallery-search__count" aria-live="polite">
                {items.length} {items.length === 1 ? 'match' : 'matches'}
              </span>
            ) : null}
          </div>
          {viewMode !== 'orbit' ? (
            <GalleryDensitySlider mode={viewMode} value={density} onChange={handleDensityChange} />
          ) : null}
        </div>
      </div>

      {items.length === 0 && normalizedQuery ? (
        <div className="gallery-empty" role="status">
          <p>No artworks match “{searchQuery.trim()}”.</p>
          <button type="button" className="gallery-empty__reset" onClick={() => setSearchQuery('')}>
            Clear search
          </button>
        </div>
      ) : null}

      {items.length > 0 && viewMode === 'orbit' ? <GalleryOrbitView items={items} onSelect={handleSelect} /> : null}
      {items.length > 0 && viewMode === 'circles' ? (
        <GalleryCirclesView items={items} orbSizePx={orbSizePx} onSelect={handleSelect} />
      ) : null}
      {items.length > 0 && viewMode === 'grid' ? (
        <GalleryGridView items={items} cellMinPx={gridCellPx} onSelect={handleSelect} />
      ) : null}

      <footer className="gallery-dock">
        {viewMode === 'orbit' ? (
          <p className="gallery-dock__hint">Drag or scroll to speed up · Click a photo to open</p>
        ) : (
          <span className="gallery-dock__hint gallery-dock__hint--spacer" aria-hidden="true" />
        )}
        <GalleryViewDial mode={viewMode} onChange={handleViewChange} compact />
      </footer>

      <GalleryLightbox
        item={lightboxItem}
        shareUrl={lightboxItem ? buildItemShareUrl(lightboxAlbumId, lightboxItem) : undefined}
        onClose={() => setLightboxItem(null)}
      />
    </div>
  );
}

const mount = document.getElementById('gallery-root');
if (mount) {
  createRoot(mount).render(<GalleryApp />);
}
