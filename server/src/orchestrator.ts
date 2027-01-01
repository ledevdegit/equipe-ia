import { randomUUID } from 'node:crypto';
import { chatCompletion, type ChatResult } from './providers';
import {
  getAgent,
  getProject,
  getProviderRecord,
  listAgents,
  saveProject,
} from './store';
import type { AgentConfig, ChatMessage, ProjectRecord, TaskRecord } from './types';

const MAX_ATTEMPTS = 2;

const running = new Set<string>();

function log(
  project: ProjectRecord,
  agentId: string | null,
  kind: ChatMessage['kind'],
  content: string,
  taskId?: string,
): void {
  project.messages.push({
    id: randomUUID(),
    at: new Date().toISOString(),
    agentId,
    kind,
    content,
    taskId,
  });
}

function touch(project: ProjectRecord): void {
  project.updatedAt = new Date().toISOString();
  saveProject(project);
}

async function callAgent(
  project: ProjectRecord,
  agent: AgentConfig,
  system: string,
  user: string,
): Promise<ChatResult> {
  if (!agent.providerId) {
    throw new Error(`Agent ${agent.name} non configure : choisissez un fournisseur et un modele.`);
  }
  const provider = getProviderRecord(agent.providerId);
  if (!provider) {
    throw new Error(`Fournisseur introuvable pour l agent ${agent.name}.`);
  }
  if (!agent.model) {
    throw new Error(`Modele non defini pour l agent ${agent.name}.`);
  }
  const result = await chatCompletion(provider, {
    model: agent.model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: agent.temperature,
    maxTokens: agent.maxTokens,
  });
  project.usage.promptTokens += result.promptTokens;
  project.usage.completionTokens += result.completionTokens;
  return result;
}

export function parseJsonObject(content: string): Record<string, unknown> {
  const cleaned = content.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Reponse du modele non JSON.');
  }
}

export function parsePlan(content: string, agentIds: string[]): TaskRecord[] {
  const obj = parseJsonObject(content);
  const rawTasks = obj.tasks;
  if (!Array.isArray(rawTasks)) throw new Error('Plan invalide : champ "tasks" absent.');
  const tasks: TaskRecord[] = [];
  for (const raw of rawTasks) {
    const item = raw as Record<string, unknown>;
    const agentId = String(item.agent ?? '');
    if (!agentIds.includes(agentId)) continue;
    const title = String(item.title ?? 'Tache sans titre');
    tasks.push({
      id: randomUUID(),
      agentId,
      title,
      instructions: String(item.instructions ?? title),
      status: 'pending',
      attempts: 0,
    });
  }
  if (tasks.length === 0) {
    throw new Error('Plan invalide : aucune tache attribuee a un agent connu.');
  }
  return tasks;
}

function formatTaskOutput(task: TaskRecord): string {
  const agent = getAgent(task.agentId);
  const name = agent?.name ?? task.agentId;
  if (task.status === 'failed') {
    return `[TACHE EN ECHEC] ${task.title} (${name}) : ${task.error ?? 'erreur inconnue'}`;
  }
  return `[TACHE ${task.title} — ${name}]\n${task.output ?? ''}`;
}

async function executeTask(
  project: ProjectRecord,
  task: TaskRecord,
  previousOutputs: string[],
): Promise<void> {
  const agent = getAgent(task.agentId);
  if (!agent) {
    task.status = 'failed';
    task.error = `Agent introuvable : ${task.agentId}`;
    return;
  }
  task.status = 'in_progress';
  task.attempts += 1;
  touch(project);
  const context =
    previousOutputs.length > 0
      ? `\n\nContexte du projet (livrables deja produits) :\n${previousOutputs.join('\n\n')}`
      : '';
  try {
    const result = await callAgent(
      project,
      agent,
      agent.systemPrompt + context,
      `[TACHE] ${task.title}\n\nConsignes : ${task.instructions}`,
    );
    task.output = result.content;
    task.status = 'done';
    task.error = undefined;
    log(project, agent.id, 'agent', result.content, task.id);
  } catch (error) {
    task.status = 'failed';
    task.error = error instanceof Error ? error.message : 'Erreur inconnue';
    log(project, null, 'system', `Echec de la tache « ${task.title} » : ${task.error}`);
  }
  touch(project);
}

async function reviseTask(
  project: ProjectRecord,
  task: TaskRecord,
  feedback: string,
): Promise<void> {
  const agent = getAgent(task.agentId);
  if (!agent || task.attempts >= MAX_ATTEMPTS) return;
  task.status = 'revision';
  task.attempts += 1;
  touch(project);
  try {
    const result = await callAgent(
      project,
      agent,
      agent.systemPrompt,
      [
        `[CORRECTION] ${task.title}`,
        `Consignes initiales : ${task.instructions}`,
        `Livrable precedent :\n${task.output ?? '(aucun)'}`,
        `Retours du DIRECTOR : ${feedback}`,
        'Produis une version corrigee complete.',
      ].join('\n'),
    );
    task.output = result.content;
    task.status = 'done';
    task.error = undefined;
    log(project, agent.id, 'agent', `Version corrigee :\n${result.content}`, task.id);
  } catch (error) {
    task.status = 'failed';
    task.error = error instanceof Error ? error.message : 'Erreur inconnue';
    log(project, null, 'system', `Echec de la correction de « ${task.title} » : ${task.error}`);
  }
  touch(project);
}

