import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from './api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('joineazy_user') || 'null'); } catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('joineazy_token')));

  useEffect(() => {
    if (!localStorage.getItem('joineazy_token')) { setLoading(false); return; }
    api.get('/auth/me')
      .then(({ data }) => { setUser(data.user); localStorage.setItem('joineazy_user', JSON.stringify(data.user)); })
      .catch(() => { setUser(null); localStorage.removeItem('joineazy_user'); })
      .finally(() => setLoading(false));
  }, []);

  const authenticate = async (path, values) => {
    const { data } = await api.post(`/auth/${path}`, values);
    localStorage.setItem('joineazy_token', data.token);
    localStorage.setItem('joineazy_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };
  const logout = () => {
    localStorage.removeItem('joineazy_token');
    localStorage.removeItem('joineazy_user');
    setUser(null);
    window.location.assign('/login');
  };
  const value = useMemo(() => ({ user, loading, login: (values) => authenticate('login', values), register: (values) => authenticate('register', values), logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
