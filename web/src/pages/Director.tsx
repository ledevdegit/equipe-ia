import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type AgentConfig, type ProjectRecord, type ProjectSummary } from '../api';

const ACTIVE_STATUSES = new Set(['pending', 'planning', 'verification', 'assembly', 'revision']);

const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  planning: 'Planification',
  verification: 'Vérification',
  assembly: 'Assemblage',
  revision: 'Corrections',
  completed: 'Terminé',
  completed_with_errors: 'Terminé avec erreurs',
  failed: 'Échec',
};

export default function Director() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selected, setSelected] = useState<ProjectRecord | null>(null);
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshList = useCallback(() => {
    api.projects().then(setProjects).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    refreshList();
    api.agents().then(setAgents).catch((e) => setError(e.message));
  }, [refreshList]);

  useEffect(() => {
    if (!selected || !ACTIVE_STATUSES.has(selected.status)) return;
    pollRef.current = setTimeout(() => {
      api
        .project(selected.id)
        .then((p) => {
          setSelected(p);
          refreshList();
        })
        .catch((e) => setError(e.message));
    }, 2000);
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [selected, refreshList]);

  const openProject = (id: string) => {
    api.project(id).then(setSelected).catch((e) => setError(e.message));
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      const project = await api.createProject(title, brief);
      setTitle('');
      setBrief('');
      setSelected(project);
      refreshList();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  };

  const agentName = (id: string | null) => agents.find((a) => a.id === id)?.name ?? id ?? 'Système';

  return (
    <div>
      <h2>Salle de contrôle du DIRECTOR</h2>
      <div className="two-col">
        <div>
          <div className="card">
            <h3>Nouvelle mission</h3>
            <label>Titre du projet</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Site vitrine React" />
            <label>Brief pour le DIRECTOR</label>
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Décrivez ce que l'équipe doit produire..."
            />
            <div style={{ marginTop: 12 }}>
              <button className="btn" disabled={busy || !title.trim() || !brief.trim()} onClick={submit}>
                {busy ? 'Lancement...' : 'Confier la mission'}
              </button>
            </div>
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Projets</h3>
            {projects.length === 0 ? (
              <p className="muted">Aucun projet.</p>
            ) : (
              projects.map((p) => (
                <div
                  key={p.id}
                  className="log-entry"
                  style={{ cursor: 'pointer' }}
                  onClick={() => openProject(p.id)}
                >
                  <div className="spread">
                    <strong>{p.title}</strong>
                    <span className={`badge ${p.status}`}>{STATUS_LABELS[p.status] ?? p.status}</span>
                  </div>
                  <span className="muted">{p.taskCount} tâche(s)</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          {error && <p className="error-text">{error}</p>}
          {!selected ? (
            <div className="card">
              <p className="muted">Sélectionnez un projet ou confiez une nouvelle mission.</p>
            </div>
          ) : (
            <>
              <div className="card">
                <div className="spread">
                  <h3 style={{ margin: 0 }}>{selected.title}</h3>
                  <span className={`badge ${selected.status}`}>
                    {STATUS_LABELS[selected.status] ?? selected.status}
                  </span>
                </div>
                <p className="muted">{selected.brief}</p>
                <p className="muted">
                  Consommation constatée : {selected.usage.promptTokens} tokens prompt /{' '}
                  {selected.usage.completionTokens} tokens completion
                  {selected.usage.promptTokens + selected.usage.completionTokens === 0 &&
                    ' (non remontés par le fournisseur)'}
                </p>
                {selected.error && <p className="error-text">{selected.error}</p>}
              </div>

              <div className="card" style={{ marginTop: 16 }}>
                <h3>Tâches</h3>
                {selected.tasks.length === 0 ? (
                  <p className="muted">Le plan du DIRECTOR est en cours de génération...</p>
                ) : (
                  selected.tasks.map((task) => (
                    <div key={task.id} className="log-entry">
                      <div className="spread">
                        <strong>
                          {task.title} — {agentName(task.agentId)}
                        </strong>
                        <span className={`badge ${task.status}`}>{task.status}</span>
                      </div>
                      <p className="muted">{task.instructions}</p>
                      {task.error && <p className="error-text">{task.error}</p>}
                      {task.output && <pre>{task.output}</pre>}
                    </div>
                  ))
                )}
              </div>

              {selected.finalResult && (
                <div className="card" style={{ marginTop: 16 }}>
                  <h3>Résultat final assemblé par le DIRECTOR</h3>
                  <pre>{selected.finalResult}</pre>
                </div>
              )}

              <div className="card" style={{ marginTop: 16 }}>
                <h3>Journal des communications</h3>
                {selected.messages.length === 0 ? (
                  <p className="muted">Aucun message.</p>
                ) : (
                  selected.messages.map((message) => (
                    <div key={message.id} className={`log-entry ${message.kind}`}>
                      <span className="muted">
                        {new Date(message.at).toLocaleTimeString()} — {agentName(message.agentId)} (
                        {message.kind})
                      </span>
                      <pre>{message.content}</pre>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
