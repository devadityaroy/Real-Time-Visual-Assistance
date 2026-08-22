#!/usr/bin/env node
// verify.mjs — a dependency-free static analyzer for SeeForMe.
//
// There is no build step and no type-checker in this project, so a whole class of
// wiring bugs (a mistyped import, a component styled with a class that doesn't exist,
// a dead relative path) would otherwise only surface at runtime in a browser. This
// tool catches them from Node, with zero dependencies, so `npm run check` can gate
// them in CI or a pre-commit hook.
//
// Five checks, each a common real failure mode for this architecture:
//   A. IMPORT RESOLUTION   every relative import points at a file that exists.
//   B. NAMED-EXPORT MATCH  every `import { x }` names something the target exports.
//   C. CSS CLASS COVERAGE  every static `sf-*` class used in JS/HTML is defined in CSS.
//   D. COMPONENT SCOPE     every `<${X}>` in an htm template is imported or declared.
//   E. NO DEAD CONFIG      every named export of config.js is imported somewhere.
//
// It is deliberately a lightweight lexical analyzer (regex + string work), not a full
// parser — so it can be fooled by pathological code. mutate.mjs exists precisely to
// prove that, on THIS codebase, each check catches the fault it claims to.

import { readFile, readdir, stat } from 'node:fs/promises';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = resolve(HERE, '..');

/** Recursively collect files under dir whose name matches `test`. */
async function walk(dir, test, out = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === 'vendor' || e.name.startsWith('.')) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) await walk(full, test, out);
    else if (test(e.name)) out.push(full);
  }
  return out;
}

/** Strip // line and /* block *\/ comments so they don't pollute lexical scans. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1'); // avoid eating http:// — require non-colon before //
}

/** Extract the set of names a module exports. */
function parseExports(src) {
  const code = stripComments(src);
  const names = new Set();
  let m;

  // export const/let/var/function/class NAME
  const decl = /export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = decl.exec(code))) names.add(m[1]);

  // export const { a, b as c } = ...   (destructured — html.js does this)
  const destructure = /export\s+(?:const|let|var)\s*\{([^}]*)\}\s*=/g;
  while ((m = destructure.exec(code))) {
    for (const part of m[1].split(',')) {
      const name = part.split(':').pop().trim().split(/\s+as\s+/).pop().trim();
      if (name) names.add(name);
    }
  }

  // export { A, B as C }   and   export { A } from './x'
  const named = /export\s*\{([^}]*)\}/g;
  while ((m = named.exec(code))) {
    for (const part of m[1].split(',')) {
      const seg = part.trim();
      if (!seg) continue;
      const asName = /\s+as\s+([A-Za-z_$][\w$]*)/.exec(seg);
      names.add(asName ? asName[1] : seg);
    }
  }

  if (/export\s+default\b/.test(code)) names.add('default');
  return names;
}

/** Extract import records: { spec, names[], hasDefault, isNamespace, kind }. */
function parseImports(src) {
  const code = stripComments(src);
  const imports = [];
  let m;

  // import <clause> from '<spec>'
  const withClause = /import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
  while ((m = withClause.exec(code))) {
    const clause = m[1].trim();
    const spec = m[2];
    const rec = { spec, names: [], hasDefault: false, isNamespace: false, kind: 'static' };
    const braces = /\{([^}]*)\}/.exec(clause);
    if (braces) {
      for (const part of braces[1].split(',')) {
        const seg = part.trim();
        if (!seg) continue;
        rec.names.push(seg.split(/\s+as\s+/)[0].trim());
      }
    }
    if (/\*\s+as\s+/.test(clause)) rec.isNamespace = true;
    // A leading bare identifier (before any { or *) is a default import.
    const head = clause.split(/[,{]/)[0].trim();
    if (head && !head.startsWith('*') && !/\bas\b/.test(head)) rec.hasDefault = true;
    imports.push(rec);
  }

  // side-effect: import '<spec>'
  const sideEffect = /import\s+['"]([^'"]+)['"]/g;
  while ((m = sideEffect.exec(code))) {
    imports.push({ spec: m[1], names: [], hasDefault: false, isNamespace: false, kind: 'side-effect' });
  }

  // dynamic: import('<spec>')
  const dynamic = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = dynamic.exec(code))) {
    imports.push({ spec: m[1], names: [], hasDefault: false, isNamespace: false, kind: 'dynamic' });
  }

  return imports;
}

/** All static `sf-*` class tokens used in a JS/HTML source (comments stripped). */
function usedClasses(src) {
  const code = stripComments(src);
  const found = new Set();
  const re = /sf-[A-Za-z0-9_-]+/g;
  let m;
  while ((m = re.exec(code))) {
    const tok = m[0];
    // Skip dynamic fragments like `sf-btn--` in `sf-btn--${variant}` (end with -).
    if (tok.endsWith('-')) continue;
    found.add(tok);
  }
  return found;
}

/** All `.sf-*` class tokens DEFINED in a CSS source. */
function definedClasses(src) {
  const found = new Set();
  const re = /\.(sf-[A-Za-z0-9_-]+)/g;
  let m;
  while ((m = re.exec(src))) found.add(m[1]);
  return found;
}

/** Identifiers referenced as htm components — the `X` in `html`<${X} ...>`. */
function componentRefs(src) {
  const code = stripComments(src);
  const refs = new Set();
  const re = /<\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g;
  let m;
  while ((m = re.exec(code))) refs.add(m[1]);
  return refs;
}

/** Every top-level binding a file introduces: imports + declarations. This is the
 *  set of names that may legally be referenced as a component in that file. */
