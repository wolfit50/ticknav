import { build } from 'esbuild';

await build({
  entryPoints: ['server/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  outfile: 'dist/server.mjs',
  minify: true,
  jsx: 'automatic',
  // 确保打包进服务端单文件的 React 走生产构建，减小产物体积并避免开发警告
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  // 保留 Node 24 内置模块（含 node:sqlite）为外部依赖，仅将 Hono 等运行时打包为单文件
  packages: 'bundle',
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

console.log('✓ Server bundled to dist/server.mjs');
