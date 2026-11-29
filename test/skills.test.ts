import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listSkills, getSkill, type SkillDirs } from '../src/agent/skills';

describe('skills', () => {
  let builtin: string;
  let user: string;
  let dirs: SkillDirs;

  beforeEach(() => {
    builtin = mkdtempSync(join(tmpdir(), 'builtin-'));
    user = mkdtempSync(join(tmpdir(), 'user-'));
    dirs = { builtin, user };
  });

  afterEach(() => {
    rmSync(builtin, { recursive: true, force: true });
    rmSync(user, { recursive: true, force: true });
  });

  function makeSkill(base: string, name: string, content: string): void {
    const dir = join(base, name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), content);
  }

  it('从两个来源加载，标记 source', () => {
    makeSkill(builtin, 'builtin-skill', '# 内置技能');
    makeSkill(user, 'user-skill', '# 用户技能');

    const skills = listSkills(dirs);
    expect(skills.map((s) => s.name).sort()).toEqual(['builtin-skill', 'user-skill']);
    expect(skills.find((s) => s.name === 'builtin-skill')?.source).toBe('builtin');
    expect(skills.find((s) => s.name === 'user-skill')?.source).toBe('user');
  });

  it('同名时用户技能覆盖内置', () => {
    makeSkill(builtin, 'dup', '# 内置版本');
    makeSkill(user, 'dup', '# 用户版本');

    const dup = getSkill('dup', dirs);
    expect(dup?.source).toBe('user');
    expect(dup?.instructions).toBe('# 用户版本');
  });

  it('无 SKILL.md 的目录被忽略', () => {
    mkdirSync(join(user, 'empty'));
    expect(listSkills(dirs)).toHaveLength(0);
  });
});
