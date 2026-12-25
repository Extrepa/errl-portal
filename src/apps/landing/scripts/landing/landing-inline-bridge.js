    // Background (ErrlBG) mount. Primary wiring is in `portal-app.js`.
    // Keep this as a safety net (e.g. if `portal-app.js` fails to load).
    document.addEventListener('DOMContentLoaded', function(){
      try {
        var toggle = document.getElementById('shimmerToggle');
        // Avoid duplicate mounts.
        var hasBg = !!document.querySelector('.errl-bg');
        if (!hasBg && toggle && toggle.checked && window.ErrlBG && typeof ErrlBG.mount === 'function') {
          ErrlBG.mount({ headerVariant: 2, shimmer: true, parallax: true, hud: false, basePath: '.' });
        }
      } catch (e) { console.warn('Shimmer mount skipped:', e); }

      // Wire pin widget overlay
      var openButtons = Array.from(document.querySelectorAll('[data-pin-modal-open]'));
      var phone = document.getElementById('colorizerPhone');
      var closeBtn = document.getElementById('colorizerClose');
      var defaultPhoneStyle = null;
      var onResizeColorizer = null;
      var dragCleanup = null;
      var followCleanup = null;

      function captureDefaultPhoneStyle(){
        if (!phone || defaultPhoneStyle) return;
        defaultPhoneStyle = {
          top: phone.style.top,
          right: phone.style.right,
          bottom: phone.style.bottom,
          left: phone.style.left,
          width: phone.style.width,
          height: phone.style.height,
          maxWidth: phone.style.maxWidth,
          maxHeight: phone.style.maxHeight,
          borderRadius: phone.style.borderRadius
        };
      }

      function restoreDefaultPhoneStyle(){
        if (!phone || !defaultPhoneStyle) return;
        phone.style.top = defaultPhoneStyle.top;
        phone.style.right = defaultPhoneStyle.right;
        phone.style.bottom = defaultPhoneStyle.bottom;
        phone.style.left = defaultPhoneStyle.left;
        phone.style.width = defaultPhoneStyle.width;
        phone.style.height = defaultPhoneStyle.height;
        phone.style.maxWidth = defaultPhoneStyle.maxWidth;
        phone.style.maxHeight = defaultPhoneStyle.maxHeight;
        phone.style.borderRadius = defaultPhoneStyle.borderRadius;
      }

      function clamp(n, lo, hi){ return Math.max(lo, Math.min(hi, n)); }

      function centerColorizerFallback(){
        if (!phone) return;
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        var vw = window.innerWidth || document.documentElement.clientWidth || 1200;
        var m = 12;
        var maxAllowedW = Math.max(0, vw - (m * 2));
        var maxAllowedH = Math.max(0, vh - (m * 2));
        // A sane default that fits on desktop, still capped by viewport.
        var w = Math.min(600, maxAllowedW);
        var h = Math.min(720, maxAllowedH);

        // Clear any previous positioning state and center with pixels.
        try { phone.dataset.userMoved = '0'; } catch(_) {}
        try { phone.style.inset = 'auto'; phone.style.margin = '0'; } catch(_) {}
        phone.style.width = w + 'px';
        phone.style.height = h + 'px';
        phone.style.maxWidth = maxAllowedW + 'px';
        phone.style.maxHeight = maxAllowedH + 'px';
        phone.style.borderRadius = (vw < 420 || vh < 640) ? '0' : '12px';
        phone.style.left = Math.round((vw - w) / 2) + 'px';
        phone.style.top = Math.round((vh - h) / 2) + 'px';
        phone.style.right = 'auto';
        phone.style.bottom = 'auto';
        // Ensure it can't exceed the viewport even if something else changes later.
        requestAnimationFrame(function(){ try { enforceColorizerInViewport(m); } catch(_) {} });
      }

      function enforceColorizerInViewport(margin){
        if (!phone) return;
        var m = typeof margin === 'number' ? margin : 12;
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        var vw = window.innerWidth || document.documentElement.clientWidth || 1200;
        var maxW = Math.max(0, vw - (m * 2));
        var maxH = Math.max(0, vh - (m * 2));

        // Always clamp in pixel mode.
        try { phone.style.inset = 'auto'; phone.style.margin = '0'; } catch(_) {}

        // Read current rect after any other scripts/layout changes.
        var r = phone.getBoundingClientRect();
        if (!r || !isFinite(r.width) || !isFinite(r.height)) return;

        // If too large, shrink to fit viewport.
        if (r.width > maxW && maxW > 0) {
          phone.style.width = maxW + 'px';
          phone.style.maxWidth = maxW + 'px';
        }
        if (r.height > maxH && maxH > 0) {
          phone.style.height = maxH + 'px';
          phone.style.maxHeight = maxH + 'px';
        }

        // Re-read after size changes.
        r = phone.getBoundingClientRect();
        var left = clamp(r.left, m, vw - r.width - m);
        var top = clamp(r.top, m, vh - r.height - m);
        phone.style.left = Math.round(left) + 'px';
        phone.style.top = Math.round(top) + 'px';
        phone.style.right = 'auto';
        phone.style.bottom = 'auto';
      }

      function attachColorizerDrag(){
        if (!phone || dragCleanup) return;
        var header = phone.querySelector('.panel-header');
        if (!header) return;

        var dragging = false;
        var sx = 0, sy = 0, startLeft = 0, startTop = 0;
        function px(v){ return Math.round(v); }

        function onDown(e){
          // Don't start a drag from the close button.
          try {
            if (e && e.target && e.target.closest && e.target.closest('#colorizerClose')) return;
          } catch(_) {}
          if (e && typeof e.button === 'number' && e.button !== 0) return; // allow touch/pen
          dragging = true;
          try { header.setPointerCapture(e.pointerId); } catch(_) {}
          var r = phone.getBoundingClientRect();
          try { phone.dataset.userMoved = '1'; } catch(_) {}
          try { phone.style.inset = 'auto'; phone.style.margin = '0'; } catch(_) {}
          startLeft = r.left;
          startTop = r.top;
          sx = e.clientX;
          sy = e.clientY;
          phone.style.left = px(r.left) + 'px';
          phone.style.top = px(r.top) + 'px';
          phone.style.right = 'auto';
          phone.style.bottom = 'auto';
        }

        function onMove(e){
          if (!dragging) return;
          var dx = e.clientX - sx;
          var dy = e.clientY - sy;
          phone.style.left = px(startLeft + dx) + 'px';
          phone.style.top = px(startTop + dy) + 'px';
          // Keep it within view as you drag.
          enforceColorizerInViewport(12);
        }

        function onUp(e){
          if (!dragging) return;
          dragging = false;
          try { header.releasePointerCapture && header.releasePointerCapture(e.pointerId); } catch(_) {}
          enforceColorizerInViewport(12);
        }

        header.addEventListener('pointerdown', onDown);
        header.addEventListener('pointermove', onMove);
        header.addEventListener('pointerup', onUp);
        header.addEventListener('pointercancel', onUp);
        dragCleanup = function(){
          header.removeEventListener('pointerdown', onDown);
          header.removeEventListener('pointermove', onMove);
          header.removeEventListener('pointerup', onUp);
          header.removeEventListener('pointercancel', onUp);
          dragCleanup = null;
        };
      }

      function closeColorizer(e){
        try {
          if (e && e.preventDefault) e.preventDefault();
          if (e && e.stopPropagation) e.stopPropagation();
        } catch(_) {}
        if (!phone) return;
        phone.style.display = 'none';
        try { phone.classList.remove('colorizer-floating'); } catch(_) {}
        try { phone.dataset.userMoved = '0'; } catch(_) {}
        restoreDefaultPhoneStyle();
        if (onResizeColorizer) {
          window.removeEventListener('resize', onResizeColorizer);
          onResizeColorizer = null;
        }
        if (followCleanup) followCleanup();
        if (dragCleanup) dragCleanup();
      }

      // Allow closing even when focus is inside the iframe.
      window.addEventListener('message', function(event){
        if (event && event.data && event.data.type === 'colorizerCloseRequest') {
          closeColorizer();
        }
      });

      // Size the pin widget modal to align with the Errl phone.
      // Returns true if it successfully applied a non-default layout.
      function sizeColorizerPhoneToErrl(){
        if (!phone) return;
        var errlPanel = document.getElementById('errlPanel');
        if (!errlPanel || typeof errlPanel.getBoundingClientRect !== 'function') {
          // Still keep it safely centered even if Errl isn't measurable.
          centerColorizerFallback();
          return true;
        }
        if (errlPanel.classList.contains('minimized')) {
          centerColorizerFallback();
          return true;
        }

        var panelRect = errlPanel.getBoundingClientRect();
        // If the phone isn't laid out yet, skip (will retry on next tick).
        if (!panelRect || !isFinite(panelRect.width) || panelRect.width <= 0) {
          centerColorizerFallback();
          return true;
        }

        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        var vw = window.innerWidth || document.documentElement.clientWidth || 1200;

        var chromePad = 16; // breathing room for borders/shadows
        var modalMargin = 12;

        // Mobile-friendly: on small screens, behave like a full-screen sheet.
        var smallScreen = (vw < 420) || (vh < 640);
        if (smallScreen) {
          try { phone.dataset.userMoved = '0'; } catch(_) {}
          try { phone.style.inset = 'auto'; phone.style.margin = '0'; } catch(_) {}
          try { phone.classList.remove('colorizer-floating'); } catch(_) {}
          phone.style.left = '0';
          phone.style.right = '0';
          phone.style.top = '0';
          phone.style.bottom = '0';
          phone.style.width = '100vw';
          phone.style.height = '100vh';
          phone.style.maxWidth = '100vw';
          phone.style.maxHeight = '100vh';
          phone.style.borderRadius = '0';
          // Safety: ensure it stays in viewport even if other code touches it.
          requestAnimationFrame(function(){ enforceColorizerInViewport(0); });
          return true;
        }

        var maxAllowedW = Math.min(900, vw - (modalMargin * 2));
        var maxAllowedH = vh - (modalMargin * 2);
        var minAllowedW = Math.min(360, maxAllowedW);
        var minAllowedH = Math.min(420, maxAllowedH);

        // Size to the phone, then grow for desktop.
        var baseW = panelRect.width * 1.6;
        var targetW = clamp(baseW, minAllowedW, maxAllowedW);
        var targetH = clamp(panelRect.height + chromePad, minAllowedH, maxAllowedH);
        var availableLeft = panelRect.left - modalMargin;

        // Desktop: dock to the left side of the phone when possible.
        try { phone.dataset.userMoved = '0'; } catch(_) {}
        try { phone.style.inset = 'auto'; phone.style.margin = '0'; } catch(_) {}
        try { phone.classList.remove('colorizer-floating'); } catch(_) {}
        if (availableLeft >= minAllowedW) {
          targetW = Math.min(targetW, availableLeft);
          phone.style.width = targetW + 'px';
          phone.style.maxWidth = (vw - (modalMargin * 2)) + 'px';
          phone.style.height = targetH + 'px';
          phone.style.maxHeight = (vh - (modalMargin * 2)) + 'px';
          phone.style.borderRadius = '12px';
          phone.style.left = Math.round(panelRect.left - targetW - modalMargin) + 'px';
          phone.style.top = Math.round(panelRect.top) + 'px';
          phone.style.right = 'auto';
          phone.style.bottom = 'auto';
        } else {
          phone.style.width = targetW + 'px';
          phone.style.maxWidth = (vw - (modalMargin * 2)) + 'px';
          phone.style.height = targetH + 'px';
          phone.style.maxHeight = (vh - (modalMargin * 2)) + 'px';
          phone.style.borderRadius = '12px';
          phone.style.left = Math.round((vw - targetW) / 2) + 'px';
          phone.style.top = Math.round((vh - targetH) / 2) + 'px';
          phone.style.right = 'auto';
          phone.style.bottom = 'auto';
        }
        enforceColorizerInViewport(modalMargin);
        // Enforce bounds after layout settles.
        requestAnimationFrame(function(){ enforceColorizerInViewport(modalMargin); });
        return true;
      }

      if (openButtons.length && phone) {
        openButtons.forEach(function(btn){
          btn.addEventListener('click', function(){ 
          captureDefaultPhoneStyle();
          // Must be flex for layout, but keep it JS-controlled (no CSS !important display).
          phone.style.display='flex';
          try { phone.dataset.userMoved = '0'; } catch(_) {}
          try { phone.classList.remove('colorizer-floating'); } catch(_) {}
          attachColorizerDrag();
          // Always start from a safe centered modal so header can never be off-screen.
          centerColorizerFallback();
          // Extra safety: clamp for a few frames to catch late layout shifts.
          (function clampFrames(){
            var n = 0;
            function step(){
              n++;
              try { enforceColorizerInViewport(12); } catch(_) {}
              if (n < 10) requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
          })();
          // Size immediately, then retry while layout settles (Errl rect can be 0 during startup).
          (function settleSize(){
            var tries = 0;
            function tick(){
              tries++;
              var ok = false;
              try { ok = !!sizeColorizerPhoneToErrl(); } catch(_) {}
              if (!ok && tries < 20) {
                requestAnimationFrame(tick);
              }
            }
            tick();
            // Also retry after a short delay (fonts/images can shift layout).
            setTimeout(function(){
              try { sizeColorizerPhoneToErrl(); } catch(_) {}
              try { enforceColorizerInViewport(12); } catch(_) {}
            }, 150);
          })();

          if (!onResizeColorizer) {
            onResizeColorizer = function(){
              // Only resize while visible
              if (phone && phone.style.display !== 'none') sizeColorizerPhoneToErrl();
            };
            window.addEventListener('resize', onResizeColorizer);
          }
          if (!followCleanup) {
            var followHandler = function(){
              if (phone && phone.style.display !== 'none') sizeColorizerPhoneToErrl();
            };
            document.addEventListener('pointerup', followHandler, true);
            followCleanup = function(){
              document.removeEventListener('pointerup', followHandler, true);
              followCleanup = null;
            };
          }
          if (window.initColorizerDesigner) {
            window.initColorizerDesigner();
          }
          });
        });
      }
      if (closeBtn && phone) {
        // Prevent any parent drag/handlers from swallowing the click.
        closeBtn.addEventListener('pointerdown', function(e){
          try { e.stopPropagation(); } catch(_) {}
        }, true);
        closeBtn.addEventListener('click', closeColorizer, true);
        // Extra safety: capture clicks anywhere inside the panel.
        phone.addEventListener('click', function(e){
          var t = e && e.target && e.target.closest ? e.target.closest('#colorizerClose') : null;
          if (t) closeColorizer(e);
        }, true);
        // ESC closes the customizer too.
        window.addEventListener('keydown', function(e){
          if (!phone) return;
          if (e && e.key === 'Escape' && phone.style.display !== 'none') closeColorizer(e);
          // Extra shortcut: Ctrl+W / Cmd+W closes the customizer (does not close the tab).
          if (e && (e.ctrlKey || e.metaKey) && (e.key === 'w' || e.key === 'W') && phone.style.display !== 'none') {
            closeColorizer(e);
          }
        });
      }
    });