function moduleScope(src) {
  const code = stripComments(src);
  const names = new Set();
  let m;

  // import { a, b as c } from '...'   (optionally preceded by a default import)
  const named = /import\s*(?:[A-Za-z_$][\w$]*\s*,\s*)?\{([^}]*)\}\s*from/g;
  while ((m = named.exec(code))) {
    for (const part of m[1].split(',')) {
      const seg = part.trim();
      if (seg) names.add(seg.split(/\s+as\s+/).pop().trim()); // local alias if present
    }
  }
  // default import: import X from '...'  /  import X, { ... } from '...'
  const def = /import\s+([A-Za-z_$][\w$]*)\s*(?:,\s*\{[^}]*\})?\s+from/g;
  while ((m = def.exec(code))) names.add(m[1]);
  // namespace: import * as X from '...'
  const ns = /import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from/g;
  while ((m = ns.exec(code))) names.add(m[1]);
  // top-level declarations: const/let/var/function/class NAME
  const decl = /(?:^|[^.\w$])(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = decl.exec(code))) names.add(m[1]);
  // destructured: const { a, b: c } = ...
  const destr = /(?:const|let|var)\s*\{([^}]*)\}\s*=/g;
  while ((m = destr.exec(code))) {
    for (const part of m[1].split(',')) {
      const local = part.split(':').pop().trim().split(/\s+as\s+/).pop().trim();
      if (local) names.add(local);
    }
  }
  return names;
}

async function fileExists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

export async function verifyProject(root = DEFAULT_ROOT) {
  const errors = [];
  const srcDir = join(root, 'src');
  const jsFiles = await walk(srcDir, (n) => n.endsWith('.js'));
  const cssFiles = await walk(srcDir, (n) => n.endsWith('.css'));
  const htmlFiles = [];
  if (await fileExists(join(root, 'index.html'))) htmlFiles.push(join(root, 'index.html'));

  const rel = (p) => relative(root, p);

  // Cache parsed exports per file.
  const exportCache = new Map();
  async function exportsOf(file) {
    if (exportCache.has(file)) return exportCache.get(file);
    const src = await readFile(file, 'utf8');
    const set = parseExports(src);
    exportCache.set(file, set);
    return set;
  }

  // --- A + B: imports --- (also collects what's imported FROM config.js for check E)
  const configPath = join(srcDir, 'config.js');
  const configImported = new Set();
  for (const file of jsFiles) {
    const src = await readFile(file, 'utf8');
    const imports = parseImports(src);
    for (const imp of imports) {
      if (!imp.spec.startsWith('.')) continue; // bare specifiers are CDN globals — skip
      const target = resolve(dirname(file), imp.spec);
      if (!(await fileExists(target))) {
        errors.push(`[import] ${rel(file)} → '${imp.spec}' does not resolve to a file (${rel(target)}).`);
        continue;
      }
      if (imp.kind === 'dynamic' || imp.kind === 'side-effect') continue;
      const targetExports = await exportsOf(target);
      for (const name of imp.names) {
        if (!targetExports.has(name)) {
          errors.push(`[export] ${rel(file)} imports { ${name} } from '${imp.spec}', but it isn't exported there.`);
        }
      }
      if (imp.hasDefault && !targetExports.has('default')) {
        errors.push(`[export] ${rel(file)} imports a default from '${imp.spec}', but it has no default export.`);
      }
      if (target === configPath) imp.names.forEach((n) => configImported.add(n));
    }

    // --- D: every component referenced in a template is in this file's scope ---
    const scope = moduleScope(src);
    for (const ref of componentRefs(src)) {
      if (!scope.has(ref)) {
        errors.push(`[component] ${rel(file)} references <\${${ref}}> in a template, but ${ref} is not imported or declared in this file.`);
      }
    }
  }

  // --- E: no dead config knobs (every config.js export is imported somewhere) ---
  if (await fileExists(configPath)) {
    const configExports = await exportsOf(configPath);
    for (const name of configExports) {
      if (name === 'default') continue; // the aggregate default re-exports everything
      if (!configImported.has(name)) {
        errors.push(`[config] export "${name}" in src/config.js is never imported anywhere — dead config knob.`);
      }
    }
  }

  // --- C: CSS class coverage ---
  const defined = new Set();
  for (const file of cssFiles) definedClasses(await readFile(file, 'utf8')).forEach((c) => defined.add(c));

  const scanForClasses = [...jsFiles, ...htmlFiles];
  const missing = new Map(); // class -> Set(files)
  for (const file of scanForClasses) {
    const used = usedClasses(await readFile(file, 'utf8'));
    for (const cls of used) {
      if (!defined.has(cls)) {
        if (!missing.has(cls)) missing.set(cls, new Set());
        missing.get(cls).add(rel(file));
      }
    }
  }
  for (const [cls, files] of missing) {
    errors.push(`[css] class "${cls}" is used (${[...files].join(', ')}) but not defined in any CSS file.`);
  }

  return {
    errors,
    stats: {
      jsFiles: jsFiles.length,
      cssFiles: cssFiles.length,
      definedClasses: defined.size,
      htmlFiles: htmlFiles.length
    }
  };
}

// CLI — compare decoded paths, not raw URLs. `import.meta.url` percent-encodes
// characters like spaces (e.g. "untitled%20folder"); process.argv[1] does not, so
// a naive `file://${argv[1]}` comparison silently fails on any path with a space.
const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const root = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_ROOT;
  const { errors, stats } = await verifyProject(root);
  console.log(
    `verify: scanned ${stats.jsFiles} JS + ${stats.cssFiles} CSS (${stats.definedClasses} classes) + ${stats.htmlFiles} HTML`
  );
  if (errors.length) {
    console.error(`\n✗ ${errors.length} problem(s) found:\n`);
    for (const e of errors) console.error('  ' + e);
    process.exit(1);
  }
  console.log('✓ no problems found.');
}
