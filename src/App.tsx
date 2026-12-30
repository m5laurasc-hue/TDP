import { useCallback, useEffect, useState } from 'react';
import type {
  AdminAuthStatus,
  Match,
  NavSection,
  PublicState,
  Team,
  Tournament,
} from './types.ts';
import {
  createMatch,
  createTeam,
  createTournament,
  deleteMatch,
  deleteTeam,
  deleteTournament,
  fetchAdminStatus,
  fetchPublicState,
  generateGroupFixtures,
  generateKnockoutBracket,
  subscribeToState,
  updateMatch,
  updateTeam,
  updateTournament,
} from './lib/api.ts';
import { Header } from './components/Header.tsx';
import { TeamsSection } from './components/TeamsSection.tsx';
import { TeamProfileModal } from './components/TeamProfileModal.tsx';
import { MatchesSection } from './components/MatchesSection.tsx';
import { GroupsBracketSection } from './components/GroupsBracketSection.tsx';
import { AdminAuthModal } from './components/AdminAuthModal.tsx';
import { MatchDetailModal } from './components/MatchDetailModal.tsx';
import {
  ConfirmModal,
  GenerateBracketModal,
  MatchFormModal,
  TeamFormModal,
  TournamentFormModal,
} from './components/AdminModals.tsx';

interface ToastMessage {
  id: number;
  text: string;
  kind: 'success' | 'error';
}

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<void>;
}

