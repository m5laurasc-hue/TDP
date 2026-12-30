import type { Team } from '../types.ts';

interface TeamCrestProps {
  team: Pick<Team, 'shortName' | 'color' | 'secondaryColor' | 'name'> | null | undefined;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<TeamCrestProps['size']>, { box: string; text: string }> = {
  xs: { box: 'w-6 h-6', text: 'text-[9px]' },
  sm: { box: 'w-8 h-8', text: 'text-[10px]' },
  md: { box: 'w-11 h-11', text: 'text-xs' },
  lg: { box: 'w-14 h-14', text: 'text-sm' },
  xl: { box: 'w-20 h-20', text: 'text-lg' },
};

export function TeamCrest({ team, size = 'md' }: TeamCrestProps) {
  const { box, text } = SIZE_CLASSES[size];

  if (!team) {
    return (
      <div
        className={`${box} shrink-0 flex items-center justify-center rounded-md border border-dashed border-[#CBD2D9] bg-[#F1F3F5] text-[#7B8794] font-display font-bold`}
        aria-label="Equipo por definir"
      >
        <span className={text}>?</span>
      </div>
    );
  }

  return (
    <div
      className={`${box} relative shrink-0 flex items-center justify-center select-none`}
      aria-label={`Escudo de ${team.name}`}
    >
      <svg viewBox="0 0 48 52" className="w-full h-full drop-shadow-[0_1px_2px_rgba(15,20,25,0.12)]">
        <path
          d="M24 2L44 9V25.5C44 37.2 35.3 45.7 24 50C12.7 45.7 4 37.2 4 25.5V9L24 2Z"
          fill={team.color}
        />
        <path
          d="M24 6L40 11.6V25.2C40 34.9 33 41.9 24 45.6C15 41.9 8 34.9 8 25.2V11.6L24 6Z"
          fill="none"
          stroke={team.secondaryColor}
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center pb-1 font-display font-extrabold tracking-wide text-white ${text}`}
      >
        {team.shortName.slice(0, 3)}
      </span>
    </div>
  );
}
