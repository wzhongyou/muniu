/** 技能来源：系统自带（安装目录）/ 用户安装（~/.muniu/skills） */
export type SkillSource = 'builtin' | 'user';

export interface Skill {
  name: string;
  source: SkillSource;
  /** 技能目录路径 */
  dir: string;
  /** SKILL.md 全文（指令） */
  instructions: string;
}
