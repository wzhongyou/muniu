import { rm } from 'node:fs/promises';

// 清空上次编译产物，避免目录结构调整后残留旧文件。
await rm('dist', { recursive: true, force: true });
