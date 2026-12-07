#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const PROHIBITED_LLM_PACKAGES = [
  'openai',
  '@anthropic-ai/sdk',
  '@google/generative-ai',
  '@google/genai',
  'langchain',
  '@ai-sdk',
  'ollama',
];

const PROHIBITED_OTHER_PACKAGES = ['sentiment', 'jszip', 'ffmpeg-kit'];

const PROHIBITED_LLM_ENDPOINTS = [
  'api.openai.com',
  'api.anthropic.com',
  'generativelanguage.googleapis.com',
];

const PROHIBITED_SOCIAL_IDENTIFIERS = [
  'exploreFeed',
  'followerCount',
  'followingCount',
  'publicLikes',
  'streakLost',
];

const ALLOWED_SINGLE_LICENSES = new Set([
  'MIT',
  'Apache-2.0',
  'Apache 2.0',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BSD',
  '0BSD',
  'CC0-1.0',
  'OFL-1.1',
  'SIL OFL-1.1',
  'Unlicense',
  'Zlib',
  'BlueOak-1.0.0',
  'Python-2.0',
  'CC-BY-4.0',
  'WTFPL',
  'MPL-2.0',
  'MIT*',
  'BSD*',
  'Apache-2.0*',
  'AFLv2.1',
  'Public Domain',
]);

const PROHIBITED_LICENSE_TOKENS = /\b(GPL|AGPL|LGPL|SSPL|CC-BY-NC|CC-NC|NC-SA|NC-ND)\b/i;

// Expo CLI / Metro bundler build tooling packages (not bundled into mobile JS runtime)
const BUILD_TOOLING_ROOTS = new Set(['@expo/cli', '@expo/metro-config']);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function walkSourceFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.expo' ||
      entry.name === 'dist-export' ||
      entry.name === '.git'
    ) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, results);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function resolvePackageDir(pkgName, fromDir) {
  let curr = fromDir;
  while (true) {
    const candidate = path.join(curr, 'node_modules', pkgName);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  const rootCandidate = path.join(ROOT, 'node_modules', pkgName);
  if (fs.existsSync(path.join(rootCandidate, 'package.json'))) {
    return rootCandidate;
  }
  return null;
}

function extractLicenseString(pkgJson, pkgDir) {
  if (typeof pkgJson.license === 'string' && pkgJson.license.trim()) {
    return pkgJson.license.trim();
  }
  if (pkgJson.license && typeof pkgJson.license === 'object' && pkgJson.license.type) {
    return String(pkgJson.license.type).trim();
  }
  if (Array.isArray(pkgJson.licenses) && pkgJson.licenses.length > 0) {
    return pkgJson.licenses
      .map((l) => (typeof l === 'string' ? l : l.type || ''))
      .filter(Boolean)
      .join(' OR ');
  }
  const files = fs.readdirSync(pkgDir);
  const licenseFile = files.find((f) => /^licen[cs]e/i.test(f));
  if (licenseFile) {
    const content = fs.readFileSync(path.join(pkgDir, licenseFile), 'utf8').slice(0, 1200);
    if (/MIT License|Permission is hereby granted, free of charge/i.test(content)) return 'MIT';
    if (/Apache License\s*,?\s*Version 2\.0/i.test(content)) return 'Apache-2.0';
    if (/ISC License/i.test(content)) return 'ISC';
    if (/BSD 3-Clause/i.test(content)) return 'BSD-3-Clause';
    if (/BSD 2-Clause/i.test(content)) return 'BSD-2-Clause';
    if (/GNU GENERAL PUBLIC LICENSE/i.test(content)) return 'GPL';
    if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(content)) return 'LGPL';
    if (/CC0 1\.0/i.test(content)) return 'CC0-1.0';
  }
  return 'UNKNOWN';
}

function isCommercialSafeLicense(licenseStr, allowPermissiveOrChoice) {
  if (!licenseStr || licenseStr === 'UNKNOWN') return false;
  const normalized = licenseStr.replace(/[()]/g, ' ').trim();
  if (ALLOWED_SINGLE_LICENSES.has(normalized)) return true;

  // Dual-license OR choice (only permitted for non-direct build-tooling deps when a permissive branch exists)
  if (allowPermissiveOrChoice && /\s+OR\s+/i.test(normalized) && !/\s+AND\s+/i.test(normalized)) {
    const orBranches = normalized
      .split(/\s+OR\s+/i)
      .map((t) => t.trim())
      .filter(Boolean);
    if (orBranches.some((branch) => ALLOWED_SINGLE_LICENSES.has(branch))) {
      return true;
    }
  }

  if (PROHIBITED_LICENSE_TOKENS.test(licenseStr)) {
    return false;
  }

  const tokens = normalized
    .split(/\s+(?:AND|OR)\s+/i)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every((tok) => ALLOWED_SINGLE_LICENSES.has(tok));
}

