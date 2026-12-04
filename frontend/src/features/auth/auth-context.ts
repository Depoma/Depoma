import { createContext } from 'react';
import type { SessionUser } from '../../api/auth.api';

export interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  login: (email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
