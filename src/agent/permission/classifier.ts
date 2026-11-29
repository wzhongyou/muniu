import type { RiskLevel } from './types';

// 高危命令模式：命中 → 需要授权；其余默认允许。
// 这是「高危 ask、其余 allow」的授权策略核心。
const HIGH_RISK_PATTERNS: RegExp[] = [
  /\brm\s+(-[a-z]*r[a-z]*|--recursive)\b/i, // 递归删除
  /\bsudo\b/i,
  /\bchmod\b/i,
  /\bchown\b/i,
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\bdd\b/i,
  /\bmkfs\b/i,
  /\bgit\s+push\b/i,
  /\bcurl\b/i, // 网络外连
  /\bwget\b/i,
  /\bssh\b/i,
  /\bscp\b/i,
];

export function classifyCommand(cmd: string): RiskLevel {
  return HIGH_RISK_PATTERNS.some((re) => re.test(cmd)) ? 'high-risk' : 'safe';
}
