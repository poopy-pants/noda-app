#!/usr/bin/env node
// Build a signed Noda release that the in-app updater can install.
//
//   npm run release -- 0.2.0 "What's new in this version"
//
// 1. sets the version in package.json, src-tauri/tauri.conf.json and src-tauri/Cargo.toml
// 2. builds Noda.app + the DMG, signing the update with keys/noda-updater.key
// 3. puts everything to upload in release/v0.2.0/ (DMG, .app.tar.gz, latest.json)
//
// Then create a GitHub release tagged v0.2.0 at https://github.com/poopy-pants/noda-app/releases/new
// and attach the three files. Installed copies of Noda will offer the update the next time they open.
// Leave the version out to rebuild the current version.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = 'poopy-pants/noda-app'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const p = (...a) => path.join(root, ...a)
const fail = (msg) => {
  console.error(`\n✖ ${msg}\n`)
  process.exit(1)
}

const confPath = p('src-tauri', 'tauri.conf.json')
const conf = JSON.parse(fs.readFileSync(confPath, 'utf8'))
const current = conf.version
const [, , wanted, ...noteParts] = process.argv
const version = wanted ? wanted.replace(/^v/, '') : current
const notes = noteParts.join(' ').trim()

const parse = (v) => v.split('.').map(Number)
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`"${version}" isn't a version like 0.2.0`)
const newer = (a, b) => {
  const [x, y] = [parse(a), parse(b)]
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}
if (wanted && !newer(version, current)) fail(`${version} must be higher than the current version ${current}, or installed apps won't see it as an update`)

const keyPath = p('keys', 'noda-updater.key')
if (!fs.existsSync(keyPath)) fail(`Signing key missing at ${keyPath}. Without it, installed apps will refuse the update.`)

// 1. bump the version everywhere
if (version !== current) {
  conf.version = version
  fs.writeFileSync(confPath, JSON.stringify(conf, null, 2) + '\n')
  const pkgPath = p('package.json')
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  pkg.version = version
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
  const cargoPath = p('src-tauri', 'Cargo.toml')
  fs.writeFileSync(cargoPath, fs.readFileSync(cargoPath, 'utf8').replace(/^version = "[^"]*"/m, `version = "${version}"`))
  console.log(`Version ${current} → ${version}`)
}

// 2. build + sign
const bundleDir = p('src-tauri', 'target', 'release', 'bundle')
const cleanScratch = () => {
  const macDir = path.join(bundleDir, 'macos')
  if (fs.existsSync(macDir)) for (const f of fs.readdirSync(macDir)) if (/^rw\..*\.dmg$/.test(f)) fs.rmSync(path.join(macDir, f))
}
const env = {
  ...process.env,
  TAURI_SIGNING_PRIVATE_KEY: fs.readFileSync(keyPath, 'utf8'),
  TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '',
}
const build = () => execFileSync('npx', ['tauri', 'build', '--bundles', 'app,dmg'], { cwd: root, env, stdio: 'inherit' })
cleanScratch()
try {
  build()
} catch {
  // macOS sometimes holds the DMG's scratch disk a moment too long ("Resource busy"); one retry fixes it
  console.log('\nRetrying the DMG step once…\n')
  cleanScratch()
  try {
    build()
  } catch {
    fail('The build failed — see the messages above.')
  }
}

// 3. collect the files to upload
const arch = process.arch === 'arm64' ? 'aarch64' : 'x64'
const platform = process.arch === 'arm64' ? 'darwin-aarch64' : 'darwin-x86_64'
const tarball = path.join(bundleDir, 'macos', 'Noda.app.tar.gz')
const sig = tarball + '.sig'
const dmg = path.join(bundleDir, 'dmg', `Noda_${version}_${arch}.dmg`)
for (const f of [tarball, sig, dmg]) if (!fs.existsSync(f)) fail(`Expected build output is missing: ${f}`)

const tag = `v${version}`
const outDir = p('release', tag)
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })
const tarName = `Noda_${version}_${arch}.app.tar.gz`
fs.copyFileSync(tarball, path.join(outDir, tarName))
fs.copyFileSync(dmg, path.join(outDir, path.basename(dmg)))
const latest = {
  version,
  notes: notes || `Noda ${version}`,
  pub_date: new Date().toISOString(),
  platforms: {
    [platform]: {
      signature: fs.readFileSync(sig, 'utf8').trim(),
      url: `https://github.com/${REPO}/releases/download/${tag}/${tarName}`,
    },
  },
}
fs.writeFileSync(path.join(outDir, 'latest.json'), JSON.stringify(latest, null, 2) + '\n')

console.log(`
✔ Noda ${version} is ready in release/${tag}/

Publish it:
  1. Open https://github.com/${REPO}/releases/new
  2. Tag: ${tag}   Title: Noda ${version}
  3. Attach all three files from release/${tag}/:
       latest.json
       ${tarName}
       ${path.basename(dmg)}
  4. Publish (not as a draft or pre-release).

Installed copies of Noda will offer the update next time they open.
`)
