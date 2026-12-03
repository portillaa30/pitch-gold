import { z } from "zod";

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80),
  email: z.string().trim().email("Ingresa un correo electrónico válido."),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres.")
    .max(100),
  role: z.enum(["COACH", "ORGANIZER"], {
    message: "El rol debe ser COACH (Técnico) u ORGANIZER (Organizador).",
  }),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Correo electrónico inválido."),
  password: z.string().min(1, "Ingresa tu contraseña."),
});

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre del equipo debe tener al menos 2 caracteres.")
    .max(80),
  shortName: z
    .string()
    .trim()
    .min(2, "La abreviatura debe tener entre 2 y 5 caracteres.")
    .max(5),
  primaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color hexadecimal inválido.")
    .default("#FACC15"),
  logoUrl: z.string().url("URL de escudo inválida.").optional().or(z.literal("")),
  startingLineupSize: z.union([z.literal(5), z.literal(7), z.literal(11)]),
});

export const createPlayerSchema = z.object({
  name: z.string().trim().min(2, "El nombre del jugador es obligatorio.").max(80),
  age: z.coerce
    .number()
    .int()
    .min(10, "La edad mínima es 10 años.")
    .max(60, "La edad máxima es 60 años."),
  position: z.enum(["Portero", "Defensa", "Mediocampista", "Delantero"]),
  shirtNumber: z.coerce.number().int().min(1).max(99).optional().nullable(),
  photoUrl: z.string().url("URL de fotografía inválida.").optional().or(z.literal("")),
  teamId: z.string().min(1),
});

export const createTournamentSchema = z
  .object({
    name: z.string().trim().min(3, "El nombre del torneo es obligatorio.").max(100),
    description: z.string().trim().max(500).optional().or(z.literal("")),
    format: z.enum(["LEAGUE", "KNOCKOUT"]),
    pitchFormat: z.union([z.literal(5), z.literal(7), z.literal(11)]),
    bracketSize: z
      .union([z.literal(16), z.literal(32), z.literal(64)])
      .optional()
      .nullable(),
    isTwoLegged: z.boolean().default(false),
    durationDays: z.coerce
      .number()
      .int()
      .min(1, "La duración mínima es 1 día.")
      .max(730, "La duración máxima es 730 días."),
    startDate: z.string().min(1, "La fecha de inicio es obligatoria."),
    teamIds: z.array(z.string()).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.format === "KNOCKOUT" && !data.bracketSize) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Las eliminatorias requieren un tamaño de cuadro (16, 32 o 64).",
        path: ["bracketSize"],
      });
    }
  });

export const updateTournamentDurationSchema = z.object({
  durationDays: z.coerce
    .number()
    .int()
    .min(1, "La duración mínima es 1 día.")
    .max(730, "La duración máxima es 730 días."),
  startDate: z.string().optional(),
  status: z.enum(["UPCOMING", "ACTIVE", "COMPLETED"]).optional(),
});

export const updateMatchResultSchema = z.object({
  homeScore: z.coerce.number().int().min(0).max(99),
  awayScore: z.coerce.number().int().min(0).max(99),
  leg2HomeScore: z.coerce.number().int().min(0).max(99).optional().nullable(),
  leg2AwayScore: z.coerce.number().int().min(0).max(99).optional().nullable(),
  decidedByPenalties: z.boolean().default(false),
  homePenalties: z.coerce.number().int().min(0).max(99).optional().nullable(),
  awayPenalties: z.coerce.number().int().min(0).max(99).optional().nullable(),
  playerStats: z
    .array(
      z.object({
        playerId: z.string().min(1),
        goals: z.coerce.number().int().min(0).max(50).default(0),
        assists: z.coerce.number().int().min(0).max(50).default(0),
        fouls: z.coerce.number().int().min(0).max(50).default(0),
        offsides: z.coerce.number().int().min(0).max(50).default(0),
        yellowCards: z.coerce.number().int().min(0).max(5).default(0),
        redCards: z.coerce.number().int().min(0).max(2).default(0),
      })
    )
    .optional(),
});

export const submitLineupSchema = z.object({
  teamId: z.string().min(1),
  formation: z.string().trim().max(30).optional().nullable(),
  positions: z.array(
    z.object({
      playerId: z.string().min(1),
      role: z.enum(["STARTER", "BENCH"]),
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
    })
  ),
});

export const toggleFavoriteSchema = z.object({
  entityType: z.enum(["TEAM", "PLAYER", "TOURNAMENT"]),
  entityId: z.string().min(1),
});
