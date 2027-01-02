# dsh-fast-get-model

**Version: 0.2.3**

**DSH: `>=0.3.0-rc.1 <0.4.0`** (tested on `0.3.0-rc.5`; see `engines.dsh` and `dsh.compatibility` in `package.json`).

[Русский](README.md) | [中文](README.zh.md) | **English**

A DeepSeek Harness plugin: hovering over the composer's model selector shows a horizontal tooltip with the three most recently selected models (excluding the current one). Clicking a model immediately switches the session to it.

Double-clicking the stock access-level selector in the composer toggles the
current session between `danger-full-access` and the last ordinary mode, without
an extra confirmation dialog. A regular click still opens the access-level menu,
where another mode can be selected.

## Features

- **Quick model selection:** hover over the model selector and click one of the three most recent models.
- **Access level:** double-click the selector to toggle Full access on/off; a single click opens the menu.

Detailed notes, changelog, and technical details:
[English](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/DETAILS.en.md).

## Installation

First install DeepSeek Harness (DSH) `>=0.3.0-rc.1 <0.4.0` (tested on `0.3.0-rc.5`) and make sure the `dsh` command is available in `PATH`:

```sh
dsh --version
```

Then, from the repository root, install the plugin into the desired profile (for example, `web`):

```sh
dsh plugin --profile web add ./
```

After installation, restart DSH (or refresh the UI if the plugin is already loaded by the host).

## Screenshot

![Tooltip with the three most recent models above the model selector](https://raw.githubusercontent.com/sozercaniekosmosa/dsh-fast-get-model/main/assets/screenshot-2-tooltip-hover.png)
