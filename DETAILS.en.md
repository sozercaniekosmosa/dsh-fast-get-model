# dsh-fast-get-model — details

## What the plugin does

`dsh-fast-get-model` adds a quick model switcher to the DeepSeek Harness (DSH) composer. Hovering over the stock model selector button opens a horizontal tooltip with the three most recently used models, excluding the current one. Clicking an entry switches the session to that model.

Double-clicking the stock access-level selector switches the current session to `danger-full-access` immediately, without a separate confirmation dialog. A regular click remains the host's own action: it opens the menu, where another access level can be selected.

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
- A regular click still opens the host's access-level menu; choosing another mode there leaves Full access. The selector is not locked or replaced.
- Hovering the selector adds "Двойной клик — включить полный доступ" to its native tooltip while preserving the host's own description.
- Another double click while Full access is already active does nothing. A failed switch shows a floating message with the error code and text.

## Technical details

- The client half lives in `client.js`, the host stub in `index.js` (required for the bundle loader row), and the bundle patch in `cordis.patch.yml`.
- The plugin registers one entry in the `conversation.input.left` slot with two invisible anchors: one for the model tooltip and one for intercepting a double click on the stock access-level button. It finds the model selector via `button[aria-haspopup="menu"] [data-model-id]` and the access-level trigger via `[data-slot="conversation.input.permission"] button`, both inside `[data-composer-card]`. Each binding is refreshed by a `MutationObserver` when the DOM changes.
- A native `dblclick` listener on the stock access-level button handles the shortcut. The plugin reads the session's `permissions` projection through the standard `useProjection` hook and ignores double clicks when Full access is already active, with a secondary mouse button or modifier, or while a switch is already running. Normal clicks, the host menu, and the host's `disabled` state are not intercepted: the two stock clicks briefly open and close the menu, then the plugin performs the switch.
- Switching uses `/permission danger-full-access` through the `sessions` service, the same path as the stock composer, but without its confirmation.
- The plugin appends the double-click hint to the button's `title` attribute while preserving the host's original text. The hint is removed when Full access is active, and a `MutationObserver` re-applies it if React overwrites `title`.
- A switching failure is shown in a floating message above the access-level button; it is dismissed on scroll or window resize.
- The tooltip is rendered with `ReactDOM.createPortal` into `document.body`, positioned above the button (or below it when there is not enough room on top), and clamped to the window width.
- Hiding is delayed by 160 ms so the pointer can move onto the tooltip and click a model; clicking the selector button itself, scrolling, or resizing the window hides the tooltip immediately.
- While switching, chips in the tooltip are disabled; switching errors are shown inside the tooltip.
- The plugin has no third-party dependencies.

## Installation

DeepSeek Harness (DSH) and a `dsh` command available in `PATH` are required:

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
