import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { Skill, SkillSource } from './types';

// 用户技能目录：<数据目录>/skills
const USER_SKILLS_DIR = path.join(
  process.env.MUNIU_HOME || path.join(os.homedir(), '.muniu'),
  'skills',
);

export interface SkillDirs {
  builtin: string;
  user: string;
}

// 解析技能目录。builtin 目录由宿主显式传入（宿主决定安装目录位置），
// 否则回退到环境变量 MUNIU_BUILTIN_SKILLS（测试用）。
export function resolveSkillDirs(builtinDir?: string): SkillDirs {
  return {
    builtin: builtinDir || process.env.MUNIU_BUILTIN_SKILLS || '',
    user: USER_SKILLS_DIR,
  };
}

function readSkill(dir: string, source: SkillSource): Skill | null {
  const file = path.join(dir, 'SKILL.md');
  if (!fs.existsSync(file)) return null;
  return {
    name: path.basename(dir),
    source,
    dir,
    instructions: fs.readFileSync(file, 'utf8'),
  };
}

// 列出所有技能。先 builtin 后 user，同名时 user 覆盖 builtin。
export function listSkills(dirs: SkillDirs): Skill[] {
  const map = new Map<string, Skill>();
  for (const source of ['builtin', 'user'] as const) {
    const base = dirs[source];
    if (!base || !fs.existsSync(base)) continue;
    for (const entry of fs.readdirSync(base)) {
      const skill = readSkill(path.join(base, entry), source);
      if (skill) map.set(skill.name, skill);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getSkill(name: string, dirs: SkillDirs): Skill | null {
  return listSkills(dirs).find((s) => s.name === name) ?? null;
}
