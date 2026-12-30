import { Lock, Shield, Calendar, Trophy, Users } from 'lucide-react';
import type { NavSection } from '../types.ts';

interface HeaderProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; mobileLabel: string }> = [
  { id: 'equipos', label: 'Equipos', mobileLabel: 'Equipos' },
  { id: 'partidos', label: 'Partidos', mobileLabel: 'Partidos' },
  { id: 'torneos', label: 'Grupos y Cruces', mobileLabel: 'Grupos' },
];

export function Header({ activeSection, onNavigate, isAdmin, onOpenAdmin }: HeaderProps) {
  return (
    <>
      {/* Desktop & Mobile Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E6EA]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('equipos')}
            className="font-display text-2xl md:text-[26px] font-extrabold tracking-tight text-[#0F1419] hover:text-[#0B6B4F] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B6B4F]"
          >
            TDP
          </button>

          {/* Zone 2: Clean Typography Nav Links (desktop) */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-8 text-[15px] font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B6B4F] ${
                    active ? 'text-[#0F1419] font-semibold' : 'text-[#525C66] hover:text-[#0F1419]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#0B6B4F]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action (Admin Access) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAdmin}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6B4F] ${
                isAdmin
                  ? 'bg-[#0B6B4F] text-white hover:bg-[#08553E]'
                  : 'bg-[#0F1419] text-white hover:bg-[#242D35]'
              }`}
            >
              {isAdmin ? (
                <>
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Panel Admin</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Admin</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (56px, respects <15% viewport sticky cap) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-[#E2E6EA] grid grid-cols-3"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeSection === item.id;
          const Icon =
            item.id === 'equipos' ? Users : item.id === 'partidos' ? Calendar : Trophy;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#0B6B4F] font-semibold' : 'text-[#525C66]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.75} />
              <span className="whitespace-nowrap">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
