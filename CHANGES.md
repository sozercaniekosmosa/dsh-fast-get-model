# Changelog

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
