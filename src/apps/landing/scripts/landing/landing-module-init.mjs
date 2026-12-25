    // Simple URL resolver for portal pages - same in dev and production
    function resolvePortalUrl(pagePath) {
      // Remove 'pages/' prefix if present (legacy support)
      let clean = pagePath.replace(/^pages\//, '');
      // Remove leading slash if present
      clean = clean.replace(/^\//, '');
      // Remove trailing slash if present (to avoid double slashes)
      clean = clean.replace(/\/$/, '');
      // Remove index.html if present
      clean = clean.replace(/\/index\.html$/, '');
      clean = clean.replace(/index\.html$/, '');
      // Return root-relative path with single trailing slash
      return clean ? `/${clean}/` : '/';
    }
    
    function rewriteLinks() {
      // Rewrite data-portal-link attributes to root-level URLs
      document.querySelectorAll('[data-portal-link]').forEach((el) => {
        const target = el.getAttribute('data-portal-link');
        if (target) {
          const url = resolvePortalUrl(target);
          el.setAttribute('href', url);
        }
      });

      // Disabled links (e.g. Design) are handled elsewhere; no rewrite needed.
      
      // Rewrite data-portal-frame attributes for iframes
      document.querySelectorAll('[data-portal-frame]').forEach((el) => {
        const target = el.getAttribute('data-portal-frame');
        if (target) {
          const url = resolvePortalUrl(target);
          el.setAttribute('src', url);
        }
      });
    }
    
    // Run immediately - module scripts run in order, so this runs as soon as possible
    rewriteLinks();

    // Disabled nav links: show a lightweight “Coming soon” toast.
    (() => {
      const TOAST_ID = 'errl-coming-soon-toast';
      let hideTimer = null;

      function showToast(message) {
        let el = document.getElementById(TOAST_ID);
        if (!el) {
          el = document.createElement('div');
          el.id = TOAST_ID;
          el.style.position = 'fixed';
          el.style.left = '50%';
          el.style.bottom = '18px';
          el.style.transform = 'translateX(-50%)';
          el.style.zIndex = '9999';
          el.style.maxWidth = Math.min(window.innerWidth * 0.92, 520) + 'px';
          el.style.padding = '10px 14px';
          el.style.borderRadius = '999px';
          el.style.border = '1px solid rgba(255,255,255,0.22)';
          el.style.background = 'rgba(10, 14, 24, 0.88)';
          el.style.backdropFilter = 'blur(10px)';
          el.style.color = 'rgba(240, 245, 255, 0.96)';
          el.style.font = "600 12px/1.2 ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif";
          el.style.letterSpacing = '0.04em';
          el.style.textTransform = 'uppercase';
          el.style.boxShadow = '0 10px 24px rgba(0,0,0,0.45)';
          el.style.opacity = '0';
          el.style.transition = 'opacity 140ms ease, transform 140ms ease';
          document.body.appendChild(el);
        }

        el.textContent = message;
        el.style.opacity = '1';
        el.style.transform = 'translateX(-50%) translateY(0)';
        if (hideTimer) window.clearTimeout(hideTimer);
        hideTimer = window.setTimeout(() => {
          el.style.opacity = '0';
          el.style.transform = 'translateX(-50%) translateY(6px)';
        }, 1400);
      }

      document.querySelectorAll('[data-disabled-link="design"]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          showToast('Design — coming soon');
        });
      });
    })();
    
    // Set CSS variable for mask-image path - always root-relative now
    const maskImagePath = '/studio/pin-widget/ErrlPin.Widget/errl-painted-2.svg';
    document.documentElement.style.setProperty('--errl-mask-image', `url('${maskImagePath}')`);

    // Colorizer Designer
    (function(){
      'use strict';
      var $ = function(s){return document.querySelector(s)};
      var $$ = function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
      function parseSVGText(txt){return(new DOMParser()).parseFromString(txt,'image/svg+xml');}

      var svg, gB, gF, gL, gR, gM, outline, saveBtn, randomBtn, ctx, ctxColor, ctxFinish, ctxWire, ctxOutline;
      var regionGs = {}, regionElems = {};
      var state = {
        plating:'#0a0a0c',
        outlineW:3,
        wireW:{body:2,face:2,eyeL:2,eyeR:2,mouth:2},
        fill:{
          body:{finish:'solid',color:'#00e5ff'},
          face:{finish:'none', color:'#ffffff'},
          eyeL:{finish:'solid',color:'#0a0a0a'},
          eyeR:{finish:'solid',color:'#0a0a0a'},
          mouth:{finish:'solid',color:'#0a0a0a'}
        }
      };
      var palette=['#ffffff','#00e5ff','#22d3ee','#3b82f6','#60a5fa','#a78bfa','#8b5cf6','#f472b6','#ec4899','#fb7185','#f87171','#ef4444','#f97316','#f59e0b','#fbbf24','#fde047','#c3ff00','#53f900','#34d399','#4ade80','#86efac','#bbf7d0','#fef9c3','#fde68a','#facc15','#fda4af','#fbcfe8','#e0e7ff','#c7d2fe'];
      var metals=['#0a0a0c','#4b5563','#cbd5e1','#d6b356','#d07c6c','#6e43ff'];
      var regions=['body','face','eyeL','eyeR','mouth'];
      var idToRegion={'#colorizer-g-body':'body','#colorizer-g-face':'face','#colorizer-g-eyeL':'eyeL','#colorizer-g-eyeR':'eyeR','#colorizer-g-mouth':'mouth'};

      function fitToOutline(){ try{ var b=outline.getBBox(); if(!b||!isFinite(b.width)||b.width===0) return; var pad=Math.max(b.width,b.height)*0.08; svg.setAttribute('viewBox',[b.x-pad,b.y-pad,b.width+2*pad,b.height+2*pad].join(' ')); }catch(e){}}
      function regionNodes(r){ var map={body:'#colorizer-g-body *',face:'#colorizer-g-face *',eyeL:'#colorizer-g-eyeL *',eyeR:'#colorizer-g-eyeR *',mouth:'#colorizer-g-mouth *'}; return svg?Array.prototype.slice.call(svg.querySelectorAll(map[r])):[]; }
      function applyPlating(){ if(!outline) return; outline.setAttribute('stroke',state.plating); ['#colorizer-g-face *','#colorizer-g-eyeL *','#colorizer-g-eyeR *','#colorizer-g-mouth *'].forEach(function(sel){ $$(sel).forEach(function(n){ n.setAttribute('stroke',state.plating); }); }); }
      function applyRegion(r){ var nodes=regionNodes(r); if(nodes.length===0) return; var f=state.fill[r]; nodes.forEach(function(n){ n.setAttribute('stroke-width', state.wireW[r]||2); n.setAttribute('stroke',state.plating); n.setAttribute('pointer-events','all'); if(f.finish==='none'){ n.setAttribute('fill','none'); n.removeAttribute('filter'); } else if(f.finish==='solid'){ n.setAttribute('fill',f.color); n.removeAttribute('filter'); } else if(f.finish==='glow'){ n.setAttribute('fill', f.color || 'url(#colorizerRbGrad)'); n.setAttribute('filter','url(#colorizerGitd)'); } else if(f.finish==='glitter'){ n.setAttribute('fill',f.color); n.setAttribute('filter','url(#colorizerGlitterSparkle)'); try{ applyGlitter('colorizer-g-'+r, 'colorizerGlitterRainbow', 'colorizerGlitterOverlay'); }catch(e){} } }); }
      function applyAll(){ ['body','face','eyeL','eyeR','mouth'].forEach(applyRegion); }
      
      // Outlines slider handler (face, eyes, mouth) - modifies the actual displayed SVG
      (function setupOutlineThicknessSlider(){
        var currentThickness = 2;
        var isUpdating = false;
        var initRetries = 0;
        var maxRetries = 10;
        
        // Logging helper
        function log(message, level) {
          level = level || 'info';
          var timestamp = new Date().toISOString();
          var logEntry = '[' + timestamp + '] [' + level.toUpperCase() + '] ' + message;
          var method = (level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log');
          // If the dev log viewer is active, prefer the original console methods to avoid
          // duplicate entries (since console.* is intercepted) and reduce overhead.
          if (window.__errlConsoleOriginals && window.__errlConsoleOriginals[method]) {
            window.__errlConsoleOriginals[method](logEntry);
            if (window.errlDevLog) window.errlDevLog.add(message, level);
          } else {
            // Fallback: normal console logging (may be intercepted by the dev log viewer).
            console[method](logEntry);
          }
        }
        
        function getCurrentSVGContent(){
          // Prefer a complete SVG source (the inline stub only contains the body on first load).
          // Use inline SVG only if it already contains the regions we need.
          var required = ['face', 'eyeL', 'eyeR', 'mouth'];
          var inlineSVG = document.getElementById('errlInlineSVG');
          if (inlineSVG) {
            var hasAll = required.every(function(r){
              try { return inlineSVG.querySelector('[data-region="' + r + '"]') != null; } catch(_) { return false; }
            });
            if (hasAll) {
              var clone = inlineSVG.cloneNode(true);
              clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
              var serializer = new XMLSerializer();
              return serializer.serializeToString(clone);
            }
          }

          // Otherwise, fetch from the displayed SVG image (or fallback to canonical file).
          var errlImg = document.getElementById('errlCenter');
          if (errlImg) {
            var currentSrc = errlImg.getAttribute('src') || '';
            if (currentSrc.indexOf('blob:') === 0) {
              // If we're on a blob URL but the inline SVG isn't fully populated yet, fall back to default.
              log('Image is a blob URL but inline SVG is incomplete; using default SVG file', 'warn');
              return errlImg.dataset.defaultSrc || './shared/assets/portal/L4_Central/errl-body-with-limbs.svg';
            }
            // Use current src if it's a normal URL; otherwise fallback to stored default/canonical.
            return currentSrc || errlImg.dataset.defaultSrc || './shared/assets/portal/L4_Central/errl-body-with-limbs.svg';
          }
          return null;
        }
        
        function readCurrentStrokeWidth(svgElement) {
          // Try to read current stroke-width from face region as reference
          var facePath = svgElement.querySelector('[data-region="face"]');
          if (facePath) {
            var sw = facePath.getAttribute('stroke-width');
            if (sw) {
              var num = parseFloat(sw);
              if (!isNaN(num)) return num;
            }
          }
          return 2; // Default fallback
        }
        
        function updateErrlOutlineThickness(thickness){
          if (isUpdating) {
            log('Update already in progress, skipping', 'warn');
            return;
          }
          isUpdating = true;
          currentThickness = thickness;
          log('Updating outlines to: ' + thickness);
          
          var svgSource = getCurrentSVGContent();
          if (!svgSource) {
            log('No SVG source available', 'error');
            isUpdating = false;
            return;
          }
          
          function modifyAndInject(svgText) {
            try {
              var doc = parseSVGText(svgText);
              var svgElement = doc.documentElement;
              
              if (!svgElement) {
                log('Failed to parse SVG document', 'error');
                isUpdating = false;
                return;
              }
              
              // Update stroke-width for face, eyes, and mouth
              var regions = ['face', 'eyeL', 'eyeR', 'mouth'];
              var totalPathsFound = 0;
              var totalPathsModified = 0;
              
              regions.forEach(function(region) {
                var selector = '[data-region="' + region + '"]';
                var paths = svgElement.querySelectorAll(selector);
                totalPathsFound += paths.length;
                
                if (paths.length === 0) {
                  log('No paths found for region: ' + region, 'warn');
                } else {
                  paths.forEach(function(path) {
                    path.setAttribute('stroke-width', thickness.toString());
                    totalPathsModified++;
                  });
                  log('Modified ' + paths.length + ' path(s) for region: ' + region);
                }
              });
              
              if (totalPathsFound === 0) {
                log('No paths found for any region. SVG may not be fully loaded.', 'error');
                isUpdating = false;
                return;
              }
              
              log('Successfully modified ' + totalPathsModified + ' path(s) across ' + regions.length + ' regions');
              
              // Convert modified SVG back to string and inject
              var serializer = new XMLSerializer();
              var modifiedSvgString = serializer.serializeToString(svgElement);
              injectSVGToHome(modifiedSvgString);
              
              isUpdating = false;
            } catch(err) {
              log('Error modifying SVG: ' + err.message, 'error');
              console.error(err);
              isUpdating = false;
            }
          }
          
          // If svgSource is already a string (from inline SVG), use it directly
          if (typeof svgSource === 'string' && svgSource.trim().indexOf('<svg') === 0) {
            modifyAndInject(svgSource);
          } else {
            // Otherwise, fetch it
            fetch(svgSource)
              .then(function(res) {
                if (!res.ok) throw new Error('Failed to fetch SVG: ' + res.status);
                return res.text();
              })
              .then(modifyAndInject)
              .catch(function(err) {
                log('Error fetching SVG: ' + err.message, 'error');
                isUpdating = false;
              });
          }
        }
        
        function syncSliderWithSVG() {
          try {
            var slider = document.getElementById('errlOutlineThickness');
            if (!slider) {
              if (initRetries < maxRetries) {
                initRetries++;
                setTimeout(syncSliderWithSVG, 500);
              }
              return;
            }

            var svgSource = getCurrentSVGContent();
            if (!svgSource) {
              if (initRetries < maxRetries) {
                initRetries++;
                setTimeout(syncSliderWithSVG, 500);
                log('SVG not ready, retrying sync (' + initRetries + '/' + maxRetries + ')', 'warn');
              } else {
                log('Max retries reached, applying slider default', 'warn');
                updateErrlOutlineThickness(parseFloat(slider.value || '2.5'));
              }
              return;
            }

            var thickness = parseFloat(slider.value || '2.5');
            log('Applying outline thickness from slider: ' + thickness);
            updateErrlOutlineThickness(thickness);
          } catch(err) {
            log('Error in syncSliderWithSVG: ' + err.message, 'warn');
          }
        }
        
        function initSlider(){
          var slider = document.getElementById('errlOutlineThickness');
          if (!slider) {
            // Retry if element doesn't exist yet
            if (document.readyState === 'loading') {
              document.addEventListener('DOMContentLoaded', initSlider);
            } else {
              setTimeout(initSlider, 100);
            }
            return;
          }
          
          log('Outlines slider initialized');
          
          // Sync slider with current SVG values
          setTimeout(syncSliderWithSVG, 500);
          
          slider.addEventListener('input', function(){
            var thickness = parseFloat(slider.value || '2');
            updateErrlOutlineThickness(thickness);
          });
        }
        
        // Initialize when DOM is ready
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', initSlider);
        } else {
          initSlider();
        }
      })();
      
      function applyGlitter(regionGroupId, gradientId, filterId){
        gradientId = gradientId || 'colorizerGlitterGoldPink';
        filterId = filterId || 'colorizerGlitterOverlay';
        try {
          var layer = $('#colorizer-glitter-layer');
          var target = $('#'+regionGroupId);
          if(!svg || !layer || !target) return;
          var useId = 'glitter-'+regionGroupId;
          var existing = $('#'+useId);
          if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
          var use = document.createElementNS('http://www.w3.org/2000/svg','use');
          use.setAttribute('id', useId);
          use.setAttribute('href', '#'+regionGroupId);
          use.setAttribute('fill', 'url(#'+gradientId+')');
          use.setAttribute('filter', 'url(#'+filterId+')');
          use.setAttribute('opacity', '1');
          layer.appendChild(use);
        } catch(e) { /* ignore */ }
      }

      function rand(arr){return arr[Math.floor(Math.random()*arr.length)]}
      function randColor(){return rand(palette)}
      function randomizeAll(){
        state.plating=rand(metals); applyPlating();
        var eyeColor=randColor();
        ['eyeL','eyeR'].forEach(function(r){ state.fill[r].finish='solid'; state.fill[r].color=eyeColor; });
        ['body','face','mouth'].forEach(function(r){
          var allowGlow = (r!== 'mouth');
          var finish = allowGlow && Math.random()<0.6 ? 'glow' : 'solid';
          state.fill[r].finish = finish;
          state.fill[r].color = (finish==='glow') ? 'url(#colorizerRbGrad)' : randColor();
        });
        ['body','face','eyeL','eyeR','mouth'].forEach(applyRegion);
      }

      function importFromDoc(doc){
        const q = sel => doc.querySelector(sel);
        const outlinePath = q('[data-region="outline"], #outline, #outline-plating, svg>path');
        if(outlinePath && outlinePath.getAttribute('d')) outline.setAttribute('d', outlinePath.getAttribute('d'));
        const map = {
          body:  q('[data-region="body"], #body, #fill-body, path#body-fill, #region-body path[data-region="body"]'),
          face:  q('[data-region="face"], #face, #fill-face, path#face-fill, #region-face path[data-region="face"]'),
          eyeL:  q('[data-region="eyeL"], #eyeL, #left-eye, #fill-eyeL, path#eyeL-fill, #region-eyeL path[data-region="eyeL"]'),
          eyeR:  q('[data-region="eyeR"], #eyeR, #right-eye, #fill-eyeR, path#eyeR-fill, #region-eyeR path[data-region="eyeR"]'),
          mouth: q('[data-region="mouth"], #mouth, #fill-mouth, path#mouth-fill, #region-mouth path[data-region="mouth"]')
        };
        Object.keys(map).forEach(k=>{
          const g=regionGs[k]; if(!g) return; g.innerHTML='';
          const src=map[k]; if(!src){ regionElems[k]=null; return; }
          const clone=src.cloneNode(true); clone.removeAttribute('id'); g.appendChild(clone);
          const target=clone.querySelector('path,ellipse,circle,polygon,rect')||clone;
          regionElems[k]=target;
          (clone.querySelectorAll('*').length?clone.querySelectorAll('*'):[clone]).forEach(el=>{
            el.setAttribute('stroke', state.plating);
            el.setAttribute('stroke-width', (state.wireW && state.wireW[k]) ? state.wireW[k] : 6);
            el.setAttribute('stroke-linejoin','round');
            el.setAttribute('stroke-linecap','round');
          });
        });
        applyAll(); fitToOutline();
      }

      function openCtx(region, clientX, clientY){
        if(!region || !ctx) return;
        var panel=ctx; panel.style.display='block';
        var f=state.fill[region]||{finish:'none',color:'#ffffff'};
        if(f.finish==='glow') { ctxColor.value = '#ffffff'; } else { ctxColor.value = f.color && /^#/.test(f.color) ? f.color : '#00e5ff'; }
        ctxFinish.value=f.finish||'none';
        ctxWire.value=(state.wireW[region]||2);
        ctxOutline.value=state.outlineW;
        $('#colorizerCtxTitle').textContent=region.toUpperCase();
        panel.dataset.region=region;
        var x=clientX, y=clientY;
        var pw=panel.offsetWidth||200, ph=panel.offsetHeight||140;
        var container = $('#colorizerContent');
        var cr = container.getBoundingClientRect();
        var vw=cr.width, vh=cr.height;
        x=Math.max(8, Math.min(vw-pw-8, x-cr.left));
        y=Math.max(8, Math.min(vh-ph-8, y-cr.top));
        panel.style.left=x+'px'; panel.style.top=y+'px';
        try{ var row=$('#colorizerGlitterRow'); if(row) row.style.display = (ctxFinish.value==='glitter') ? 'flex' : 'none'; }catch(err){}
      }
      function closeCtx(){ if(ctx) { ctx.style.display='none'; delete ctx.dataset.region; } }

      function saveSVG(){
        try {
          var serializer = new XMLSerializer();
          var svgString = serializer.serializeToString(svg);
          var blob = new Blob([svgString], {type: 'image/svg+xml'});
          var url = URL.createObjectURL(blob);
          var errlImg = $('#errlCenter');
          if (errlImg) {
            // Preserve the original (non-blob) default src before swapping to a blob URL.
            try {
              if (!errlImg.dataset.defaultSrc || !errlImg.dataset.defaultSrc.length) {
                var curr = errlImg.getAttribute('src') || '';
                if (curr && curr.indexOf('blob:') !== 0) errlImg.dataset.defaultSrc = curr;
              }
            } catch(_) {}
            // Revoke any previous blob URL we created.
            try {
              var prev = errlImg.getAttribute('src') || '';
              if (prev && prev.indexOf('blob:') === 0) URL.revokeObjectURL(prev);
            } catch(_) {}
            errlImg.src = url;
            try { localStorage.setItem('errlCustomizedSvg', svgString); } catch(e) {}
          }
          var a = document.createElement('a');
          a.href = url;
          a.download = 'errl-customized.svg';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function(){ URL.revokeObjectURL(url); }, 100);
        } catch(e) { console.error('Save failed', e); }
      }

      function ensureErrlDefaultSrc(errlImg){
        if (!errlImg) return;
        try {
          if (errlImg.dataset.defaultSrc && errlImg.dataset.defaultSrc.length) return;
          var curr = errlImg.getAttribute('src') || '';
          // Only treat non-blob URLs as defaults; otherwise use a safe fallback.
          if (curr && curr.indexOf('blob:') !== 0) {
            errlImg.dataset.defaultSrc = curr;
          } else {
            errlImg.dataset.defaultSrc = './shared/assets/portal/L4_Central/errl-body-with-limbs.svg';
          }
        } catch(_) {}
      }

      function restoreInlineSvgToDefault(){
        try {
          var inlineSVG = document.getElementById('errlInlineSVG');
          if (!inlineSVG) return;
          if (!window.__errlInlineSvgDefault) return;
          inlineSVG.innerHTML = window.__errlInlineSvgDefault.innerHTML || '';
          if (window.__errlInlineSvgDefault.viewBox) {
            inlineSVG.setAttribute('viewBox', window.__errlInlineSvgDefault.viewBox);
          }
        } catch(_) {}
      }

      function loadHeroSVG(){
        fetch('./shared/assets/portal/L4_Central/errl-body-with-limbs.svg')
          .then(res => res.text())
          .then(txt => {
            try {
              var doc = parseSVGText(txt);
              importFromDoc(doc);
            } catch(err) { console.error('SVG load error', err); }
          })
          .catch(e => console.error('Fetch error', e));
      }

      // Inject SVG to home page
      function injectSVGToHome(svgString){
        try {
          var blob = new Blob([svgString], {type: 'image/svg+xml'});
          var url = URL.createObjectURL(blob);
          var errlImg = document.getElementById('errlCenter');
          if (errlImg) {
            ensureErrlDefaultSrc(errlImg);
            // Revoke any previous blob URL we created.
            try {
              var prev = errlImg.getAttribute('src') || '';
              if (prev && prev.indexOf('blob:') === 0) URL.revokeObjectURL(prev);
            } catch(_) {}
            errlImg.src = url;
            console.log('SVG injected to home page');
          }
          // Also update inline SVG if it exists
          var inlineSVG = document.getElementById('errlInlineSVG');
          if (inlineSVG && svgString) {
            try {
              // Cache the original inline SVG once so Reset Default can restore it.
              if (!window.__errlInlineSvgDefault) {
                window.__errlInlineSvgDefault = {
                  innerHTML: inlineSVG.innerHTML,
                  viewBox: inlineSVG.getAttribute('viewBox') || ''
                };
              }
              var parser = new DOMParser();
              var svgDoc = parser.parseFromString(svgString, 'image/svg+xml');
              if (svgDoc.documentElement && svgDoc.documentElement.tagName === 'svg') {
                inlineSVG.innerHTML = svgDoc.documentElement.innerHTML;
                inlineSVG.setAttribute('viewBox', svgDoc.documentElement.getAttribute('viewBox') || inlineSVG.getAttribute('viewBox'));
              }
            } catch(e) { console.warn('Could not update inline SVG', e); }
          }
        } catch(e) { console.error('Inject failed', e); }
      }

      // Save SVG to localStorage
      function saveSVGToStorage(svgString){
        try {
          localStorage.setItem('errlCustomizedSvg', svgString);
          console.log('SVG saved to localStorage');
          alert('SVG saved! It will load automatically when you return.');
        } catch(e) { 
          console.error('Save to storage failed', e);
          alert('Could not save to localStorage: ' + e.message);
        }
      }

      // Load saved SVG on page load
      function loadSavedSVG(){
        try {
          var saved = localStorage.getItem('errlCustomizedSvg');
          if (saved) {
            var errlImg = document.getElementById('errlCenter');
            if (errlImg) {
              ensureErrlDefaultSrc(errlImg);
              // Revoke any previous blob URL we created.
              try {
                var prev = errlImg.getAttribute('src') || '';
                if (prev && prev.indexOf('blob:') === 0) URL.revokeObjectURL(prev);
              } catch(_) {}
              var blob = new Blob([saved], {type: 'image/svg+xml'});
              var url = URL.createObjectURL(blob);
              errlImg.src = url;
            }
          }
        } catch(e) { console.warn('Load saved SVG failed', e); }
      }

      window.initColorizerDesigner = function(){
        var frame = document.getElementById('colorizerFrame');
        var injectBtn = document.getElementById('colorizerInjectBtn');
        var saveBtn = document.getElementById('colorizerSaveBtn');
        var resetBtn = document.getElementById('colorizerResetBtn');
        var extraInject = Array.from(document.querySelectorAll('[data-colorizer-action="inject"]'));
        var extraSave = Array.from(document.querySelectorAll('[data-colorizer-action="save"]'));
        var extraReset = Array.from(document.querySelectorAll('[data-colorizer-action="reset"]'));
        var injectButtons = [injectBtn].concat(extraInject);
        var saveButtons = [saveBtn].concat(extraSave);
        var resetButtons = [resetBtn].concat(extraReset);

        if (!frame) { console.error('Colorizer frame not found'); return false; }
        
        // Reset-to-default handler (fallback + escape hatch)
        function resetHomeToDefault(){
          try { localStorage.removeItem('errlCustomizedSvg'); } catch(_) {}
          var errlImg = document.getElementById('errlCenter');
          if (!errlImg) return;
          ensureErrlDefaultSrc(errlImg);
          var current = errlImg.getAttribute('src') || '';
          // Revoke any previous blob URL we created.
          try { if (current && current.indexOf('blob:') === 0) URL.revokeObjectURL(current); } catch(_) {}
          // Prefer stored default; fallback to canonical path.
          var fallback = './shared/assets/portal/L4_Central/errl-body-with-limbs.svg';
          errlImg.src = (errlImg.dataset.defaultSrc && errlImg.dataset.defaultSrc.length) ? errlImg.dataset.defaultSrc : fallback;
          // Also restore the hidden inline SVG used for serialization (if we previously overwrote it).
          restoreInlineSvgToDefault();
        }
        
        // Ensure iframe is properly sized - remove any fixed dimensions
        function ensureFrameSizing() {
          if (frame) {
            // Remove any inline width/height that might be set
            frame.removeAttribute('width');
            frame.removeAttribute('height');
            frame.style.removeProperty('width');
            frame.style.removeProperty('height');
            frame.style.removeProperty('min-width');
            frame.style.removeProperty('min-height');
            frame.style.removeProperty('max-width');
            frame.style.removeProperty('max-height');
            // Ensure flex properties are applied
            frame.style.setProperty('flex', '1', 'important');
            frame.style.setProperty('width', '100%', 'important');
            frame.style.setProperty('height', '100%', 'important');
            frame.style.setProperty('min-width', '0', 'important');
            frame.style.setProperty('min-height', '0', 'important');
            frame.style.setProperty('max-width', '100%', 'important');
            frame.style.setProperty('max-height', '100%', 'important');
            frame.style.setProperty('box-sizing', 'border-box', 'important');
            frame.style.setProperty('display', 'block', 'important');
            frame.style.setProperty('border', 'none', 'important');
            frame.style.setProperty('margin', '0', 'important');
            frame.style.setProperty('padding', '0', 'important');
          }
        }
        ensureFrameSizing();
        // Re-check after frame loads and on resize (bind once)
        if (!frame.dataset.sizingBound) {
          frame.addEventListener('load', function() {
            ensureFrameSizing();
            // Also trigger after a short delay to ensure layout is settled
            setTimeout(ensureFrameSizing, 100);
          });
          window.addEventListener('resize', ensureFrameSizing);
          frame.dataset.sizingBound = '1';
        }

        function getFrameKind(frameEl){
          var frameSrc = (frameEl && frameEl.getAttribute && frameEl.getAttribute('src')) ? frameEl.getAttribute('src') : '';
          if (frameSrc.indexOf('/studio/svg-colorer/index.html') !== -1) return 'colorizer';
          if (frameSrc.indexOf('/studio/pin-widget/ErrlPin.Widget/designer.html') !== -1) return 'pin';
          return 'unknown';
        }

        function getCustomizerSvg(frameEl){
          try {
            var doc = frameEl && frameEl.contentDocument;
            if (!doc) return null;
            var kind = getFrameKind(frameEl);
            var svg = null;
            if (kind === 'pin') {
              svg = doc.getElementById('pinSVG') || doc.querySelector('svg');
            } else if (kind === 'colorizer') {
              svg = doc.getElementById('errlSVG') || doc.querySelector('svg');
            }
            if (!svg) return null;
            return new XMLSerializer().serializeToString(svg);
          } catch(e) {
            return null;
          }
        }

        function handleCustomizerAction(action, frameEl){
          var svgString = getCustomizerSvg(frameEl);
          if (!svgString) {
            alert('Customizer is still loading. Please wait a moment and try again.');
            return;
          }
          if (action === 'inject') injectSVGToHome(svgString);
          if (action === 'save') saveSVGToStorage(svgString);
        }

        // Bind click handlers once (never inside iframe load)
        var pinFrame = document.getElementById('pinWidgetFrame');
        injectButtons.forEach(function(btn){
          if (!btn || btn.dataset.bound) return;
          btn.addEventListener('click', function(){
            var targetFrame = (btn === injectBtn) ? frame : pinFrame;
            handleCustomizerAction('inject', targetFrame);
          });
          btn.dataset.bound = '1';
        });
        saveButtons.forEach(function(btn){
          if (!btn || btn.dataset.bound) return;
          btn.addEventListener('click', function(){
            var targetFrame = (btn === saveBtn) ? frame : pinFrame;
            handleCustomizerAction('save', targetFrame);
          });
          btn.dataset.bound = '1';
        });
        resetButtons.forEach(function(btn){
          if (!btn || btn.dataset.bound) return;
          btn.addEventListener('click', function(){ resetHomeToDefault(); });
          btn.dataset.bound = '1';
        });

        // Load saved SVG on init
        loadSavedSVG();
        return true;
      };
      (function bootColorizerDesigner(attempt){
        if (window.__errlColorizerDesignerBooted === '1') return;
        if (!window.initColorizerDesigner) return;
        var ok = false;
        try { ok = window.initColorizerDesigner() === true; } catch(_) { ok = false; }
        if (ok) {
          window.__errlColorizerDesignerBooted = '1';
          return;
        }
        if (attempt >= 5) return;
        setTimeout(function(){ bootColorizerDesigner(attempt + 1); }, 250);
      })(0);
    })();
