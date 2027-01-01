import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'equipe-ia-test-'));
process.env.ALLOW_MOCK_PROVIDER = '1';

const store = await import('../src/store');
const providers = await import('../src/providers');
const { parsePlan, runProject } = await import('../src/orchestrator');

function configureAllAgents(): void {
  const provider = store.createProvider({ name: 'Test mock', kind: 'mock', apiKey: 'test-key' });
  for (const agent of store.listAgents()) {
    store.updateAgent(agent.id, { providerId: provider.id, model: 'mock-model' });
  }
}

test('parsePlan extrait un plan JSON encadre de texte', () => {
  const tasks = parsePlan(
    'Voici le plan :\n```json\n{"tasks":[{"agent":"architect","title":"T1","instructions":"Concevoir"}]}\n```',
    ['architect', 'frontend'],
  );
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].agentId, 'architect');
  assert.equal(tasks[0].status, 'pending');
});

test('parsePlan rejette un plan sans tache attribuee a un agent connu', () => {
  assert.throws(() =>
    parsePlan('{"tasks":[{"agent":"inconnu","title":"x"}]}', ['architect']),
  );
});

test('execution complete : plan, taches, verification, assemblage', async () => {
  configureAllAgents();
  const calls: string[] = [];
  providers.setMockHandler(({ messages }) => {
    const tag = messages.map((m) => m.content).join('\n');
    if (tag.includes('[PLAN]')) {
      calls.push('plan');
      return {
        content: JSON.stringify({
          tasks: [
            { agent: 'architect', title: 'Architecture', instructions: 'Proposer une architecture' },
            { agent: 'frontend', title: 'Interface', instructions: 'Produire le HTML' },
          ],
        }),
        promptTokens: 10,
        completionTokens: 5,
      };
    }
    if (tag.includes('[VERIFICATION]')) {
      calls.push('verify');
      return {
        content: JSON.stringify({ approved: true, feedback: 'OK', revisions: [] }),
        promptTokens: 10,
        completionTokens: 2,
      };
    }
    if (tag.includes('[ASSEMBLY]')) {
      calls.push('assembly');
      return { content: '# Resultat final\nTout est assemble.', promptTokens: 10, completionTokens: 3 };
    }
    calls.push('task');
    return { content: 'Livrable produit par un agent.', promptTokens: 10, completionTokens: 7 };
  });

  const project = store.createProject('Demo', 'Construire une page');
  await runProject(project.id);
  const result = store.getProject(project.id)!;

  assert.equal(result.status, 'completed');
  assert.equal(result.tasks.length, 2);
  assert.ok(result.tasks.every((t) => t.status === 'done'));
  assert.match(result.finalResult ?? '', /Resultat final/);
  assert.deepEqual(calls, ['plan', 'task', 'task', 'verify', 'assembly']);
  assert.ok(result.usage.promptTokens > 0);
  assert.ok(result.messages.some((m) => m.kind === 'director'));
  assert.ok(result.messages.some((m) => m.kind === 'agent'));
});

test('le DIRECTOR demande une correction et l agent revoit son livrable', async () => {
  configureAllAgents();
  let corrections = 0;
  providers.setMockHandler(({ messages }) => {
    const tag = messages.map((m) => m.content).join('\n');
    if (tag.includes('[PLAN]')) {
      return {
        content: JSON.stringify({
          tasks: [{ agent: 'architect', title: 'Architecture', instructions: 'Architecture' }],
        }),
        promptTokens: 1,
        completionTokens: 1,
      };
    }
    if (tag.includes('[VERIFICATION]')) {
      return {
        content: JSON.stringify({
          approved: false,
          feedback: 'Trop vague',
          revisions: [{ agent: 'architect', instructions: 'Ajouter des details' }],
        }),
        promptTokens: 1,
        completionTokens: 1,
      };
    }
    if (tag.includes('[ASSEMBLY]')) {
      return { content: 'Final corrige', promptTokens: 1, completionTokens: 1 };
    }
    if (tag.includes('[CORRECTION]')) {
      corrections += 1;
      return { content: 'Architecture detalignee', promptTokens: 1, completionTokens: 1 };
    }
    return { content: 'Architecture initiale', promptTokens: 1, completionTokens: 1 };
  });

  const project = store.createProject('Demo correction', 'Brief');
  await runProject(project.id);
  const result = store.getProject(project.id)!;

  assert.equal(corrections, 1);
  assert.equal(result.tasks[0].attempts, 2);
  assert.equal(result.tasks[0].output, 'Architecture detalignee');
  assert.equal(result.status, 'completed');
});

test('un agent non configure fait echouer sa tache sans bloquer le projet', async () => {
  const provider = store.createProvider({ name: 'Mock director', kind: 'mock', apiKey: 'k' });
  store.updateAgent('director', { providerId: provider.id, model: 'm' });
  store.updateAgent('architect', { providerId: null, model: '' });
  store.updateAgent('frontend', { providerId: null, model: '' });
  providers.setMockHandler(({ messages }) => {
    const tag = messages.map((m) => m.content).join('\n');
    if (tag.includes('[PLAN]')) {
      return {
        content: JSON.stringify({
          tasks: [{ agent: 'architect', title: 'A', instructions: 'x' }],
        }),
        promptTokens: 1,
        completionTokens: 1,
      };
    }
    if (tag.includes('[VERIFICATION]')) {
      return {
        content: JSON.stringify({ approved: true, feedback: '', revisions: [] }),
        promptTokens: 1,
        completionTokens: 1,
      };
    }
    return { content: 'final', promptTokens: 1, completionTokens: 1 };
  });

  const project = store.createProject('Demo echec', 'Brief');
  await runProject(project.id);
  const result = store.getProject(project.id)!;

  assert.equal(result.tasks[0].status, 'failed');
  assert.equal(result.status, 'completed_with_errors');
  assert.match(result.tasks[0].error ?? '', /non configure/);
});
