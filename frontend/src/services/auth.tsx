import { createContext, useContext, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { User } from '@soundscape/contracts';
import { api } from './api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (name: string, admin?: boolean) => Promise<void>;
  loginEmail: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: 60_000 });
  const loginMutation = useMutation({
    mutationFn: ({ name, admin }: { name: string; admin?: boolean }) => api.login(name, admin),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(['me'], { user });
      queryClient.invalidateQueries();
    }
  });
  const emailLoginMutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => api.loginEmail(email, password),
    onSuccess: ({ user }) => { queryClient.setQueryData(['me'], { user }); queryClient.invalidateQueries(); }
  });
  const registerMutation = useMutation({
    mutationFn: ({ name, email, password }: { name: string; email: string; password: string }) => api.register(name, email, password),
    onSuccess: ({ user }) => { queryClient.setQueryData(['me'], { user }); queryClient.invalidateQueries(); }
  });
  const logoutMutation = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.setQueryData(['me'], { user: null });
      queryClient.invalidateQueries();
    }
  });
  return (
    <AuthContext.Provider value={{
      user: data?.user ?? null,
      loading: isLoading,
      login: async (name, admin) => { await loginMutation.mutateAsync({ name, admin }); },
      loginEmail: async (email, password) => { await emailLoginMutation.mutateAsync({ email, password }); },
      register: async (name, email, password) => { await registerMutation.mutateAsync({ name, email, password }); },
      logout: async () => { await logoutMutation.mutateAsync(); }
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
