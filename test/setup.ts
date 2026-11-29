import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 在所有测试加载前，把数据目录指向一次性临时目录，避免污染真实 ~/.muniu
process.env.MUNIU_HOME = mkdtempSync(join(tmpdir(), 'muniu-test-'));
