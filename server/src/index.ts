import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { accessToken, allowMockProvider, host, port, rootDir } from './config';
import { runProject } from './orchestrator';
import {
  isMockAllowed,
  listLiveModels,
  PROVIDER_PRESETS,
  testProvider,
} from './providers';
import {
  createProject,
  createProvider,
  deleteProvider,
  getProject,
  getProviderRecord,
  listAgents,
  listModels,
  listProjects,
  listProviders,
  mergeLiveModels,
  setProviderTest,
  updateAgent,
} from './store';

const app = express();
app.use(express.json({ limit: '1mb' }));

app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  const expected = accessToken();
  if (!expected) return next();
  if (req.path === '/health') return next();
  const header = req.headers.authorization ?? '';
  if (header === `Bearer ${expected}`) return next();
  return res.status(401).json({ error: 'Autorisation requise.' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/providers/presets', (_req, res) => {
  const presets = Object.entries(PROVIDER_PRESETS)
    .filter(([kind]) => kind !== 'mock' || isMockAllowed())
    .map(([kind, preset]) => ({ kind, ...preset }));
  res.json(presets);
});

app.get('/api/providers', (_req, res) => {
  res.json(listProviders());
});

app.post('/api/providers', (req, res) => {
  const { name, kind, apiKey, baseUrl } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Nom du fournisseur requis.' });
  }
  if (typeof kind !== 'string' || !PROVIDER_PRESETS[kind]) {
    return res.status(400).json({ error: 'Type de fournisseur invalide.' });
  }
  if (kind === 'mock' && !allowMockProvider()) {
    return res.status(400).json({ error: 'Fournisseur mock réservé aux tests.' });
  }
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    return res.status(400).json({ error: 'Clé API requise.' });
  }
  const resolvedBaseUrl =
    typeof baseUrl === 'string' && baseUrl.trim()
      ? baseUrl.trim()
      : PROVIDER_PRESETS[kind].defaultBaseUrl;
  if (!resolvedBaseUrl) {
    return res.status(400).json({ error: 'URL de base requise pour ce fournisseur.' });
  }
  const provider = createProvider({
    name: name.trim(),
    kind,
    apiKey: apiKey.trim(),
    baseUrl: resolvedBaseUrl,
  });
  return res.status(201).json(provider);
});

app.delete('/api/providers/:id', (req, res) => {
  if (!deleteProvider(req.params.id)) {
    return res.status(404).json({ error: 'Fournisseur introuvable.' });
  }
  return res.status(204).end();
});

app.post('/api/providers/:id/test', async (req, res) => {
  const record = getProviderRecord(req.params.id);
  if (!record) return res.status(404).json({ error: 'Fournisseur introuvable.' });
  const result = await testProvider(record);
  setProviderTest(record.id, { ...result, at: new Date().toISOString() });
  return res.json({ ok: result.ok, message: result.message });
});

app.post('/api/providers/:id/refresh-models', async (req, res) => {
  const record = getProviderRecord(req.params.id);
  if (!record) return res.status(404).json({ error: 'Fournisseur introuvable.' });
  try {
    const ids = await listLiveModels(record);
    const count = mergeLiveModels(record.id, record.kind, ids);
    return res.json({ count });
  } catch (error) {
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'Synchronisation impossible.',
    });
  }
});

app.get('/api/models', (_req, res) => {
  res.json(listModels());
});

app.get('/api/agents', (_req, res) => {
  res.json(listAgents());
});

app.patch('/api/agents/:id', (req, res) => {
  const patch = req.body ?? {};
  if (patch.temperature !== undefined && typeof patch.temperature !== 'number') {
    return res.status(400).json({ error: 'temperature doit etre un nombre.' });
  }
  if (patch.maxTokens !== undefined && typeof patch.maxTokens !== 'number') {
    return res.status(400).json({ error: 'maxTokens doit etre un nombre.' });
  }
  const agent = updateAgent(req.params.id, patch);
  if (!agent) return res.status(404).json({ error: 'Agent introuvable.' });
  return res.json(agent);
});

app.get('/api/projects', (_req, res) => {
  res.json(
    listProjects().map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      taskCount: p.tasks.length,
    })),
  );
});

app.post('/api/projects', (req, res) => {
  const { title, brief } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim() || typeof brief !== 'string' || !brief.trim()) {
    return res.status(400).json({ error: 'Titre et brief requis.' });
  }
  const project = createProject(title.trim(), brief.trim());
  void runProject(project.id);
  return res.status(201).json(project);
});

app.get('/api/projects/:id', (req, res) => {
  const project = getProject(req.params.id);
  if (!project) return res.status(404).json({ error: 'Projet introuvable.' });
  return res.json(project);
});

const staticDir = path.join(rootDir(), 'web', 'dist');
if (fs.existsSync(staticDir)) {
  app.use(express.static(staticDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(staticDir, 'index.html'));
  });
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: err.message || 'Erreur interne.' });
});

const server = app.listen(port(), host(), () => {
  console.log(`Equipe IA — API ecoute sur http://${host()}:${port()}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
