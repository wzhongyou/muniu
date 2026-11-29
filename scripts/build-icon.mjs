import { mkdir, rm, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import sharp from 'sharp';

const svgPath = 'assets/logo.svg';
const iconsetDir = 'build/icon.iconset';
const icnsPath = 'build/icon.icns';

// macOS iconset 命名：base 尺寸 + @2x
const files = [
  ['icon_16x16.png', 16],
  ['icon_16x16@2x.png', 32],
  ['icon_32x32.png', 32],
  ['icon_32x32@2x.png', 64],
  ['icon_128x128.png', 128],
  ['icon_128x128@2x.png', 256],
  ['icon_256x256.png', 256],
  ['icon_256x256@2x.png', 512],
  ['icon_512x512.png', 512],
  ['icon_512x512@2x.png', 1024],
];

await rm(iconsetDir, { recursive: true, force: true });
await mkdir(iconsetDir, { recursive: true });

for (const [name, size] of files) {
  const buf = await sharp(svgPath).resize(size, size).png().toBuffer();
  await writeFile(`${iconsetDir}/${name}`, buf);
}

execSync(`iconutil -c icns ${iconsetDir} -o ${icnsPath}`);
console.log(`✅ 已生成 ${icnsPath}`);
