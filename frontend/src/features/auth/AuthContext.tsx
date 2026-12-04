import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchCurrentSession,
  loginRequest,
  logoutRequest,
  type SessionUser,
} from '../../api/auth.api';
import { AuthContext } from './auth-context';

const TOKEN_KEY = 'depoma_access_token';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearClientSession = useCallback(
    (expired = false) => {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      setSessionExpired(expired);
      queryClient.clear();
    },
    [queryClient],
  );

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      return;
    }

    let cancelled = false;
    fetchCurrentSession()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearClientSession(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearClientSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearClientSession(true);
    };
    window.addEventListener('depoma:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('depoma:unauthorized', handleUnauthorized);
  }, [clearClientSession]);

  const login = useCallback(
    async (email: string, password: string): Promise<SessionUser> => {
      const response = await loginRequest({ email: email.trim(), password });
      localStorage.setItem(TOKEN_KEY, response.accessToken);
      setSessionExpired(false);
      setUser(response.user);
      queryClient.clear();
      return response.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Clear local session regardless of network state
    } finally {
      clearClientSession(false);
    }
  }, [clearClientSession]);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        sessionExpired,
        clearSessionExpired,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
