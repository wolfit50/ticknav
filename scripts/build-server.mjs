import { build } from 'esbuild';

await build({
  entryPoints: ['server/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: 'dist/server.mjs',
  minify: true,
  // 保留 Node 22 内置模块（含 node:sqlite）为外部依赖，仅将 Hono 等运行时打包为单文件
  packages: 'bundle',
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

console.log('✓ Server bundled to dist/server.mjs');
