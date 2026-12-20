import { createContext, lazy, Suspense, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
// The editor (TipTap + ProseMirror) is most of the bundle; load it only when a document is opened.
const EditorPage = lazy(() => import('./pages/EditorPage.jsx'));

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null));
  }, []);

  const auth = {
    user,
    login: async (email) => setUser(await api.login(email)),
    logout: async () => {
      await api.logout().catch(() => {});
      setUser(null);
    },
  };

  if (user === undefined) return <div className="center muted">Loading…</div>;

  return (
    <AuthContext.Provider value={auth}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
        <Route
          path="/doc/:id"
          element={
            <RequireAuth>
              <Suspense fallback={<div className="center muted">Loading editor…</div>}>
                <EditorPage />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthContext.Provider>
  );
}

function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
