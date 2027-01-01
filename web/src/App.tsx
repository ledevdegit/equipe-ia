import { useState } from 'react';
import Agents from './pages/Agents';
import Dashboard from './pages/Dashboard';
import Director from './pages/Director';
import Keys from './pages/Keys';
import Models from './pages/Models';

type Route = 'dashboard' | 'director' | 'agents' | 'models' | 'keys';

const NAV: { id: Route; label: string }[] = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'director', label: 'DIRECTOR' },
  { id: 'agents', label: 'Agents' },
  { id: 'models', label: 'Modèles' },
  { id: 'keys', label: 'Clés API' },
];

export default function App() {
  const [route, setRoute] = useState<Route>('dashboard');

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">IA</span>
          <div>
            <h1>Equipe IA</h1>
            <p>Entreprise virtuelle de développement multi-agents</p>
          </div>
        </div>
        <nav className="nav">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={route === item.id ? 'nav-btn active' : 'nav-btn'}
              onClick={() => setRoute(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="content">
        {route === 'dashboard' && <Dashboard onNavigate={setRoute} />}
        {route === 'director' && <Director />}
        {route === 'agents' && <Agents />}
        {route === 'models' && <Models />}
        {route === 'keys' && <Keys />}
      </main>
    </div>
  );
}
