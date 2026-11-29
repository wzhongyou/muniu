import { cp, mkdir } from 'node:fs/promises';

// tsc 只负责把 TS 编译成 JS；HTML / CSS 这类静态资源由这里复制到 dist。
await mkdir('dist/renderer', { recursive: true });
await cp('src/renderer/index.html', 'dist/renderer/index.html');
await cp('src/renderer/style.css', 'dist/renderer/style.css');
await cp('assets/logo.svg', 'dist/renderer/logo.svg');
