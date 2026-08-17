/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  signup as signupRequest,
  type AuthInput,
  type AuthUser,
} from "../api/client";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "authenticated"; user: AuthUser }
  | { status: "unauthenticated"; user: null };

type AuthContextValue = {
  state: AuthState;
  login: (input: AuthInput) => Promise<void>;
  signup: (input: AuthInput) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  useEffect(() => {
    let cancelled = false;

    const loadUser = async () => {
      try {
        const { user } = await getCurrentUser();
        if (!cancelled) {
          setState({ status: "authenticated", user });
        }
      } catch {
        if (!cancelled) {
          setState({ status: "unauthenticated", user: null });
        }
      }
    };

    void loadUser();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: AuthInput) => {
    const { user } = await loginRequest(input);
    setState({ status: "authenticated", user });
  }, []);

  const signup = useCallback(async (input: AuthInput) => {
    const { user } = await signupRequest(input);
    setState({ status: "authenticated", user });
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setState({ status: "unauthenticated", user: null });
  }, []);

  const value = useMemo(
    () => ({ state, login, signup, logout }),
    [state, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}