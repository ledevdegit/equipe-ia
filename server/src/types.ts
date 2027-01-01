export type Pricing = 'free' | 'freemium' | 'paid' | 'unknown';

export interface ProviderRecord {
  id: string;
  name: string;
  kind: string;
  baseUrl: string;
  encryptedKey: string;
  keyPreview: string;
  createdAt: string;
  lastTest?: { ok: boolean; message: string; at: string };
}

export interface ProviderPublic {
  id: string;
  name: string;
  kind: string;
  baseUrl: string;
  keyPreview: string;
  createdAt: string;
  lastTest?: { ok: boolean; message: string; at: string };
}

export interface ProviderInput {
  name: string;
  kind: string;
  apiKey: string;
  baseUrl?: string;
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
