import { API_URL } from './api/config.js';

export default function App() {
  return (
    <main className="min-h-screen bg-background text-correct flex items-center justify-center p-6">
      <section className="max-w-md w-full rounded-xl bg-surface p-6 border border-pending/20 space-y-2">
        <h1 className="text-2xl font-bold text-accent">TypeRace</h1>
        <p className="text-sm text-pending">Multiplayer Typing Arena scaffold ready.</p>
        <p className="text-xs font-mono text-pending">API: {API_URL}</p>
      </section>
    </main>
  );
}
