// Errl Designer FX & Accessories helper (AvatarCustomizer-compatible)
(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const GRADIENTS = [
    {
      id: 'rainbow',
      name: 'Rainbow',
      preview: 'linear-gradient(90deg, #ff0040, #ffa600, #ffee00, #00f11d, #00a2ff, #6f4dff, #ff00b1)',
      stops: [
        { offset: '0%', color: '#ff0040', anim: '#ff0040;#ffa600;#ffee00;#00f11d;#00a2ff;#6f4dff;#ff00b1;#ff0040', dur: '3s' },
        { offset: '100%', color: '#ff00b1', anim: '#ff00b1;#ff0040;#ffa600;#ffee00;#00f11d;#00a2ff;#6f4dff;#ff00b1', dur: '3s' },
      ],
    },
    {
      id: 'fire',
      name: 'Fire',
      preview: 'linear-gradient(180deg, #ff4d00, #ff9e00, #ff0000)',
      stops: [
        { offset: '0%', color: '#ff4d00', anim: '#ff4d00;#ff9e00;#ff4d00', dur: '2s' },
        { offset: '100%', color: '#ff0000', anim: '#ff0000;#ff4d00;#ff0000', dur: '2s' },
      ],
    },
    {
      id: 'ocean',
      name: 'Ocean',
      preview: 'linear-gradient(135deg, #00d4ff, #0055ff, #00ff95)',
      stops: [
        { offset: '0%', color: '#00d4ff', anim: '#00d4ff;#0055ff;#00d4ff', dur: '4s' },
        { offset: '100%', color: '#00ff95', anim: '#00ff95;#00d4ff;#00ff95', dur: '4s' },
      ],
    },
    {
      id: 'toxic',
      name: 'Toxic',
      preview: 'linear-gradient(90deg, #c3ff00, #34d399, #00ff00)',
      stops: [
        { offset: '0%', color: '#c3ff00', anim: '#c3ff00;#34d399;#c3ff00', dur: '1.5s' },
        { offset: '100%', color: '#00ff00', anim: '#00ff00;#c3ff00;#00ff00', dur: '1.5s' },
      ],
    },
    {
      id: 'chrome',
      name: 'Chrome',
      preview: 'linear-gradient(90deg, #f5f5f5, #ffffff, #d1d1d1, #bfbfbf)',
      stops: [
        { offset: '0%', color: '#f5f5f5', anim: '#f5f5f5;#d4d4d4;#f5f5f5', dur: '3s' },
        { offset: '45%', color: '#ffffff', anim: '#ffffff;#e3e3e3;#ffffff', dur: '2s' },
        { offset: '65%', color: '#c8c8c8', anim: '#c8c8c8;#b1b1b1;#c8c8c8', dur: '3.2s' },
        { offset: '100%', color: '#b0b0b0', anim: '#b0b0b0;#d0d0d0;#b0b0b0', dur: '3.6s' },
      ],
    },
  ];

  const GRADIENT_DIRECTIONS = [
    { id: 'lr', label: '→', x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
    { id: 'tb', label: '↓', x1: '0%', y1: '0%', x2: '0%', y2: '100%' },
    { id: 'diag1', label: '↘', x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
    { id: 'diag2', label: '↗', x1: '0%', y1: '100%', x2: '100%', y2: '0%' },
  ];

  const ACCESSORIES = [
    { id: 'none', label: 'None' },
    { id: 'halo', label: 'Halo' },
    { id: 'crown', label: 'Crown' },
    { id: 'shades', label: 'Shades' },
    { id: 'headphones', label: 'Cans' },
    { id: 'sparkles', label: 'Sparkles' },
  ];

  const ACCESSORY_MARKUP = {
    halo: '<g id="errl-accessory-halo" pointer-events="none"><ellipse cx="561" cy="175" rx="220" ry="38" fill="none" stroke="#34e1ff" stroke-width="18" opacity="0.92"/><ellipse cx="561" cy="175" rx="220" ry="38" fill="none" stroke="#ffe66d" stroke-width="8" opacity="0.95"/></g>',
    crown: '<g id="errl-accessory-crown" pointer-events="none"><path d="M360 230 L405 110 L490 185 L561 88 L632 185 L717 110 L762 230 Z" fill="#ffd43b" stroke="#fff7cc" stroke-width="12" stroke-linejoin="round"/><circle cx="405" cy="108" r="14" fill="#34e1ff"/><circle cx="561" cy="86" r="16" fill="#ff34f5"/><circle cx="717" cy="108" r="14" fill="#34e1ff"/></g>',
    shades: '<g id="errl-accessory-shades" pointer-events="none"><rect x="192" y="425" width="295" height="175" rx="44" fill="#070d1c" fill-opacity="0.9" stroke="#34e1ff" stroke-width="14"/><rect x="635" y="425" width="295" height="175" rx="44" fill="#070d1c" fill-opacity="0.9" stroke="#ff34f5" stroke-width="14"/><path d="M487 495 Q561 460 635 495" fill="none" stroke="#e5eef7" stroke-width="16" stroke-linecap="round"/><line x1="230" y1="470" x2="310" y2="470" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.55"/><line x1="673" y1="470" x2="753" y2="470" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.55"/></g>',
    headphones: '<g id="errl-accessory-headphones" pointer-events="none"><path d="M125 600 C125 145 998 145 998 600" fill="none" stroke="#34e1ff" stroke-width="28" stroke-linecap="round"/><rect x="64" y="540" width="96" height="250" rx="42" fill="#0c1730" stroke="#ff34f5" stroke-width="14"/><rect x="962" y="540" width="96" height="250" rx="42" fill="#0c1730" stroke="#ff34f5" stroke-width="14"/></g>',
    sparkles: '<g id="errl-accessory-sparkles" pointer-events="none"><path d="M175 260 L195 315 L250 335 L195 355 L175 410 L155 355 L100 335 L155 315 Z" fill="#34e1ff"/><path d="M945 270 L962 315 L1008 332 L962 349 L945 395 L928 349 L882 332 L928 315 Z" fill="#ff34f5"/><path d="M890 940 L904 978 L942 992 L904 1006 L890 1044 L876 1006 L838 992 L876 978 Z" fill="#ffe66d"/><circle cx="215" cy="965" r="16" fill="#00ff95"/></g>',
  };

  function el(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => node.setAttribute(k, String(attrs[k])));
    }
    return node;
  }

  function ensureDefs(svgEl) {
    let defs = svgEl.querySelector('defs');
    if (!defs) {
      defs = el('defs');
      svgEl.insertBefore(defs, svgEl.firstChild);
    }
    return defs;
  }

  function ensureGradientDefs(svgEl) {
    if (!svgEl) return;
    const defs = ensureDefs(svgEl);
    if (defs.querySelector('[data-fx-grad="1"]')) return;
    GRADIENTS.forEach((grad) => {
      GRADIENT_DIRECTIONS.forEach((dir) => {
        const id = `${grad.id}-${dir.id}`;
        if (defs.querySelector(`#${id}`)) return;
        const lg = el('linearGradient', {
          id,
          x1: dir.x1,
          y1: dir.y1,
          x2: dir.x2,
          y2: dir.y2,
          'data-fx-grad': '1',
        });
        grad.stops.forEach((s) => {
          const st = el('stop', { offset: s.offset, 'stop-color': s.color });
          const an = el('animate', {
            attributeName: 'stop-color',
            values: s.anim,
            dur: s.dur,
            repeatCount: 'indefinite',
          });
          st.appendChild(an);
          lg.appendChild(st);
        });
        defs.appendChild(lg);
      });
    });

    if (!defs.querySelector('#glitter-fx')) {
      const gf = el('filter', {
        id: 'glitter-fx',
        x: '-10%',
        y: '-10%',
        width: '120%',
        height: '120%',
        'data-fx-grad': '1',
      });
      gf.appendChild(el('feTurbulence', {
        type: 'fractalNoise',
        baseFrequency: '0.72',
        numOctaves: '1',
        seed: '2',
        result: 'noise',
      }));
      gf.appendChild(el('feColorMatrix', {
        in: 'noise',
        type: 'matrix',
        values: '0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.65 0',
        result: 'sparkle',
      }));
      gf.appendChild(el('feComposite', {
        in: 'sparkle',
        in2: 'SourceAlpha',
        operator: 'in',
      }));
      gf.appendChild(el('feBlend', {
        in: 'SourceGraphic',
        mode: 'screen',
      }));
      defs.appendChild(gf);
    }
  }

  function sanitizeIdPart(raw) {
    return String(raw || 'part').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function buildGlowFilter(id, intensity) {
    const stdDev = Math.min(18, Math.max(2, Number.isFinite(Number(intensity)) ? Number(intensity) : 14));
    const f = el('filter', {
      id,
      x: '-25%',
      y: '-25%',
      width: '150%',
      height: '150%',
      'data-fx-dynamic': '1',
    });
    f.appendChild(el('feGaussianBlur', { stdDeviation: String(stdDev), result: 'blur' }));
    f.appendChild(el('feComposite', { in: 'blur', in2: 'SourceAlpha', operator: 'out', result: 'glow' }));
    const merge = el('feMerge');
    merge.appendChild(el('feMergeNode', { in: 'glow' }));
    merge.appendChild(el('feMergeNode', { in: 'SourceGraphic' }));
    f.appendChild(merge);
    return f;
  }

  function buildStaticFilter(id, roughnessVal) {
    const roughness = Math.min(80, Math.max(10, Number.isFinite(Number(roughnessVal)) ? Number(roughnessVal) : 45));
    const baseFrequency = (0.03 + (roughness / 100) * 0.25).toFixed(4);
    const seed = 4 + Math.floor(roughness / 5);
    const f = el('filter', {
      id,
      x: '-15%',
      y: '-15%',
      width: '130%',
      height: '130%',
      'data-fx-dynamic': '1',
    });
    f.appendChild(el('feTurbulence', {
      type: 'fractalNoise',
      baseFrequency,
      numOctaves: '2',
      seed: String(seed),
      result: 'noise',
    }));
    f.appendChild(el('feColorMatrix', {
      in: 'noise',
      type: 'matrix',
      values: '0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.6 0',
      result: 'staticTint',
    }));
    f.appendChild(el('feComposite', {
      in: 'staticTint',
      in2: 'SourceAlpha',
      operator: 'in',
      result: 'staticMask',
    }));
    f.appendChild(el('feBlend', {
      in: 'SourceGraphic',
      in2: 'staticMask',
      mode: 'screen',
    }));
    return f;
  }

  function buildChromeFilter(id, reflectivenessVal) {
    const reflectiveness = Math.min(100, Math.max(10, Number.isFinite(Number(reflectivenessVal)) ? Number(reflectivenessVal) : 55));
    const floodOpacity = (0.1 + (reflectiveness / 100) * 0.45).toFixed(3);
    const blur = (2 + (reflectiveness / 100) * 3).toFixed(2);
    const offset = Math.max(4, 16 - (reflectiveness / 100) * 8).toFixed(2);
    const f = el('filter', {
      id,
      x: '-40%',
      y: '-40%',
      width: '180%',
      height: '180%',
      'data-fx-dynamic': '1',
    });
    f.appendChild(el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: blur, result: 'blur' }));
    f.appendChild(el('feOffset', { in: 'blur', dx: offset, dy: String(-Number(offset) / 2), result: 'highlight' }));
    f.appendChild(el('feFlood', { 'flood-color': '#ffffff', 'flood-opacity': floodOpacity, result: 'shine' }));
    f.appendChild(el('feComposite', { in: 'shine', in2: 'highlight', operator: 'in', result: 'shineMask' }));
    f.appendChild(el('feBlend', { in: 'SourceGraphic', in2: 'shineMask', mode: 'screen' }));
    return f;
  }

  function buildImagePattern(id, imageUrl) {
    const pat = el('pattern', {
      id,
      patternUnits: 'objectBoundingBox',
      patternContentUnits: 'objectBoundingBox',
      width: '1',
      height: '1',
      'data-fx-dynamic': '1',
    });
    const img = el('image', {
      href: imageUrl,
      x: '0',
      y: '0',
      width: '1',
      height: '1',
      preserveAspectRatio: 'xMidYMid slice',
    });
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', imageUrl);
    pat.appendChild(img);
    return pat;
  }

  function syncDynamicDefs(svgEl, partsList) {
    if (!svgEl) return;
    ensureGradientDefs(svgEl);
    const defs = ensureDefs(svgEl);
    defs.querySelectorAll('[data-fx-dynamic="1"]').forEach((n) => n.remove());

    (Array.isArray(partsList) ? partsList : []).forEach((part) => {
      if (!part || !part.key) return;
      const safeKey = sanitizeIdPart(part.key);
      const fillFinish = part.finish || 'solid';
      const strokeFinish = part.strokeFinish || 'solid';

      if (fillFinish === 'glow' || strokeFinish === 'glow') {
        defs.appendChild(buildGlowFilter(`glow-fx-${safeKey}`, part.glowIntensity));
      }
      if (fillFinish === 'static' || strokeFinish === 'static') {
        defs.appendChild(buildStaticFilter(`static-fx-${safeKey}`, part.staticRoughness));
      }
      const needsChrome =
        (fillFinish === 'gradient' && part.gradientId === 'chrome') ||
        (strokeFinish === 'gradient' && part.strokeGradientId === 'chrome');
      if (needsChrome) {
        defs.appendChild(buildChromeFilter(`chrome-reflect-${safeKey}`, part.chromeReflectiveness));
      }
      if (fillFinish === 'image' && part.imageUrl) {
        defs.appendChild(buildImagePattern(`img-fill-${safeKey}`, part.imageUrl));
      }
    });
  }

  function resolveFilterUrl(partKey, finish, gradientId, customFallback) {
    const safeKey = sanitizeIdPart(partKey);
    if (finish === 'glow') return `url(#glow-fx-${safeKey})`;
    if (finish === 'glitter') return customFallback || 'url(#glitter-fx)';
    if (finish === 'static') return `url(#static-fx-${safeKey})`;
    if (finish === 'gradient' && gradientId === 'chrome') return `url(#chrome-reflect-${safeKey})`;
    return '';
  }

  function resolveGradientUrl(gradientId, direction) {
    const validGrad = GRADIENTS.some((g) => g.id === gradientId) ? gradientId : 'rainbow';
    const validDir = GRADIENT_DIRECTIONS.some((d) => d.id === direction) ? direction : 'lr';
    return `url(#${validGrad}-${validDir})`;
  }

  function renderAccessoryLayer(svgEl, accessoryId) {
    if (!svgEl) return;
    let layer = svgEl.querySelector('#errl-accessories-layer');
    if (!layer) {
      const stageRoot = svgEl.querySelector('#errl-stage-root') || svgEl;
      layer = el('g', { id: 'errl-accessories-layer', 'pointer-events': 'none' });
      stageRoot.appendChild(layer);
    }
    layer.innerHTML = '';
    if (!accessoryId || accessoryId === 'none' || !ACCESSORY_MARKUP[accessoryId]) return;
    try {
      const doc = new DOMParser().parseFromString(
        `<svg xmlns="${SVG_NS}">${ACCESSORY_MARKUP[accessoryId]}</svg>`,
        'image/svg+xml'
      );
      const node = doc && doc.documentElement && doc.documentElement.firstElementChild;
      if (node) {
        layer.appendChild(document.importNode(node, true));
      }
    } catch (_) {}
  }

  function estimateDataUrlBytes(dataUrl) {
    const idx = String(dataUrl || '').indexOf(',');
    if (idx < 0) return 0;
    return Math.ceil((dataUrl.length - idx - 1) * 0.75);
  }

  function processImageFillFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('No file selected.'));
        return;
      }
      const isImage = (file.type && file.type.startsWith('image/')) || /\.webp$/i.test(file.name || '');
      if (!isImage) {
        reject(new Error('Please upload a valid image file (PNG, JPG, WebP, or GIF).'));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error('Image too large (max 5 MB).'));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));

      if (file.type === 'image/gif') {
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const bytes = estimateDataUrlBytes(dataUrl);
          const warning = bytes > 150 * 1024
            ? `Animated GIF is ~${Math.round(bytes / 1024)} KB — it may exceed the 256 KB Cloud Errl save limit.`
            : '';
          resolve({ dataUrl, bytes, warning });
        };
        reader.readAsDataURL(file);
        return;
      }

      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 512;
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round((img.width || 1) * scale));
            const h = Math.max(1, Math.round((img.height || 1) * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({ dataUrl: rawUrl, bytes: estimateDataUrlBytes(rawUrl), warning: '' });
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            let outUrl = canvas.toDataURL('image/webp', 0.82);
            if (!outUrl.startsWith('data:image/webp')) {
              outUrl = canvas.toDataURL('image/jpeg', 0.82);
            }
            if (estimateDataUrlBytes(outUrl) > 120 * 1024) {
              outUrl = canvas.toDataURL('image/jpeg', 0.65);
            }
            const bytes = estimateDataUrlBytes(outUrl);
            const warning = bytes > 160 * 1024
              ? `Compressed image is ~${Math.round(bytes / 1024)} KB — Cloud Errl limit is 256 KB total.`
              : '';
            resolve({ dataUrl: outUrl, bytes, warning });
          } catch (_) {
            resolve({ dataUrl: rawUrl, bytes: estimateDataUrlBytes(rawUrl), warning: '' });
          }
        };
        img.onerror = () => resolve({ dataUrl: rawUrl, bytes: estimateDataUrlBytes(rawUrl), warning: '' });
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  window.ErrlDesignerFx = {
    GRADIENTS,
    GRADIENT_DIRECTIONS,
    ACCESSORIES,
    ACCESSORY_MARKUP,
    ensureGradientDefs,
    syncDynamicDefs,
    resolveFilterUrl,
    resolveGradientUrl,
    renderAccessoryLayer,
    processImageFillFile,
    sanitizeIdPart,
  };
})();
