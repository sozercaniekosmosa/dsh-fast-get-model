# Command templates

Use `PLUGIN`, `PKG`, `OWNER`, `REPO`, `VERSION` as placeholders. For this repository:

```bash
PLUGIN=dsh-fast-get-model
PKG=dsh-fast-get-model
OWNER=sozercaniekosmosa
REPO=dsh-fast-get-model
VERSION=<x.y.z>
```

## Release prep

```bash
cd <plugin-repo>
git status --short
git log --oneline -5
git remote -v
git tag
npm test                     # if the project defines it; otherwise verify pack contents
npm pack --pack-destination /tmp/pack-check
tar -tzf /tmp/pack-check/${PKG}-${VERSION}.tgz | sort
```

Expected package contents include:

```text
README.md
README.zh.md
README.en.md
DETAILS.md
DETAILS.zh.md
DETAILS.en.md
CHANGES.md
assets/
screenshots.json
index.js
client.js
cordis.patch.yml
package.json
package-lock.json
```

Plus `dist/` only if the plugin tracks a build. Must not include `.agents/`, `node_modules/`, or temporary tarballs.

## README and version checks

- README starts with title, then the version line (`**Версия: X.Y.Z**` in `README.md`), then language links, then Russian → Chinese → English sections.
- `DETAILS.md`, `DETAILS.zh.md`, `DETAILS.en.md` exist, are linked from README with absolute GitHub URLs, and are listed in `package.json → files`.
- Screenshots use absolute raw GitHub URLs (for this repo: `https://raw.githubusercontent.com/sozercaniekosmosa/dsh-fast-get-model/main/assets/...`).
- Prerequisites describe installing DSH itself (not Pi CLI/`piPath`) with copy-paste commands and a `PATH` note.
- Version is bumped in `package.json`, `package-lock.json` (root + `packages[""]`), and `CHANGES.md` has the release section instead of `## Unreleased`.
- DSH versioning is declared: `engines.dsh` and `dsh.compatibility.dsh` in `package.json` carry the same tested range (tested version = running `desktopVersion` in `~/.dsh/dsh-runtimes/dsh-primary-runtime/runtime.json` or `dsh --version`), `dshReleases` marks that version `compatible`, and all `README*`/`DETAILS*` state the range and tested version.

## README preview approval gate

Before any publishing command:

1. Show the final `README.md` text (all language sections) and mention `README.zh.md` / `README.en.md`.
2. Show the screenshots (render/open images if supported, plus paths/links).
3. Wait for explicit user approval. If changes are requested, edit and re-show.
4. Only after approval proceed to GitHub/npm/catalog/profile steps.

## GitHub

```bash
git add <intended files>
git status --short          # verify no .agents embedded repo or junk
git commit -m "Release ${PKG} ${VERSION}"
git tag v${VERSION}
git push origin main
git push origin v${VERSION}

cp /tmp/pack-check/${PKG}-${VERSION}.tgz .
gh release create v${VERSION} ./${PKG}-${VERSION}.tgz \
  --repo ${OWNER}/${REPO} \
  --title "v${VERSION} — <summary>" \
  --notes "<release notes>"
```

## npm pause/resume

```bash
npm whoami
npm view ${PKG}@${VERSION} version
npm publish --access public
# On E401/E404: stop here, keep the existing git commit/tag/release,
# give the user `npm login` + `npm publish --access public`, and wait for confirmation.
```

After the user confirms publication, verify and resume from the next unfinished step:

```bash
npm view ${PKG}@${VERSION} version dist.tarball
# If not visible yet, retry briefly (registry lag). Do not redo earlier steps.
# Then continue with the marketplace PR and local profile sync below.
```

## Marketplace PR

```bash
cd <awesome-dsh-plugin-clone>
git status --short
git fetch origin
git checkout -B update-${REPO}-${VERSION} origin/main

# edit only data/plugins/${OWNER}__${REPO}.yml

git add data/plugins/${OWNER}__${REPO}.yml
git commit -m "Update ${OWNER}/${REPO} card for ${VERSION}"
git push fork update-${REPO}-${VERSION}

gh pr create --repo awesome-dsh-plugin/awesome-dsh-plugin \
  --base main --head ${OWNER}:update-${REPO}-${VERSION} \
  --title "Update ${OWNER}/${REPO} card (${VERSION})" \
  --body "Update the plugin card for ${VERSION}. Release: https://github.com/${OWNER}/${REPO}/releases/tag/v${VERSION}"
```

## Local profile sync

```bash
TGZ=/path/to/${PKG}-${VERSION}.tgz

# Optional tools cache
if [ -d "$HOME/.dsh/tools/${PLUGIN}" ]; then
  cp "$TGZ" "$HOME/.dsh/tools/${PLUGIN}/"
fi

# Sync only profiles that actually depend on the plugin
for manifest in "$HOME"/.dsh/profiles/*/package.json; do
  [ -f "$manifest" ] || continue
  grep -q "\"${PLUGIN}\"" "$manifest" || continue
  profile=$(basename "$(dirname "$manifest")")
  dest="$HOME/.dsh/profiles/$profile/node_modules/${PLUGIN}"
  if [ -d "$dest" ]; then
    rm -rf "$dest"
    mkdir -p "$dest"
    tar -xzf "$TGZ" -C "$dest" --strip-components=1
    echo "updated $profile"
  fi
done

# Packaging clone refresh (only if the clone exists)
cd <packaging-clone>
git fetch origin
git reset --hard origin/main
git clean -fd -e '*.tgz'
cp "$TGZ" .
```

## Post-sync verification

```bash
node -p "require('./package.json').version"
for manifest in "$HOME"/.dsh/profiles/*/node_modules/${PLUGIN}/package.json; do
  [ -f "$manifest" ] && node -p "require('$manifest').version"
done
# New code marker in each installed client.js
grep -l "dsh-fast-get-model:history:v1" "$HOME"/.dsh/profiles/*/node_modules/${PLUGIN}/client.js 2>/dev/null
```

Remind the user to restart DSH after syncing modules.
