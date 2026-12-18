// Metro config for running Expo inside a pnpm monorepo.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Watch only the shared workspace package (not the whole repo, which makes
// Metro's initial crawl of node_modules painfully slow on Windows).
config.watchFolders = [path.resolve(monorepoRoot, "packages/shared")];

// Resolve modules from the app first, then the workspace root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

module.exports = config;
