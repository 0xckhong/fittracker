import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { Session, SupabaseClient, User } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  getSupabaseEnvConfig,
  saveRuntimeSupabaseConfig,
  clearRuntimeSupabaseConfig,
} from '../services/supabaseClient';

const OFFLINE_BYPASS_KEY = 'fittracker_supabase_offline_bypass';

export interface AuthContextValue {
  client: SupabaseClient | null;
  session: Session | null;
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  configSource: 'env' | 'runtime' | 'none';
  supabaseUrl: string;
  offlineBypass: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  enableOfflineBypass: () => void;
  disableOfflineBypass: () => void;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithPassword: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signInWithMagicLink: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  saveSupabaseCredentials: (url: string, anonKey: string) => string | null;
  clearSupabaseCredentials: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function buildRedirectUrl(): string {
  try {
    const url = new URL(window.location.href);
    const dateParam = url.searchParams.get('date');
    const clean = new URL(url.origin + url.pathname);
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      clean.searchParams.set('date', dateParam);
    }
    return clean.toString();
  } catch {
    return window.location.origin;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [configVersion, setConfigVersion] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [offlineBypass, setOfflineBypass] = useState<boolean>(() => {
    try {
      return localStorage.getItem(OFFLINE_BYPASS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const envConfig = useMemo(() => getSupabaseEnvConfig(), [configVersion]);
  const client = useMemo(() => getSupabaseClient(), [configVersion]);

  useEffect(() => {
    if (!client) {
      setSession(null);
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        if (data.session) {
          setOfflineBypass(false);
          try {
            localStorage.removeItem(OFFLINE_BYPASS_KEY);
          } catch {
            // ignore
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setLoading(false);
      if (nextSession) {
        setAuthModalOpen(false);
        setOfflineBypass(false);
        try {
          localStorage.removeItem(OFFLINE_BYPASS_KEY);
        } catch {
          // ignore
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [client]);

  const enableOfflineBypass = useCallback(() => {
    setOfflineBypass(true);
    setAuthModalOpen(false);
    try {
      localStorage.setItem(OFFLINE_BYPASS_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const disableOfflineBypass = useCallback(() => {
    setOfflineBypass(false);
    try {
      localStorage.removeItem(OFFLINE_BYPASS_KEY);
    } catch {
      // ignore
    }
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      if (!client) return { error: '尚未設定 Supabase 連線資料。' };
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      return { error: error ? error.message : null };
    },
    [client]
  );

  const signUpWithPassword = useCallback(
    async (email: string, password: string) => {
      if (!client) return { error: '尚未設定 Supabase 連線資料。', needsConfirmation: false };
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: buildRedirectUrl(),
        },
      });
      if (error) return { error: error.message, needsConfirmation: false };
      return { error: null, needsConfirmation: !data.session };
    },
    [client]
  );

  const signInWithMagicLink = useCallback(
    async (email: string) => {
      if (!client) return { error: '尚未設定 Supabase 連線資料。' };
      const { error } = await client.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: buildRedirectUrl(),
        },
      });
      return { error: error ? error.message : null };
    },
    [client]
  );

  const signOut = useCallback(async () => {
    if (client) {
      await client.auth.signOut();
    }
    setSession(null);
    disableOfflineBypass();
  }, [client, disableOfflineBypass]);

  const saveSupabaseCredentials = useCallback((url: string, anonKey: string) => {
    const err = saveRuntimeSupabaseConfig(url, anonKey);
    if (err) return err;
    setConfigVersion((v) => v + 1);
    return null;
  }, []);

  const clearSupabaseCredentials = useCallback(() => {
    clearRuntimeSupabaseConfig();
    setSession(null);
    setConfigVersion((v) => v + 1);
  }, []);

  const value: AuthContextValue = {
    client,
    session,
    user: session?.user ?? null,
    loading,
    isConfigured: envConfig.source !== 'none',
    configSource: envConfig.source,
    supabaseUrl: envConfig.url,
    offlineBypass,
    authModalOpen,
    openAuthModal: () => setAuthModalOpen(true),
    closeAuthModal: () => setAuthModalOpen(false),
    enableOfflineBypass,
    disableOfflineBypass,
    signInWithPassword,
    signUpWithPassword,
    signInWithMagicLink,
    signOut,
    saveSupabaseCredentials,
    clearSupabaseCredentials,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
