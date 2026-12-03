"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { SessionUser } from "@/lib/types";

interface FavoriteIds {
  teams: string[];
  players: string[];
  tournaments: string[];
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  favoriteIds: FavoriteIds;
  refreshUser: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
  toggleFavorite: (
    entityType: "TEAM" | "PLAYER" | "TOURNAMENT",
    entityId: string
  ) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<FavoriteIds>({
    teams: [],
    players: [],
    tournaments: [],
  });

  const refreshFavorites = useCallback(async () => {
    try {
      const res = await fetch("/api/favorites", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setFavoriteIds(
          data.ids ?? { teams: [], players: [], tournaments: [] }
        );
      }
    } catch {
      // ignore network error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser().then(() => refreshFavorites());
  }, [refreshUser, refreshFavorites]);

  const toggleFavorite = useCallback(
    async (
      entityType: "TEAM" | "PLAYER" | "TOURNAMENT",
      entityId: string
    ): Promise<boolean> => {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, entityId }),
      });
      if (res.status === 401) {
        throw new Error("AUTH_REQUIRED");
      }
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "No se pudo actualizar favoritos.");
      }
      const data = await res.json();
      await refreshFavorites();
      return Boolean(data.following);
    },
    [refreshFavorites]
  );

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setUser(null);
    setFavoriteIds({ teams: [], players: [], tournaments: [] });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        favoriteIds,
        refreshUser,
        refreshFavorites,
        toggleFavorite,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe utilizarse dentro de AuthProvider.");
  }
  return ctx;
}
