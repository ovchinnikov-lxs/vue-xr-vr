---
name: release
description: Cut a release of vue-xr-ui, @vue-xr-ui/tokens and @vue-xr-ui/nuxt (changesets → version bump → CI publishes to npm, tags, GitHub Release). Also how to write a changeset.
---

# Release

## Changesets, on every user-facing change

Write `.changeset/<short-kebab-name>.md` in the same commit as the change:

```md
---
'vue-xr-ui': patch
---

XrSlider: a poke at the very end of the track now reaches `max`.
```

- Since 1.0: breaking change → `major`, new API → `minor`, fix → `patch`.
- `vue-xr-ui`, `@vue-xr-ui/tokens` and `@vue-xr-ui/nuxt` are a fixed group: one version.
- Write for users of the library: what changed for them, not how.
- Not for: playground, docs, tests, CI only changes.

## Cutting a release

One release = version bump + npm + all sites, in one run of the Release
workflow (`.github/workflows/release.yml`). Do not run `changeset version`
by hand.

1. `git pull`; CI on the `develop` head must be green.
2. Dry run: `gh api -X POST repos/ovchinnikov-lxs/vue-xr-vr/actions/workflows/release.yml/dispatches -f ref=develop -f 'inputs[ref]=develop' -f 'inputs[dry_run]=true'`.
   Its summary shows the commits, the next version and its CHANGELOG section.
3. Ask Aleksandr in plain words (a minor or major: say what goes out), then
   the same call with `dry_run=false`. With pending changesets it commits
   `Release vX.Y.Z` (`changeset version`) on top of the `develop` head and
   fast-forwards `develop` and `main` to it; with none it only moves `main`.
4. CI on `main` (`release` job in ci.yml, after check and e2e) runs
   `changeset publish`: publishes versions not on npm, pushes tags, then
   `scripts/github-release.mjs` adds `vX.Y.Z` and the GitHub Release.
   Vercel deploys the playground, docs and demo app from `main`.
   If only a Vercel preview status is red (the free plan rate-limits
   deploys), ask Aleksandr; with his yes add `-f 'inputs[ignore_vercel]=true'`
   to that one run. Never use it on your own.
5. Verify: the job log, `npm view vue-xr-ui version`, the Release page, the
   three Vercel production deploys. `git pull` (develop got the release
   commit). Tell Aleksandr in Russian with links.

## Needs from Aleksandr (once)

- npm organization `vue-xr-ui` (for the `@vue-xr-ui` scope).
- Trusted publishing (OIDC) on npmjs.com, per package (`vue-xr-ui` and
  `@vue-xr-ui/tokens`), set up 2026-12-05: GitHub Actions, user
  `ovchinnikov-lxs`, repository `vue-xr-vr`, workflow `ci.yml`, environment
  empty, "Allow npm publish". There is no npm token anywhere: the release job
  publishes with the job's OIDC token (npm >= 11.5.1, installed in the job).
  npm checks `repository.url` in package.json against the repo. A wrong form
  shows only at publish time (E404 / ENEEDAUTH). Renaming ci.yml breaks
  publishing until both trusted publishers are edited on npmjs.com. Every
  change there asks for Aleksandr's security key.
- `@vue-xr-ui/nuxt` (added 2026-12-14, #86) did not exist on npm, and npm
  trusted publishing can only be set up for a package that exists. Before
  the first release that ships it, Aleksandr creates it once (a plain
  `npm publish --access public` of the built packages/nuxt from his machine,
  as `ovchinnikov-alexander`), then adds the same trusted publisher as above.
  Without that, `changeset publish` fails on it (E404) after publishing the
  other two. Check with `npm view @vue-xr-ui/nuxt` before the dry run.

## Check the package before releasing something big

```bash
cd packages/vue-xr-ui && pnpm pack --pack-destination /tmp
tar tzf /tmp/vue-xr-ui-*.tgz   # dist/, README, LICENSE, package.json with dist exports
```
