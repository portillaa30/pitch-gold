"use client";

import React, { useMemo, useRef, useState } from "react";
import { Users, CheckCircle2, AlertTriangle, RotateCcw, Upload } from "lucide-react";
import type { LineupPlayerPosition } from "@/lib/types";

export interface LineupPlayerInfo {
  id: string;
  name: string;
  position: string;
  shirtNumber: number | null;
  photoUrl: string | null;
}

interface LineupBuilderProps {
  matchId: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  startingLineupSize: number; // 5 | 7 | 11
  players: LineupPlayerInfo[];
  initialPositions: LineupPlayerPosition[] | null;
  canEdit: boolean;
  opponentHasLineup: boolean;
  onSaved?: () => void;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function LineupBuilder({
  matchId,
  teamId,
  teamName,
  teamColor,
  startingLineupSize,
  players,
  initialPositions,
  canEdit,
  opponentHasLineup,
  onSaved,
}: LineupBuilderProps) {
  const pitchRef = useRef<HTMLDivElement>(null);

  // Initialize positions: if saved lineup exists, load it; otherwise all start on bench
  const [positions, setPositions] = useState<LineupPlayerPosition[]>(() => {
    if (initialPositions && initialPositions.length > 0) {
      const savedMap = new Map(initialPositions.map((p) => [p.playerId, p]));
      return players.map((pl) => {
        const found = savedMap.get(pl.id);
        return (
          found ?? {
            playerId: pl.id,
            role: "BENCH",
            x: 50,
            y: 50,
          }
        );
      });
    }
    return players.map((pl) => ({
      playerId: pl.id,
      role: "BENCH",
      x: 50,
      y: 50,
    }));
  });

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const playerById = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const starters = positions.filter((p) => p.role === "STARTER");
  const bench = positions.filter((p) => p.role === "BENCH");

  const hasSavedLineup = Boolean(initialPositions && initialPositions.length > 0);

  function clampCoords(clientX: number, clientY: number) {
    const rect = pitchRef.current?.getBoundingClientRect();
    if (!rect) return { x: 50, y: 50 };
    const x = Math.min(94, Math.max(6, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(94, Math.max(6, ((clientY - rect.top) / rect.height) * 100));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }

  function placePlayerOnPitch(playerId: string, x: number, y: number) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPositions((prev) => {
      const current = prev.find((p) => p.playerId === playerId);
      const currentStartersCount = prev.filter(
        (p) => p.role === "STARTER"
      ).length;

      if (
        current?.role !== "STARTER" &&
        currentStartersCount >= startingLineupSize
      ) {
        setErrorMsg(
          `Límite alcanzado: solo puedes colocar ${startingLineupSize} titulares en cancha.`
        );
        return prev;
      }

      return prev.map((p) =>
        p.playerId === playerId ? { ...p, role: "STARTER", x, y } : p
      );
    });
  }

  function moveToBench(playerId: string) {
    if (!canEdit) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setPositions((prev) =>
      prev.map((p) =>
        p.playerId === playerId ? { ...p, role: "BENCH" } : p
      )
    );
  }

  function handlePitchDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!canEdit) return;
    const pid = e.dataTransfer.getData("text/plain") || draggingId;
    if (!pid) return;
    const coords = clampCoords(e.clientX, e.clientY);
    placePlayerOnPitch(pid, coords.x, coords.y);
    setDraggingId(null);
  }

