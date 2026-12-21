"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import * as api from "@/lib/api";

type AuthState =
  | { status: "loading" }
  | { status: "unreachable" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; user: api.User };

type AuthContextValue = {
  state: AuthState;
  /** True after the API rejected a stored session, until the next sign-in. */
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    email: string;
    full_name: string;
    password: string;
  }) => Promise<void>;
  logout: () => void;
  retry: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Starts as "loading" on the server and in the browser, so the prerendered
  // HTML matches; the stored token is only read after hydration.
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const [sessionExpired, setSessionExpired] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api.setUnauthorizedHandler(() => {
      api.tokenStore.clear();
      setSessionExpired(true);
      setState({ status: "unauthenticated" });
    });

    async function restoreSession() {
      if (!api.tokenStore.get()) {
        if (!cancelled) setState({ status: "unauthenticated" });
        return;
      }

      try {
        const user = await api.getCurrentUser();
        if (!cancelled) setState({ status: "authenticated", user });
      } catch (error) {
        if (cancelled) return;
        // A 401 has already been handled by the unauthorized handler above.
        if (!(error instanceof api.ApiError && error.status === 401)) {
          setState({ status: "unreachable" });
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
      api.setUnauthorizedHandler(null);
    };
  }, [attempt]);

  const startSession = useCallback((result: api.AuthResult) => {
    api.tokenStore.set(result.access_token);
    setSessionExpired(false);
    setState({ status: "authenticated", user: result.user });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      startSession(await api.login(email, password));
    },
    [startSession],
  );

  const register = useCallback(
    async (input: { email: string; full_name: string; password: string }) => {
      startSession(await api.register(input));
    },
    [startSession],
  );

  const logout = useCallback(() => {
    api.tokenStore.clear();
    setSessionExpired(false);
    setState({ status: "unauthenticated" });
  }, []);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  const value = useMemo(
    () => ({ state, sessionExpired, login, register, logout, retry }),
    [state, sessionExpired, login, register, logout, retry],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
