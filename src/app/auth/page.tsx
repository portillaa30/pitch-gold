"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Trophy, Lock, Mail, User, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import type { UserRole } from "@/lib/types";

export default function AuthPage() {
  const { refreshUser, refreshFavorites } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"SIGNIN" | "SIGNUP">("SIGNIN");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("COACH");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === "SIGNIN" ? "/api/auth/signin" : "/api/auth/signup";
      const payload =
        mode === "SIGNIN" ? { email, password } : { name, email, password, role };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo autenticar.");
        return;
      }

      await refreshUser();
      await refreshFavorites();

      if (data.user?.role === "ORGANIZER") {
        router.push("/organizador");
      } else {
        router.push("/tecnico");
      }
      router.refresh();
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setMode("SIGNIN");
    setEmail(demoEmail);
    setPassword("demo1234");
    setError(null);
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-2xl border border-[#262626] bg-[#141414] p-6 sm:p-8 shadow-2xl">
        {/* Tabs */}
        <div className="grid grid-cols-2 rounded-xl bg-[#0A0A0A] p-1 border border-[#262626] mb-6">
          <button
            type="button"
            onClick={() => {
              setMode("SIGNIN");
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-bold transition-all ${
              mode === "SIGNIN"
                ? "bg-[#FACC15] text-[#0A0A0A]"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("SIGNUP");
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-bold transition-all ${
              mode === "SIGNUP"
                ? "bg-[#FACC15] text-[#0A0A0A]"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Registrarse
          </button>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-white">
          {mode === "SIGNIN"
            ? "Bienvenido de nuevo"
            : "Crea tu cuenta deportiva"}
        </h1>
        <p className="mt-1 text-sm text-neutral-400">
          {mode === "SIGNIN"
            ? "Accede a tu panel de Técnico u Organizador."
            : "Elige tu rol dentro de Arena Dorada."}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "SIGNUP" && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-2">
                  Selecciona tu rol
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole("COACH")}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${
                      role === "COACH"
                        ? "border-[#FACC15] bg-[#FACC15]/10 text-[#FACC15]"
                        : "border-[#262626] bg-[#0A0A0A] text-neutral-400 hover:border-neutral-600"
                    }`}
                  >
                    <Shield className="h-5 w-5" />
                    <span className="text-xs font-bold">Técnico</span>
                    <span className="text-[10px] opacity-75">
                      Equipos y alineaciones
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole("ORGANIZER")}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${
                      role === "ORGANIZER"
                        ? "border-[#FACC15] bg-[#FACC15]/10 text-[#FACC15]"
                        : "border-[#262626] bg-[#0A0A0A] text-neutral-400 hover:border-neutral-600"
                    }`}
                  >
                    <Trophy className="h-5 w-5" />
                    <span className="text-xs font-bold">Organizador</span>
                    <span className="text-[10px] opacity-75">
                      Torneos y marcadores
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
                  Nombre completo
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. DT Mateo Silva"
                    className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] py-3 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50 transition-colors"
          >
            <span>
              {submitting
                ? "Procesando..."
                : mode === "SIGNIN"
                  ? "Entrar a Arena Dorada"
                  : "Crear cuenta"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Demo Quick Login */}
        <div className="mt-6 border-t border-[#262626] pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
            Accesos de demostración (clave: demo1234)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo("organizador@arenadorada.com")}
              className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-left text-xs hover:border-[#FACC15] transition-colors"
            >
              <span className="block font-bold text-[#FACC15]">Organizador</span>
              <span className="block truncate text-[10px] text-neutral-400">
                organizador@arenadorada.com
              </span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo("tecnico1@arenadorada.com")}
              className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-left text-xs hover:border-[#FACC15] transition-colors"
            >
              <span className="block font-bold text-[#FACC15]">Técnico</span>
              <span className="block truncate text-[10px] text-neutral-400">
                tecnico1@arenadorada.com
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
