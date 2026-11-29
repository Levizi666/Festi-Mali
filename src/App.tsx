import { Suspense, lazy } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { isFirebaseConfigured } from './lib/firebase';

const ClientPortal = lazy(() =>
  import('./components/ClientPortal').then((m) => ({ default: m.ClientPortal }))
);
const AdminPortal = lazy(() =>
  import('./components/AdminPortal').then((m) => ({ default: m.AdminPortal }))
);

export function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className="border-b border-gray-200 bg-white sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="text-lg font-extrabold tracking-tight text-gray-900 cursor-pointer"
          >
            Festi<span className="text-[#7A1C33]">Mali</span>
          </Link>

          <span className="text-xs font-semibold text-gray-500">
            {isAdmin ? 'Espace Admin' : 'Espace Client'}
          </span>
          <Link
            to={isAdmin ? '/' : '/admin'}
            className="text-xs font-semibold text-[#7A1C33] hover:underline"
          >
            {isAdmin ? 'Voir l’espace client →' : 'Accéder à l’espace admin →'}
          </Link>
        </div>
      </header>

      {!isFirebaseConfigured ? (
        <main className="max-w-xl mx-auto px-4 py-12">
          <div className="border border-gray-200 rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-bold text-gray-900">
              Branchement Firebase requis pour la vraie version
            </h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              Le mode démo factice a été supprimé. Pour que vos biens, photos, réservations et
              localisations fonctionnent en réel, collez vos 6 clés Firebase dans le fichier{' '}
              <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">.env.local</code> puis
              redémarrez <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">npm.cmd run dev</code>.
            </p>
            <ol className="text-sm text-gray-700 list-decimal pl-5 space-y-1.5">
              <li>
                Ouvrez{' '}
                <a
                  href="https://console.firebase.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#7A1C33] font-semibold underline"
                >
                  console.firebase.google.com
                </a>{' '}
                et cliquez sur votre projet.
              </li>
              <li>
                Cliquez sur l&apos;icône <strong>engrenage</strong> en haut à gauche →{' '}
                <strong>Paramètres du projet</strong>.
              </li>
              <li>
                Descendez jusqu&apos;à <strong>Vos applications</strong> → cliquez sur l&apos;icône{' '}
                <strong>Web (&lt;/&gt;)</strong> (ou « Ajouter une application » → Web).
              </li>
              <li>
                Copiez les valeurs de <code className="bg-gray-100 px-1 rounded">firebaseConfig</code>{' '}
                (<code>apiKey</code>, <code>authDomain</code>, <code>projectId</code>,{' '}
                <code>storageBucket</code>, <code>messagingSenderId</code>, <code>appId</code>) dans{' '}
                <code className="bg-gray-100 px-1 rounded">.env.local</code>.
              </li>
            </ol>
          </div>
        </main>
      ) : (
        <Suspense
          fallback={
            <div className="max-w-xl mx-auto px-4 py-12 text-sm text-gray-500">
              Chargement…
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<ClientPortal />} />
            <Route path="/admin" element={<AdminPortal />} />
            <Route path="*" element={<ClientPortal />} />
          </Routes>
        </Suspense>
      )}
    </div>
  );
}

export default App;
