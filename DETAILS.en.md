# dsh-fast-get-model — details

## What the plugin does

`dsh-fast-get-model` adds a quick model switcher to the DeepSeek Harness (DSH) composer. Hovering over the stock model selector button opens a horizontal tooltip with the three most recently used models, excluding the current one. Clicking an entry switches the session to that model.

## Features

- Shows up to three recent models (MRU) in a horizontal tooltip above the model selector.
- Excludes the current model from the list.
- Stores history globally in `localStorage` under the key `dsh-fast-get-model:history:v1`, up to 20 entries.
- Prevents duplicates: the same model (including `Fast` variants, for example `DeepSeek V4.1 Flash 1214` and `DeepSeek V4.1 Flash 1214 Fast`) is stored once. Selecting it again removes the old entry and puts the new one at the top of the list.
- The current model enters history automatically once another model is selected.
- The tooltip is attached to the real model selector button in the composer, so it works in normal sessions and on the start screen of a new session.
- Switching goes through the shared `modelDirectories` client service, so the state stays in sync with the stock model menu and the `/model` command.
- If a model is selected in another DSH tab, history syncs through the `storage` event.

## Technical details

- The client half lives in `client.js`, the host stub in `index.js` (required for the bundle loader row), and the bundle patch in `cordis.patch.yml`.
- The plugin registers an invisible entry in the `conversation.input.left` slot and locates the selector button via `button[aria-haspopup="menu"] [data-model-id]` inside `[data-composer-card]`. A `MutationObserver` re-binds it when the DOM changes.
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
