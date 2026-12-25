// dsh-fast-get-model — client half.
//
// Registers an invisible session-scoped slot entry in the composer toolbar.
// It finds the real model-selector trigger button inside the same
// [data-composer-card], attaches hover handlers to it, and portals a tooltip
// showing the last three selected models (MRU) excluding the current one.
//
// History lives in localStorage so it is shared across sessions and reloads.
// Clicking a chip selects that model through the official client service
// `modelDirectories`, keeping the stock model menu and /model in sync.
window.__ModuleLoader__.load({
  id: 'dsh-fast-get-model',
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var React = require('react');
    var ReactDOM = require('react-dom');
    var h = React.createElement;
    var useState = React.useState;
    var useEffect = React.useEffect;
    var useRef = React.useRef;
    var useCallback = React.useCallback;
    var useSyncExternalStore = React.useSyncExternalStore;

    var LS_KEY = 'dsh-fast-get-model:history:v1';
    var MAX_ITEMS = 20;
    var SHOW_COUNT = 3;
    var HIDE_DELAY_MS = 160;

    /* ------------------------------------------------------------- history -- */

    /**
     * Display identity of one model. A trailing "Fast" suffix (for example
     * "DeepSeek V4.1 Flash 1214 Fast" next to "DeepSeek V4.1 Flash 1214")
     * names the same base model for the recent-models list, so both variants
     * share one identity and can never be shown as duplicates.
     */
    function normalizeModelName(value, fallback) {
      var text = typeof value === 'string' && value.trim() !== ''
        ? value
        : (typeof fallback === 'string' ? fallback : '');
      return String(text)
        .trim()
        .toLowerCase()
        .replace(/[\s_-]*\(?\s*fast\s*\)?$/, '')
        .trim();
    }

    function entryKey(entry) {
      var name = typeof entry.name === 'string' && entry.name.trim() !== '' ? entry.name : entry.model;
      return normalizeModelName(name, entry.model);
    }

    function validEntry(entry) {
      return entry !== null && typeof entry === 'object'
        && typeof entry.provider === 'string' && entry.provider !== ''
        && typeof entry.model === 'string' && entry.model !== '';
    }

    function readStorage() {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return [];
        var raw = window.localStorage.getItem(LS_KEY);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        var out = [];
        var seen = Object.create(null);
        for (var i = 0; i < parsed.length && out.length < MAX_ITEMS; i++) {
          var item = parsed[i];
          if (!validEntry(item)) continue;
          var copy = {
            provider: item.provider,
            model: item.model,
            name: typeof item.name === 'string' && item.name !== '' ? item.name : item.model,
          };
          var key = entryKey(copy);
          if (seen[key] === true) continue;
          seen[key] = true;
          out.push(copy);
        }
        return out;
      } catch (e) {
        return [];
      }
    }

    var historyState = { items: readStorage() };
    var historyListeners = new Set();

    function getHistory() {
      return historyState;
    }

    function subscribeHistory(listener) {
      historyListeners.add(listener);
      return function () { historyListeners.delete(listener); };
    }

    function emitHistory() {
      historyListeners.forEach(function (listener) {
        try { listener(); } catch (e) { /* other listeners still run */ }
      });
    }

    function saveHistory(items) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(LS_KEY, JSON.stringify(items));
        }
      } catch (e) { /* storage may be unavailable */ }
    }

    function recordModel(entry) {
      if (!validEntry(entry)) return;
      var name = typeof entry.name === 'string' && entry.name !== '' ? entry.name : entry.model;
      var key = entryKey(entry);
      var items = historyState.items;
      var first = items[0];
      if (first !== undefined && entryKey(first) === key && first.name === name
        && first.model === entry.model && first.provider === entry.provider) return;
      var next = [{ provider: entry.provider, model: entry.model, name: name }];
      for (var i = 0; i < items.length; i++) {
        var itemKey = entryKey(items[i]);
        if (itemKey !== key) next.push(items[i]);
      }
      next = next.slice(0, MAX_ITEMS);
      historyState = { items: next };
      saveHistory(next);
      emitHistory();
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', function (event) {
        if (event.key !== LS_KEY) return;
        historyState = { items: readStorage() };
        emitHistory();
      });
    }

    /* -------------------------------------------------------------- labels -- */

    function findModelName(groups, provider, model) {
      if (!Array.isArray(groups)) return undefined;
      for (var i = 0; i < groups.length; i++) {
        var group = groups[i];
        if (!group || group.id !== provider || !Array.isArray(group.models)) continue;
        for (var j = 0; j < group.models.length; j++) {
          var candidate = group.models[j];
          if (candidate && candidate.id === model) {
            return typeof candidate.name === 'string' && candidate.name !== '' ? candidate.name : model;
          }
        }
      }
      return undefined;
    }

    /* ----------------------------------------------------------- component -- */

    function ModelHistoryTooltip(props) {
      var directory = props.directory;
      var selectModel = props.select;
      var sessionId = props.sessionId;

      var state = useSyncExternalStore(
        function (listener) { return directory.subscribe(listener); },
        function () { return directory.getSnapshot(); },
      );
      var history = useSyncExternalStore(subscribeHistory, getHistory);

      var hostRef = useRef(null);
      var triggerRef = useRef(null);
      var hideTimer = useRef(null);
      var hoveringTooltip = useRef(false);
      var pressedInside = useRef(false);

      var visibleState = useState(false);
      var visible = visibleState[0];
      var setVisible = visibleState[1];
      var busyState = useState(null);
      var busyKey = busyState[0];
      var setBusyKey = busyState[1];
      var errorState = useState(null);
      var error = errorState[0];
      var setError = errorState[1];

      var current = state ? state.current : null;
      var groups = state && Array.isArray(state.groups) ? state.groups : [];
      var currentProvider = current ? current.provider : null;
      var currentModel = current ? current.model : null;
      var currentName = currentProvider !== null ? findModelName(groups, currentProvider, currentModel) : undefined;
      var currentKey = currentProvider !== null
        ? entryKey({ provider: currentProvider, model: currentModel, name: currentName !== undefined ? currentName : currentModel })
        : null;

      // Every model that becomes current enters the MRU history immediately;
      // the tooltip filters the current one back out, so after switching
      // away from A, A is at the top of the list.
      useEffect(function () {
        if (currentProvider === null || currentModel === null) return;
        recordModel({
          provider: currentProvider,
          model: currentModel,
          name: currentName !== undefined ? currentName : currentModel,
        });
      }, [currentProvider, currentModel, currentName]);

      var scheduleHide = useCallback(function () {
        if (hideTimer.current !== null) clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(function () {
          hideTimer.current = null;
          if (!hoveringTooltip.current) setVisible(false);
        }, HIDE_DELAY_MS);
      }, []);

      useEffect(function () {
        var host = hostRef.current;
        if (!host || typeof document === 'undefined') return undefined;
        var card = host.closest('[data-composer-card]');
        if (!card) return undefined;
        var trigger = null;

        function findTrigger() {
          // The trigger label carries data-model-id inside the menu button.
          var label = card.querySelector('button[aria-haspopup="menu"] [data-model-id]');
          return label ? label.closest('button') : null;
        }
        function cancelHide() {
          if (hideTimer.current !== null) {
            clearTimeout(hideTimer.current);
            hideTimer.current = null;
          }
        }
        function onEnter() {
          cancelHide();
          setError(null);
          setVisible(true);
        }
        function onLeave() {
          scheduleHide();
        }
        function onTriggerPress() {
          setVisible(false);
        }
        function bind() {
          var next = findTrigger();
          if (next === trigger) return;
          if (trigger !== null) {
            trigger.removeEventListener('mouseenter', onEnter);
            trigger.removeEventListener('mouseleave', onLeave);
            trigger.removeEventListener('mousedown', onTriggerPress);
            trigger.removeEventListener('click', onTriggerPress);
          }
          trigger = next;
          triggerRef.current = trigger;
          if (trigger !== null) {
            trigger.addEventListener('mouseenter', onEnter);
            trigger.addEventListener('mouseleave', onLeave);
            trigger.addEventListener('mousedown', onTriggerPress);
            trigger.addEventListener('click', onTriggerPress);
          }
        }
        function onWindowChange() {
          setVisible(false);
        }

        bind();
        var observer = new MutationObserver(bind);
        observer.observe(card, { childList: true, subtree: true });
        window.addEventListener('resize', onWindowChange);
        window.addEventListener('scroll', onWindowChange, true);
        return function () {
          observer.disconnect();
          window.removeEventListener('resize', onWindowChange);
          window.removeEventListener('scroll', onWindowChange, true);
          if (trigger !== null) {
            trigger.removeEventListener('mouseenter', onEnter);
            trigger.removeEventListener('mouseleave', onLeave);
            trigger.removeEventListener('mousedown', onTriggerPress);
            trigger.removeEventListener('click', onTriggerPress);
          }
          if (triggerRef.current === trigger) triggerRef.current = null;
          cancelHide();
        };
      }, [scheduleHide, sessionId]);

      var recent = [];
      var recentSeen = Object.create(null);
      for (var i = 0; i < history.items.length && recent.length < SHOW_COUNT; i++) {
        var item = history.items[i];
        var itemKey = entryKey(item);
        if (itemKey === currentKey || recentSeen[itemKey] === true) continue;
        recentSeen[itemKey] = true;
        var label = findModelName(groups, item.provider, item.model) || item.name || item.model;
        recent.push({
          key: itemKey,
          provider: item.provider,
          model: item.model,
          label: label,
        });
      }

      function pick(entry) {
        if (busyKey !== null) return;
        setError(null);
        setBusyKey(entry.key);
        Promise.resolve()
          .then(function () { return selectModel({ provider: entry.provider, model: entry.model }); })
          .then(function (result) {
            if (!result || result.ok === false) {
              var detail = '';
              if (result && result.error) {
                detail = (result.error.code ? result.error.code + ': ' : '') + (result.error.message || '');
              }
              setError(detail !== '' ? detail : 'Не удалось переключить модель');
              return;
            }
            hoveringTooltip.current = false;
            setVisible(false);
          })
          .catch(function (failure) {
            setError(failure && failure.message ? failure.message : String(failure));
          })
          .then(function () { setBusyKey(null); });
      }

      function onTooltipEnter() {
        hoveringTooltip.current = true;
        if (hideTimer.current !== null) {
          clearTimeout(hideTimer.current);
          hideTimer.current = null;
        }
      }
      function onTooltipLeave() {
        hoveringTooltip.current = false;
        scheduleHide();
      }
      function onTooltipMouseDown(event) {
        // Keep focus in the composer while clicking a chip; the directory
        // selection call does not need focus on the trigger.
        event.preventDefault();
        pressedInside.current = true;
      }

      var tooltip = null;
      if (visible && recent.length > 0 && triggerRef.current !== null) {
        var rect = null;
        try { rect = triggerRef.current.getBoundingClientRect(); } catch (e) { rect = null; }
        if (rect !== null && rect.width > 0) {
          var gap = 8;
          var openBelow = rect.top < 72;
          var top = openBelow ? rect.bottom + gap : rect.top - gap;
          var transform = openBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';
          var centerX = rect.left + rect.width / 2;
          var halfWidth = 230;
          var left = centerX;
          if (typeof window !== 'undefined') {
            if (window.innerWidth > halfWidth * 2) {
              left = Math.min(Math.max(centerX, halfWidth + 8), window.innerWidth - halfWidth - 8);
            } else {
              left = window.innerWidth / 2;
            }
          }
          tooltip = ReactDOM.createPortal(
            h('div', {
              role: 'tooltip',
              'data-dsh-fast-get-model': 'tooltip',
              onMouseEnter: onTooltipEnter,
              onMouseLeave: onTooltipLeave,
              onMouseDown: onTooltipMouseDown,
              style: {
                position: 'fixed',
                zIndex: 3000,
                top: top + 'px',
                left: left + 'px',
                transform: transform,
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                gap: '6px',
                maxWidth: 'calc(100vw - 24px)',
                padding: '6px',
                borderRadius: '10px',
                background: 'var(--dsw-alias-bg-overlay, #242428)',
                border: '1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.14))',
                boxShadow: '0 6px 20px rgba(0, 0, 0, 0.35)',
                color: 'var(--dsw-alias-label-primary, #e6e6e8)',
                fontFamily: 'inherit',
                fontSize: '12px',
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
                pointerEvents: 'auto',
              },
            },
            recent.map(function (entry) {
              var busy = busyKey === entry.key;
              return h('button', {
                key: entry.key,
                type: 'button',
                disabled: busyKey !== null,
                title: 'Переключить на ' + entry.label,
                onClick: function () { pick(entry); },
                onMouseEnter: function (event) {
                  if (!event.currentTarget.disabled) {
                    event.currentTarget.style.background = 'var(--dsw-alias-bg-hover, rgba(255, 255, 255, 0.10))';
                  }
                },
                onMouseLeave: function (event) {
                  event.currentTarget.style.background = busy
                    ? 'var(--dsw-alias-bg-hover, rgba(255, 255, 255, 0.08))'
                    : 'transparent';
                },
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  minWidth: 0,
                  maxWidth: '180px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.14))',
                  background: busy ? 'var(--dsw-alias-bg-hover, rgba(255, 255, 255, 0.08))' : 'transparent',
                  color: 'inherit',
                  fontFamily: 'inherit',
                  fontSize: '12px',
                  lineHeight: 1.5,
                  cursor: busyKey !== null ? 'default' : 'pointer',
                  opacity: busyKey !== null && !busy ? 0.55 : 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                },
              }, busy ? '… ' + entry.label : entry.label);
            }),
            error !== null && h('span', {
              role: 'status',
              style: {
                color: 'var(--dsw-alias-state-error-primary, #f87171)',
                fontSize: '11px',
                maxWidth: '180px',
                whiteSpace: 'normal',
              },
            }, error)),
            document.body,
          );
        }
      }

      return h(React.Fragment, null,
        h('span', {
          ref: hostRef,
          'data-dsh-fast-get-model': 'anchor',
          'aria-hidden': 'true',
          style: { display: 'none' },
        }),
        tooltip,
      );
    }

    /* --------------------------------------------------------------- plugin -- */

    exports.name = 'dsh-fast-get-model';
    exports.inject = ['slots', 'modelDirectories'];
    exports.apply = function (ctx) {
      ctx.slots.inject('conversation.input.left', function () {
        return ctx.slots.register({
          name: 'conversation.input.left',
          id: 'dsh-fast-get-model',
          order: 100,
          label: 'Recent model tooltip',
          inject: function (sessionId) {
            var directory = ctx.modelDirectories.directoryFor(sessionId);
            return {
              sessionId: sessionId,
              directory: directory.store,
              select: function (selection) { return directory.select(selection); },
            };
          },
        }, ModelHistoryTooltip);
      });
    };

    return module.exports;
  },
});
