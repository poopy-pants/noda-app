import fs from 'fs';
import { execSync } from 'child_process';

const bump = process.argv[2] || 'patch'; // patch (0.1.1), minor (0.2.0), or major (1.0.0)
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
let [major, minor, patch] = pkg.version.split('.').map(Number);

if (bump === 'major') { major++; minor = 0; patch = 0; }
else if (bump === 'minor') { minor++; patch = 0; }
else { patch++; }

const next = `${major}.${minor}.${patch}`;

// Update package.json
pkg.version = next;
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');

// Update src-tauri/tauri.conf.json
const tauriPath = 'src-tauri/tauri.conf.json';
const tauri = JSON.parse(fs.readFileSync(tauriPath, 'utf8'));
tauri.version = next;
fs.writeFileSync(tauriPath, JSON.stringify(tauri, null, 2) + '\n');

// Commit, tag, and push everything to GitHub
execSync('git add -A', { stdio: 'inherit' });
execSync(`git commit -m "Release v${next}"`, { stdio: 'inherit' });
execSync(`git tag v${next}`, { stdio: 'inherit' });
execSync('git push && git push --tags', { stdio: 'inherit' });

console.log(`\n🚀 Released v${next}! GitHub Actions is now building your installers.`);
