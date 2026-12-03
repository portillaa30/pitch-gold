import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.scryptSync(password, salt, 64);
  return `${salt}:${key.toString("hex")}`;
}

async function main() {
  console.log("Sembrando base de datos Arena Dorada...");

  await prisma.userFavorite.deleteMany();
  await prisma.lineup.deleteMany();
  await prisma.playerMatchStat.deleteMany();
  await prisma.match.deleteMany();
  await prisma.tournamentTeam.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.player.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = hashPasswordSync("demo1234");

  const organizer = await prisma.user.create({
    data: {
      name: "Carlos Mendoza",
      email: "organizador@arenadorada.com",
      passwordHash,
      role: "ORGANIZER",
    },
  });

  const coach1 = await prisma.user.create({
    data: {
      name: "DT Mateo Silva",
      email: "tecnico1@arenadorada.com",
      passwordHash,
      role: "COACH",
    },
  });

  const coach2 = await prisma.user.create({
    data: {
      name: "DT Valeria Rojas",
      email: "tecnico2@arenadorada.com",
      passwordHash,
      role: "COACH",
    },
  });

  const teamsData = [
    {
      name: "Atlético Rayo Dorado",
      shortName: "ARD",
      primaryColor: "#FACC15",
      startingLineupSize: 7,
      coachId: coach1.id,
      players: [
        { name: "Lucas Herrera", age: 24, position: "Portero", shirtNumber: 1 },
        { name: "Tomás Navarro", age: 23, position: "Defensa", shirtNumber: 4 },
        { name: "Julián Paredes", age: 26, position: "Defensa", shirtNumber: 5 },
        { name: "Nicolás Vega", age: 22, position: "Mediocampista", shirtNumber: 8 },
        { name: "Santiago Morales", age: 25, position: "Mediocampista", shirtNumber: 10 },
        { name: "Martín Castro", age: 21, position: "Delantero", shirtNumber: 9 },
        { name: "Diego Quiroga", age: 27, position: "Delantero", shirtNumber: 11 },
        // Extra bench players exceeding startingLineupSize=7
        { name: "Emiliano Ortiz", age: 20, position: "Defensa", shirtNumber: 14 },
        { name: "Bruno Suárez", age: 22, position: "Mediocampista", shirtNumber: 16 },
        { name: "Facundo Ríos", age: 19, position: "Delantero", shirtNumber: 19 },
      ],
    },
    {
      name: "Obsidiana FC",
      shortName: "OBS",
      primaryColor: "#EAB308",
      startingLineupSize: 7,
      coachId: coach2.id,
      players: [
        { name: "Andrés Ibáñez", age: 28, position: "Portero", shirtNumber: 1 },
        { name: "Gabriel Peña", age: 24, position: "Defensa", shirtNumber: 2 },
        { name: "Sebastián Gil", age: 25, position: "Defensa", shirtNumber: 6 },
        { name: "Pablo Medina", age: 23, position: "Mediocampista", shirtNumber: 7 },
        { name: "Joaquín Vera", age: 26, position: "Mediocampista", shirtNumber: 10 },
        { name: "Rodrigo Núñez", age: 24, position: "Delantero", shirtNumber: 9 },
        { name: "Iván Salgado", age: 21, position: "Delantero", shirtNumber: 17 },
        { name: "Franco Acosta", age: 22, position: "Mediocampista", shirtNumber: 20 },
      ],
    },
    {
      name: "Titanes del Sur",
      shortName: "TDS",
      primaryColor: "#F59E0B",
      startingLineupSize: 7,
      coachId: coach1.id,
      players: [
        { name: "Kevin Duarte", age: 25, position: "Portero", shirtNumber: 12 },
        { name: "Matías Ferreyra", age: 26, position: "Defensa", shirtNumber: 3 },
        { name: "Hugo Benítez", age: 24, position: "Defensa", shirtNumber: 5 },
        { name: "Leandro Díaz", age: 22, position: "Mediocampista", shirtNumber: 8 },
        { name: "Oscar Romero", age: 27, position: "Mediocampista", shirtNumber: 10 },
        { name: "Esteban Molina", age: 23, position: "Delantero", shirtNumber: 9 },
        { name: "Alan Cabrera", age: 20, position: "Delantero", shirtNumber: 11 },
      ],
    },
    {
      name: "Real Centenario",
      shortName: "RCE",
      primaryColor: "#FDE047",
      startingLineupSize: 7,
      coachId: coach2.id,
      players: [
        { name: "Sergio Bravo", age: 29, position: "Portero", shirtNumber: 1 },
        { name: "Darío Fuentes", age: 25, position: "Defensa", shirtNumber: 4 },
        { name: "Rafael León", age: 23, position: "Defensa", shirtNumber: 6 },
        { name: "Cristian Campos", age: 24, position: "Mediocampista", shirtNumber: 8 },
        { name: "Mauro Ibarra", age: 26, position: "Mediocampista", shirtNumber: 10 },
        { name: "Álvaro Cortés", age: 22, position: "Delantero", shirtNumber: 9 },
        { name: "Luis Miranda", age: 21, position: "Delantero", shirtNumber: 11 },
      ],
    },
  ];

  const createdTeams = [];
  for (const td of teamsData) {
    const team = await prisma.team.create({
      data: {
        name: td.name,
        shortName: td.shortName,
        primaryColor: td.primaryColor,
        startingLineupSize: td.startingLineupSize,
        coachId: td.coachId,
        players: {
          create: td.players,
        },
      },
      include: { players: true },
    });
    createdTeams.push(team);
  }

  const start = new Date();
  const endLeague = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);

  const league = await prisma.tournament.create({
    data: {
      name: "Liga Premier Arena Dorada 7v7",
      description:
        "Torneo oficial de liga con sistema de 3 puntos por victoria, 1 por empate, 0 por derrota y desempate por diferencia de gol y duelos directos.",
      format: "LEAGUE",
      pitchFormat: 7,
      durationDays: 30,
      startDate: start,
      endDate: endLeague,
      status: "ACTIVE",
      organizerId: organizer.id,
      teams: {
        create: createdTeams.map((t, idx) => ({
          teamId: t.id,
          seed: idx + 1,
        })),
      },
    },
  });

  // Matchday 1 completed, Matchday 2 completed, Matchday 3 scheduled
  const m1 = await prisma.match.create({
    data: {
      tournamentId: league.id,
      matchday: 1,
      roundName: "Jornada 1",
      homeTeamId: createdTeams[0].id,
      awayTeamId: createdTeams[1].id,
      homeScore: 3,
      awayScore: 1,
      winnerTeamId: createdTeams[0].id,
      status: "COMPLETED",
    },
  });

  const m2 = await prisma.match.create({
    data: {
      tournamentId: league.id,
      matchday: 1,
      roundName: "Jornada 1",
      homeTeamId: createdTeams[2].id,
      awayTeamId: createdTeams[3].id,
      homeScore: 2,
      awayScore: 2,
      status: "COMPLETED",
    },
  });

  await prisma.match.create({
    data: {
      tournamentId: league.id,
      matchday: 2,
      roundName: "Jornada 2",
      homeTeamId: createdTeams[0].id,
      awayTeamId: createdTeams[2].id,
      homeScore: 1,
      awayScore: 2,
      winnerTeamId: createdTeams[2].id,
      status: "COMPLETED",
    },
  });

  await prisma.match.create({
    data: {
      tournamentId: league.id,
      matchday: 2,
      roundName: "Jornada 2",
      homeTeamId: createdTeams[1].id,
      awayTeamId: createdTeams[3].id,
      homeScore: 3,
      awayScore: 1,
      winnerTeamId: createdTeams[1].id,
      status: "COMPLETED",
    },
  });

  const upcomingMatch = await prisma.match.create({
    data: {
      tournamentId: league.id,
      matchday: 3,
      roundName: "Jornada 3",
      homeTeamId: createdTeams[0].id,
      awayTeamId: createdTeams[3].id,
      status: "SCHEDULED",
    },
  });

  await prisma.match.create({
    data: {
      tournamentId: league.id,
      matchday: 3,
      roundName: "Jornada 3",
      homeTeamId: createdTeams[1].id,
      awayTeamId: createdTeams[2].id,
      status: "SCHEDULED",
    },
  });

  // Sample player match stats
  await prisma.playerMatchStat.createMany({
    data: [
      {
        matchId: m1.id,
        playerId: createdTeams[0].players[5].id,
        goals: 2,
        assists: 1,
        fouls: 1,
        offsides: 1,
        yellowCards: 0,
        redCards: 0,
      },
      {
        matchId: m1.id,
        playerId: createdTeams[0].players[4].id,
        goals: 1,
        assists: 2,
        fouls: 0,
        offsides: 0,
        yellowCards: 1,
        redCards: 0,
      },
      {
        matchId: m1.id,
        playerId: createdTeams[1].players[5].id,
        goals: 1,
        assists: 0,
        fouls: 2,
        offsides: 1,
        yellowCards: 1,
        redCards: 0,
      },
      {
        matchId: m2.id,
        playerId: createdTeams[2].players[5].id,
        goals: 2,
        assists: 0,
        fouls: 1,
        offsides: 0,
        yellowCards: 0,
        redCards: 0,
      },
    ],
  });

  // Demo knockout tournament (16 teams bracket, ida y vuelta)
  const endCup = new Date(start.getTime() + 21 * 24 * 60 * 60 * 1000);
  const cup = await prisma.tournament.create({
    data: {
      name: "Copa Nocturna Eliminatoria 16",
      description:
        "Eliminatorias directas ida y vuelta con definición por penaltis en caso de empate global.",
      format: "KNOCKOUT",
      pitchFormat: 7,
      bracketSize: 16,
      isTwoLegged: true,
      durationDays: 21,
      startDate: start,
      endDate: endCup,
      status: "ACTIVE",
      organizerId: organizer.id,
      teams: {
        create: createdTeams.map((t, idx) => ({
          teamId: t.id,
          seed: idx + 1,
        })),
      },
    },
  });

  const finalMatch = await prisma.match.create({
    data: {
      tournamentId: cup.id,
      matchday: 4,
      roundName: "Final",
      bracketSlot: 0,
      status: "SCHEDULED",
    },
  });

  const semi1 = await prisma.match.create({
    data: {
      tournamentId: cup.id,
      matchday: 3,
      roundName: "Semifinal",
      bracketSlot: 0,
      homeTeamId: createdTeams[0].id,
      awayTeamId: createdTeams[1].id,
      homeScore: 2,
      awayScore: 1,
      leg2HomeScore: 2,
      leg2AwayScore: 1,
      decidedByPenalties: true,
      homePenalties: 5,
      awayPenalties: 4,
      winnerTeamId: createdTeams[0].id,
      status: "COMPLETED",
      nextMatchId: finalMatch.id,
      nextMatchSlot: "HOME",
    },
  });

  await prisma.match.update({
    where: { id: finalMatch.id },
    data: { homeTeamId: semi1.winnerTeamId },
  });

  await prisma.match.create({
    data: {
      tournamentId: cup.id,
      matchday: 3,
      roundName: "Semifinal",
      bracketSlot: 1,
      homeTeamId: createdTeams[2].id,
      awayTeamId: createdTeams[3].id,
      status: "SCHEDULED",
      nextMatchId: finalMatch.id,
      nextMatchSlot: "AWAY",
    },
  });

  // Favorites for demo coach1
  await prisma.userFavorite.createMany({
    data: [
      {
        userId: coach1.id,
        entityType: "TEAM",
        teamId: createdTeams[0].id,
      },
      {
        userId: coach1.id,
        entityType: "PLAYER",
        playerId: createdTeams[0].players[5].id,
      },
      {
        userId: coach1.id,
        entityType: "TOURNAMENT",
        tournamentId: league.id,
      },
    ],
  });

  console.log("Seed completado. Partido próximo ID:", upcomingMatch.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
