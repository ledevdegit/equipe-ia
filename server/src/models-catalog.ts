import type { ModelInfo } from './types';

export function seedCatalog(): ModelInfo[] {
  const entry = (
    kind: string,
    label: string,
    model: string,
    pricing: ModelInfo['pricing'],
    context: number | null,
    notes: string,
  ): ModelInfo => ({
    id: `${kind}:${model}`,
    providerId: null,
    kind,
    label,
    model,
    pricing,
    context,
    notes,
    source: 'catalog',
  });

  return [
    entry('mistral', 'Mistral Small', 'mistral-small-latest', 'paid', 32000, "API La Plateforme payante à l'usage. Des offres d'essai peuvent exister : vérifier console.mistral.ai."),
    entry('mistral', 'Mistral Large', 'mistral-large-latest', 'paid', 128000, 'API payante à l usage. Vérifier les conditions et tarifs en vigueur.'),
    entry('mistral', 'Codestral (code)', 'codestral-latest', 'paid', 32000, 'Modèle spécialisé code. API payante à l usage.'),
    entry('gemini', 'Gemini 2.0 Flash', 'gemini-2.0-flash', 'freemium', 1000000, 'Palier gratuit Google AI Studio avec quotas de débit. Vérifier les conditions en vigueur.'),
    entry('gemini', 'Gemini 2.5 Pro', 'gemini-2.5-pro', 'paid', 1000000, 'Généralement payant au-delà du palier gratuit. Vérifier l accès exact du modèle sur ai.google.dev.'),
    entry('openai', 'GPT-4o mini', 'gpt-4o-mini', 'paid', 128000, 'API payante. Les nouveaux comptes peuvent bénéficier de crédits d essai.'),
    entry('openai', 'GPT-4o', 'gpt-4o', 'paid', 128000, 'API payante à l usage.'),
    entry('deepseek', 'DeepSeek V3', 'deepseek-chat', 'paid', 64000, 'Tarifs très bas. Crédits d essai possibles pour les nouveaux comptes.'),
    entry('openrouter', "DeepSeek V3 :free", 'deepseek/deepseek-chat-v3-0324:free', 'free', 64000, "Modèle 'free' OpenRouter : gratuit avec quotas. Les modèles gratuits tournent : revérifier openrouter.ai/models."),
    entry('openrouter', 'Llama 3.1 8B :free', 'meta-llama/llama-3.1-8b-instruct:free', 'free', 128000, "Modèle 'free' OpenRouter : gratuit avec quotas. À revérifier sur openrouter.ai/models."),
    entry('openrouter', 'Qwen 2.5 Coder 32B', 'qwen/qwen-2.5-coder-32b-instruct', 'paid', 128000, 'Via OpenRouter, tarif à l usage.'),
    entry('openrouter', 'Llama 3.3 70B', 'meta-llama/llama-3.3-70b-instruct', 'paid', 128000, 'Via OpenRouter, tarif à l usage.'),
    entry('dashscope', 'Qwen Plus (DashScope)', 'qwen-plus', 'paid', 32000, 'DashScope (Aliyun) payant à l usage. Quotas d essai possibles.'),
    entry('openai-compatible', 'Modèles locaux (Ollama / LM Studio)', 'qwen2.5-coder:7b', 'free', null, 'Coût nul : modèle exécuté localement. Nécessite Ollama ou LM Studio exposant une API compatible OpenAI (ex. baseUrl http://localhost:11434/v1). Remplacez le nom de modèle par le vôtre.'),
  ];
}
