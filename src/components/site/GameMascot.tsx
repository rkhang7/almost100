export interface GameMascotProps {
  readonly gameId: string;
}

export function GameMascot({ gameId }: GameMascotProps) {
  const rotation =
    gameId === 'perfect-circle'
      ? -12
      : gameId === 'find-center'
        ? 10
        : gameId === 'split-in-half'
          ? -5
          : gameId === 'perfect-line'
            ? -8
            : gameId === 'perfect-angle'
              ? 6
              : gameId === 'invisible-ball'
                ? -4
                : gameId === 'perfect-fill'
                  ? 5
                  : gameId === 'color-match'
                    ? -6
                    : gameId === 'same-size'
                      ? 4
                      : -6;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 224"
      stroke="#231a42"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="180" cy="196" rx="84" ry="6" fill="#231a42" />
      <path
        fill="#fff4af"
        d="M60 51q3 18 17 20-14 3-17 21-4-18-17-21 14-2 17-20ZM296 128l7 15 12 5-12 4-7 16-6-16-13-4 13-5Z"
      />
      <g transform={`translate(180 112) rotate(${rotation})`}>
        {gameId === 'perfect-circle' ? (
          <>
            <path
              fill="#fffdf6"
              stroke="#6434dc"
              strokeWidth="9"
              d="M-74 -29C-56 -99 62 -94 76 -13C90 103 -90 99 -73 -7"
            />
            <circle cx="-73" cy="-7" r="8" fill="#ff935f" />
          </>
        ) : gameId === 'find-center' ? (
          <>
            <circle r="76" fill="#ff935f" />
            <circle r="55" fill="white" />
            <circle r="35" fill="#ffb5d7" />
            <path d="M-87 0H-61M61 0H87M0 -87V-61M0 61V87" />
            <path
              fill="white"
              d="M40 24L54 74L65 61L80 78L91 67L75 51L94 45Z"
            />
          </>
        ) : gameId === 'split-in-half' ? (
          <>
            <rect x="-68" y="-56" width="136" height="112" rx="14" fill="#a7f3d0" />
            <path d="M0 -56V56H-54A14 14 0 0 1 -68 42V-42A14 14 0 0 1 -54 -56Z" fill="#6ee7b7" />
            <path d="M0 -72V72" stroke="#059669" strokeWidth="7" strokeDasharray="12 8" />
          </>
        ) : gameId === 'perfect-line' ? (
          <>
            <rect x="-78" y="-52" width="156" height="104" rx="22" fill="#dbeafe" />
            <path d="M-48 22L48 -22" stroke="#6434dc" strokeWidth="9" />
            <circle cx="-48" cy="22" r="14" fill="#3b82f6" />
            <circle cx="48" cy="-22" r="14" fill="#10b981" />
          </>
        ) : gameId === 'perfect-angle' ? (
          <>
            <circle r="72" fill="#fef3c7" />
            <path d="M0 0L60 0" stroke="#231a42" strokeWidth="8" />
            <path d="M0 0L34 -50" stroke="#f59e0b" strokeWidth="8" />
            <path d="M28 0A28 28 0 0 0 16 -23" fill="none" stroke="#f59e0b" strokeWidth="5" />
            <circle r="8" fill="#231a42" />
          </>
        ) : gameId === 'invisible-ball' ? (
          <>
            <rect x="-86" y="-42" width="172" height="84" rx="20" fill="#e0f2fe" />
            <rect x="-8" y="-52" width="76" height="104" rx="14" fill="#1e293b" />
            <path d="M40 -62V62" stroke="#f43f5e" strokeWidth="6" />
            <circle cx="-44" cy="0" r="24" fill="#38bdf8" />
            <path d="M-20 0H-10" stroke="#0284c7" strokeWidth="5" strokeDasharray="5 5" />
          </>
        ) : gameId === 'perfect-fill' ? (
          <>
            <path d="M-50 -62H50L34 62H-34Z" fill="#ecfeff" />
            <path d="M-40 8H40L34 62H-34Z" fill="#22d3ee" />
            <path d="M-56 -62H56" stroke="#0e7490" strokeWidth="8" />
            <path d="M-50 -10H50" stroke="#f43f5e" strokeWidth="5" strokeDasharray="8 6" />
          </>
        ) : gameId === 'color-match' ? (
          <>
            <rect x="-78" y="-56" width="70" height="112" rx="18" fill="#f472b6" />
            <rect x="8" y="-56" width="70" height="112" rx="18" fill="#60a5fa" />
            <circle cx="-43" cy="36" r="9" fill="#fff4af" />
            <circle cx="43" cy="36" r="9" fill="#a7f3d0" />
          </>
        ) : gameId === 'same-size' ? (
          <>
            <circle cx="-12" cy="0" r="64" fill="#ede9fe" stroke="#6434dc" strokeWidth="6" strokeDasharray="12 8" />
            <circle cx="14" cy="0" r="46" fill="#ffedd5" stroke="#ea580c" strokeWidth="6" />
          </>
        ) : (
          <>
            <path fill="white" d="M-10 -60V-90H10V-60Z" />
            <rect x="-21" y="-96" width="42" height="14" fill="#ff935f" />
            <circle r="75" fill="#ff935f" />
            <circle r="60" fill="white" />
            <path d="M-50 0h8M50 0h-8M0 42v8M0 -50v8M0 -21L26 -37" />
          </>
        )}
        {gameId === 'color-match' || gameId === 'invisible-ball' || gameId === 'same-size' ? null : (
          <>
            {[-13, 13].map((x) => (
              <ellipse key={x} cx={x} cy="-6" rx="4" ry="9" fill="#231a42" />
            ))}
            <path d="M-10 11Q0 25 10 11" fill="none" />
          </>
        )}
      </g>
    </svg>
  );
}
