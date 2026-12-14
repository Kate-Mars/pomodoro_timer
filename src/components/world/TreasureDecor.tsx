import type { TreasureIslandId } from '@/lib/treasure';

type Props = {
  island: TreasureIslandId;
};

export function TreasureDecor({ island }: Props) {
  return (
    <div
      className={`treasure-decor treasure-decor--${island}`}
      aria-hidden="true"
    >
      {island === 'crystal' && (
        <svg viewBox="0 0 400 240" className="treasure-decoration-svg">
          {[70, 145, 275, 330].map((x, i) => {
            const y = 160 + (i % 2) * 25;

            return (
              <g key={x} transform={`translate(${x} ${y})`}>
                <polygon
                  points="0,-55 16,-15 0,10 -16,-15"
                  fill="#b9a2ff"
                  stroke="#e9ddff"
                  strokeWidth="2"
                />
                <polygon
                  points="0,-55 16,-15 0,10"
                  fill="#8264d9"
                />
                <polygon
                  points="0,-55 0,10 -16,-15"
                  fill="#d9cbff"
                />
              </g>
            );
          })}
        </svg>
      )}

      {island === 'moon' && (
        <svg viewBox="0 0 400 240" className="treasure-decoration-svg">
          <path
            d="M310 15 A42 42 0 1 0 350 70 A35 35 0 0 1 310 15"
            fill="#e1e9ff"
          />

          {Array.from({ length: 18 }, (_, i) => (
            <g
              key={i}
              transform={`translate(${20 + (i * 73) % 360} ${15 + (i * 37) % 170})`}
              className="treasure-spark"
              style={{ animationDelay: `${i * -0.3}s` }}
            >
              <path
                d="M0 -5 L1.5 -1.5 L5 0 L1.5 1.5 L0 5 L-1.5 1.5 L-5 0 L-1.5 -1.5 Z"
                fill="#dce8ff"
              />
            </g>
          ))}
        </svg>
      )}

      {island === 'golden' && (
        <svg viewBox="0 0 400 240" className="treasure-decoration-svg">
          {[75, 135, 265, 325].map((x, i) => (
            <g
              key={x}
              transform={`translate(${x} ${160 + (i % 2) * 20})`}
            >
              <rect x="-4" y="-25" width="8" height="35" fill="#94602e" />
              <rect x="-18" y="-44" width="36" height="25" fill="#d9a441" />
              <rect x="-12" y="-57" width="24" height="20" fill="#f3ce68" />
              <rect x="-8" y="-64" width="16" height="12" fill="#ffe5a0" />
            </g>
          ))}

          {Array.from({ length: 15 }, (_, i) => (
            <circle
              key={i}
              cx={20 + (i * 47) % 360}
              cy={20 + (i * 31) % 190}
              r={2 + i % 3}
              fill="#ffe39a"
              className="treasure-spark"
              style={{ animationDelay: `${i * -0.4}s` }}
            />
          ))}
        </svg>
      )}
    </div>
  );
}
