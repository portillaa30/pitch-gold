"use client";

import React, { useState } from "react";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";

interface FollowButtonProps {
  entityType: "TEAM" | "PLAYER" | "TOURNAMENT";
  entityId: string;
  compact?: boolean;
}

export function FollowButton({
  entityType,
  entityId,
  compact = false,
}: FollowButtonProps) {
  const { user, favoriteIds, toggleFavorite } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const isFollowing =
    entityType === "TEAM"
      ? favoriteIds.teams.includes(entityId)
      : entityType === "PLAYER"
        ? favoriteIds.players.includes(entityId)
        : favoriteIds.tournaments.includes(entityId);

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push("/auth");
      return;
    }
    setBusy(true);
    try {
      await toggleFavorite(entityType, entityId);
    } catch {
      // handled silently or redirected
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleClick}
      title={isFollowing ? "Dejar de seguir" : "Seguir"}
      className={`inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-all ${
        compact ? "px-2.5 py-1.5" : "px-3 py-1.5"
      } ${
        isFollowing
          ? "border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15] hover:bg-[#FACC15]/25"
          : "border-[#262626] bg-[#141414] text-neutral-300 hover:border-[#FACC15]/60 hover:text-[#FACC15]"
      }`}
    >
      <Star
        className={`h-3.5 w-3.5 ${
          isFollowing ? "fill-[#FACC15] text-[#FACC15]" : ""
        }`}
      />
      <span>{isFollowing ? "Siguiendo" : "Seguir"}</span>
    </button>
  );
}
