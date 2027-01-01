import { allowMockProvider } from './config';
import { decryptSecret } from './crypto';
import type { ProviderRecord } from './types';

export interface ChatMessageIn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResult {
  content: string;
  promptTokens: number;
  completionTokens: number;
}

export const PROVIDER_PRESETS: Record<string, { label: string; defaultBaseUrl: string }> = {
  mistral: { label: 'Mistral AI', defaultBaseUrl: 'https://api.mistral.ai/v1' },
  openai: { label: 'OpenAI', defaultBaseUrl: 'https://api.openai.com/v1' },
  gemini: {
    label: 'Google Gemini (compatibilite OpenAI)',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/v1',
  },
  openrouter: { label: 'OpenRouter', defaultBaseUrl: 'https://openrouter.ai/api/v1' },
  deepseek: { label: 'DeepSeek', defaultBaseUrl: 'https://api.deepseek.com/v1' },
  dashscope: {
    label: 'Qwen / DashScope (compatibilite OpenAI)',
    defaultBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  },
  'openai-compatible': {
    label: 'API compatible OpenAI (LocalLLM, Ollama...)',
    defaultBaseUrl: '',
  },
  mock: { label: 'Mock (tests automatises uniquement)', defaultBaseUrl: '' },
};

export type MockHandler = (req: {
  model: string;
  messages: ChatMessageIn[];
}) => Promise<ChatResult> | ChatResult;

let mockHandler: MockHandler | null = null;

export function setMockHandler(handler: MockHandler | null): void {
  mockHandler = handler;
}

export function isMockAllowed(): boolean {
  return allowMockProvider();
}

function apiBase(provider: ProviderRecord): string {
  return provider.baseUrl.replace(/\/+$/, '');
}

async function authorizedFetch(provider: ProviderRecord, url: string, init: RequestInit = {}): Promise<Response> {
  const key = decryptSecret(provider.encryptedKey);
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${key}`);
  headers.set('content-type', 'application/json');
  const response = await fetch(url, { ...init, headers });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${provider.name}: HTTP ${response.status} ${text.slice(0, 300)}`);
  }
  return response;
}

export async function testProvider(provider: ProviderRecord): Promise<{ ok: boolean; message: string }> {
  if (provider.kind === 'mock') {
    if (!isMockAllowed()) return { ok: false, message: 'Fournisseur mock desactive hors tests.' };
    return { ok: true, message: 'Fournisseur mock actif (environnement de test).' };
  }
  try {
    const response = await authorizedFetch(provider, `${apiBase(provider)}/models`);
    const data = (await response.json()) as { data?: unknown[] };
    const count = Array.isArray(data.data) ? data.data.length : 0;
    return { ok: true, message: `Connexion OK — ${count} modèle(s) visible(s) pour cette clé.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

export async function listLiveModels(provider: ProviderRecord): Promise<string[]> {
  if (provider.kind === 'mock') {
    throw new Error('Synchronisation des modèles indisponible pour le fournisseur mock.');
  }
  const response = await authorizedFetch(provider, `${apiBase(provider)}/models`);
  const data = (await response.json()) as { data?: { id?: string }[] };
  if (!Array.isArray(data.data)) return [];
  return data.data
    .map((m) => m.id)
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .sort();
}

export async function chatCompletion(
  provider: ProviderRecord,
  params: { model: string; messages: ChatMessageIn[]; temperature: number; maxTokens: number },
): Promise<ChatResult> {
  if (provider.kind === 'mock') {
    if (!isMockAllowed() || !mockHandler) {
      throw new Error('Fournisseur mock desactive hors tests.');
    }
    return mockHandler({ model: params.model, messages: params.messages });
  }
  const response = await authorizedFetch(provider, `${apiBase(provider)}/chat/completions`, {
    method: 'POST',
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      max_tokens: params.maxTokens,
    }),
  });
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content ?? '';
  if (!content) throw new Error(`${provider.name}: reponse vide du modele.`);
  return {
    content,
    promptTokens: data.usage?.prompt_tokens ?? 0,
    completionTokens: data.usage?.completion_tokens ?? 0,
  };
}
