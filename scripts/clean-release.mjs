import { rm, readdir } from 'node:fs/promises';

// 只保留最终 .dmg，清理 electron-builder 的中间产物与元数据。
const dir = 'release/mac';
const entries = await readdir(dir).catch(() => []);

for (const name of entries) {
  const full = `${dir}/${name}`;
  const isUnpackedApp = name === 'mac-arm64' || name === 'mac' || name === 'mac-universal';
  const isMetadata = name.endsWith('.blockmap') || name.endsWith('.yml') || name === '.DS_Store';
  if (isUnpackedApp || isMetadata) {
    await rm(full, { recursive: true, force: true });
  }
}

console.log('✅ 已清理 release/mac，仅保留 .dmg');
