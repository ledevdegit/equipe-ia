import { useEffect, useState } from 'react';
import { api, type ModelInfo, type Pricing } from '../api';

const PRICING_LABELS: Record<Pricing, string> = {
  free: 'Gratuit',
  freemium: 'Palier gratuit',
  paid: 'Payant',
  unknown: 'Tarifs à vérifier',
};

export default function Models() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.models().then(setModels).catch((e) => setError(e.message));
  }, []);

  return (
    <div>
      <h2>Catalogue des modèles IA</h2>
      <div className="notice">
        Les offres et quotas gratuits changent fréquemment. Cette liste est indicative : vérifiez
        toujours les conditions du fournisseur avant d'utiliser un modèle. Les modèles marqués
        « Gratuit » ou « Palier gratuit » le sont selon les informations disponibles à la création
        du catalogue — aucun modèle payant n'est présenté comme gratuit.
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Modèle</th>
              <th>Fournisseur</th>
              <th>Identifiant API</th>
              <th>Tarif</th>
              <th>Contexte</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m.id}>
                <td>
                  {m.label}
                  {m.source === 'live' && <span className="muted"> (synchronisé)</span>}
                </td>
                <td>{m.kind}</td>
                <td>
                  <code>{m.model}</code>
                </td>
                <td>
                  <span className={`badge ${m.pricing}`}>{PRICING_LABELS[m.pricing]}</span>
                </td>
                <td>{m.context ? m.context.toLocaleString('fr-FR') : '—'}</td>
                <td className="muted">{m.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ marginTop: 12 }}>
        Astuce : pour un coût nul, utilisez un fournisseur « API compatible OpenAI » pointant vers
        Ollama ou LM Studio en local, puis synchronisez la liste des modèles depuis la page Clés API.
      </p>
    </div>
  );
}