export default function App() {
  const [section, setSection] = useState<NavSection>('equipos');
  const [state, setState] = useState<PublicState>({
    teams: [],
    tournaments: [],
    matches: [],
    updatedAt: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus>({
    configured: false,
    source: 'none',
    authenticated: false,
  });

  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [profileTeamId, setProfileTeamId] = useState<string | null>(null);
  const [detailMatchId, setDetailMatchId] = useState<string | null>(null);

  const [showAdminModal, setShowAdminModal] = useState(false);
  const [teamEditor, setTeamEditor] = useState<{ open: boolean; team: Team | null }>({
    open: false,
    team: null,
  });
  const [tournamentEditor, setTournamentEditor] = useState<{
    open: boolean;
    tournament: Tournament | null;
  }>({ open: false, tournament: null });
  const [matchEditor, setMatchEditor] = useState<{ open: boolean; match: Match | null }>({
    open: false,
    match: null,
  });
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [bracketModal, setBracketModal] = useState<{
    tournament: Tournament;
    fromGroups: boolean;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  // Initial load + real-time SSE subscription
  useEffect(() => {
    let active = true;

    Promise.all([fetchPublicState(), fetchAdminStatus()])
      .then(([initial, auth]) => {
        if (!active) return;
        setState(initial);
        setAuthStatus(auth);
        if (initial.tournaments.length > 0) {
          setSelectedTournamentId(initial.tournaments[0].id);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'No se pudo cargar el torneo.');
        setLoading(false);
      });

    const unsubscribe = subscribeToState(
      (next) => {
        if (!active) return;
        setState(next);
        setSelectedTournamentId((prev) => {
          if (prev && next.tournaments.some((t) => t.id === prev)) return prev;
          return next.tournaments[0]?.id ?? null;
        });
      },
      (connected) => {
        if (!active) return;
        setLiveConnected(connected);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const isAdmin = authStatus.authenticated;

  const profileTeam = profileTeamId
    ? state.teams.find((t) => t.id === profileTeamId) ?? null
    : null;

  const detailMatch = detailMatchId
    ? state.matches.find((m) => m.id === detailMatchId) ?? null
    : null;

  // Admin handlers
  async function handleSaveTeam(payload: Omit<Team, 'id'>) {
    if (teamEditor.team) {
      await updateTeam(teamEditor.team.id, payload);
      notify('Equipo actualizado.');
    } else {
      await createTeam(payload);
      notify('Equipo creado.');
    }
  }

  function requestDeleteTeam(team: Team) {
    setConfirmRequest({
      title: `Eliminar ${team.name}`,
      description:
        'Se quitará el equipo de los torneos y sus partidos quedarán marcados como "Por definir".',
      confirmLabel: 'Eliminar equipo',
      action: async () => {
        try {
          await deleteTeam(team.id);
          setProfileTeamId(null);
          notify('Equipo eliminado.');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Error al eliminar.', 'error');
        } finally {
          setConfirmRequest(null);
        }
      },
    });
  }

  async function handleSaveTournament(payload: Omit<Tournament, 'id' | 'createdAt'>) {
    if (tournamentEditor.tournament) {
      await updateTournament(tournamentEditor.tournament.id, payload);
      notify('Torneo actualizado.');
    } else {
      const created = await createTournament(payload);
      setSelectedTournamentId(created.id);
      setSection('torneos');
      notify('Torneo creado.');
    }
  }

  function requestDeleteTournament(tournament: Tournament) {
    setConfirmRequest({
      title: `Eliminar ${tournament.name}`,
      description:
        'Se eliminarán también todos los partidos asociados a este torneo. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar torneo',
      action: async () => {
        try {
          await deleteTournament(tournament.id);
          notify('Torneo eliminado.');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Error al eliminar.', 'error');
        } finally {
          setConfirmRequest(null);
        }
      },
    });
  }

  async function handleSaveMatch(payload: Omit<Match, 'id'>) {
    if (matchEditor.match) {
      await updateMatch(matchEditor.match.id, payload);
      notify('Partido actualizado en tiempo real.');
    } else {
      await createMatch(payload);
      notify('Partido registrado.');
    }
  }

  function requestDeleteMatch(match: Match) {
    setConfirmRequest({
      title: 'Eliminar partido',
      description: 'El partido y su resultado se quitarán de las tablas e historial.',
      confirmLabel: 'Eliminar partido',
      action: async () => {
        try {
          await deleteMatch(match.id);
          setDetailMatchId(null);
          notify('Partido eliminado.');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Error al eliminar.', 'error');
        } finally {
          setConfirmRequest(null);
        }
      },
    });
  }

  async function handleQuickScoreChange(match: Match, side: 'home' | 'away', delta: number) {
    const currentHome = match.homeScore ?? 0;
    const currentAway = match.awayScore ?? 0;
    const nextHome = side === 'home' ? Math.max(0, currentHome + delta) : currentHome;
    const nextAway = side === 'away' ? Math.max(0, currentAway + delta) : currentAway;
    const nextStatus = match.status === 'scheduled' ? 'live' : match.status;

    try {
      await updateMatch(match.id, {
        homeScore: nextHome,
        awayScore: nextAway,
        status: nextStatus,
      });
      notify(`Marcador grabado: ${nextHome} – ${nextAway}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo actualizar el marcador.', 'error');
    }
  }

  async function handleSetMatchStatus(match: Match, status: 'live' | 'finished') {
    const homeScore = match.homeScore ?? 0;
    const awayScore = match.awayScore ?? 0;
    try {
      await updateMatch(match.id, {
        status,
        homeScore,
        awayScore,
      });
      notify(
        status === 'live'
          ? 'Partido puesto en vivo.'
          : `Resultado final grabado (${homeScore} – ${awayScore}).`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo actualizar el estado.', 'error');
    }
  }

  function requestGenerateGroupFixtures(tournament: Tournament, replace: boolean) {
    const run = async () => {
      try {
        const res = await generateGroupFixtures(tournament.id, { replaceExisting: replace });
        notify(`Fixture generado (${res.created} partidos).`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'No se pudo generar el fixture.', 'error');
      } finally {
        setConfirmRequest(null);
      }
    };

    if (replace) {
      setConfirmRequest({
        title: 'Regenerar fixture de grupos',
        description:
          'Se reemplazarán los partidos actuales de la fase de grupos de este torneo por un nuevo calendario todos contra todos.',
        confirmLabel: 'Regenerar',
        destructive: true,
        action: run,
      });
    } else {
      void run();
    }
  }

  function requestGenerateKnockoutBracket(tournament: Tournament, fromGroups: boolean) {
    setBracketModal({ tournament, fromGroups });
  }

  async function handleConfirmGenerateBracket(options: {
    fromGroups: boolean;
    directToFinal: boolean;
    directFinalTeamId?: string;
    randomDirectFinal?: boolean;
  }) {
    if (!bracketModal) return;
    const tr = bracketModal.tournament;
    try {
      const res = await generateKnockoutBracket(tr.id, {
        fromGroups: options.fromGroups,
        teamIds: tr.teamIds,
        directToFinal: options.directToFinal,
        directFinalTeamId: options.directFinalTeamId,
        randomDirectFinal: options.randomDirectFinal,
      });
      if (res.directFinalTeamId) {
        const team = state.teams.find((t) => t.id === res.directFinalTeamId);
        notify(
          team
            ? `Llave generada. ${team.name} pasa directo a la final.`
            : 'Llave generada con pase directo a la final.'
        );
      } else {
        notify('Llave de cruces generada.');
      }
      setBracketModal(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo generar la llave.', 'error');
    }
  }

  function handleQuickCreate(kind: 'team' | 'tournament' | 'match') {
    if (kind === 'team') setTeamEditor({ open: true, team: null });
    if (kind === 'tournament') setTournamentEditor({ open: true, tournament: null });
    if (kind === 'match') setMatchEditor({ open: true, match: null });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F8] text-[#0F1419]">
      <Header
        activeSection={section}
        onNavigate={(next) => {
          setSection(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        isAdmin={isAdmin}
        onOpenAdmin={() => setShowAdminModal(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-14">
        {loading ? (
          <div className="space-y-6">
            <div className="h-56 rounded-xl bg-[#E9ECEF] animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-[#E9ECEF] animate-pulse" />
              ))}
            </div>
          </div>
        ) : loadError ? (
          <div className="bg-white border border-[#E2E6EA] rounded-xl p-10 text-center space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#0F1419]">
              No se pudo conectar con TDP
            </h2>
            <p className="text-sm text-[#525C66]">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0F1419] text-white text-sm font-medium cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : section === 'equipos' ? (
          <TeamsSection
            teams={state.teams}
            matches={state.matches}
            tournaments={state.tournaments}
            isAdmin={isAdmin}
            liveConnected={liveConnected}
            updatedAt={state.updatedAt}
            onSelectTeam={(id) => setProfileTeamId(id)}
            onCreateTeam={() => setTeamEditor({ open: true, team: null })}
            onGoToSection={(next) => setSection(next)}
            onQuickScoreChange={handleQuickScoreChange}
            onSetMatchStatus={handleSetMatchStatus}
            onEditMatch={(match) => setMatchEditor({ open: true, match })}
            onSelectMatchDetail={(match) => setDetailMatchId(match.id)}
          />
        ) : section === 'partidos' ? (
          <MatchesSection
            matches={state.matches}
            teams={state.teams}
            tournaments={state.tournaments}
            isAdmin={isAdmin}
            liveConnected={liveConnected}
            updatedAt={state.updatedAt}
            onCreateMatch={() => setMatchEditor({ open: true, match: null })}
            onEditMatch={(match) => setMatchEditor({ open: true, match })}
            onQuickScoreChange={handleQuickScoreChange}
            onSetMatchStatus={handleSetMatchStatus}
            onSelectTeam={(id) => setProfileTeamId(id)}
            onSelectMatchDetail={(match) => setDetailMatchId(match.id)}
          />
        ) : (
          <GroupsBracketSection
            tournaments={state.tournaments}
            teams={state.teams}
            matches={state.matches}
            selectedTournamentId={selectedTournamentId}
            isAdmin={isAdmin}
            onSelectTournament={(id) => setSelectedTournamentId(id)}
            onCreateTournament={() => setTournamentEditor({ open: true, tournament: null })}
            onEditTournament={(tr) => setTournamentEditor({ open: true, tournament: tr })}
            onDeleteTournament={requestDeleteTournament}
            onGenerateGroupFixtures={requestGenerateGroupFixtures}
            onGenerateKnockoutBracket={requestGenerateKnockoutBracket}
            onSelectMatch={(match) => {
              if (isAdmin) {
                setMatchEditor({ open: true, match });
              } else {
                setDetailMatchId(match.id);
              }
            }}
            onSelectTeam={(id) => setProfileTeamId(id)}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="hidden md:block border-t border-[#E2E6EA] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between text-xs text-[#525C66]">
          <span>TDP · Gestión de Torneos y Puntajes</span>
          <span>
            {state.teams.length} equipos · {state.tournaments.length} torneos ·{' '}
            {state.matches.length} partidos
          </span>
        </div>
      </footer>

      {/* Team Profile Modal */}
      {profileTeam && (
        <TeamProfileModal
          team={profileTeam}
          teams={state.teams}
          matches={state.matches}
          tournaments={state.tournaments}
          isAdmin={isAdmin}
          onClose={() => setProfileTeamId(null)}
          onEditTeam={(team) => setTeamEditor({ open: true, team })}
          onDeleteTeam={requestDeleteTeam}
          onSelectMatch={(match) => {
            setProfileTeamId(null);
            setDetailMatchId(match.id);
          }}
          onSelectTeam={(id) => setProfileTeamId(id)}
        />
      )}

      {/* Match Detail Modal */}
      {detailMatch && (
        <MatchDetailModal
          match={detailMatch}
          teams={state.teams}
          tournaments={state.tournaments}
          isAdmin={isAdmin}
          onClose={() => setDetailMatchId(null)}
          onEdit={(match) => {
            setDetailMatchId(null);
            setMatchEditor({ open: true, match });
          }}
          onDelete={requestDeleteMatch}
          onSelectTeam={(id) => {
            setDetailMatchId(null);
            setProfileTeamId(id);
          }}
        />
      )}

      {/* Admin Auth / Panel Modal */}
      {showAdminModal && (
        <AdminAuthModal
          authStatus={authStatus}
          onClose={() => setShowAdminModal(false)}
          onAuthChange={setAuthStatus}
          onQuickCreate={handleQuickCreate}
          onNotify={notify}
        />
      )}

      {/* Admin CRUD Modals */}
      {teamEditor.open && (
        <TeamFormModal
          initialTeam={teamEditor.team}
          onClose={() => setTeamEditor({ open: false, team: null })}
          onSave={handleSaveTeam}
        />
      )}

      {tournamentEditor.open && (
        <TournamentFormModal
          initialTournament={tournamentEditor.tournament}
          teams={state.teams}
          onClose={() => setTournamentEditor({ open: false, tournament: null })}
          onSave={handleSaveTournament}
        />
      )}

      {matchEditor.open && (
        <MatchFormModal
          initialMatch={matchEditor.match}
          tournaments={state.tournaments}
          teams={state.teams}
          defaultTournamentId={selectedTournamentId}
          onClose={() => setMatchEditor({ open: false, match: null })}
          onSave={handleSaveMatch}
        />
      )}

      {/* Knockout Bracket Generator Modal */}
      {bracketModal && (
        <GenerateBracketModal
          tournament={bracketModal.tournament}
          teams={state.teams}
          fromGroups={bracketModal.fromGroups}
          onCancel={() => setBracketModal(null)}
          onConfirm={handleConfirmGenerateBracket}
        />
      )}

      {/* In-app Confirmation Modal */}
      {confirmRequest && (
        <ConfirmModal
          title={confirmRequest.title}
          description={confirmRequest.description}
          confirmLabel={confirmRequest.confirmLabel}
          destructive={confirmRequest.destructive}
          onCancel={() => setConfirmRequest(null)}
          onConfirm={confirmRequest.action}
        />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 right-4 z-[70] flex flex-col gap-2 max-w-xs"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-lg shadow-lg text-sm font-medium border ${
                toast.kind === 'error'
                  ? 'bg-[#991B1B] text-white border-[#7F1D1D]'
                  : 'bg-[#0F1419] text-white border-[#242D35]'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
