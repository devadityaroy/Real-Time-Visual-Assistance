#!/usr/bin/env node
// mutate.mjs — proves verify.mjs is not a rubber stamp.
//
// A checker that always passes is worse than none: it manufactures false confidence.
// So we deliberately inject known faults into a throwaway copy of the source — one
// per check verify.mjs claims to perform — and assert that verify NEWLY reports the
// matching error each time. If any injected fault slips through, the checker has a
// blind spot and this script fails.
//
// The copy lives in the OS temp dir (never the real project). Faults are applied to
// the copy only; the originals are never touched.

import { readFile, writeFile, readdir, mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { verifyProject } from './verify.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PROJECT = resolve(HERE, '..');

async function copyInto(srcDir, destDir) {
  await mkdir(destDir, { recursive: true });
  for (const e of await readdir(srcDir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'vendor' || e.name.startsWith('.')) continue;
    const s = join(srcDir, e.name);
    const d = join(destDir, e.name);
    if (e.isDirectory()) await copyInto(s, d);
    else await writeFile(d, await readFile(s));
  }
}

/** Stage a fresh copy of the parts verify.mjs reads: src/ and index.html. */
async function stage() {
  const dir = await mkdtemp(join(tmpdir(), 'seeforme-mut-'));
  await copyInto(join(PROJECT, 'src'), join(dir, 'src'));
  try {
    await stat(join(PROJECT, 'index.html'));
    await writeFile(join(dir, 'index.html'), await readFile(join(PROJECT, 'index.html')));
  } catch {
    /* no index.html — fine */
  }
  return dir;
}

async function mutateFile(root, relPath, search, replace) {
  const file = join(root, relPath);
  const text = await readFile(file, 'utf8');
  if (!text.includes(search)) {
    throw new Error(`mutator is stale: ${relPath} no longer contains ${JSON.stringify(search)}`);
  }
  await writeFile(file, text.replace(search, replace));
}

// Each mutator introduces exactly one fault and names the substring we expect to see
// in a NEW verify error as a result.
const MUTATORS = [
  {
    name: 'A. broken import path',
    file: 'src/App.js',
    search: "'./hooks/useCamera.js'",
    replace: "'./hooks/useCamera_MUTANT.js'",
    expect: 'useCamera_MUTANT.js'
  },
  {
    name: 'B. renamed export breaks a named import',
    file: 'src/components/StatusBar.js',
    search: 'export function StatusBar(',
    replace: 'export function StatusBar_MUTANT(',
    expect: 'imports { StatusBar }'
  },
  {
    name: 'C. undefined CSS class',
    file: 'src/components/StatusBar.js',
    search: 'class="sf-statusbar"',
    replace: 'class="sf-statusbar sf-mutant-xyz"',
    expect: 'sf-mutant-xyz'
  },
  {
    name: 'D. component referenced but not in scope',
    file: 'src/App.js',
    search: '<${StatusBar}',
    replace: '<${StatusBar_GONE}',
    expect: 'StatusBar_GONE'
  },
  {
    name: 'E. dead config knob (unused export)',
    file: 'src/config.js',
    search: 'export const PANIC = Object.freeze({ holdMs: 3000',
    replace: 'export const MUTANT_KNOB = 42;\nexport const PANIC = Object.freeze({ holdMs: 3000',
    expect: 'MUTANT_KNOB'
  }
];

async function main() {
  const results = [];

  // Baseline: a clean copy should be reported by verify. We isolate each injected
  // fault against this baseline so a pre-existing issue can't mask (or fake) a catch.
  const baseDir = await stage();
  const base = await verifyProject(baseDir);
  await rm(baseDir, { recursive: true, force: true });
  const baseSet = new Set(base.errors);

  console.log(`baseline: verify reports ${base.errors.length} error(s) on the clean copy.`);
  if (base.errors.length) for (const e of base.errors) console.log('   • ' + e);

  for (const mut of MUTATORS) {
    const dir = await stage();
    let caught = false;
    let newErrors = [];
    try {
      await mutateFile(dir, mut.file, mut.search, mut.replace);
      const { errors } = await verifyProject(dir);
      newErrors = errors.filter((e) => !baseSet.has(e));
      caught = newErrors.some((e) => e.includes(mut.expect));
    } catch (err) {
      newErrors = ['(mutator threw) ' + err.message];
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
    results.push({ mut, caught, newErrors });
  }

  console.log('\nmutation tests (each fault must produce a NEW matching verify error):\n');
  let failed = 0;
  for (const { mut, caught, newErrors } of results) {
    console.log(`  ${caught ? '✓ caught ' : '✗ MISSED '} ${mut.name}`);
    if (!caught) {
      failed++;
      console.log(`      expected an error containing: ${JSON.stringify(mut.expect)}`);
      console.log('      new errors were: ' + (newErrors.length ? JSON.stringify(newErrors) : '(none)'));
    }
  }

  if (failed) {
    console.error(`\n✗ ${failed} injected fault(s) went undetected — verify.mjs has a blind spot.`);
    process.exit(1);
  }
  console.log(`\n✓ all ${results.length} injected faults were caught. The checker works.`);
  if (base.errors.length) {
    console.error('\nNote: the clean copy itself has verify errors (see baseline above) — fix those too.');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('mutate.mjs failed:', err);
  process.exit(1);
});
