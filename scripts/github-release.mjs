// Tags and creates GitHub Releases once a version is on npm: the current
// one, and any earlier one still missing. The fixed group (vue-xr-ui, @vue-xr-ui/tokens, @vue-xr-ui/nuxt) shares a version, so
// one release per version is made, tagged v<version>, with that version's
// section of the vue-xr-ui CHANGELOG as notes.
//
// Whether a version is released is decided by npm, not by local tags:
// `changeset publish` creates its tags as annotated tags, which fail without
// a git identity, and pushing them with GITHUB_TOKEN can be refused, so a run
// could publish to npm and leave no tag behind. This script repairs that on
// the next run.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8' }).trim()
const ok = (cmd, args) => {
  try {
    sh(cmd, args)
    return true
  } catch {
    return false
  }
}

const version = JSON.parse(readFileSync('packages/vue-xr-ui/package.json', 'utf8')).version
// Right after `changeset publish` the registry can still answer 404 for the
// new version (0.2.0 did 2 s after publishing; 0.3.0 still did a minute
// later), so ask for up to five minutes.
const onNpm = () => ok('npm', ['view', `vue-xr-ui@${version}`, 'version'])
let published = onNpm()
for (let i = 0; !published && process.env.CI && i < 30; i++) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10_000)
  published = onNpm()
}
if (!published) {
  console.log(`vue-xr-ui@${version} is not on npm: nothing to release.`)
  process.exit(0)
}

// Every version in the CHANGELOG that is on npm and has no GitHub Release
// yet gets one, oldest first: a run that published but failed to make its
// release (1.1.0: GITHUB_TOKEN got 403) is repaired by the next run, even
// after a newer version shipped.
const changelog = 'packages/vue-xr-ui/CHANGELOG.md'
const text = existsSync(changelog) ? readFileSync(changelog, 'utf8') : ''
const notesFor = (v) => {
  const start = text.indexOf(`## ${v}\n`)
  if (start < 0) return `Release ${v}`
  const rest = text.slice(start + 1)
  const end = rest.search(/\n## \d/)
  return rest.slice(rest.indexOf('\n') + 1, end < 0 ? undefined : end).trim()
}
// npm prints a bare string, not an array, for a package with one version.
const npmVersions = new Set([].concat(JSON.parse(sh('npm', ['view', 'vue-xr-ui', 'versions', '--json']))))
const released = new Set(sh('gh', ['release', 'list', '--limit', '200', '--json', 'tagName', '--jq', '.[].tagName']).split('\n'))
const versions = [...text.matchAll(/^## (\d+\.\d+\.\d+)$/gm)].map((m) => m[1]).reverse()
if (!versions.includes(version)) versions.push(version)

for (const v of versions) {
  const tag = `v${v}`
  if (released.has(tag)) continue
  if (!npmVersions.has(v) && v !== version) continue
  // Tag the commit that set this version (the one that added it to
  // package.json), not whatever HEAD is now. The tag is created by the
  // Releases API (--target): a git push of a tag with GITHUB_TOKEN is
  // refused when the tagged commit touches .github/workflows.
  const commits = sh('git', ['log', '--format=%H', '-S', `"version": "${v}"`, '--', 'packages/vue-xr-ui/package.json']).split('\n').filter(Boolean)
  const commit = commits.at(-1)
  if (!commit) {
    console.log(`::warning::No commit sets version ${v}: release ${tag} skipped.`)
    continue
  }
  const notes = `${notesFor(v)}\n\n\`\`\`bash\npnpm add vue-xr-ui@${v}\n\`\`\``
  // Only the newest one is marked latest.
  const latest = v === version ? [] : ['--latest=false']
  sh('gh', ['release', 'create', tag, '--title', tag, '--notes', notes, '--target', commit, ...latest])
  console.log(`Created release ${tag}.`)
}
