import { DeepSeekProvider } from './deepseek';
import type { ModelProvider, ProviderCredentials } from './types';
import type { ProviderInfo } from '../types';

export * from './types';

interface ProviderEntry {
  info: ProviderInfo;
  factory: (credentials: ProviderCredentials) => ModelProvider;
}

// 提供商注册表：接入新提供商时，在这里加一条登记即可。
const providers: Record<string, ProviderEntry> = {
  deepseek: {
    info: { id: 'deepseek', label: 'DeepSeek' },
    factory: (credentials) => new DeepSeekProvider(credentials),
  },
};

export function getProvider(id: string, credentials: ProviderCredentials): ModelProvider {
  const entry = providers[id];
  if (!entry) {
    throw new Error(`未知的模型提供商：${id}`);
  }
  return entry.factory(credentials);
}

export function listProviders(): ProviderInfo[] {
  return Object.values(providers).map((p) => p.info);
}
