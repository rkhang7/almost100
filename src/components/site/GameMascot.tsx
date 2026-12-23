export interface GameMascotProps {
  readonly gameId: string;
}

export function GameMascot({ gameId }: GameMascotProps) {
  const rotation =
    gameId === 'perfect-circle' ? -12 : gameId === 'find-center' ? 10 : -6;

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
        ) : (
          <>
            <path fill="white" d="M-10 -60V-90H10V-60Z" />
            <rect x="-21" y="-96" width="42" height="14" fill="#ff935f" />
            <circle r="75" fill="#ff935f" />
            <circle r="60" fill="white" />
            <path d="M-50 0h8M50 0h-8M0 42v8M0 -50v8M0 -21L26 -37" />
          </>
        )}
        {[-13, 13].map((x) => (
          <ellipse key={x} cx={x} cy="-6" rx="4" ry="9" fill="#231a42" />
        ))}
        <path d="M-10 11Q0 25 10 11" fill="none" />
      </g>
    </svg>
  );
}
