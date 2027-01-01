export type Pricing = 'free' | 'freemium' | 'paid' | 'unknown';

export interface ProviderPublic {
  id: string;
  name: string;
  kind: string;
  baseUrl: string;
  keyPreview: string;
  createdAt: string;
  lastTest?: { ok: boolean; message: string; at: string };
}

export interface Preset {
  kind: string;
  label: string;
  defaultBaseUrl: string;
}

export interface ModelInfo {
  id: string;
  providerId: string | null;
  kind: string;
  label: string;
  model: string;
  pricing: Pricing;
  context: number | null;
  notes: string;
  source: 'catalog' | 'live';
}

export interface AgentConfig {
  id: string;
  name: string;
  role: string;
  personality: string;
  systemPrompt: string;
  providerId: string | null;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface TaskRecord {
  id: string;
  agentId: string;
  title: string;
  instructions: string;
  status: 'pending' | 'in_progress' | 'done' | 'failed' | 'revision';
  output?: string;
  error?: string;
  attempts: number;
}

export interface ChatMessage {
  id: string;
  at: string;
  agentId: string | null;
  kind: 'director' | 'agent' | 'system' | 'user';
  taskId?: string;
  content: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  brief: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  tasks: TaskRecord[];
  messages: ChatMessage[];
  finalResult?: string;
  error?: string;
  usage: { promptTokens: number; completionTokens: number };
}

export interface ProjectSummary {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  taskCount: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // reponse non JSON
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  presets: () => request<Preset[]>('/api/providers/presets'),
  providers: () => request<ProviderPublic[]>('/api/providers'),
  addProvider: (input: { name: string; kind: string; apiKey: string; baseUrl?: string }) =>
    request<ProviderPublic>('/api/providers', { method: 'POST', body: JSON.stringify(input) }),
  deleteProvider: (id: string) =>
    request<void>(`/api/providers/${id}`, { method: 'DELETE' }),
  testProvider: (id: string) =>
    request<{ ok: boolean; message: string }>(`/api/providers/${id}/test`, { method: 'POST' }),
  refreshModels: (id: string) =>
    request<{ count: number }>(`/api/providers/${id}/refresh-models`, { method: 'POST' }),
  models: () => request<ModelInfo[]>('/api/models'),
  agents: () => request<AgentConfig[]>('/api/agents'),
  updateAgent: (id: string, patch: Partial<AgentConfig>) =>
    request<AgentConfig>(`/api/agents/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  projects: () => request<ProjectSummary[]>('/api/projects'),
  createProject: (title: string, brief: string) =>
    request<ProjectRecord>('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ title, brief }),
    }),
  project: (id: string) => request<ProjectRecord>(`/api/projects/${id}`),
};
