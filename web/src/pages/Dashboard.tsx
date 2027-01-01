import { useEffect, useState } from 'react';
import { api, type AgentConfig, type ProjectSummary, type ProviderPublic } from '../api';

interface Props {
  onNavigate: (route: 'director' | 'agents' | 'keys') => void;
}

export default function Dashboard({ onNavigate }: Props) {
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [providers, setProviders] = useState<ProviderPublic[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.agents(), api.providers(), api.projects()])
      .then(([a, p, pr]) => {
        setAgents(a);
        setProviders(p);
        setProjects(pr);
      })
      .catch((e) => setError(e.message));
  }, []);

  const configuredAgents = agents.filter((a) => a.providerId && a.model).length;

  return (
    <div>
      <h2>Tableau de bord</h2>
      {error && <p className="error-text">{error}</p>}
      <div className="grid">
        <div className="card">
          <h3>État de l'équipe</h3>
          <p>
            <strong>{agents.length}</strong> agents — <strong>{configuredAgents}</strong> configuré(s)
          </p>
          <p className="muted">
            DIRECTOR + {Math.max(agents.length - 1, 0)} agent(s) spécialisé(s). Configurez un
            fournisseur et un modèle pour chaque agent.
          </p>
          <button className="btn secondary" onClick={() => onNavigate('agents')}>
            Gérer les agents
          </button>
        </div>
        <div className="card">
          <h3>Fournisseurs IA</h3>
          <p>
            <strong>{providers.length}</strong> fournisseur(s) avec clé API enregistrée
          </p>
          <p className="muted">
            Les clés sont chiffrées côté serveur et jamais renvoyées au navigateur.
          </p>
          <button className="btn secondary" onClick={() => onNavigate('keys')}>
            Gérer les clés API
          </button>
        </div>
        <div className="card">
          <h3>Projets</h3>
          <p>
            <strong>{projects.length}</strong> projet(s) au total
          </p>
          <p className="muted">Confiez une mission au DIRECTOR pour lancer la collaboration.</p>
          <button className="btn" onClick={() => onNavigate('director')}>
            Ouvrir la salle du DIRECTOR
          </button>
        </div>
      </div>

      <h3>Agents</h3>
      <div className="grid">
        {agents.map((agent) => (
          <div className="card" key={agent.id}>
            <div className="spread">
              <strong>{agent.name}</strong>
              {agent.providerId && agent.model ? (
                <span className="badge ok">configuré</span>
              ) : (
                <span className="badge warn">à configurer</span>
              )}
            </div>
            <p className="muted">{agent.role}</p>
            <p className="muted">
              Modèle : {agent.model || 'non défini'}
            </p>
          </div>
        ))}
      </div>

      <h3>Projets récents</h3>
      <div className="card">
        {projects.length === 0 ? (
          <p className="muted">Aucun projet pour le moment.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Titre</th>
                <th>Statut</th>
                <th>Tâches</th>
              </tr>
            </thead>
            <tbody>
              {projects.slice(0, 5).map((p) => (
                <tr key={p.id}>
                  <td>{p.title}</td>
                  <td>
                    <span className={`badge ${p.status}`}>{p.status}</span>
                  </td>
                  <td>{p.taskCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
