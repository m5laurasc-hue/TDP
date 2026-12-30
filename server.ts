import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  Group,
  Match,
  MatchEvent,
  MatchStage,
  MatchStatus,
  Player,
  PublicState,
  Team,
  Tournament,
  TournamentFormat,
  TournamentStatus,
} from './src/types.ts';
import { computeGroupStandings, getMatchWinnerId } from './src/lib/standings.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'tdp-store.json');
const AUTH_FILE = path.join(DATA_DIR, 'tdp-auth.json');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

interface AuthRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

interface SessionEntry {
  createdAt: number;
  expiresAt: number;
}

const sessions = new Map<string, SessionEntry>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const sseClients = new Set<Response>();

// ---------- Security & Password Helpers ----------

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function loadAuthRecord(): AuthRecord | null {
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AuthRecord;
    if (
      typeof parsed?.salt === 'string' &&
      typeof parsed?.hash === 'string' &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveAuthRecord(record: AuthRecord): void {
  ensureDataDir();
  atomicWriteJson(AUTH_FILE, record);
}

function getAuthSource(): 'env' | 'stored' | 'none' {
  if (getEnvAdminPassword().length > 0) return 'env';
  if (loadAuthRecord() !== null) return 'stored';
  return 'none';
}

function verifyAdminPassword(candidate: string): boolean {
  const envPass = getEnvAdminPassword();
  if (envPass.length > 0) {
    return safeEqualStrings(
      crypto.createHash('sha256').update(candidate).digest('hex'),
      crypto.createHash('sha256').update(envPass).digest('hex')
    );
  }
  const stored = loadAuthRecord();
  if (!stored) return false;
  const computed = hashPassword(candidate, stored.salt);
  return safeEqualStrings(computed.hash, stored.hash);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+([A-Za-z0-9_-]+)$/);
  return match ? match[1] : null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const entry = sessions.get(token);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function issueSessionToken(): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  sessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!isTokenValid(token)) {
    res.status(401).json({ error: 'Acceso restringido. Iniciá sesión como administrador.' });
    return;
  }
  next();
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 0, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  return entry.count < MAX_LOGIN_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

// ---------- Persistence & Seed Data ----------

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function createSeedState(): PublicState {
  return {
    teams: [],
    tournaments: [],
    matches: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadStore(): PublicState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PublicState;
      if (
        Array.isArray(parsed?.teams) &&
        Array.isArray(parsed?.tournaments) &&
        Array.isArray(parsed?.matches)
      ) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error al leer tdp-store.json, se creará uno nuevo:', err);
  }
  const seed = createSeedState();
  atomicWriteJson(STORE_FILE, seed);
  return seed;
}

let state: PublicState = loadStore();

function saveAndBroadcast(): void {
  state.updatedAt = new Date().toISOString();
  atomicWriteJson(STORE_FILE, state);
  const payload = `event: state\ndata: ${JSON.stringify(state)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

// ---------- Validation Helpers ----------

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_POSITIONS = new Set<Player['position']>([
  'Arquero',
  'Defensor',
  'Mediocampista',
  'Delantero',
  'Jugador',
]);
const ALLOWED_FORMATS = new Set<TournamentFormat>(['groups', 'knockout', 'hybrid']);
const ALLOWED_T_STATUS = new Set<TournamentStatus>(['active', 'upcoming', 'finished']);
const ALLOWED_STAGES = new Set<MatchStage>([
  'group',
  'round_of_16',
  'quarter',
  'semi',
  'final',
  'third_place',
]);
const ALLOWED_M_STATUS = new Set<MatchStatus>(['scheduled', 'live', 'finished']);
const ALLOWED_EV_TYPES = new Set<MatchEvent['type']>(['goal', 'yellow', 'red', 'note']);

function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function sanitizeNullableInt(value: unknown, min = 0, max = 999): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizePlayers(raw: unknown): Player[] {
  if (!Array.isArray(raw)) return [];
  const result: Player[] = [];
  for (const item of raw.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = sanitizeString(obj.name, 60);
    if (!name) continue;
    const number = sanitizeNullableInt(obj.number, 0, 99) ?? 0;
    const position =
      typeof obj.position === 'string' && ALLOWED_POSITIONS.has(obj.position as Player['position'])
        ? (obj.position as Player['position'])
        : 'Jugador';
    result.push({
      id: sanitizeString(obj.id, 40) || createId('pl'),
      name,
      number,
      position,
    });
  }
  return result;
}

function sanitizeEvents(raw: unknown): MatchEvent[] {
  if (!Array.isArray(raw)) return [];
  const result: MatchEvent[] = [];
  for (const item of raw.slice(0, 100)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type =
      typeof obj.type === 'string' && ALLOWED_EV_TYPES.has(obj.type as MatchEvent['type'])
        ? (obj.type as MatchEvent['type'])
        : 'goal';
    const playerName = sanitizeString(obj.playerName, 60);
    const teamId = sanitizeString(obj.teamId, 40);
    if (!playerName || !teamId) continue;
    result.push({
      id: sanitizeString(obj.id, 40) || createId('ev'),
      minute: sanitizeNullableInt(obj.minute, 0, 150) ?? 0,
      teamId,
      playerName,
      type,
    });
  }
  return result.sort((a, b) => a.minute - b.minute);
}

function sanitizeGroups(raw: unknown): Group[] {
  if (!Array.isArray(raw)) return [];
  const result: Group[] = [];
  for (const item of raw.slice(0, 16)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = sanitizeString(obj.name, 40);
    if (!name) continue;
    const teamIds = Array.isArray(obj.teamIds)
      ? Array.from(
          new Set(
            obj.teamIds
              .filter((id): id is string => typeof id === 'string')
              .map((id) => id.trim())
              .filter((id) => state.teams.some((t) => t.id === id))
          )
        )
      : [];
    result.push({
      id: sanitizeString(obj.id, 40) || createId('grp'),
      name,
      teamIds,
    });
  }
  return result;
}

// ---------- Knockout Advancement ----------

const KNOCKOUT_ORDER: MatchStage[] = ['round_of_16', 'quarter', 'semi', 'final'];

function advanceWinnerIfKnockout(match: Match): void {
  if (match.stage === 'group' || match.stage === 'final' || match.stage === 'third_place') {
    return;
  }
  if (match.bracketSlot === null) return;

  const winnerId = getMatchWinnerId(match);
  const currentIdx = KNOCKOUT_ORDER.indexOf(match.stage);
  if (currentIdx === -1 || currentIdx >= KNOCKOUT_ORDER.length - 1) return;

  const nextStage = KNOCKOUT_ORDER[currentIdx + 1];
  const nextSlot = Math.floor(match.bracketSlot / 2);
  const isHomeSlot = match.bracketSlot % 2 === 0;

  const nextMatch = state.matches.find(
    (m) =>
      m.tournamentId === match.tournamentId &&
      m.stage === nextStage &&
      m.bracketSlot === nextSlot
  );

  if (nextMatch) {
    if (isHomeSlot) {
      nextMatch.homeTeamId = winnerId;
    } else {
      nextMatch.awayTeamId = winnerId;
    }
  }
}

function addDaysIso(baseDate: string, days: number): string {
  const parts = baseDate.split('-').map(Number);
  const d =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      : new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- Express App Setup ----------

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // SSE real-time stream
  app.get('/api/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Public state
  app.get('/api/state', (_req: Request, res: Response) => {
    res.json(state);
  });

  // Admin auth status
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const source = getAuthSource();
    const token = extractBearerToken(req);
    res.json({
      configured: source !== 'none',
      source,
      authenticated: isTokenValid(token),
    });
  });

  // One-time first-run admin setup (locks itself permanently once claimed or if ADMIN_PASSWORD env is set)
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (getAuthSource() !== 'none') {
      res.status(403).json({
        error: 'La contraseña de administrador ya está configurada.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({
        error: 'La contraseña debe tener entre 4 y 128 caracteres.',
      });
      return;
    }

    const hashed = hashPassword(password);
    saveAuthRecord({
      salt: hashed.salt,
      hash: hashed.hash,
      createdAt: new Date().toISOString(),
    });

    const token = issueSessionToken();
    res.status(201).json({
      token,
      configured: true,
      source: 'stored',
      authenticated: true,
    });
  });

  // Admin login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Demasiados intentos fallidos. Probá nuevamente en unos minutos.',
      });
      return;
    }

    if (getAuthSource() === 'none') {
      res.status(400).json({
        error: 'Primero debés configurar una contraseña de administrador.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyAdminPassword(password)) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Contraseña incorrecta.' });
      return;
    }

    clearFailedAttempts(ip);
    const token = issueSessionToken();
    res.json({
      token,
      configured: true,
      source: getAuthSource(),
      authenticated: true,
    });
  });

  // Admin logout
  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) sessions.delete(token);
    res.json({ ok: true });
  });

  // Change password (only if using stored hash, not overridden by env)
  app.post('/api/admin/change-password', requireAdmin, (req: Request, res: Response) => {
    if (getEnvAdminPassword().length > 0) {
      res.status(403).json({
        error: 'La contraseña está definida en la configuración del servidor (ADMIN_PASSWORD).',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!verifyAdminPassword(currentPassword)) {
      res.status(401).json({ error: 'La contraseña actual no es correcta.' });
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({
        error: 'La nueva contraseña debe tener entre 4 y 128 caracteres.',
      });
      return;
    }

    const hashed = hashPassword(newPassword);
    saveAuthRecord({
      salt: hashed.salt,
      hash: hashed.hash,
      createdAt: new Date().toISOString(),
    });

    res.json({ ok: true });
  });

  // ---------- Teams CRUD ----------

  app.post('/api/teams', requireAdmin, (req: Request, res: Response) => {
    const name = sanitizeString(req.body?.name, 60);
    if (!name) {
      res.status(400).json({ error: 'El nombre del equipo es obligatorio.' });
      return;
    }

    const rawShort = sanitizeString(req.body?.shortName, 5).toUpperCase();
    const shortName =
      rawShort ||
      name
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .slice(0, 3)
        .toUpperCase() ||
      'TDP';

    const color =
      typeof req.body?.color === 'string' && HEX_COLOR_RE.test(req.body.color)
        ? req.body.color
        : '#0B6B4F';
    const secondaryColor =
      typeof req.body?.secondaryColor === 'string' && HEX_COLOR_RE.test(req.body.secondaryColor)
        ? req.body.secondaryColor
        : '#EAF4F0';

    const team: Team = {
      id: createId('tm'),
      name,
      shortName,
      color,
      secondaryColor,
      city: sanitizeString(req.body?.city, 50),
      stadium: sanitizeString(req.body?.stadium, 60),
      coach: sanitizeString(req.body?.coach, 60),
      founded: sanitizeString(req.body?.founded, 10),
      description: sanitizeString(req.body?.description, 400),
      players: sanitizePlayers(req.body?.players),
    };

    state.teams.push(team);
    saveAndBroadcast();
    res.status(201).json(team);
  });

  app.put('/api/teams/:id', requireAdmin, (req: Request, res: Response) => {
    const team = state.teams.find((t) => t.id === req.params.id);
    if (!team) {
      res.status(404).json({ error: 'Equipo no encontrado.' });
      return;
    }

    const name = sanitizeString(req.body?.name, 60);
    if (!name) {
      res.status(400).json({ error: 'El nombre del equipo es obligatorio.' });
      return;
    }

    team.name = name;
    const rawShort = sanitizeString(req.body?.shortName, 5).toUpperCase();
    if (rawShort) team.shortName = rawShort;
    if (typeof req.body?.color === 'string' && HEX_COLOR_RE.test(req.body.color)) {
      team.color = req.body.color;
    }
    if (typeof req.body?.secondaryColor === 'string' && HEX_COLOR_RE.test(req.body.secondaryColor)) {
      team.secondaryColor = req.body.secondaryColor;
    }
    team.city = sanitizeString(req.body?.city, 50);
    team.stadium = sanitizeString(req.body?.stadium, 60);
    team.coach = sanitizeString(req.body?.coach, 60);
    team.founded = sanitizeString(req.body?.founded, 10);
    team.description = sanitizeString(req.body?.description, 400);
    if (Array.isArray(req.body?.players)) {
      team.players = sanitizePlayers(req.body.players);
    }

    saveAndBroadcast();
    res.json(team);
  });

  app.delete('/api/teams/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    const idx = state.teams.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Equipo no encontrado.' });
      return;
    }

    state.teams.splice(idx, 1);

    // Clean up references in tournaments & matches
    for (const tr of state.tournaments) {
      tr.teamIds = tr.teamIds.filter((tid) => tid !== id);
      for (const g of tr.groups) {
        g.teamIds = g.teamIds.filter((tid) => tid !== id);
      }
    }
    for (const m of state.matches) {
      if (m.homeTeamId === id) m.homeTeamId = null;
      if (m.awayTeamId === id) m.awayTeamId = null;
    }

    saveAndBroadcast();
    res.json({ ok: true });
  });

  // ---------- Tournaments CRUD ----------

  app.post('/api/tournaments', requireAdmin, (req: Request, res: Response) => {
    const name = sanitizeString(req.body?.name, 80);
    if (!name) {
      res.status(400).json({ error: 'El nombre del torneo es obligatorio.' });
      return;
    }

    const format = ALLOWED_FORMATS.has(req.body?.format)
      ? (req.body.format as TournamentFormat)
      : 'groups';
    const status = ALLOWED_T_STATUS.has(req.body?.status)
      ? (req.body.status as TournamentStatus)
      : 'active';

    const groups = format === 'knockout' ? [] : sanitizeGroups(req.body?.groups);
    const rawTeamIds = Array.isArray(req.body?.teamIds)
      ? req.body.teamIds
          .filter((id: unknown): id is string => typeof id === 'string')
          .filter((id: string) => state.teams.some((t) => t.id === id))
      : [];
    const groupTeamIds = groups.flatMap((g) => g.teamIds);
    const teamIds = Array.from(new Set([...rawTeamIds, ...groupTeamIds]));

    const tournament: Tournament = {
      id: createId('tr'),
      name,
      season: sanitizeString(req.body?.season, 40) || 'Temporada 2026',
      format,
      status,
      description: sanitizeString(req.body?.description, 400),
      winPoints: sanitizeNullableInt(req.body?.winPoints, 1, 10) ?? 3,
      drawPoints: sanitizeNullableInt(req.body?.drawPoints, 0, 5) ?? 1,
      lossPoints: sanitizeNullableInt(req.body?.lossPoints, 0, 5) ?? 0,
      qualifyPerGroup: sanitizeNullableInt(req.body?.qualifyPerGroup, 1, 8) ?? 2,
      groups,
      teamIds,
      createdAt: new Date().toISOString(),
    };

    state.tournaments.unshift(tournament);
    saveAndBroadcast();
    res.status(201).json(tournament);
  });

  app.put('/api/tournaments/:id', requireAdmin, (req: Request, res: Response) => {
    const tr = state.tournaments.find((t) => t.id === req.params.id);
    if (!tr) {
      res.status(404).json({ error: 'Torneo no encontrado.' });
      return;
    }

    const name = sanitizeString(req.body?.name, 80);
    if (!name) {
      res.status(400).json({ error: 'El nombre del torneo es obligatorio.' });
      return;
    }

    tr.name = name;
    tr.season = sanitizeString(req.body?.season, 40) || tr.season;
    if (ALLOWED_FORMATS.has(req.body?.format)) {
      tr.format = req.body.format as TournamentFormat;
    }
    if (ALLOWED_T_STATUS.has(req.body?.status)) {
      tr.status = req.body.status as TournamentStatus;
    }
    tr.description = sanitizeString(req.body?.description, 400);
    tr.winPoints = sanitizeNullableInt(req.body?.winPoints, 1, 10) ?? tr.winPoints;
    tr.drawPoints = sanitizeNullableInt(req.body?.drawPoints, 0, 5) ?? tr.drawPoints;
    tr.lossPoints = sanitizeNullableInt(req.body?.lossPoints, 0, 5) ?? tr.lossPoints;
    tr.qualifyPerGroup =
      sanitizeNullableInt(req.body?.qualifyPerGroup, 1, 8) ?? tr.qualifyPerGroup;

    if (tr.format === 'knockout') {
      tr.groups = [];
    } else if (Array.isArray(req.body?.groups)) {
      tr.groups = sanitizeGroups(req.body.groups);
    }

    if (Array.isArray(req.body?.teamIds)) {
      const validIds = req.body.teamIds
        .filter((id: unknown): id is string => typeof id === 'string')
        .filter((id: string) => state.teams.some((t) => t.id === id));
      const groupIds = tr.groups.flatMap((g) => g.teamIds);
      tr.teamIds = Array.from(new Set([...validIds, ...groupIds]));
    }

    saveAndBroadcast();
    res.json(tr);
  });

  app.delete('/api/tournaments/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    const idx = state.tournaments.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Torneo no encontrado.' });
      return;
    }

    state.tournaments.splice(idx, 1);
    state.matches = state.matches.filter((m) => m.tournamentId !== id);
    saveAndBroadcast();
    res.json({ ok: true });
  });

  // Auto-generate round-robin fixtures for all groups of a tournament
  app.post('/api/tournaments/:id/generate-group-fixtures', requireAdmin, (req: Request, res: Response) => {
    const tr = state.tournaments.find((t) => t.id === req.params.id);
    if (!tr) {
      res.status(404).json({ error: 'Torneo no encontrado.' });
      return;
    }
    if (tr.groups.length === 0) {
      res.status(400).json({ error: 'El torneo no tiene grupos configurados.' });
      return;
    }

    const startDate =
      sanitizeString(req.body?.startDate, 10) || new Date().toISOString().slice(0, 10);
    const replaceExisting = Boolean(req.body?.replaceExisting);

    if (replaceExisting) {
      state.matches = state.matches.filter(
        (m) => !(m.tournamentId === tr.id && m.stage === 'group')
      );
    }

    const created: Match[] = [];

    for (const group of tr.groups) {
      if (group.teamIds.length < 2) continue;
      // Avoid duplicating if not replacing and fixtures already exist
      const hasExisting = state.matches.some(
        (m) => m.tournamentId === tr.id && m.stage === 'group' && m.groupId === group.id
      );
      if (hasExisting && !replaceExisting) continue;

      const list = [...group.teamIds];
      if (list.length % 2 === 1) list.push('__BYE__');
      const rounds = list.length - 1;
      const half = list.length / 2;

      for (let r = 0; r < rounds; r++) {
        for (let i = 0; i < half; i++) {
          const home = list[i];
          const away = list[list.length - 1 - i];
          if (home === '__BYE__' || away === '__BYE__') continue;
          const homeTeam = state.teams.find((t) => t.id === home);
          const match: Match = {
            id: createId('mt'),
            tournamentId: tr.id,
            groupId: group.id,
            stage: 'group',
            round: r + 1,
            bracketSlot: null,
            homeTeamId: r % 2 === 0 ? home : away,
            awayTeamId: r % 2 === 0 ? away : home,
            homeScore: null,
            awayScore: null,
            homePenalties: null,
            awayPenalties: null,
            status: 'scheduled',
            date: addDaysIso(startDate, r * 7),
            time: `${16 + (i % 3) * 2}:00`,
            venue: homeTeam?.stadium || 'Cancha Central 1',
            events: [],
            notes: '',
          };
          state.matches.push(match);
          created.push(match);
        }
        // Rotate circle keeping index 0 fixed
        const last = list.pop()!;
        list.splice(1, 0, last);
      }
    }

    if (created.length === 0) {
      res.status(400).json({
        error: 'No se generaron partidos nuevos (verificá que cada grupo tenga al menos 2 equipos o activá reemplazar).',
      });
      return;
    }

    saveAndBroadcast();
    res.status(201).json({ created: created.length });
  });

  // Auto-generate knockout bracket (with balanced byes and direct-to-final support when teams don't pair evenly)
  app.post('/api/tournaments/:id/generate-knockout-bracket', requireAdmin, (req: Request, res: Response) => {
    const tr = state.tournaments.find((t) => t.id === req.params.id);
    if (!tr) {
      res.status(404).json({ error: 'Torneo no encontrado.' });
      return;
    }

    const fromGroups = Boolean(req.body?.fromGroups);
    const startDate =
      sanitizeString(req.body?.startDate, 10) || new Date().toISOString().slice(0, 10);
    const requestedDirectTeamId = sanitizeString(req.body?.directFinalTeamId, 40) || null;
    const randomDirectFinal = Boolean(req.body?.randomDirectFinal);
    const forceDirectToFinal =
      typeof req.body?.directToFinal === 'boolean' ? req.body.directToFinal : undefined;

    let seededIds: string[] = [];

    if (fromGroups && tr.groups.length > 0) {
      const qualifiersByGroup = tr.groups.map((g) => {
        const table = computeGroupStandings(tr, g.teamIds, state.matches, g.id);
        return table.slice(0, tr.qualifyPerGroup).map((row) => row.teamId);
      });
      // Cross-seed: e.g., 1A vs 2B, 1B vs 2A for 2 groups
      if (qualifiersByGroup.length === 2 && tr.qualifyPerGroup === 2) {
        seededIds = [
          qualifiersByGroup[0][0],
          qualifiersByGroup[1][1],
          qualifiersByGroup[1][0],
          qualifiersByGroup[0][1],
        ].filter(Boolean);
      } else {
        for (const groupQuals of qualifiersByGroup) {
          seededIds.push(...groupQuals);
        }
      }
    } else if (Array.isArray(req.body?.teamIds)) {
      seededIds = req.body.teamIds
        .filter((id: unknown): id is string => typeof id === 'string')
        .filter((id: string) => state.teams.some((t) => t.id === id));
    } else {
      seededIds = tr.teamIds.filter((id) => state.teams.some((t) => t.id === id));
    }

    // Deduplicate preserving order
    seededIds = Array.from(new Set(seededIds));

    if (seededIds.length < 2) {
      res.status(400).json({ error: 'Se necesitan al menos 2 equipos para generar los cruces.' });
      return;
    }

    if (seededIds.length > 16) {
      seededIds = seededIds.slice(0, 16);
    }

    const total = seededIds.length;
    const isPowerOf2 = (n: number) => (n & (n - 1)) === 0;
    const isOdd = total % 2 === 1;

    // When teams don't pair evenly (odd count <= 9, or explicitly requested), send 1 team directly to the Final!
    const useDirectToFinal =
      total >= 3 &&
      total <= 9 &&
      (forceDirectToFinal !== undefined ? forceDirectToFinal : isOdd);

    // Remove existing knockout matches for this tournament
    state.matches = state.matches.filter(
      (m) => !(m.tournamentId === tr.id && m.stage !== 'group')
    );

    const buildDistributedPairOrder = (pairCount: number): number[] => {
      // Spread byes evenly across opposite halves (e.g., 4 pairs -> [0, 2, 1, 3])
      if (pairCount <= 1) return [0];
      const order: number[] = [];
      const half = Math.ceil(pairCount / 2);
      for (let i = 0; i < half; i++) {
        order.push(i);
        if (i + half < pairCount) order.push(i + half);
      }
      return order;
    };

    const makeMatch = (
      stage: MatchStage,
      round: number,
      bracketSlot: number,
      homeTeamId: string | null,
      awayTeamId: string | null,
      notes = ''
    ): Match => {
      const homeTeam = homeTeamId ? state.teams.find((t) => t.id === homeTeamId) : null;
      return {
        id: createId('ko'),
        tournamentId: tr.id,
        groupId: null,
        stage,
        round,
        bracketSlot,
        homeTeamId,
        awayTeamId,
        homeScore: null,
        awayScore: null,
        homePenalties: null,
        awayPenalties: null,
        status: 'scheduled',
        date: addDaysIso(startDate, (round - 1) * 7),
        time: bracketSlot % 2 === 0 ? '19:00' : '21:00',
        venue: homeTeam?.stadium || 'Cancha Central 1',
        events: [],
        notes,
      };
    };

    let directFinalTeamId: string | null = null;
    let bracketSize = 2;

    if (useDirectToFinal) {
      // Pick which team advances straight to the Final
      if (requestedDirectTeamId && seededIds.includes(requestedDirectTeamId)) {
        directFinalTeamId = requestedDirectTeamId;
      } else if (randomDirectFinal) {
        directFinalTeamId = seededIds[Math.floor(Math.random() * seededIds.length)];
      } else {
        directFinalTeamId = seededIds[0];
      }

      const directTeam = state.teams.find((t) => t.id === directFinalTeamId);
      const others = seededIds.filter((id) => id !== directFinalTeamId);

      // Feeder bracket feeds into final.slot 0 home while directFinalTeamId awaits in final.slot 0 away
      const validFeederSizes = [2, 4, 8];
      const feederSize = validFeederSizes.find((s) => s >= others.length) || 8;
      bracketSize = feederSize;

      // Map feederSize -> starting index in KNOCKOUT_ORDER ending at 'semi' (index 2)
      const feederStartMap: Record<number, number> = {
        2: 2, // semi (1 match -> final home)
        4: 1, // quarter (2 matches -> semi 0 -> final home)
        8: 0, // round_of_16 (4 slots -> quarter 0,1 -> semi 0 -> final home)
      };
      const startIdx = feederStartMap[feederSize] ?? 2;
      const firstRoundPairs = feederSize / 2;
      const byeCount = feederSize - others.length;
      const pairOrder = buildDistributedPairOrder(firstRoundPairs);
      const byeSlots = new Set(pairOrder.slice(0, byeCount));

      // Pre-create all matches from startIdx..semi (with feeder slot counts halving down to 1 match at semi)
      const stageMatchMap = new Map<string, Match>();
      let roundNum = 1;
      for (let idx = startIdx; idx <= 2; idx++) {
        const stage = KNOCKOUT_ORDER[idx];
        const count = Math.pow(2, 2 - idx); // semi=1, quarter=2, round_of_16=4
        for (let slot = 0; slot < count; slot++) {
          if (idx === startIdx && byeSlots.has(slot)) continue;
          const m = makeMatch(stage, roundNum, slot, null, null);
          state.matches.push(m);
          stageMatchMap.set(`${stage}:${slot}`, m);
        }
        roundNum += 1;
      }

      // Assign teams: bye teams jump directly into next stage, remaining fill first-round matches
      let teamCursor = 0;
      for (let slot = 0; slot < firstRoundPairs; slot++) {
        if (byeSlots.has(slot)) {
          const byeTeamId = others[teamCursor++] ?? null;
          if (byeTeamId && startIdx < 2) {
            const nextStage = KNOCKOUT_ORDER[startIdx + 1];
            const nextMatch = stageMatchMap.get(`${nextStage}:${Math.floor(slot / 2)}`);
            const byeTeam = state.teams.find((t) => t.id === byeTeamId);
            if (nextMatch) {
              if (slot % 2 === 0) nextMatch.homeTeamId = byeTeamId;
              else nextMatch.awayTeamId = byeTeamId;
              nextMatch.notes = byeTeam
                ? `${byeTeam.name} pasa directo (libre).`
                : 'Pase directo (libre).';
            }
          }
        } else {
          const match = stageMatchMap.get(`${KNOCKOUT_ORDER[startIdx]}:${slot}`);
          if (match) {
            match.homeTeamId = others[teamCursor++] ?? null;
            match.awayTeamId = others[teamCursor++] ?? null;
          }
        }
      }

      // Create Final with the lucky/selected team already placed!
      const finalMatch = makeMatch(
        'final',
        roundNum,
        0,
        null,
        directFinalTeamId,
        directTeam
          ? `${directTeam.name} pasa directo a la final.`
          : 'Pase directo a la final.'
      );
      state.matches.push(finalMatch);
    } else {
      // Standard power-of-2 balanced bracket with distributed byes (zero fake 1-0 scores!)
      const validSizes = [2, 4, 8, 16];
      const size = validSizes.find((s) => s >= total) || 16;
      bracketSize = size;

      const startStageMap: Record<number, number> = {
        16: 0, // round_of_16
        8: 1, // quarter
        4: 2, // semi
        2: 3, // final
      };

      const startIdx = startStageMap[size] ?? 1;
      const firstRoundPairs = size / 2;
      const byeCount = isPowerOf2(total) ? 0 : size - total;
      const pairOrder = buildDistributedPairOrder(firstRoundPairs);
      const byeSlots = new Set(pairOrder.slice(0, byeCount));

      const stageMatchMap = new Map<string, Match>();
      let roundNum = 1;

      for (let idx = startIdx; idx < KNOCKOUT_ORDER.length; idx++) {
        const stage = KNOCKOUT_ORDER[idx];
        const matchCount = Math.pow(2, KNOCKOUT_ORDER.length - 1 - idx);
        for (let slot = 0; slot < matchCount; slot++) {
          if (idx === startIdx && byeSlots.has(slot)) continue;
          const m = makeMatch(stage, roundNum, slot, null, null);
          state.matches.push(m);
          stageMatchMap.set(`${stage}:${slot}`, m);
        }
        roundNum += 1;
      }

      let teamCursor = 0;
      for (let slot = 0; slot < firstRoundPairs; slot++) {
        if (byeSlots.has(slot)) {
          const byeTeamId = seededIds[teamCursor++] ?? null;
          if (byeTeamId && startIdx < KNOCKOUT_ORDER.length - 1) {
            const nextStage = KNOCKOUT_ORDER[startIdx + 1];
            const nextMatch = stageMatchMap.get(`${nextStage}:${Math.floor(slot / 2)}`);
            const byeTeam = state.teams.find((t) => t.id === byeTeamId);
            if (nextMatch) {
              if (slot % 2 === 0) nextMatch.homeTeamId = byeTeamId;
              else nextMatch.awayTeamId = byeTeamId;
              const stageWord = nextStage === 'final' ? 'a la final' : 'a la siguiente ronda';
              nextMatch.notes = byeTeam
                ? `${byeTeam.name} pasa directo ${stageWord}.`
                : `Pase directo ${stageWord}.`;
            }
          }
        } else {
          const match = stageMatchMap.get(`${KNOCKOUT_ORDER[startIdx]}:${slot}`);
          if (match) {
            match.homeTeamId = seededIds[teamCursor++] ?? null;
            match.awayTeamId = seededIds[teamCursor++] ?? null;
          }
        }
      }
    }

    saveAndBroadcast();
    res.status(201).json({
      ok: true,
      bracketSize,
      directFinalTeamId,
    });
  });

  // ---------- Matches CRUD ----------

  app.post('/api/matches', requireAdmin, (req: Request, res: Response) => {
    const tournamentId = sanitizeString(req.body?.tournamentId, 40);
    const tournament = state.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) {
      res.status(400).json({ error: 'Torneo inválido.' });
      return;
    }

    const stage = ALLOWED_STAGES.has(req.body?.stage)
      ? (req.body.stage as MatchStage)
      : tournament.format === 'knockout'
        ? 'quarter'
        : 'group';
    const status = ALLOWED_M_STATUS.has(req.body?.status)
      ? (req.body.status as MatchStatus)
      : 'scheduled';

    const homeTeamId = sanitizeString(req.body?.homeTeamId, 40) || null;
    const awayTeamId = sanitizeString(req.body?.awayTeamId, 40) || null;

    if (homeTeamId && !state.teams.some((t) => t.id === homeTeamId)) {
      res.status(400).json({ error: 'El equipo local no existe.' });
      return;
    }
    if (awayTeamId && !state.teams.some((t) => t.id === awayTeamId)) {
      res.status(400).json({ error: 'El equipo visitante no existe.' });
      return;
    }
    if (homeTeamId && awayTeamId && homeTeamId === awayTeamId) {
      res.status(400).json({ error: 'El equipo local y visitante deben ser distintos.' });
      return;
    }

    const groupId =
      stage === 'group' ? sanitizeString(req.body?.groupId, 40) || null : null;

    const match: Match = {
      id: createId('mt'),
      tournamentId,
      groupId,
      stage,
      round: sanitizeNullableInt(req.body?.round, 1, 50) ?? 1,
      bracketSlot:
        stage === 'group' ? null : sanitizeNullableInt(req.body?.bracketSlot, 0, 15),
      homeTeamId,
      awayTeamId,
      homeScore: sanitizeNullableInt(req.body?.homeScore, 0, 99),
      awayScore: sanitizeNullableInt(req.body?.awayScore, 0, 99),
      homePenalties: sanitizeNullableInt(req.body?.homePenalties, 0, 50),
      awayPenalties: sanitizeNullableInt(req.body?.awayPenalties, 0, 50),
      status,
      date: sanitizeString(req.body?.date, 10) || new Date().toISOString().slice(0, 10),
      time: sanitizeString(req.body?.time, 5) || '18:00',
      venue: sanitizeString(req.body?.venue, 60) || 'Cancha Central 1',
      events: sanitizeEvents(req.body?.events),
      notes: sanitizeString(req.body?.notes, 300),
    };

    state.matches.push(match);
    advanceWinnerIfKnockout(match);
    saveAndBroadcast();
    res.status(201).json(match);
  });

  app.put('/api/matches/:id', requireAdmin, (req: Request, res: Response) => {
    const match = state.matches.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Partido no encontrado.' });
      return;
    }

    if (req.body?.homeTeamId !== undefined) {
      const id = sanitizeString(req.body.homeTeamId, 40) || null;
      if (id && !state.teams.some((t) => t.id === id)) {
        res.status(400).json({ error: 'Equipo local inválido.' });
        return;
      }
      match.homeTeamId = id;
    }
    if (req.body?.awayTeamId !== undefined) {
      const id = sanitizeString(req.body.awayTeamId, 40) || null;
      if (id && !state.teams.some((t) => t.id === id)) {
        res.status(400).json({ error: 'Equipo visitante inválido.' });
        return;
      }
      match.awayTeamId = id;
    }
    if (match.homeTeamId && match.awayTeamId && match.homeTeamId === match.awayTeamId) {
      res.status(400).json({ error: 'Los equipos del partido deben ser distintos.' });
      return;
    }

    if (req.body?.groupId !== undefined) {
      match.groupId = sanitizeString(req.body.groupId, 40) || null;
    }
    if (req.body?.stage !== undefined && ALLOWED_STAGES.has(req.body.stage)) {
      match.stage = req.body.stage as MatchStage;
    }
    if (req.body?.round !== undefined) {
      match.round = sanitizeNullableInt(req.body.round, 1, 50) ?? match.round;
    }
    if (req.body?.bracketSlot !== undefined) {
      match.bracketSlot = sanitizeNullableInt(req.body.bracketSlot, 0, 15);
    }
    if (req.body?.homeScore !== undefined) {
      match.homeScore = sanitizeNullableInt(req.body.homeScore, 0, 99);
    }
    if (req.body?.awayScore !== undefined) {
      match.awayScore = sanitizeNullableInt(req.body.awayScore, 0, 99);
    }
    if (req.body?.homePenalties !== undefined) {
      match.homePenalties = sanitizeNullableInt(req.body.homePenalties, 0, 50);
    }
    if (req.body?.awayPenalties !== undefined) {
      match.awayPenalties = sanitizeNullableInt(req.body.awayPenalties, 0, 50);
    }
    if (req.body?.status !== undefined && ALLOWED_M_STATUS.has(req.body.status)) {
      match.status = req.body.status as MatchStatus;
    }
    if (req.body?.date !== undefined) {
      match.date = sanitizeString(req.body.date, 10) || match.date;
    }
    if (req.body?.time !== undefined) {
      match.time = sanitizeString(req.body.time, 5);
    }
    if (req.body?.venue !== undefined) {
      match.venue = sanitizeString(req.body.venue, 60);
    }
    if (Array.isArray(req.body?.events)) {
      match.events = sanitizeEvents(req.body.events);
    }
    if (req.body?.notes !== undefined) {
      match.notes = sanitizeString(req.body.notes, 300);
    }

    advanceWinnerIfKnockout(match);
    saveAndBroadcast();
    res.json(match);
  });

  app.delete('/api/matches/:id', requireAdmin, (req: Request, res: Response) => {
    const idx = state.matches.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Partido no encontrado.' });
      return;
    }
    state.matches.splice(idx, 1);
    saveAndBroadcast();
    res.json({ ok: true });
  });

  // 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ruta no encontrada.' });
  });

  // Static / Vite setup
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TDP server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TDP server:', err);
  process.exit(1);
});
