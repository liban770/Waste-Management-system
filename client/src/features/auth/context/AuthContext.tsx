import { useEffect, useState, type ReactNode } from 'react';
import type { User } from '@/types/auth';
import { authService } from '@/services/auth.service';
import { getStoredToken } from '@/services/apiClient';
import { AuthContext } from './authContextDef';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    authService
      .getMe()
      .then((currentUser) => setUser(currentUser))
      .catch(() => {
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (credentials: { email: string; password: string }) => {
    const result = await authService.login(credentials);
    setUser(result.user);
    return result.user;
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const currentUser = await authService.getMe();
      setUser(currentUser);
    } catch {
      setUser(null);
    }
  };

  const hasPermission = (permission?: string): boolean => {
    if (!permission) return true;
    if (!user) return true;
    if (user.isSuperAdmin) return true;
    return user.permissions?.includes(permission) ?? false;
  };

  const hasAnyPermission = (permissions: string[]): boolean => {
    if (permissions.length === 0) return true;
    if (!user) return true;
    if (user.isSuperAdmin) return true;
    return permissions.some((code) => user.permissions?.includes(code));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isSuperAdmin: Boolean(user?.isSuperAdmin),
        isLoading,
        login,
        logout,
        refreshUser,
        hasPermission,
        hasAnyPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

