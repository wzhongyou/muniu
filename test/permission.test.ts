import { describe, it, expect } from 'vitest';
import { classifyCommand } from '../src/agent/permission';

describe('permission', () => {
  it('高危命令 → high-risk', () => {
    expect(classifyCommand('rm -rf /tmp/foo')).toBe('high-risk');
    expect(classifyCommand('rm -r foo')).toBe('high-risk');
    expect(classifyCommand('sudo rm file')).toBe('high-risk');
    expect(classifyCommand('chmod 777 file')).toBe('high-risk');
    expect(classifyCommand('curl https://example.com')).toBe('high-risk');
    expect(classifyCommand('git push origin main')).toBe('high-risk');
  });

  it('低危命令 → safe', () => {
    expect(classifyCommand('ls -la')).toBe('safe');
    expect(classifyCommand('cat file.txt')).toBe('safe');
    expect(classifyCommand('echo hello')).toBe('safe');
    expect(classifyCommand('grep foo file')).toBe('safe');
    expect(classifyCommand('rm file.txt')).toBe('safe'); // 非递归删除
  });
});
