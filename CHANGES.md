# Changelog

## 0.2.3

- Add DSH versioning: declare the supported DeepSeek Harness range in `package.json` (`engines.dsh` and `dsh.compatibility.dsh`, `>=0.3.0-rc.1 <0.4.0`, tested on `0.3.0-rc.5`) and state it in all READMEs.
- Fix the Full access double-click shortcut in seeded Standard sessions again: while the client `permissions` projection lags the host, the stock picker kept showing the seed preset's label, so a successful double click looked like nothing happened (menu opens and closes, label unchanged). The plugin now syncs the picker label to the preset its command confirmed until the projection catches up (localized labels are learned from the picker itself while the projection is authoritative, with built-in fallbacks). Also, a projection merely catching up to the confirmed preset no longer cancels a pending exit from Full access while the restore catalog is being read.

## 0.2.2

- Fix the Full access double-click shortcut in seeded sessions whose client `permissions` projection lags the host (the picker keeps showing the seed preset while the host log already carries the new one): a preset confirmed by a successful `/permission` command is now remembered per session and treated as effective until the projection itself moves, so the next double click toggles back instead of repeating the same switch. The stock picker label itself is host state and is not changed by the plugin.

## 0.2.1

- Fix the Full access double-click shortcut after an access-mode change: the plugin now recognizes two primary clicks itself instead of relying on a native `dblclick` event and a listener bound to one button node. It works for slower double clicks and when React replaces the access-level button.
- Make the shortcut two-way. Double-clicking in Full access restores the last ordinary preset remembered for that session, validates it against the live catalog, and otherwise uses the catalog's ordinary default. The remembered preset survives reloads in the same tab.
- Cancel a pending restore when the access mode changes before its command is sent, show a mode-appropriate tooltip in Full access, and clear the remembered click sequence when the access mode changes.

## 0.2.0

- Add a **Full access** shortcut: double-click the stock access-level picker in the composer to switch the current session to `danger-full-access` immediately without the stock risk dialog. A normal click still opens the access-level menu, and the picker stays unlocked.
- Add a native hover hint about the double click to the access-level picker while preserving its stock title text.
- Show switching errors in a floating alert. Ignore repeated double clicks while the switch is in flight or Full access is already active.

## 0.1.1

- Standardize README: version at the top, language links, Russian → Chinese → English.
- Add `README.zh.md`, `README.en.md`, and `DETAILS.md` / `DETAILS.zh.md` / `DETAILS.en.md`.
- Use absolute raw GitHub screenshot URL so the image renders on npm.
- Include localized docs, `assets/`, `screenshots.json`, and `CHANGES.md` in the npm tarball.
- Add repository, homepage, and issues links to `package.json`.
- No functional plugin changes since 0.1.0.

## 0.1.0

- Initial release: hover tooltip over the composer model selector with the three most recent models.
- Global `localStorage` history (up to 20 entries) with duplicate prevention, including `Fast` variants.
- Model switching through the shared `modelDirectories` service.
