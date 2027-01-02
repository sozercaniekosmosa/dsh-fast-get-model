// dsh-fast-get-model — client half.
//
// Registers a session-scoped slot entry in the composer toolbar. It attaches a
// hover tooltip to the model-selector trigger showing the last three selected
// models (MRU) excluding the current one, and recognizes a double click on the
// stock access-level picker as a shortcut to toggle Full access.
//
// Double-clicking the access-level picker switches the current session directly
// to danger-full-access through the host's /permission command, without the
// stock confirmation dialog. A double click while Full access is active restores
// the last ordinary preset (or the host catalog's default when the previous one
// is unknown). The picker stays fully usable: a single click still opens its
// menu, and choosing another mode there leaves Full access.
//
// The double click is recognized from a delegated sequence of two primary
// clicks instead of a listener on the stock button. React may replace that
// button after the first click, and human double clicks may be slower than the
// browser's native dblclick threshold; neither must disable the shortcut.
//
// Model history lives in localStorage so it is shared across sessions and
// reloads. Clicking a chip selects that model through the official client
// service `modelDirectories`, keeping the stock model menu and /model in sync.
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
    var FULL_ACCESS_PRESET = 'danger-full-access';
    var FULL_ACCESS_HINT = 'Двойной клик — включить полный доступ';
    var FULL_ACCESS_LEAVE_HINT = 'Двойной клик — выйти из полного доступа';
    var HINT_SEPARATOR = ' · ';
    var DOUBLE_CLICK_WINDOW_MS = 800;
    var DOUBLE_CLICK_MAX_DISTANCE_PX = 10;
    var DEFAULT_RESTORE_PRESET = 'workspace-write';
    var REMEMBERED_PERMISSION_PREFIX = 'dsh-fast-get-model:permission-baseline:v1:';
    var COMMANDED_PERMISSION_PREFIX = 'dsh-fast-get-model:permission-commanded:v1:';

    function isSafePresetValue(value) {
      return typeof value === 'string'
        && value.length > 0
        && value.length <= 128
        && value.charAt(0) !== '/'
        && !/[\s\u0000-\u001f]/.test(value);
    }

    // Auto review is an experimental, separately acknowledged preset; derived
    // `custom` is not selectable. Neither is a safe implicit restore target.
    function isRestorablePreset(value) {
      return isSafePresetValue(value)
        && value !== 'custom'
        && value !== 'auto'
        && value !== FULL_ACCESS_PRESET;
    }

    function stripFullAccessHint(title) {
      var value = typeof title === 'string' ? title : '';
      var hints = [FULL_ACCESS_HINT, FULL_ACCESS_LEAVE_HINT];
      for (var i = 0; i < hints.length; i++) {
        var hint = hints[i];
        var suffix = HINT_SEPARATOR + hint;
        if (value === hint) value = '';
        else if (value.length >= suffix.length && value.slice(-suffix.length) === suffix) {
          value = value.slice(0, -suffix.length);
        }
      }
      return value;
    }

    // Add a native hover hint without discarding the access-level description
    // owned by the host. Re-applying is idempotent because every Host render
    // may overwrite the button's title attribute.
    function syncFullAccessHint(trigger, currentValue, disabled) {
      if (typeof trigger.getAttribute !== 'function') return;
      var title = trigger.getAttribute('title') || '';
      var base = stripFullAccessHint(title);
      var hint = currentValue === null || disabled
        ? ''
        : currentValue === FULL_ACCESS_PRESET
          ? FULL_ACCESS_LEAVE_HINT
          : FULL_ACCESS_HINT;
      var next = hint === '' ? base : base === '' ? hint : base + HINT_SEPARATOR + hint;
      if (next === '') {
        if (trigger.getAttribute('title') !== null) trigger.removeAttribute('title');
      } else if (title !== next) {
        trigger.setAttribute('title', next);
      }
    }

    // Labels for the stock presets, used only while the client projection
    // lags behind a preset this shortcut already confirmed (seeded
    // sessions): the picker then keeps showing the seed preset's label, so
    // a successful double click looks like nothing happened — the menu
    // opens and closes and the label never moves. The localized label the
    // host renders for a preset is learned from the picker itself whenever
    // the projection is authoritative; these built-in labels are only the
    // fallback for a preset the picker has not rendered yet in this tab.
    var FALLBACK_PRESET_LABELS_EN = {
      'read-only': 'Read Only',
      'workspace-write': 'Workspace Write',
      'danger-full-access': 'Full access',
    };
    var FALLBACK_PRESET_LABELS_RU = {
      'read-only': 'Только чтение',
      'workspace-write': 'Запись в рабочей области',
      'danger-full-access': 'Полный доступ',
    };

    function presetFallbackLabel(value) {
      var lang = '';
      try {
        if (typeof document !== 'undefined' && document.documentElement) {
          lang = document.documentElement.lang || '';
        }
        if (lang === '' && typeof navigator !== 'undefined') lang = navigator.language || '';
      } catch (e) { /* fall through to the conventional display name */ }
      var table = String(lang).toLowerCase().indexOf('ru') === 0
        ? FALLBACK_PRESET_LABELS_RU
        : FALLBACK_PRESET_LABELS_EN;
      if (table[value]) return table[value];
      return String(value).split('-').map(function (word) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      }).join(' ');
    }

    // The stock trigger renders its label as a text-only span between the
    // icon and chevron spans (those carry an svg). Find that span without
    // depending on a hashed CSS-module class name.
    function findTriggerLabel(trigger) {
      if (trigger === null || typeof trigger.querySelectorAll !== 'function') return null;
      var spans = trigger.querySelectorAll('span');
      for (var i = 0; i < spans.length; i++) {
        var span = spans[i];
        if (span.querySelector('svg') === null
          && typeof span.textContent === 'string' && span.textContent.trim() !== '') {
          return span;
        }
      }
      return null;
    }

    // The composer is mounted per session. Keep the last ordinary preset for
    // each session for this tab (sessionStorage survives a reload, the Map is
    // the fallback when storage is unavailable). Presets are re-validated
    // against the live host catalog before they are restored.
    var rememberedPermissions = new Map();

    function readRememberedPermission(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return null;
      var stored = null;
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          stored = window.sessionStorage.getItem(REMEMBERED_PERMISSION_PREFIX + sessionId);
        }
      } catch (e) { /* storage may be unavailable */ }
      if (isRestorablePreset(stored)) return stored;
      var cached = rememberedPermissions.get(sessionId);
      return isRestorablePreset(cached) ? cached : null;
    }

    function writeRememberedPermission(sessionId, preset) {
      if (typeof sessionId !== 'string' || sessionId === '' || !isRestorablePreset(preset)) return;
      rememberedPermissions.set(sessionId, preset);
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(REMEMBERED_PERMISSION_PREFIX + sessionId, preset);
        }
      } catch (e) { /* storage may be unavailable */ }
    }

    // The client `permissions` projection can lag the host in seeded
    // sessions: the host log already carries the new preset (re-selecting it
    // is a no-op there), while the picker and this shortcut keep reading the
    // seed value and send the same preset forever. Remember the last preset
    // a successful /permission command confirmed for the session and treat
    // it as effective until the projection itself moves again. Any safe
    // preset counts here, Full access included; `custom` never does.
    var commandedPermissions = new Map();

    function readCommandedPermission(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return null;
      var stored = null;
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          stored = window.sessionStorage.getItem(COMMANDED_PERMISSION_PREFIX + sessionId);
        }
      } catch (e) { /* storage may be unavailable */ }
      if (isSafePresetValue(stored) && stored !== 'custom') return stored;
      var cached = commandedPermissions.get(sessionId);
      return isSafePresetValue(cached) && cached !== 'custom' ? cached : null;
    }

    function writeCommandedPermission(sessionId, preset) {
      if (typeof sessionId !== 'string' || sessionId === ''
        || !isSafePresetValue(preset) || preset === 'custom') return;
      commandedPermissions.set(sessionId, preset);
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(COMMANDED_PERMISSION_PREFIX + sessionId, preset);
        }
      } catch (e) { /* storage may be unavailable */ }
    }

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

    /**
     * Turns a double click on the stock access-level picker into a direct
     * switch between Full access and the previous ordinary preset. Nothing
     * extra is rendered: the picker stays fully usable for a regular click, and
     * the Host's projection remains the source of truth for the current level.
     */
    function FullAccessShortcut(props) {
      var sessionId = props.sessionId;
      // `useProjection` is part of the current session-slot kit. Keep the
      // existing model tooltip usable if an older host lacks that hook.
      var selection = typeof props.useProjection === 'function'
        ? props.useProjection('permissions')
        : undefined;
      var currentValue = selection && typeof selection.currentValue === 'string'
        ? selection.currentValue
        : null;

      var hostRef = useRef(null);
      var triggerRef = useRef(null);
      var busyRef = useRef(false);
      var requestRef = useRef(0);
      var activeSessionRef = useRef(sessionId);
      var lastClickRef = useRef(null);
      var lastKnownValueRef = useRef(currentValue);
      // Localized picker labels learned from the stock trigger while the
      // projection is authoritative (see presetFallbackLabel above).
      var learnedLabelsRef = useRef(Object.create(null));
      var commandedState = useState(function () { return readCommandedPermission(sessionId); });
      var commandedValue = commandedState[0];
      var setCommandedValue = commandedState[1];
      // A preset confirmed by a successful command wins over a projection
      // that has not moved yet; once the projection changes again it is the
      // source of truth and clears the override (see the effect below).
      var overriding = commandedValue !== null && commandedValue !== currentValue;
      var effectiveValue = overriding ? commandedValue : currentValue;
      var effectiveValueRef = useRef(effectiveValue);
      effectiveValueRef.current = effectiveValue;
      var errorState = useState(null);
      var error = errorState[0];
      var setError = errorState[1];

      // A pending switch belongs to the session that started it. Changing the
      // session cancels its visible result on the newly selected session.
      useEffect(function () {
        if (activeSessionRef.current !== sessionId) {
          activeSessionRef.current = sessionId;
          requestRef.current += 1;
          busyRef.current = false;
          setError(null);
          setCommandedValue(readCommandedPermission(sessionId));
        }
        return function () {
          if (activeSessionRef.current === sessionId) requestRef.current += 1;
        };
      }, [sessionId]);

      // Remember the last ordinary preset so leaving Full access returns to
      // the mode the session actually had, even after switching sessions. A
      // projection change also invalidates any in-flight activation and starts
      // a fresh click sequence.
      useEffect(function () {
        if (lastKnownValueRef.current !== currentValue) {
          lastKnownValueRef.current = currentValue;
          // A projection that merely catches up to the preset a switch
          // already confirmed must not cancel that switch: leaving Full
          // access awaits the host catalog first, and a catch-up frame
          // landing during that await would otherwise abort the restore
          // silently (menu opens and closes, mode stays). Only a genuine
          // move to a different preset invalidates a pending switch.
          var caughtUp = commandedValue !== null && commandedValue === currentValue;
          if (!caughtUp) {
            requestRef.current += 1;
            busyRef.current = false;
          }
          // The projection moved: it outranks any remembered command result.
          if (commandedValue !== null && commandedValue !== currentValue) setCommandedValue(null);
        }
        if (isRestorablePreset(currentValue)) writeRememberedPermission(sessionId, currentValue);
        lastClickRef.current = null;
      }, [currentValue, sessionId]);

      // Keep the failure alert from floating over unrelated UI after scrolling.
      useEffect(function () {
        if (error === null || typeof window === 'undefined') return undefined;
        function dismiss() { setError(null); }
        window.addEventListener('resize', dismiss);
        window.addEventListener('scroll', dismiss, true);
        return function () {
          window.removeEventListener('resize', dismiss);
          window.removeEventListener('scroll', dismiss, true);
        };
      }, [error]);

      function activate() {
        if (busyRef.current || effectiveValue === null) return;
        var generation = ++requestRef.current;
        var fromValue = effectiveValue;
        busyRef.current = true;
        setError(null);

        var target;
        if (fromValue === FULL_ACCESS_PRESET) {
          var remembered = readRememberedPermission(sessionId);
          target = Promise.resolve().then(function () {
            return typeof props.resolveRestorePermission === 'function'
              ? props.resolveRestorePermission(remembered)
              : remembered || DEFAULT_RESTORE_PRESET;
          });
        } else {
          target = Promise.resolve(FULL_ACCESS_PRESET);
        }

        target
          .then(function (preset) {
            if (generation !== requestRef.current || effectiveValueRef.current !== fromValue) return null;
            if (!isSafePresetValue(preset) || preset === 'custom' || preset === fromValue) {
              setError('Не удалось переключить режим доступа: подходящий режим не найден');
              return null;
            }
            return Promise.resolve()
              .then(function () { return props.setPermission(preset); })
              .then(function (result) {
                if (generation !== requestRef.current) return;
                if (result && result.ok !== false) {
                  // The host confirmed this preset even if its projection
                  // frame has not reached the picker yet: remember it so the
                  // next double click toggles back instead of repeating the
                  // same switch.
                  writeCommandedPermission(sessionId, preset);
                  setCommandedValue(preset);
                  return;
                }
                if (!result || result.ok === false) {
                  var detail = '';
                  if (result && result.error) {
                    detail = (result.error.code ? result.error.code + ': ' : '') + (result.error.message || '');
                  }
                  setError('Не удалось переключить режим доступа' + (detail !== '' ? ': ' + detail : ''));
                }
              });
          })
          .catch(function (failure) {
            if (generation !== requestRef.current) return;
            setError('Не удалось переключить режим доступа: ' + (failure && failure.message ? failure.message : String(failure)));
          })
          .then(function () {
            if (generation === requestRef.current) busyRef.current = false;
          });
      }

      // Listen for the clicks themselves rather than for a dblclick on a
      // particular button node. React can replace that node after the first
      // click (the stock menu opens), and a slower human double click may not
      // produce a native dblclick at all. Delegation keeps both cases working.
      useEffect(function () {
        if (effectiveValue === null || typeof document === 'undefined') return undefined;

        function resetClickSequence() { lastClickRef.current = null; }
        function onKeyDown(event) {
          if (event.key === 'Escape') resetClickSequence();
        }
        function onClick(event) {
          if (event.button !== 0 || event.detail === 0
            || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
            lastClickRef.current = null;
            return;
          }
          var target = event.target instanceof Element ? event.target.closest('button') : null;
          var host = hostRef.current;
          var slot = target === null ? null : target.closest('[data-slot="conversation.input.permission"]');
          var card = host === null ? null : host.closest('[data-composer-card]');
          if (target === null || slot === null || card === null
            || slot.closest('[data-composer-card]') !== card) {
            lastClickRef.current = null;
            return;
          }
          if (target.disabled) {
            lastClickRef.current = null;
            return;
          }

          var last = lastClickRef.current;
          if (last !== null
            && event.timeStamp - last.time >= 0
            && event.timeStamp - last.time <= DOUBLE_CLICK_WINDOW_MS
            && Math.abs(event.clientX - last.x) <= DOUBLE_CLICK_MAX_DISTANCE_PX
            && Math.abs(event.clientY - last.y) <= DOUBLE_CLICK_MAX_DISTANCE_PX) {
            lastClickRef.current = null;
            activate();
            return;
          }
          lastClickRef.current = { time: event.timeStamp, x: event.clientX, y: event.clientY };
        }

        document.addEventListener('click', onClick, true);
        document.addEventListener('keydown', onKeyDown, true);
        if (typeof window !== 'undefined') window.addEventListener('blur', resetClickSequence);
        return function () {
          document.removeEventListener('click', onClick, true);
          document.removeEventListener('keydown', onKeyDown, true);
          if (typeof window !== 'undefined') window.removeEventListener('blur', resetClickSequence);
          lastClickRef.current = null;
        };
      }, [effectiveValue, sessionId]);

      // The stock permission slot is a single occupant, so keep its trigger
      // and only decorate its tooltip (plus, while a commanded preset
      // overrides a lagging projection, its label text). Click handling
      // above does not depend on this binding, so replacing the button can
      // no longer disable the shortcut.
      useEffect(function () {
        var host = hostRef.current;
        if (effectiveValue === null || !host || typeof document === 'undefined') return undefined;
        var card = host.closest('[data-composer-card]');
        if (!card) return undefined;
        var trigger = null;

        function findPermissionTrigger() {
          var candidates = card.querySelectorAll('[data-slot="conversation.input.permission"] button');
          for (var i = 0; i < candidates.length; i++) {
            if (candidates[i].closest('[data-composer-card]') === card) return candidates[i];
          }
          return null;
        }
        var writtenLabel = null;
        function detach() {
          if (trigger === null) return;
          // Undo a label overwrite still in place, if the host has not
          // already rendered over it.
          if (writtenLabel !== null) {
            if (writtenLabel.el.textContent === writtenLabel.text
              && currentValue !== null && learnedLabelsRef.current[currentValue]) {
              writtenLabel.el.textContent = learnedLabelsRef.current[currentValue];
            }
            writtenLabel = null;
          }
          trigger.removeAttribute('data-dsh-fast-get-model');
          syncFullAccessHint(trigger, null, true);
          if (triggerRef.current === trigger) triggerRef.current = null;
          trigger = null;
        }
        // While a commanded preset overrides a lagging projection, show
        // that preset's label on the stock trigger so the switch is
        // visible instead of an unexplained menu flash. When the
        // projection is authoritative the label is only learned from, never
        // touched, so React renders stay in charge.
        function syncTriggerLabel() {
          if (trigger === null) return;
          var labelEl = findTriggerLabel(trigger);
          if (labelEl === null) return;
          if (!overriding) {
            var text = labelEl.textContent;
            // Never learn our own overwrite back as the host's label: its
            // provenance (learned vs built-in fallback) is not the host's.
            var ownWrite = writtenLabel !== null && writtenLabel.el === labelEl
              && text === writtenLabel.text;
            if (!ownWrite && currentValue !== null
              && typeof text === 'string' && text.trim() !== '') {
              learnedLabelsRef.current[currentValue] = text;
            }
            return;
          }
          var desired = learnedLabelsRef.current[effectiveValue]
            || presetFallbackLabel(effectiveValue);
          if (labelEl.textContent !== desired) {
            labelEl.textContent = desired;
            writtenLabel = { el: labelEl, text: desired };
          }
        }
        function bind() {
          var next = findPermissionTrigger();
          if (next !== trigger) {
            detach();
            trigger = next;
            if (trigger !== null) {
              triggerRef.current = trigger;
              trigger.setAttribute('data-dsh-fast-get-model', 'full-access-trigger');
            }
          }
          if (trigger !== null) {
            syncFullAccessHint(trigger, effectiveValue, trigger.disabled);
            syncTriggerLabel();
          }
        }

        var observer = new MutationObserver(bind);
        observer.observe(card, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['title', 'disabled'],
        });
        bind();
        return function () {
          observer.disconnect();
          detach();
        };
      }, [currentValue, effectiveValue, sessionId]);

      var errorBubble = null;
      if (error !== null && triggerRef.current !== null && typeof document !== 'undefined') {
        var rect = null;
        try { rect = triggerRef.current.getBoundingClientRect(); } catch (e) { rect = null; }
        if (rect !== null && rect.width > 0) {
          var bubbleWidth = 300;
          var left = rect.left + rect.width / 2;
          if (typeof window !== 'undefined') {
            left = Math.min(
              Math.max(left, bubbleWidth / 2 + 12),
              Math.max(bubbleWidth / 2 + 12, window.innerWidth - bubbleWidth / 2 - 12),
            );
          }
          errorBubble = ReactDOM.createPortal(
            h('div', {
              role: 'alert',
              'data-dsh-fast-get-model': 'full-access-error',
              style: {
                position: 'fixed',
                zIndex: 3001,
                top: (rect.top - 8) + 'px',
                left: left + 'px',
                transform: 'translate(-50%, -100%)',
                boxSizing: 'border-box',
                width: 'max-content',
                maxWidth: 'min(300px, calc(100vw - 24px))',
                padding: '6px 8px',
                borderRadius: '8px',
                background: 'var(--dsw-alias-bg-overlay, #242428)',
                border: '1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.14))',
                boxShadow: '0 6px 20px rgba(0, 0, 0, 0.35)',
                color: 'var(--dsw-alias-state-error-primary, #f87171)',
                fontFamily: 'inherit',
                fontSize: '12px',
                lineHeight: 1.4,
                whiteSpace: 'normal',
                pointerEvents: 'none',
              },
            }, error),
            document.body,
          );
        }
      }

      return h(React.Fragment, null,
        h('span', {
          ref: hostRef,
          'data-dsh-fast-get-model': 'full-access-anchor',
          'aria-hidden': 'true',
          style: { display: 'none' },
        }),
        errorBubble,
      );
    }

    /** Entry point rendered by the composer slot. */
    function ComposerEnhancements(props) {
      return h(React.Fragment, null,
        h(FullAccessShortcut, props),
        h(ModelHistoryTooltip, props),
      );
    }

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
    exports.inject = ['slots', 'modelDirectories', 'sessions'];
    exports.apply = function (ctx) {
      function changePermission(sessionId, preset) {
        if (!isSafePresetValue(preset) || preset === 'custom') {
          return Promise.resolve({
            ok: false,
            error: { code: 'permission/invalid', message: 'Недопустимый режим доступа' },
          });
        }
        var binding = ctx.sessions.binding(sessionId);
        var live = binding && binding.session;
        if (!live) {
          return Promise.resolve({
            ok: false,
            error: { code: 'session/inactive', message: 'Сессия ещё не готова' },
          });
        }
        return Promise.resolve()
          .then(function () { return live.command('/permission ' + preset); })
          .then(function (result) {
            if (!result || result.ok === false) {
              return result || {
                ok: false,
                error: { code: 'permission/switch-failed', message: 'Не удалось переключить доступ' },
              };
            }
            if (!result.value || result.value.matched !== true) {
              return {
                ok: false,
                error: { code: 'permission/unavailable', message: 'Команда /permission недоступна' },
              };
            }
            return { ok: true };
          })
          .catch(function (failure) {
            return {
              ok: false,
              error: {
                code: 'permission/switch-failed',
                message: failure && failure.message ? failure.message : String(failure),
              },
            };
          });
      }

      // Full access is one-way through the command above: remember the previous
      // ordinary preset per session, and use the host catalog to validate it or
      // when that memory is empty (for example when the session was already in
      // Full access when this tab first opened it).
      function resolveRestorePermission(remembered) {
        var fallback = isRestorablePreset(remembered) ? remembered : DEFAULT_RESTORE_PRESET;
        var remote = null;
        try {
          remote = typeof ctx.get === 'function' ? ctx.get('remote.permissionPresets') : null;
          if ((!remote || typeof remote.catalog !== 'function') && typeof ctx.get === 'function') {
            var root = ctx.get('remote');
            if (root && root.permissionPresets) remote = root.permissionPresets;
          }
        } catch (failure) {
          remote = null;
        }
        if (!remote || typeof remote.catalog !== 'function') return Promise.resolve(fallback);
        return Promise.resolve(remote.catalog())
          .then(function (result) {
            if (!result || result.ok === false || !result.value) return fallback;
            var catalog = result.value;
            var candidates = [];
            var options = Array.isArray(catalog.options) ? catalog.options : [];
            for (var i = 0; i < options.length; i++) {
              var option = options[i];
              if (option && isRestorablePreset(option.value)) candidates.push(option.value);
            }
            if (candidates.length === 0) return null;
            if (isRestorablePreset(remembered) && candidates.indexOf(remembered) !== -1) {
              return remembered;
            }
            if (isRestorablePreset(catalog.defaultPreset)
              && candidates.indexOf(catalog.defaultPreset) !== -1) {
              return catalog.defaultPreset;
            }
            return candidates[0];
          })
          .catch(function () { return fallback; });
      }

      ctx.slots.inject('conversation.input.left', function () {
        return ctx.slots.register({
          name: 'conversation.input.left',
          id: 'dsh-fast-get-model',
          order: 100,
          label: 'Recent models and Full access shortcut',
          inject: function (sessionId) {
            var directory = ctx.modelDirectories.directoryFor(sessionId);
            return {
              sessionId: sessionId,
              directory: directory.store,
              select: function (selection) { return directory.select(selection); },
              setPermission: function (preset) { return changePermission(sessionId, preset); },
              resolveRestorePermission: resolveRestorePermission,
            };
          },
        }, ComposerEnhancements);
      });
    };

    return module.exports;
  },
});
