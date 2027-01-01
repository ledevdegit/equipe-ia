import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { dataDir } from './config';
import { encryptSecret, maskKey } from './crypto';
import { defaultAgents } from './agents';
import { seedCatalog } from './models-catalog';
import type {
  AgentConfig,
  ModelInfo,
  ProjectRecord,
  ProviderInput,
  ProviderPublic,
  ProviderRecord,
} from './types';

interface Database {
  providers: ProviderRecord[];
  agents: AgentConfig[];
  models: ModelInfo[];
  projects: ProjectRecord[];
}

let db: Database | null = null;

function file(): string {
  return path.join(dataDir(), 'store.json');
}

function load(): Database {
  if (db) return db;
  const target = file();
  if (fs.existsSync(target)) {
    db = JSON.parse(fs.readFileSync(target, 'utf8')) as Database;
  } else {
    db = { providers: [], agents: defaultAgents(), models: seedCatalog(), projects: [] };
    persist();
  }
  return db;
}

function persist(): void {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const target = file();
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, target);
  fs.chmodSync(target, 0o600);
}

export function toPublicProvider(provider: ProviderRecord): ProviderPublic {
  const { encryptedKey: _encryptedKey, ...rest } = provider;
  return rest;
}

export function listProviders(): ProviderPublic[] {
  return load().providers.map(toPublicProvider);
}

export function getProviderRecord(id: string): ProviderRecord | undefined {
  return load().providers.find((p) => p.id === id);
}

export function createProvider(input: ProviderInput): ProviderPublic {
  const record: ProviderRecord = {
    id: randomUUID(),
    name: input.name,
    kind: input.kind,
    baseUrl: input.baseUrl ?? '',
    encryptedKey: encryptSecret(input.apiKey),
    keyPreview: maskKey(input.apiKey),
    createdAt: new Date().toISOString(),
  };
  load().providers.push(record);
  persist();
  return toPublicProvider(record);
}

export function deleteProvider(id: string): boolean {
  const database = load();
  const index = database.providers.findIndex((p) => p.id === id);
  if (index === -1) return false;
  database.providers.splice(index, 1);
  persist();
  return true;
}

export function setProviderTest(
  id: string,
  result: { ok: boolean; message: string; at: string },
): boolean {
  const provider = getProviderRecord(id);
  if (!provider) return false;
  provider.lastTest = result;
  persist();
  return true;
}

export function listAgents(): AgentConfig[] {
  return load().agents;
}

export function getAgent(id: string): AgentConfig | undefined {
  return load().agents.find((a) => a.id === id);
}

export function updateAgent(id: string, patch: Partial<AgentConfig>): AgentConfig | undefined {
  const agent = getAgent(id);
  if (!agent) return undefined;
  const allowed: (keyof AgentConfig)[] = [
    'providerId',
    'model',
    'temperature',
    'maxTokens',
    'systemPrompt',
    'personality',
  ];
  for (const key of allowed) {
    const value = patch[key];
    if (value !== undefined) {
      Object.assign(agent, { [key]: value });
    }
  }
  persist();
  return agent;
}

export function listModels(): ModelInfo[] {
  return load().models;
}

export function mergeLiveModels(providerId: string, kind: string, modelIds: string[]): number {
  const database = load();
  database.models = database.models.filter(
    (m) => !(m.source === 'live' && m.providerId === providerId),
  );
  for (const modelId of modelIds) {
    database.models.push({
      id: `live:${providerId}:${modelId}`,
      providerId,
      kind,
      label: modelId,
      model: modelId,
      pricing: 'unknown',
      context: null,
      notes: 'Synchronisé depuis le fournisseur. Tarifs et quotas à vérifier sur le site du fournisseur.',
      source: 'live',
    });
  }
  persist();
  return modelIds.length;
}

export function listProjects(): ProjectRecord[] {
  return load().projects;
}

export function getProject(id: string): ProjectRecord | undefined {
  return load().projects.find((p) => p.id === id);
}

export function createProject(title: string, brief: string): ProjectRecord {
  const now = new Date().toISOString();
  const project: ProjectRecord = {
    id: randomUUID(),
    title,
    brief,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    tasks: [],
    messages: [
      {
        id: randomUUID(),
        at: now,
        agentId: null,
        kind: 'system',
        content: `Projet « ${title} » créé. En attente du plan du DIRECTOR.`,
      },
    ],
    usage: { promptTokens: 0, completionTokens: 0 },
  };
  load().projects.push(project);
  persist();
  return project;
}

export function saveProject(project: ProjectRecord): void {
  const database = load();
  const index = database.projects.findIndex((p) => p.id === project.id);
  if (index === -1) {
    database.projects.push(project);
  } else {
    database.projects[index] = project;
  }
  persist();
}
