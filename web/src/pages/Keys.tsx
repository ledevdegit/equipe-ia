import { useEffect, useState } from 'react';
import { api, type Preset, type ProviderPublic } from '../api';

export default function Keys() {
  const [providers, setProviders] = useState<ProviderPublic[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('mistral');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = () => {
    api.providers().then(setProviders).catch((e) => setError(e.message));
  };

  useEffect(() => {
    refresh();
    api.presets().then(setPresets).catch((e) => setError(e.message));
  }, []);

  const submit = async () => {
    setMessage('');
    setError('');
    try {
      await api.addProvider({
        name,
        kind,
        apiKey,
        baseUrl: baseUrl.trim() ? baseUrl.trim() : undefined,
      });
      setName('');
      setApiKey('');
      setBaseUrl('');
      setMessage('Fournisseur ajouté. La clé est chiffrée côté serveur.');
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
    }
  };

  const run = async (id: string, action: 'test' | 'refresh' | 'delete') => {
    setBusyId(id);
    setMessage('');
    setError('');
    try {
      if (action === 'test') {
        const result = await api.testProvider(id);
        setMessage(result.message);
      } else if (action === 'refresh') {
        const result = await api.refreshModels(id);
        setMessage(`${result.count} modèle(s) synchronisé(s) depuis le fournisseur.`);
      } else {
        await api.deleteProvider(id);
        setMessage('Fournisseur supprimé.');
      }
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const selectedPreset = presets.find((p) => p.kind === kind);

  return (
    <div>
      <h2>Gestion des clés API</h2>
      <div className="notice">
        Sécurité : les clés sont chiffrées (AES-256-GCM) dans le stockage serveur, jamais
        renvoyées au navigateur — seule une empreinte des 4 derniers caractères est affichée. Le
        serveur écoute en localhost par défaut. Pour une exposition réseau, définissez la variable
        d'environnement ACCESS_TOKEN.
      </div>
      {message && <p className="ok-text">{message}</p>}
      {error && <p className="error-text">{error}</p>}

      <div className="grid">
        <div className="card">
          <h3>Ajouter un fournisseur</h3>
          <label>Nom</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Mon compte Mistral" />
          <label>Type de fournisseur</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {presets.map((p) => (
              <option key={p.kind} value={p.kind}>
                {p.label}
              </option>
            ))}
          </select>
          <label>Clé API</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Collez votre clé API"
            autoComplete="off"
          />
          <label>URL de base (optionnel)</label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder={selectedPreset?.defaultBaseUrl || 'https://...'}
          />
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={!name.trim() || !apiKey.trim()} onClick={submit}>
              Enregistrer la clé
            </button>
          </div>
        </div>

        <div className="card">
          <h3>Fournisseurs enregistrés</h3>
          {providers.length === 0 ? (
            <p className="muted">Aucune clé enregistrée pour le moment.</p>
          ) : (
            providers.map((p) => (
              <div key={p.id} className="log-entry">
                <div className="spread">
                  <strong>{p.name}</strong>
                  <code>{p.keyPreview}</code>
                </div>
                <p className="muted">
                  {p.kind} — {p.baseUrl}
                </p>
                {p.lastTest && (
                  <p className={p.lastTest.ok ? 'ok-text' : 'error-text'}>{p.lastTest.message}</p>
                )}
                <div className="row" style={{ marginTop: 8 }}>
                  <button
                    className="btn secondary"
                    disabled={busyId === p.id}
                    onClick={() => run(p.id, 'test')}
                  >
                    Tester la connexion
                  </button>
                  <button
                    className="btn secondary"
                    disabled={busyId === p.id || p.kind === 'mock'}
                    onClick={() => run(p.id, 'refresh')}
                  >
                    Synchroniser les modèles
                  </button>
                  <button
                    className="btn danger"
                    disabled={busyId === p.id}
                    onClick={() => run(p.id, 'delete')}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
