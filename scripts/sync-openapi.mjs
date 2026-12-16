#!/usr/bin/env node
// Regenerates src/generated/api.ts from the TipBack API's OpenAPI document.
//
//   npm run sync:openapi -- <openapi.json file or https URL>
//   TIPBACK_OPENAPI=<file-or-url> npm run sync:openapi
//
// Operator routes (`/api/operator/*`) are internal: they and the schemas only they use are left out, so the
// published SDK says nothing about them. The filtered document is kept in openapi/ for review.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2] ?? process.env.TIPBACK_OPENAPI;
if (!source) {
  console.error('Usage: npm run sync:openapi -- <openapi.json file or https URL>  (or set TIPBACK_OPENAPI)');
  process.exit(1);
}

const load = async () => {
  if (/^https:\/\//.test(source)) {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${source}: HTTP ${response.status}`);
    return response.json();
  }
  return JSON.parse(readFileSync(source, 'utf8'));
};

const INTERNAL = /^\/api\/operator(\/|$)/;

/** Every `#/components/schemas/X` reachable from `value`, transitively. */
const reachable = (document, value, seen = new Set()) => {
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    for (const [key, child] of Object.entries(node)) {
      if (key === '$ref' && typeof child === 'string' && child.startsWith('#/components/schemas/')) {
        const name = child.slice('#/components/schemas/'.length);
        if (!seen.has(name)) {
          seen.add(name);
          walk(document.components.schemas[name]);
        }
      } else {
        walk(child);
      }
    }
  };
  walk(value);
  return seen;
};

const document = await load();
const paths = Object.fromEntries(Object.entries(document.paths).filter(([path]) => !INTERNAL.test(path)));
const kept = reachable(document, paths);
const schemas = Object.fromEntries(Object.entries(document.components.schemas).filter(([name]) => kept.has(name)));
const filtered = {
  ...document,
  // Never the backend's own server list: the SDK takes its base URL from the caller.
  servers: [{ url: 'https://api.tipback.app' }],
  paths,
  components: { ...document.components, schemas, securitySchemes: undefined },
};

const out = resolve(root, 'openapi/openapi.json');
// A public description may still name an internal route in passing: the mention goes, the sentence stays.
const text = JSON.stringify(filtered, null, 2).replace(/ ?\(`[A-Z]+ \/api\/operator[^`]*`\)/g, '');
if (/\/api\/operator/.test(text)) throw new Error('An internal route is still named in the public document');
writeFileSync(out, `${text}\n`);
execFileSync(resolve(root, 'node_modules/.bin/openapi-typescript'), [out, '-o', resolve(root, 'src/generated/api.ts'), '--root-types', '--export-type'], {
  stdio: 'inherit',
});
const dropped = Object.keys(document.paths).length - Object.keys(paths).length;
console.log(`API ${document.info.version}: ${Object.keys(paths).length} paths kept, ${dropped} internal dropped; ${Object.keys(schemas).length} schemas.`);
