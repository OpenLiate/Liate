#!/usr/bin/env node
/**
 * OpenLiate Unified Version Synchronizer & Drift Checker
 * Bumps or verifies the version across all TypeScript, Python, Deno, WASM, and Docs version configs.
 *
 * Usage:
 *   node scripts/bump.mjs 0.5.0
 *   node scripts/bump.mjs --check
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const arg = process.argv[2]?.trim();

function checkVersions() {
  const checks = [
    { file: 'package.json', extract: (t) => JSON.parse(t).version },
    { file: 'deno.json', extract: (t) => JSON.parse(t).version },
    { file: 'src/core/version.ts', extract: (t) => t.match(/export const VERSION = "([^"]+)";/)?.[1] },
    { file: 'sdk/python/src/liate/version.py', extract: (t) => t.match(/__version__ = "([^"]+)"/)?.[1] },
    { file: 'sdk/python/pyproject.toml', extract: (t) => t.match(/^version = "([^"]+)"/m)?.[1] },
    { file: 'sdk/python/pyproject.liate.toml', extract: (t) => t.match(/^version = "([^"]+)"/m)?.[1] },
    { file: 'sdk/python/pyproject.openliate.toml', extract: (t) => t.match(/^version = "([^"]+)"/m)?.[1] },
    { file: 'skills/liate/SKILL.md', extract: (t) => t.match(/^\s*version:\s*"([^"]+)"/m)?.[1] },
    { file: 'docs/package.json', extract: (t) => JSON.parse(t).version },
    { file: 'docs/content/docs/logo/dark.svg', extract: (t) => t.match(/>v([^<]+)</)?.[1] },
    { file: 'docs/content/docs/logo/light.svg', extract: (t) => t.match(/>v([^<]+)</)?.[1] },
  ];

  const expected = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  if (!expected || !SEMVER_RE.test(expected)) {
    console.error(`[Error] package.json contains invalid SemVer: '${expected}'`);
    process.exit(1);
  }

  let mismatches = 0;
  for (const entry of checks) {
    const fullPath = path.join(root, entry.file);
    if (!fs.existsSync(fullPath)) {
      console.error(`[FAIL] Missing config file: ${entry.file}`);
      mismatches++;
      continue;
    }
    const found = entry.extract(fs.readFileSync(fullPath, 'utf8'));
    if (found !== expected) {
      console.error(`[FAIL] Version drift in ${entry.file}: found '${found || '(none)'}', expected '${expected}'`);
      mismatches++;
    } else {
      console.log(`[✓] ${entry.file}: v${found}`);
    }
  }

  if (mismatches > 0) {
    console.error(`\n[Error] ${mismatches} config file(s) out of sync. Run: node scripts/bump.mjs ${expected}\n`);
    process.exit(1);
  }
  console.log(`\n[✓] All ${checks.length} version configs synchronized at v${expected}.\n`);
  process.exit(0);
}

if (arg === '--check' || arg === 'check') {
  checkVersions();
}

const targetVersion = arg?.replace(/^v/, '');
if (!targetVersion || !SEMVER_RE.test(targetVersion)) {
  console.error('[Error] Specify a valid SemVer (e.g. node scripts/bump.mjs 0.5.0) or --check');
  process.exit(1);
}

console.log(`\n========================================`);
console.log(` Bumping OpenLiate to version: v${targetVersion}`);
console.log(`========================================\n`);

function updateFile(relPath, pattern, replacement) {
  const fullPath = path.join(root, relPath);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');
  const updated = content.replace(pattern, replacement);
  if (content !== updated) {
    fs.writeFileSync(fullPath, updated, 'utf8');
    console.log(`[✓] Updated ${relPath}`);
  } else {
    console.log(`[-] Already up to date: ${relPath}`);
  }
}

// 1. Root package.json
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const oldVersion = pkg.version;
pkg.version = targetVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(`[✓] Updated package.json (${oldVersion} -> ${targetVersion})`);

// 1b. deno.json
updateFile('deno.json', /"version":\s*".*?"/, `"version": "${targetVersion}"`);

// 2. src/core/version.ts
updateFile('src/core/version.ts', /export const VERSION = ".*?";/, `export const VERSION = "${targetVersion}";`);

// 3. Python SDK tomls & version module
updateFile('sdk/python/pyproject.liate.toml', /^version = ".*?"/m, `version = "${targetVersion}"`);
updateFile('sdk/python/pyproject.openliate.toml', /^version = ".*?"/m, `version = "${targetVersion}"`);
updateFile('sdk/python/pyproject.toml', /^version = ".*?"/m, `version = "${targetVersion}"`);
updateFile('sdk/python/src/liate/version.py', /__version__ = ".*?"/, `__version__ = "${targetVersion}"`);

// 4. Badges in READMEs & Skill metadata
updateFile('README.md', /badge\/(version|liate|openliate)-v\d+\.\d+\.\d+/g, `badge/$1-v${targetVersion}`);
updateFile('README.md', /alt="v\d+\.\d+\.\d+"/g, `alt="v${targetVersion}"`);

updateFile('README.npm.md', /badge\/(npm|pypi)-v\d+\.\d+\.\d+/g, `badge/$1-v${targetVersion}`);
updateFile('README.npm.md', /alt="(npm|PyPI): v\d+\.\d+\.\d+"/g, `alt="$1: v${targetVersion}"`);

updateFile('sdk/python/README.md', /badge\/(pypi|liate|openliate)-v\d+\.\d+\.\d+/g, `badge/$1-v${targetVersion}`);
updateFile('sdk/python/README.md', /alt="PyPI: v\d+\.\d+\.\d+"/g, `alt="PyPI: v${targetVersion}"`);

updateFile('skills/liate/SKILL.md', /(^\s*version:\s*")[^"]*(")/m, `$1${targetVersion}$2`);

// 5. Mintlify Docs package & header version badges
updateFile('docs/package.json', /"version":\s*".*?"/, `"version": "${targetVersion}"`);
updateFile('docs/content/docs/logo/dark.svg', />v\d+\.\d+\.\d+</, `>v${targetVersion}<`);
updateFile('docs/content/docs/logo/light.svg', />v\d+\.\d+\.\d+</, `>v${targetVersion}<`);
updateFile('docs/content/docs/layers/large-models.mdx', /Supported Providers \(v\d+\.\d+\.\d+\)/, `Supported Providers (v${targetVersion})`);

console.log(`\n[✓] Successfully synchronized all files to v${targetVersion}!\n`);
