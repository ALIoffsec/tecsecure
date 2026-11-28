const { cp, mkdir } = require("node:fs/promises");
const { existsSync } = require("node:fs");
const { resolve } = require("node:path");

// The build folder can be moved with NEXT_DIST_DIR (same variable as next.config.ts); ".next" by default.
const distDir = process.env.NEXT_DIST_DIR || ".next";
const standaloneDir = resolve(distDir, "standalone");
const standaloneNextDir = resolve(standaloneDir, distDir);

async function copyStandaloneAssets() {
  await mkdir(standaloneNextDir, { recursive: true });
  await cp(resolve(distDir, "static"), resolve(standaloneNextDir, "static"), { recursive: true, force: true });

  const publicDir = resolve("public");
  if (existsSync(publicDir)) {
    await cp(publicDir, resolve(standaloneDir, "public"), { recursive: true, force: true });
  }
}

copyStandaloneAssets().catch((error) => {
  console.error("Could not copy standalone assets", error);
  process.exitCode = 1;
});
