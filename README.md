# Equipe IA

Plateforme web multi-agents : une équipe d'intelligences artificielles spécialisées dans le
développement logiciel qui collaborent via de **vraies API** de modèles (aucune simulation).

## V1 livrée

- **DIRECTOR** : analyse le brief, produit un plan JSON, distribue les tâches, vérifie les
  livrables, demande des corrections, assemble le résultat final.
- **2 agents spécialisés** : ARCHITECT et DEVELOPER FRONTEND (6 autres rôles prévus : game
  developer, debugger, security engineer, QA engineer...).
- **Connexions API réelles** : Mistral, OpenAI, Google Gemini, OpenRouter, DeepSeek, Qwen /
  DashScope, et toute API compatible OpenAI (Ollama, LM Studio en local — coût nul).
- **Clés API sécurisées** : chiffrées AES-256-GCM côté serveur, jamais renvoyées au navigateur
  (seuls les 4 derniers caractères sont affichés), test de connexion, suppression.
- **Catalogues de modèles** avec distinction honnête gratuit / palier gratuit / payant, et
  synchronisation des modèles en direct depuis chaque fournisseur.
- **Suivi en direct** : tâches, journal des communications entre agents, résultat final, tokens
  consommés (lorsque le fournisseur les remonte).

## Stack

- Frontend : React 18 + TypeScript + Vite (`web/`)
- Backend : Node.js + Express + TypeScript (`server/`), exécuté via `tsx`
- Stockage : fichiers JSON locaux (`data/`), secrets chiffrés, permissions `600`
- Tests : node:test (`server/tests/`)

## Démarrage rapide

Prérequis : Node.js 20+.

```bash
npm install
npm run dev
```

- Interface : http://localhost:5173
- API : http://127.0.0.1:3001/api

Production (frontend servi par le backend) :

```bash
npm run build
npm start
# http://127.0.0.1:3001
```

## Premier usage

1. Onglet **Clés API** : ajoutez un fournisseur et collez votre clé. Cliquez **Tester la
   connexion**.
2. Onglet **Agents** : attribuez un fournisseur + un modèle au DIRECTOR et à chaque agent.
3. Onglet **DIRECTOR** : décrivez une mission et cliquez **Confier la mission**.

## Configuration (variables d'environnement)

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `PORT` | `3001` | Port de l'API |
| `HOST` | `127.0.0.1` | Interface d'écoute (localhost par défaut) |
| `ACCESS_TOKEN` | non défini | Si défini, jeton Bearer requis sur `/api` |
| `MASTER_KEY` | générée automatiquement | Phrase secrète de chiffrement des clés API |
| `DATA_DIR` | `./data` | Répertoire de données (gitignored) |

Sans `ACCESS_TOKEN`, l'API ne doit rester accessible qu'en localhost. Ne jamais l'exposer
publiquement sans authentification.

## Vérifications

```bash
npm test          # tests unitaires et scénarios de collaboration (fournisseur mock de test)
npm run typecheck # TypeScript strict, server + web
npm run build     # build de production du frontend
```

Le fournisseur `mock` n'est actif que si `ALLOW_MOCK_PROVIDER=1` ; il est réservé aux tests
automatisés et refusé par l'API sinon.

## Feuille de route

- [ ] 6 agents supplémentaires (game developer, debugger, security engineer, QA engineer...)
- [ ] Espace de discussion directe avec l'équipe
- [ ] Historique et tableaux de bord consommations/quotas plus détaillés
- [ ] Paramètres avancés
