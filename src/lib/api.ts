import type {
  AdminAuthStatus,
  Match,
  PublicState,
  Team,
  Tournament,
} from '../types.ts';

// Held strictly in JS memory (never stored in localStorage/sessionStorage)
let adminToken: string | null = null;

export function getAdminToken(): string | null {
  return adminToken;
}

export function setAdminToken(token: string | null): void {
  adminToken = token;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }

  const res = await fetch(url, { ...options, headers });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const msg =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Error de red (${res.status})`;
    throw new Error(msg);
  }

  return body as T;
}

export function fetchPublicState(): Promise<PublicState> {
  return request<PublicState>('/api/state');
}

export function subscribeToState(
  onState: (state: PublicState) => void,
  onStatusChange?: (connected: boolean) => void
): () => void {
  const es = new EventSource('/api/stream');

  es.addEventListener('state', (evt: MessageEvent) => {
    try {
      const parsed = JSON.parse(evt.data) as PublicState;
      onState(parsed);
      onStatusChange?.(true);
    } catch {
      // ignore malformed event
    }
  });

  es.onopen = () => onStatusChange?.(true);
  es.onerror = () => onStatusChange?.(false);

  return () => {
    es.close();
  };
}

export function fetchAdminStatus(): Promise<AdminAuthStatus> {
  return request<AdminAuthStatus>('/api/admin/status');
}

export async function setupAdminPassword(password: string): Promise<AdminAuthStatus> {
  const data = await request<AdminAuthStatus & { token: string }>('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  setAdminToken(data.token);
  return {
    configured: data.configured,
    source: data.source,
    authenticated: data.authenticated,
  };
}

export async function loginAdmin(password: string): Promise<AdminAuthStatus> {
  const data = await request<AdminAuthStatus & { token: string }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  setAdminToken(data.token);
  return {
    configured: data.configured,
    source: data.source,
    authenticated: data.authenticated,
  };
}

export async function logoutAdmin(): Promise<void> {
  try {
    await request('/api/admin/logout', { method: 'POST' });
  } finally {
    setAdminToken(null);
  }
}

export function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean }> {
  return request('/api/admin/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// Teams
export function createTeam(payload: Omit<Team, 'id'>): Promise<Team> {
  return request<Team>('/api/teams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTeam(id: string, payload: Partial<Omit<Team, 'id'>>): Promise<Team> {
  return request<Team>(`/api/teams/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteTeam(id: string): Promise<{ ok: boolean }> {
  return request(`/api/teams/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// Tournaments
export function createTournament(
  payload: Omit<Tournament, 'id' | 'createdAt'>
): Promise<Tournament> {
  return request<Tournament>('/api/tournaments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTournament(
  id: string,
  payload: Partial<Omit<Tournament, 'id' | 'createdAt'>>
): Promise<Tournament> {
  return request<Tournament>(`/api/tournaments/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteTournament(id: string): Promise<{ ok: boolean }> {
  return request(`/api/tournaments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function generateGroupFixtures(
  tournamentId: string,
  options: { startDate?: string; replaceExisting?: boolean }
): Promise<{ created: number }> {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/generate-group-fixtures`, {
    method: 'POST',
    body: JSON.stringify(options),
  });
}

export function generateKnockoutBracket(
  tournamentId: string,
  options: {
    fromGroups?: boolean;
    teamIds?: string[];
    startDate?: string;
    directToFinal?: boolean;
    directFinalTeamId?: string;
    randomDirectFinal?: boolean;
  }
): Promise<{ ok: boolean; bracketSize: number; directFinalTeamId?: string | null }> {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/generate-knockout-bracket`,
    {
      method: 'POST',
      body: JSON.stringify(options),
    }
  );
}

// Matches
export function createMatch(payload: Omit<Match, 'id'>): Promise<Match> {
  return request<Match>('/api/matches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMatch(id: string, payload: Partial<Omit<Match, 'id'>>): Promise<Match> {
  return request<Match>(`/api/matches/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteMatch(id: string): Promise<{ ok: boolean }> {
  return request(`/api/matches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
