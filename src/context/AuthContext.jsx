import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as api from '../lib/api';

const AuthContext = createContext(null);
const ACCOUNT_KEY = api.storageKey('cm_account');

const readAccount = () => {
  if (!api.getToken()) return null;
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [account, setAccountState] = useState(readAccount);
  // Login / sign-up drawer: null, 'login' or 'signup'.
  const [authMode, setAuthMode] = useState(null);

  const setAccount = useCallback((next) => {
    setAccountState(next);
    try {
      if (next) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
      else localStorage.removeItem(ACCOUNT_KEY);
    } catch {
      /* not remembered */
    }
  }, []);

  const logout = useCallback(() => {
    api.setToken('');
    setAccount(null);
  }, [setAccount]);

  // Refresh the saved profile; a token that stopped working (password changed) logs out.
  useEffect(() => {
    if (!api.getToken()) return;
    api
      .fetchMe()
      .then(setAccount)
      .catch((err) => {
        if (err.status === 401 || err.status === 403) logout();
      });
  }, [setAccount, logout]);

  const startSession = useCallback(
    ({ token, account: next }) => {
      api.setToken(token);
      setAccount(next);
      return next;
    },
    [setAccount]
  );

  const value = {
    account,
    setAccount,
    sendOtp: api.sendOtp,
    // Right code: an existing customer is logged in at once ({ account }); a new number gets { isNew, signupToken }.
    verifyOtp: async (phone, code) => {
      const result = await api.verifyOtp(phone, code);
      return result.token ? { account: startSession(result) } : result;
    },
    register: async (signupToken, name, email) => startSession(await api.register(signupToken, name, email)),
    logout,
    authMode,
    openAuth: (mode = 'login') => setAuthMode(mode),
    closeAuth: () => setAuthMode(null),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
