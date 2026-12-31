# Changelog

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
