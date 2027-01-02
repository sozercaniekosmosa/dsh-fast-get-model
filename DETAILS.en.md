# dsh-fast-get-model — details

## What the plugin does

`dsh-fast-get-model` adds a quick model switcher to the DeepSeek Harness (DSH) composer. Hovering over the stock model selector button opens a horizontal tooltip with the three most recently used models, excluding the current one. Clicking an entry switches the session to that model.

Double-clicking the stock access-level selector toggles the current session between `danger-full-access` and the last ordinary preset, without a separate confirmation dialog. A regular click remains the host's own action: it opens the menu, where another access level can be selected.

## Features

- Shows up to three recent models (MRU) in a horizontal tooltip above the model selector.
- Excludes the current model from the list.
- Stores history globally in `localStorage` under the key `dsh-fast-get-model:history:v1`, up to 20 entries.
- Prevents duplicates: the same model (including `Fast` variants, for example `DeepSeek V4.1 Flash 1214` and `DeepSeek V4.1 Flash 1214 Fast`) is stored once. Selecting it again removes the old entry and puts the new one at the top of the list.
- The current model enters history automatically once another model is selected.
- The tooltip is attached to the real model selector button in the composer, so it works in normal sessions and on the start screen of a new session.
- Switching goes through the shared `modelDirectories` client service, so the state stays in sync with the stock model menu and the `/model` command.
- If a model is selected in another DSH tab, history syncs through the `storage` event.
- Double-clicking the stock access-level selector switches the current session to `danger-full-access` without choosing an item from the menu or a confirmation dialog.
- A double click while Full access is active returns this session's last ordinary preset, or the host catalog's ordinary default when the previous value is unknown (for example, the session was already in Full access when this tab first opened it).
- A regular click still opens the host's access-level menu, where any other mode can be selected. The selector is not locked or replaced.
- Hovering the selector adds "Двойной клик — включить полный доступ" to its native tooltip, or "Двойной клик — выйти из полного доступа" while Full access is active, while preserving the host's own description.
- A double click is recognized from two ordinary clicks within 800 ms and 10 px. This works even when the browser emits no native `dblclick` event and is unaffected by React replacing the stock button. A failed switch shows a floating message with the error code and text.

## Technical details

- The client half lives in `client.js`, the host stub in `index.js` (required for the bundle loader row), and the bundle patch in `cordis.patch.yml`.
- The plugin registers one entry in the `conversation.input.left` slot with two invisible anchors: one for the model tooltip and one for access to the composer. It finds the model selector via `button[aria-haspopup="menu"] [data-model-id]` and the access-level trigger via `[data-slot="conversation.input.permission"] button`, both inside `[data-composer-card]`. The bindings used for the hint and model tooltip are refreshed by a `MutationObserver` when the DOM changes.
- A delegated `click` listener in the capture phase on `document` handles the shortcut: it checks that both primary clicks target the access-level button of the same composer and compares their time and coordinates. The plugin reads the session's `permissions` projection through the standard `useProjection` hook, and also remembers the preset confirmed by a successful `/permission` command (key `dsh-fast-get-model:permission-commanded:v1:<id>` in `sessionStorage`): in seeded sessions the client projection can lag the host and keep showing the seed preset after the host has switched, so the command-confirmed preset counts as effective until the projection itself moves, instead of repeating the same command on every double click. It ignores secondary mouse buttons, modifiers, keyboard activation, the host's `disabled` state, and a switch already in progress. The stock click handler is not intercepted: the first click opens the menu, the second closes it, and then the plugin performs the switch.
- Switching uses `/permission <preset>` through the `sessions` service, the same path as the stock composer, but without its confirmation. Enabling Full access targets `danger-full-access`; leaving it restores this session's last ordinary preset. The plugin stores that preset in `sessionStorage` under the session id (falling back to module memory when storage is unavailable), so it survives switching sessions and reloading the tab. Before restoring, it validates the preset against the live `permissionPresets` catalog; when the preset is absent or no longer offered, it uses the catalog's ordinary `defaultPreset`, falling back to `workspace-write` if the catalog is unavailable. The derived `custom` and experimental `auto` values are never selected as restore targets.
- If the access mode changes while the plugin is still resolving the target (for example while reading the catalog), the pending activation is cancelled before it sends a command, so it cannot overwrite a newer user selection.
- The plugin appends the double-click hint to the button's `title` attribute while preserving the host's original text. Full access shows the exit hint, and a `MutationObserver` restores the current hint if React overwrites `title`.
- A switching failure is shown in a floating message above the access-level button; it is dismissed on scroll or window resize.
- The tooltip is rendered with `ReactDOM.createPortal` into `document.body`, positioned above the button (or below it when there is not enough room on top), and clamped to the window width.
- Hiding is delayed by 160 ms so the pointer can move onto the tooltip and click a model; clicking the selector button itself, scrolling, or resizing the window hides the tooltip immediately.
- While switching, chips in the tooltip are disabled; switching errors are shown inside the tooltip.
- The plugin has no third-party dependencies.

## Installation

DeepSeek Harness (DSH) `>=0.3.0-rc.1 <0.4.0` (tested on `0.3.0-rc.5`; the range is declared via `engines.dsh` and `dsh.compatibility.dsh` in `package.json`) and a `dsh` command available in `PATH` are required:

```sh
dsh --version
```

Install from the repository root into the `web` profile:

```sh
dsh plugin --profile web add ./
```

After installation, restart DSH or refresh the UI if the plugin is already loaded by the host.

## Uninstall and history reset

Remove the plugin from the DSH profile using the standard DSH tooling and restart DSH. To clear model history, delete the `dsh-fast-get-model:history:v1` key from `localStorage` in the browser/DSH window.

## Changelog

See [CHANGES.md](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/CHANGES.md).
