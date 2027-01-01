import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chatCompletion,
  PROVIDER_PRESETS,
  type ChatResult,
} from '../src/providers';
import type { ProviderRecord } from '../src/types';

test('les presets fournisseurs attendus sont definis avec une URL HTTPS', () => {
  for (const kind of [
    'mistral',
    'openai',
    'gemini',
    'openrouter',
    'deepseek',
    'dashscope',
    'openai-compatible',
  ]) {
    assert.ok(PROVIDER_PRESETS[kind], `preset manquant: ${kind}`);
  }
  for (const kind of ['mistral', 'openai', 'gemini', 'openrouter', 'deepseek', 'dashscope']) {
    assert.match(PROVIDER_PRESETS[kind].defaultBaseUrl, /^https:\/\//);
  }
});

test('le fournisseur mock est refuse hors environnement de test', async () => {
  delete process.env.ALLOW_MOCK_PROVIDER;
  const provider = {
    id: 'mock-id',
    name: 'mock',
    kind: 'mock',
    baseUrl: '',
    encryptedKey: 'invalide',
    keyPreview: '••••',
    createdAt: '',
  } satisfies ProviderRecord;
  await assert.rejects(
    () =>
      chatCompletion(provider, {
        model: 'm',
        messages: [],
        temperature: 0,
        maxTokens: 1,
      }),
    /mock/,
  );
});

test('type ChatResult expose les tokens', () => {
  const result: ChatResult = { content: 'ok', promptTokens: 1, completionTokens: 2 };
  assert.equal(result.content, 'ok');
});