  function handleBenchDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!canEdit) return;
    const pid = e.dataTransfer.getData("text/plain") || draggingId;
    if (!pid) return;
    moveToBench(pid);
    setDraggingId(null);
  }

  function handleAutoArrange() {
    if (!canEdit) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    const selected = players.slice(0, startingLineupSize);
    const selectedIds = new Set(selected.map((p) => p.id));

    setPositions(
      players.map((pl) => {
        if (!selectedIds.has(pl.id)) {
          return { playerId: pl.id, role: "BENCH", x: 50, y: 50 };
        }
        const idx = selected.findIndex((s) => s.id === pl.id);
        if (idx === 0) {
          return { playerId: pl.id, role: "STARTER", x: 50, y: 88 };
        }
        const fieldCount = selected.length - 1;
        const row = idx <= Math.ceil(fieldCount / 2) ? 62 : 30;
        const colIdx =
          row === 62
            ? idx - 1
            : idx - 1 - Math.ceil(fieldCount / 2);
        const colsInRow =
          row === 62
            ? Math.ceil(fieldCount / 2)
            : fieldCount - Math.ceil(fieldCount / 2);
        const x = ((colIdx + 1) / (colsInRow + 1)) * 100;
        return {
          playerId: pl.id,
          role: "STARTER",
          x: Math.round(x * 10) / 10,
          y: row,
        };
      })
    );
  }

  async function handleSubmitLineup() {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (starters.length === 0) {
      setErrorMsg("Arrastra al menos 1 jugador a la cancha antes de guardar.");
      return;
    }
    if (starters.length > startingLineupSize) {
      setErrorMsg(
        `Máximo ${startingLineupSize} titulares permitidos en cancha.`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/lineup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          formation: `${startingLineupSize}v${startingLineupSize}`,
          positions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "No se pudo subir la alineación.");
        return;
      }

      setSuccessMsg(data.message);
      onSaved?.();
    } catch {
      setErrorMsg("Error de red al guardar la alineación.");
    } finally {
      setSaving(false);
    }
  }

  // Read-only view when no lineup has been submitted yet
  if (!canEdit && !hasSavedLineup) {
    return (
      <div className="rounded-2xl border border-[#262626] bg-[#141414] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-extrabold text-white">{teamName}</h3>
          <span className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-bold text-neutral-400">
            {startingLineupSize} titulares
          </span>
        </div>
        <div className="rounded-xl border border-dashed border-[#262626] bg-[#0A0A0A] py-14 text-center">
          <p className="text-sm font-bold text-neutral-400">
            No hay alineación cargada
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#262626] bg-[#141414] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-white">
            {teamName}
          </h3>
          <p className="text-xs text-neutral-400">
            Titulares en cancha:{" "}
            <span className="font-bold text-[#FACC15]">
              {starters.length} / {startingLineupSize}
            </span>{" "}
            · En banco:{" "}
            <span className="font-bold text-white">{bench.length}</span>
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={handleAutoArrange}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262626] bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold text-neutral-300 hover:border-[#FACC15] hover:text-[#FACC15]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Autoacomodar</span>
          </button>
        )}
      </div>

      {!hasSavedLineup && canEdit && (
        <div className="rounded-xl border border-[#FACC15]/30 bg-[#FACC15]/10 px-3.5 py-2.5 text-xs font-semibold text-[#FACC15]">
          No hay alineación cargada. Arrastra jugadores del banco a la cancha y
          presiona &quot;Cargar alineación&quot;.
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p>{successMsg}</p>
            {opponentHasLineup && (
              <p className="mt-1 text-[#FACC15]">
                Ambos equipos ya tienen sus alineaciones listas.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Interactive Football Pitch Canvas (Cancha de Fútbol) */}
      <div
        ref={pitchRef}
        onDragOver={(e) => {
          if (canEdit) e.preventDefault();
        }}
        onDrop={handlePitchDrop}
        className="relative w-full aspect-[4/5] sm:aspect-[10/11] rounded-2xl border-2 border-[#FACC15]/40 bg-[#0D1912] overflow-hidden select-none shadow-inner"
      >
        {/* Pitch SVG markings */}
        <svg
          viewBox="0 0 100 110"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full pointer-events-none opacity-45"
        >
          {/* Alternating turf stripes */}
          {[0, 20, 40, 60, 80, 100].map((y) => (
            <rect
              key={y}
              x="0"
              y={y}
              width="100"
              height="10"
              fill="#13251B"
              opacity="0.6"
            />
          ))}
          {/* Outer boundary */}
          <rect
            x="4"
            y="4"
            width="92"
            height="102"
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.6"
          />
          {/* Halfway line & center circle */}
          <line
            x1="4"
            y1="55"
            x2="96"
            y2="55"
            stroke="#FACC15"
            strokeWidth="0.5"
          />
          <circle
            cx="50"
            cy="55"
            r="11"
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.5"
          />
          <circle cx="50" cy="55" r="0.9" fill="#FACC15" />
          {/* Top penalty box */}
          <rect
            x="24"
            y="4"
            width="52"
            height="16"
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.5"
          />
          <rect
            x="36"
            y="4"
            width="28"
            height="6"
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.5"
          />
          {/* Bottom penalty box */}
          <rect
            x="24"
            y="90"
            width="52"
            height="16"
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.5"
          />
          <rect
            x="36"
            y="100"
            width="28"
            height="6"
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.5"
          />
        </svg>

        {starters.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 text-center">
            <span className="rounded-xl bg-[#0A0A0A]/80 border border-[#262626] px-4 py-2 text-xs font-semibold text-neutral-300">
              Arrastra aquí hasta {startingLineupSize} jugadores titulares
            </span>
          </div>
        )}

        {/* Placed Starter Tokens */}
        {starters.map((pos) => {
          const player = playerById.get(pos.playerId);
          if (!player) return null;
          return (
            <div
              key={pos.playerId}
              draggable={canEdit}
              onDragStart={(e) => {
                setDraggingId(pos.playerId);
                e.dataTransfer.setData("text/plain", pos.playerId);
              }}
              onClick={() => {
                if (canEdit) moveToBench(pos.playerId);
              }}
              title={
                canEdit
                  ? `${player.name} (${player.position}) — Arrastra para mover o clic para enviar al banco`
                  : `${player.name} (${player.position})`
              }
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 ${
                canEdit ? "cursor-grab active:cursor-grabbing" : ""
              }`}
            >
              <div
                className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 border-[#0A0A0A] text-xs font-black text-[#0A0A0A] shadow-lg transition-transform hover:scale-110"
                style={{ backgroundColor: teamColor || "#FACC15" }}
              >
                {player.shirtNumber ?? getInitials(player.name)}
              </div>
              <span className="max-w-[84px] truncate rounded-md bg-[#0A0A0A]/90 border border-[#262626] px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                {player.name.split(" ").slice(-1)[0]}
              </span>
            </div>
          );
        })}
      </div>

      {/* Dedicated Bench Area (Banco / Suplentes) */}
      <div
        onDragOver={(e) => {
          if (canEdit) e.preventDefault();
        }}
        onDrop={handleBenchDrop}
        className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FACC15]">
            <Users className="h-3.5 w-3.5" />
            Banco de suplentes ({bench.length})
          </span>
          {canEdit && (
            <span className="text-[11px] text-neutral-500">
              Arrastra o haz clic para poner en cancha
            </span>
          )}
        </div>

        {bench.length === 0 ? (
          <p className="text-xs text-neutral-500 py-1">
            Todos los jugadores inscritos están en la cancha.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bench.map((pos) => {
              const player = playerById.get(pos.playerId);
              if (!player) return null;
              return (
                <button
                  key={pos.playerId}
                  type="button"
                  draggable={canEdit}
                  disabled={!canEdit}
                  onDragStart={(e) => {
                    setDraggingId(pos.playerId);
                    e.dataTransfer.setData("text/plain", pos.playerId);
                  }}
                  onClick={() => {
                    if (!canEdit) return;
                    const offset = starters.length;
                    const defaultX = 20 + ((offset * 19) % 65);
                    const defaultY = 25 + ((offset * 17) % 55);
                    placePlayerOnPitch(pos.playerId, defaultX, defaultY);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl border border-[#262626] bg-[#141414] px-2.5 py-1.5 text-left transition-colors ${
                    canEdit
                      ? "hover:border-[#FACC15] cursor-grab active:cursor-grabbing"
                      : "cursor-default opacity-80"
                  }`}
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black text-[#0A0A0A]"
                    style={{ backgroundColor: teamColor || "#FACC15" }}
                  >
                    {player.shirtNumber ?? getInitials(player.name)}
                  </span>
                  <span className="text-xs font-bold text-white">
                    {player.name}
                  </span>
                  <span className="text-[10px] text-neutral-400">
                    {player.position.slice(0, 3).toUpperCase()}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {canEdit && (
        <button
          type="button"
          disabled={saving}
          onClick={handleSubmitLineup}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] py-3 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50 transition-colors"
        >
          <Upload className="h-4 w-4" />
          <span>{saving ? "Subiendo..." : "Cargar alineación"}</span>
        </button>
      )}
    </div>
  );
}
