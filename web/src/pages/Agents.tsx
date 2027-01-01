import { useEffect, useState } from 'react';
import { api, type AgentConfig, type ModelInfo, type ProviderPublic } from '../api';

export default function Agents() {
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [providers, setProviders] = useState<ProviderPublic[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [drafts, setDrafts] = useState<Record<string, AgentConfig>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.agents(), api.providers(), api.models()])
      .then(([a, p, m]) => {
        setAgents(a);
        setProviders(p);
        setModels(m);
        setDrafts(Object.fromEntries(a.map((agent) => [agent.id, agent])));
      })
      .catch((e) => setError(e.message));
  }, []);

  const patch = (id: string, update: Partial<AgentConfig>) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...update } }));
  };

  const save = async (id: string) => {
    setMessage('');
    setError('');
    try {
      const updated = await api.updateAgent(id, drafts[id]);
      setAgents((prev) => prev.map((a) => (a.id === id ? updated : a)));
      setDrafts((prev) => ({ ...prev, [id]: updated }));
      setMessage(`Agent ${updated.name} mis à jour.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
    }
  };

  const modelsFor = (providerId: string | null) => {
    const provider = providers.find((p) => p.id === providerId);
    if (!provider) return models.filter((m) => m.source === 'catalog');
    return models.filter((m) => m.providerId === provider.id || m.kind === provider.kind);
  };

  return (
    <div>
      <h2>Gestion des agents</h2>
      <p className="muted">
        Chaque agent appelle réellement son modèle via le fournisseur choisi. Les appels transitent
        par le backend : votre clé API n'atteint jamais le navigateur.
      </p>
      {message && <p className="ok-text">{message}</p>}
      {error && <p className="error-text">{error}</p>}
      <div className="grid">
        {agents.map((agent) => {
          const draft = drafts[agent.id] ?? agent;
          return (
            <div className="card" key={agent.id}>
              <div className="spread">
                <h3 style={{ margin: 0 }}>{draft.name}</h3>
                {draft.providerId && draft.model ? (
                  <span className="badge ok">configuré</span>
                ) : (
                  <span className="badge warn">à configurer</span>
                )}
              </div>
              <p className="muted">{draft.role}</p>
              <p className="muted">{draft.personality}</p>

              <label>Fournisseur</label>
              <select
                value={draft.providerId ?? ''}
                onChange={(e) => patch(agent.id, { providerId: e.target.value || null })}
              >
                <option value="">— non configuré —</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.kind})
                  </option>
                ))}
              </select>

              <label>Modèle</label>
              <input
                list={`models-${agent.id}`}
                value={draft.model}
                onChange={(e) => patch(agent.id, { model: e.target.value })}
                placeholder="ex. mistral-small-latest"
              />
              <datalist id={`models-${agent.id}`}>
                {modelsFor(draft.providerId).map((m) => (
                  <option key={m.id} value={m.model}>
                    {m.label}
                  </option>
                ))}
              </datalist>

              <label>Température ({draft.temperature})</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={draft.temperature}
                onChange={(e) => patch(agent.id, { temperature: Number(e.target.value) })}
              />

              <label>Tokens max en sortie</label>
              <input
                type="number"
                min={100}
                max={8000}
                value={draft.maxTokens}
                onChange={(e) => patch(agent.id, { maxTokens: Number(e.target.value) })}
              />

              <label>Prompt système</label>
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => patch(agent.id, { systemPrompt: e.target.value })}
              />

              <div style={{ marginTop: 12 }}>
                <button className="btn" onClick={() => save(agent.id)}>
                  Enregistrer
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
