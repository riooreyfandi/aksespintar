/**
 * Build script untuk Vercel Serverless Function.
 *
 * Yang dilakukan:
 * 1. Compile TypeScript → dist/ (tsc)
 * 2. Bundle dist/app.js → api/_lib/app.bundle.js (esbuild)
 *    - argon2, @prisma/client, .prisma/client dikeluarkan dari bundle (native/generated)
 * 3. Salin file Prisma & argon2 Linux ke api/node_modules/
 *    - Prisma: semua file kecuali binary Windows (.dll.node)
 *    - argon2: prebuild Linux x64 agar bisa jalan di Vercel runtime
 *
 * Vercel memakai Node.js 22 di atas Amazon Linux 2 (rhel-openssl-3.0.x),
 * jadi binary Prisma "rhel-openssl-3.0.x" yang sudah ada di schema.prisma
 * akan dipakai.
 */

import { build } from "esbuild";
import { cp, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
// Output ke folder api/ di root project (satu level atas aksespintar-backend/)
const apiDir = path.resolve(root, "..", "api");
const libDir = path.join(apiDir, "_lib");
const modulesDir = path.join(apiDir, "node_modules");

const copy = async (from, to) => {
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to, { recursive: true });
};

const exists = async (target) => {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
};

console.log("🧹 Bersihkan output lama...");
await rm(libDir, { recursive: true, force: true });
await rm(modulesDir, { recursive: true, force: true });

console.log("📦 Bundle app.js dengan esbuild...");
await build({
  entryPoints: [path.join(root, "dist", "app.js")],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  outfile: path.join(libDir, "app.bundle.js"),
  // Module yang tidak bisa atau tidak perlu di-bundle:
  // - @prisma/client / .prisma/client: file generated, disalin terpisah
  // - argon2: native module, perlu prebuild Linux
  // - node-gyp-build / @phc/format: dibutuhkan argon2
  // - supports-color: ESM-only, tidak bisa di-bundle esbuild CJS
  external: [
    "@prisma/client",
    ".prisma/client",
    "argon2",
    "node-gyp-build",
    "@phc/format",
    "supports-color",
  ],
  logLevel: "info",
});

// ── Prisma Client ──────────────────────────────────────────────────────────
console.log("🗄️  Salin Prisma Client (Linux binary)...");

const prismaClientDir = path.join(root, "node_modules", ".prisma", "client");
const prismaFiles = (await readdir(prismaClientDir)).filter(
  // Buang binary Windows (.dll.node), pertahankan Linux & native
  (name) => !name.endsWith(".dll.node"),
);
for (const name of prismaFiles) {
  await copy(
    path.join(prismaClientDir, name),
    path.join(modulesDir, ".prisma", "client", name),
  );
}

const atPrismaDir = path.join(root, "node_modules", "@prisma", "client");
await copy(atPrismaDir, path.join(modulesDir, "@prisma", "client"));

// ── Argon2 (native, Linux x64) ─────────────────────────────────────────────
console.log("🔐 Salin argon2 (Linux x64 prebuild)...");

const argon2Dir = path.join(root, "node_modules", "argon2");
for (const name of ["package.json", "argon2.cjs"]) {
  if (await exists(path.join(argon2Dir, name))) {
    await copy(path.join(argon2Dir, name), path.join(modulesDir, "argon2", name));
  }
}

// Salin prebuild Linux x64 (Vercel pakai amazon linux, x64)
const linuxPrebuild = path.join(argon2Dir, "prebuilds", "linux-x64");
if (await exists(linuxPrebuild)) {
  await copy(linuxPrebuild, path.join(modulesDir, "argon2", "prebuilds", "linux-x64"));
} else {
  console.warn("⚠️  Prebuild argon2 linux-x64 tidak ditemukan — argon2 akan di-build dari source saat deploy.");
}

// ── Dependensi argon2 ──────────────────────────────────────────────────────
console.log("📎 Salin dependensi argon2...");
await copy(
  path.join(root, "node_modules", "node-gyp-build"),
  path.join(modulesDir, "node-gyp-build"),
);
await copy(
  path.join(root, "node_modules", "@phc", "format"),
  path.join(modulesDir, "@phc", "format"),
);

// ── supports-color (ESM-only, dibutuhkan nodemailer) ──────────────────────
console.log("🎨 Salin supports-color...");
await copy(
  path.join(root, "node_modules", "supports-color"),
  path.join(modulesDir, "supports-color"),
);

console.log("\n✅ Vercel Function siap di", apiDir);
