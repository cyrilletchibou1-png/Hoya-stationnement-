// Fond décoratif « planche de studio » : grille, repères et courbes. Suit la couleur du thème.
export default function FondStudio() {
  return (
    <svg aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full text-base-content"
      viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor">
      <defs>
        <pattern id="grille" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" strokeWidth="1" />
        </pattern>
        <radialGradient id="voile" cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor="white" stopOpacity="0.25" />
          <stop offset="1" stopColor="white" />
        </radialGradient>
        <mask id="bords" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="900">
          <rect width="1440" height="900" fill="url(#voile)" />
        </mask>
      </defs>

      <g mask="url(#bords)">
        <rect width="1440" height="900" fill="url(#grille)" stroke="none" opacity="0.07" />

        {/* Grandes courbes de construction */}
        <g opacity="0.16" strokeWidth="1.2">
          <circle cx="1320" cy="90" r="160" />
          <circle cx="1320" cy="90" r="260" strokeDasharray="4 8" />
          <circle cx="90" cy="830" r="190" />
          <circle cx="90" cy="830" r="300" strokeDasharray="4 8" />
          <path d="M-40 260C260 120 420 420 720 330S1160 80 1480 240" />
          <path d="M-40 290C260 150 420 450 720 360S1160 110 1480 270" />
        </g>

        {/* Places de parking esquissées */}
        <g opacity="0.2" strokeWidth="2" strokeLinecap="round">
          <path d="M1070 760h320M1090 760l40-110M1170 760l40-110M1250 760l40-110M1330 760l40-110" />
          <path d="M40 90h240M60 90l30 85M120 90l30 85M180 90l30 85M240 90l30 85" />
        </g>

        {/* Repères d’atelier */}
        <g opacity="0.28" strokeWidth="1">
          {[[192, 432], [1248, 432], [480, 96], [960, 816]].map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x - 10} ${y}h20M${x} ${y - 10}v20`} />
          ))}
        </g>
      </g>
    </svg>
  );
}