async function plan(project: ProjectRecord, director: AgentConfig): Promise<TaskRecord[]> {
  project.status = 'planning';
  touch(project);
  const agents = listAgents().filter((a) => a.id !== 'director');
  const agentList = agents.map((a) => `- ${a.id} : ${a.name} — ${a.role}`).join('\n');
  const result = await callAgent(
    project,
    director,
    [
      director.systemPrompt,
      '',
      '[PLAN] Ta mission : analyser le brief et produire un plan d action en JSON strict.',
      'Agents disponibles :',
      agentList,
      'Format JSON attendu : {"tasks":[{"agent":"<id d un agent>","title":"...","instructions":"..."}]}.',
      'Reponds uniquement avec le JSON, sans texte autour.',
    ].join('\n'),
    `Brief du projet : ${project.brief}`,
  );
  log(project, director.id, 'director', result.content);
  const tasks = parsePlan(result.content, agents.map((a) => a.id));
  project.tasks = tasks;
  touch(project);
  return tasks;
}

interface VerificationResult {
  approved: boolean;
  feedback: string;
  revisions: { agent: string; instructions: string }[];
}

async function verify(project: ProjectRecord, director: AgentConfig): Promise<VerificationResult> {
  project.status = 'verification';
  touch(project);
  const summary = project.tasks.map(formatTaskOutput).join('\n\n');
  const result = await callAgent(
    project,
    director,
    [
      director.systemPrompt,
      '',
      '[VERIFICATION] Tu verifies les livrables produits par les agents.',
      'Reponds en JSON strict : {"approved":boolean,"feedback":"...","revisions":[{"agent":"<id>","instructions":"..."}]}.',
      'Si approved est false, liste dans revisions les corrections necessaires (agent et consignes precises).',
      'Reponds uniquement avec le JSON.',
    ].join('\n'),
    `Livrables a verifier :\n${summary}`,
  );
  log(project, director.id, 'director', result.content);
  try {
    const parsed = parseJsonObject(result.content) as {
      approved?: boolean;
      feedback?: string;
      revisions?: { agent?: string; instructions?: string }[];
    };
    const revisions = Array.isArray(parsed.revisions)
      ? parsed.revisions
          .filter((r) => r && typeof r.agent === 'string')
          .map((r) => ({ agent: String(r.agent), instructions: String(r.instructions ?? '') }))
      : [];
    return {
      approved: parsed.approved !== false,
      feedback: String(parsed.feedback ?? ''),
      revisions,
    };
  } catch {
    return { approved: true, feedback: result.content, revisions: [] };
  }
}

async function assemble(
  project: ProjectRecord,
  director: AgentConfig,
  verificationFeedback: string,
): Promise<string> {
  project.status = 'assembly';
  touch(project);
  const summary = project.tasks.map(formatTaskOutput).join('\n\n');
  const result = await callAgent(
    project,
    director,
    [
      director.systemPrompt,
      '',
      '[ASSEMBLY] Assemble les livrables valides en un resultat final unique, structure en Markdown.',
      verificationFeedback
        ? `Retours de verification pris en compte : ${verificationFeedback}`
        : '',
      'Signale explicitement toute tache en echec.',
    ]
      .filter(Boolean)
      .join('\n'),
    `Livrables :\n${summary}`,
  );
  log(project, director.id, 'director', result.content);
  return result.content;
}

async function execute(project: ProjectRecord): Promise<void> {
  const director = getAgent('director');
  if (!director) throw new Error('Agent DIRECTOR introuvable.');
  const tasks = await plan(project, director);
  const previousOutputs: string[] = [];
  for (const task of tasks) {
    await executeTask(project, task, previousOutputs);
    if (task.output) previousOutputs.push(formatTaskOutput(task));
    touch(project);
  }
  const verification = await verify(project, director);
  if (!verification.approved && verification.revisions.length > 0) {
    project.status = 'revision';
    touch(project);
    for (const revision of verification.revisions) {
      const task = project.tasks.find((t) => t.agentId === revision.agent);
      if (task) await reviseTask(project, task, `${verification.feedback} ${revision.instructions}`);
    }
  }
  project.finalResult = await assemble(project, director, verification.feedback);
  project.status = project.tasks.some((t) => t.status === 'failed')
    ? 'completed_with_errors'
    : 'completed';
  touch(project);
}

export async function runProject(projectId: string): Promise<void> {
  if (running.has(projectId)) return;
  const project = getProject(projectId);
  if (!project) return;
  running.add(projectId);
  try {
    await execute(project);
  } catch (error) {
    project.status = 'failed';
    project.error = error instanceof Error ? error.message : 'Erreur inconnue';
    log(project, null, 'system', `Arret du projet : ${project.error}`);
    touch(project);
  } finally {
    running.delete(projectId);
  }
}
