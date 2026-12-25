    // Developer Log Viewer - must be initialized early
    (function initDevLogViewer(){
      var logContainer = null;
      // View logs: only current page/session (what we render in the DEV tab).
      var viewLogs = [];
      var maxViewLogs = 500;
      // Archive logs: persisted old + new (what we export).
      var archiveLogs = [];
      var maxArchiveLogs = 5000;
      var ARCHIVE_KEY = 'errl_dev_log_archive_v1';
      var persistTimer = null;
      var autoScroll = true;
      var originals = null;
      
      function init() {
        logContainer = document.getElementById('devLogViewer');
        if (!logContainer) {
          setTimeout(init, 100);
          return;
        }
        
        // Load persisted archive (do NOT show in the DEV tab; view stays session-only)
        try {
          var raw = localStorage.getItem(ARCHIVE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              archiveLogs = parsed
                .filter(function(x){ return x && typeof x.time === 'string' && typeof x.level === 'string' && typeof x.message === 'string'; })
                .slice(-maxArchiveLogs);
            }
          }
        } catch(_) {}

        // Clear button
        var clearBtn = document.getElementById('devLogClearBtn');
        if (clearBtn) {
          clearBtn.addEventListener('click', function() {
            // Clear view only (keeps persisted archive for export)
            viewLogs = [];
            updateDisplay();
          });
        }
        
        // Export button
        var exportBtn = document.getElementById('devLogExportBtn');
        if (exportBtn) {
          exportBtn.addEventListener('click', function() {
            var logText = archiveLogs.map(function(log) {
              // Export includes timestamps + level.
              var t = (log.time && log.time.indexOf('T') !== -1) ? log.time.split('T')[1].split('.')[0] : log.time;
              return '[' + t + '] [' + String(log.level || 'info').toUpperCase() + '] ' + String(log.message || '');
            }).join('\n');
            var blob = new Blob([logText], {type: 'text/plain'});
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'errl-dev-logs-' + new Date().toISOString().replace(/:/g, '-').split('.')[0] + '.txt';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function() { URL.revokeObjectURL(url); }, 100);
          });
        }
        
        // Auto-scroll checkbox
        var autoScrollCheckbox = document.getElementById('devLogAutoScroll');
        if (autoScrollCheckbox) {
          autoScrollCheckbox.addEventListener('change', function() {
            autoScroll = this.checked;
          });
        }
        
        // Intercept console methods to capture logs
        var originalLog = console.log;
        var originalWarn = console.warn;
        var originalError = console.error;
        originals = { log: originalLog, warn: originalWarn, error: originalError };
        // Expose originals so other scripts can log without recursion / duplication.
        // (Call these directly if you also call window.errlDevLog.add())
        window.__errlConsoleOriginals = originals;
        
        console.log = function() {
          originalLog.apply(console, arguments);
          addLog(Array.from(arguments).join(' '), 'info');
        };
        
        console.warn = function() {
          originalWarn.apply(console, arguments);
          addLog(Array.from(arguments).join(' '), 'warn');
        };
        
        console.error = function() {
          originalError.apply(console, arguments);
          addLog(Array.from(arguments).join(' '), 'error');
        };
        
        // Display any view logs that were added before initialization
        updateDisplay();
        addLog('Developer log viewer initialized', 'info');
      }
      
      function addLog(message, level) {
        level = level || 'info';
        var timestamp = new Date().toISOString();
        var entry = { time: timestamp, level: String(level), message: String(message) };

        // Persisted archive (old + new) used for export.
        archiveLogs.push(entry);
        if (archiveLogs.length > maxArchiveLogs) {
          archiveLogs = archiveLogs.slice(-maxArchiveLogs);
        }
        // Debounced persist to localStorage
        try {
          if (persistTimer) clearTimeout(persistTimer);
          persistTimer = setTimeout(function(){
            try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(archiveLogs)); } catch(_) {}
          }, 250);
        } catch(_) {}

        // View logs: current session only (shown in DEV tab)
        viewLogs.push(entry);
        if (viewLogs.length > maxViewLogs) {
          viewLogs.shift();
        }

        // Update display if container is ready; otherwise it'll render when init runs.
        if (logContainer) {
          updateDisplay();
        }
      }
      
      function updateDisplay() {
        if (!logContainer) return;
        
        if (viewLogs.length === 0) {
          logContainer.innerHTML = '<div style="opacity:0.6; text-align:center; padding:8px;">Logs will appear here...</div>';
          return;
        }
        
        // DEV tab shows current (session) logs only, without timestamps.
        var html = viewLogs.map(function(log) {
          var color = '#e5eef7';
          if (log.level === 'error') color = '#ff6b6b';
          else if (log.level === 'warn') color = '#ffd93d';
          else if (log.level === 'info') color = '#6bcf7f';
          
          return '<div style="color:' + color + '; margin-bottom:2px; word-break:break-word;">' + 
                 escapeHtml(String(log.message || '')) + 
                 '</div>';
        }).join('');
        
        logContainer.innerHTML = html;
        
        if (autoScroll) {
          logContainer.scrollTop = logContainer.scrollHeight;
        }
      }
      
      function escapeHtml(text) {
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }
      
      // Expose API
      window.errlDevLog = {
        add: addLog,
        // Clears DEV tab view only (export still contains old + new from archive).
        clear: function() { viewLogs = []; updateDisplay(); },
        getLogs: function() { return viewLogs.slice(); }
      };
      
      // Initialize when DOM is ready
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
      } else {
        init();
      }
    })();
    
    // Force minimized state immediately - runs before any other scripts
    (function(){
      const panel = document.getElementById('errlPanel');
      if (panel) {
        panel.classList.add('minimized');
        // CSS .errl-panel.minimized handles all styling with !important
      }
    })();
