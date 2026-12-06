import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROUTE_FILENAMES = new Set(["page.tsx", "layout.tsx", "route.ts", "route.tsx"]);
const HTTP_HANDLERS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

/**
 * Recursively collect files matching predicate.
 */
function walk(dir, predicate, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, predicate, results);
    } else if (predicate(full, entry.name)) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Strip single-line and multi-line comments so commented-out requireAdmin() does not fool the check.
 */
export function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
}

/**
 * Check a route/page/layout file under src/app/(admin).
 * For page.tsx / layout.tsx: default export (or file body) must call requireAdmin(.
 * For route.ts: every exported HTTP handler function must call requireAdmin(.
 */
export function checkAdminRouteFile(relPath, content) {
  const clean = stripComments(content);
  const basename = path.basename(relPath);
  const errors = [];

  if (basename === "route.ts" || basename === "route.tsx") {
    const handlerRegex = new RegExp(
      `export\\s+(?:async\\s+)?function\\s+(${HTTP_HANDLERS.join("|")})\\b`,
      "g",
    );
    const handlers = [];
    let match;
    while ((match = handlerRegex.exec(clean)) !== null) {
      handlers.push({ name: match[1], start: match.index });
    }
    if (handlers.length === 0) {
      if (!/\brequireAdmin\s*\(/.test(clean)) {
        errors.push(`${relPath}: tidak memanggil requireAdmin()`);
      }
      return { relPath, kind: "route", handlers: [], ok: errors.length === 0, errors };
    }
    for (let i = 0; i < handlers.length; i++) {
      const start = handlers[i].start;
      const end = i + 1 < handlers.length ? handlers[i + 1].start : clean.length;
      const slice = clean.slice(start, end);
      if (!/\brequireAdmin\s*\(/.test(slice)) {
        errors.push(`${relPath} [${handlers[i].name}]: tidak memanggil requireAdmin()`);
      }
    }
    return {
      relPath,
      kind: "route",
      handlers: handlers.map((h) => h.name),
      ok: errors.length === 0,
      errors,
    };
  }

  // page.tsx or layout.tsx
  if (!/\brequireAdmin\s*\(/.test(clean)) {
    errors.push(`${relPath}: tidak memanggil requireAdmin()`);
  }
  return {
    relPath,
    kind: basename === "layout.tsx" ? "layout" : "page",
    handlers: [],
    ok: errors.length === 0,
    errors,
  };
}

/**
 * Check a Server Action file ("use server") under src/features/admin.
 * Every exported async function must call requireAdmin(.
 */
export function checkServerActionFile(relPath, content) {
  const clean = stripComments(content);
  const isUseServer = /^\s*["']use server["']\s*;?/m.test(clean);
  if (!isUseServer) {
    return { relPath, isUseServer: false, actions: [], ok: true, errors: [] };
  }

  const fnRegex = /export\s+async\s+function\s+([A-Za-z0-9_]+)\s*\(/g;
  const fns = [];
  let match;
  while ((match = fnRegex.exec(clean)) !== null) {
    fns.push({ name: match[1], start: match.index });
  }

  const errors = [];
  for (let i = 0; i < fns.length; i++) {
    const start = fns[i].start;
    const end = i + 1 < fns.length ? fns[i + 1].start : clean.length;
    const slice = clean.slice(start, end);
    if (!/\brequireAdmin\s*\(/.test(slice)) {
      errors.push(`${relPath} [${fns[i].name}]: tidak memanggil requireAdmin()`);
    }
  }

  return {
    relPath,
    isUseServer: true,
    actions: fns.map((f) => f.name),
    ok: errors.length === 0,
    errors,
  };
}

/**
 * Scan workspace root for all admin routes and admin server actions.
 */
export function scanAdminGuards(rootDir) {
  const adminAppDir = path.join(rootDir, "src", "app", "(admin)");
  const adminFeaturesDir = path.join(rootDir, "src", "features", "admin");

  const routeFiles = walk(adminAppDir, (_full, name) => ROUTE_FILENAMES.has(name)).sort();
  const tsFiles = walk(
    adminFeaturesDir,
    (full, name) =>
      (name.endsWith(".ts") || name.endsWith(".tsx")) &&
      !full.includes("__tests__") &&
      !name.endsWith(".test.ts") &&
      !name.endsWith(".test.tsx"),
  ).sort();

  const routes = routeFiles.map((full) => {
    const rel = path.relative(rootDir, full).replace(/\\/g, "/");
    return checkAdminRouteFile(rel, fs.readFileSync(full, "utf8"));
  });

  const actionFiles = tsFiles
    .map((full) => {
      const rel = path.relative(rootDir, full).replace(/\\/g, "/");
      return checkServerActionFile(rel, fs.readFileSync(full, "utf8"));
    })
    .filter((r) => r.isUseServer);

  const errors = [
    ...routes.flatMap((r) => r.errors),
    ...actionFiles.flatMap((a) => a.errors),
  ];

  const pageCount = routes.filter((r) => r.kind === "page").length;
  const layoutCount = routes.filter((r) => r.kind === "layout").length;
  const routeHandlerCount = routes.filter((r) => r.kind === "route").length;
  const actionCount = actionFiles.reduce((sum, f) => sum + f.actions.length, 0);

  return {
    ok: errors.length === 0,
    routes,
    actionFiles,
    counts: {
      pages: pageCount,
      layouts: layoutCount,
      routeHandlers: routeHandlerCount,
      totalRouteFiles: routes.length,
      actionFiles: actionFiles.length,
      actions: actionCount,
    },
    errors,
  };
}

// CLI entry
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const rootDir = process.cwd();
  const result = scanAdminGuards(rootDir);

  console.log("=== Admin Guard Audit ===");
  console.log(
    `Rute admin: ${result.counts.totalRouteFiles} berkas (${result.counts.layouts} layout, ${result.counts.pages} page, ${result.counts.routeHandlers} route handler)`,
  );
  for (const r of result.routes) {
    console.log(`  [${r.ok ? "PASS" : "FAIL"}] (${r.kind}) ${r.relPath}`);
  }
  console.log(
    `Server Action admin: ${result.counts.actions} fungsi dalam ${result.counts.actionFiles} berkas`,
  );
  for (const f of result.actionFiles) {
    for (const fn of f.actions) {
      const fnFailed = f.errors.some((e) => e.includes(`[${fn}]`));
      console.log(`  [${fnFailed ? "FAIL" : "PASS"}] ${f.relPath} :: ${fn}`);
    }
  }

  if (!result.ok) {
    console.error("\nAdmin guard check FAILED:");
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `\nAdmin guard check OK: ${result.counts.totalRouteFiles} berkas rute + ${result.counts.actions} Server Action terlindungi requireAdmin().`,
  );
}