function checkPackageJson(errors) {
  const pkgPath = path.join(ROOT, 'package.json');
  const pkg = readJson(pkgPath);
  const allDeclared = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };

  for (const name of Object.keys(allDeclared)) {
    for (const banned of [...PROHIBITED_LLM_PACKAGES, ...PROHIBITED_OTHER_PACKAGES]) {
      if (name === banned || name.startsWith(`${banned}/`)) {
        errors.push(`Prohibited package in package.json: ${name}`);
      }
    }
  }
  return pkg;
}

function checkSourceCode(errors) {
  const dirsToScan = [path.join(ROOT, 'src'), path.join(ROOT, 'app')];
  const files = dirsToScan.flatMap((d) => walkSourceFiles(d));

  for (const filePath of files) {
    const rel = path.relative(ROOT, filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    const importRegex = /(?:from|require\s*\()\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const mod = match[1];
      for (const banned of [...PROHIBITED_LLM_PACKAGES, ...PROHIBITED_OTHER_PACKAGES]) {
        if (mod === banned || mod.startsWith(`${banned}/`)) {
          errors.push(`Prohibited import '${mod}' in ${rel}`);
        }
      }
    }

    for (const endpoint of PROHIBITED_LLM_ENDPOINTS) {
      if (content.includes(endpoint)) {
        errors.push(`Prohibited LLM endpoint '${endpoint}' referenced in ${rel}`);
      }
    }

    for (const ident of PROHIBITED_SOCIAL_IDENTIFIERS) {
      const identRegex = new RegExp(`\\b${ident}\\b`);
      if (identRegex.test(content)) {
        errors.push(`Prohibited social/doomscroll identifier '${ident}' found in ${rel}`);
      }
    }
  }
}

function checkLicenses(pkg, errors) {
  const nodeModulesDir = path.join(ROOT, 'node_modules');
  if (!fs.existsSync(nodeModulesDir)) {
    errors.push('node_modules directory missing; run npm install before audit:compliance');
    return 0;
  }

  const visited = new Map();
  const queue = [];

  for (const depName of Object.keys(pkg.dependencies || {})) {
    queue.push({ name: depName, fromDir: ROOT, underBuildTooling: false, isDirect: true });
  }

  while (queue.length > 0) {
    const { name, fromDir, underBuildTooling, isDirect } = queue.shift();
    const pkgDir = resolvePackageDir(name, fromDir);
    if (!pkgDir) {
      if (fromDir === ROOT) {
        errors.push(`Runtime dependency not installed in node_modules: ${name}`);
      }
      continue;
    }
    const visitKey = `${pkgDir}::${underBuildTooling ? 'tool' : 'app'}`;
    if (visited.has(visitKey)) continue;

    const depPkgJson = readJson(path.join(pkgDir, 'package.json'));
    const pkgName = depPkgJson.name || name;
    const nextUnderBuildTooling = underBuildTooling || BUILD_TOOLING_ROOTS.has(pkgName);
    const license = extractLicenseString(depPkgJson, pkgDir);

    visited.set(visitKey, {
      name: pkgName,
      version: depPkgJson.version || '0.0.0',
      license,
    });

    if (!isCommercialSafeLicense(license, nextUnderBuildTooling && !isDirect)) {
      errors.push(
        `Non-compliant or prohibited license '${license}' on runtime dependency ${pkgName}@${depPkgJson.version}`,
      );
    }

    const subDeps = depPkgJson.dependencies || {};
    for (const subName of Object.keys(subDeps)) {
      queue.push({
        name: subName,
        fromDir: pkgDir,
        underBuildTooling: nextUnderBuildTooling,
        isDirect: false,
      });
    }
  }

  return visited.size;
}

function main() {
  const errors = [];
  const pkg = checkPackageJson(errors);
  checkSourceCode(errors);
  const inspectedCount = checkLicenses(pkg, errors);

  if (errors.length > 0) {
    console.error('Compliance audit FAILED:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Compliance audit PASSED: 0 prohibited LLMs/endpoints, 0 doomscroll identifiers, ${inspectedCount} runtime packages verified commercial-safe.`,
  );
}

main();
