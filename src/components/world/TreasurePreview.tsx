import { memo, useMemo } from 'react';
import { buildItems, boundsOf, sortItems } from '@/lib/voxel';
import {
  terrainBoxes,
  baseDecor,
  pieceBoxes,
  PIECE_ORDER,
} from '@/lib/world';
import type { TreasureIslandId } from '@/lib/treasure';

const BACKGROUNDS: Record<TreasureIslandId, string> = {
  crystal: 'linear-gradient(160deg, #423852, #9080b0)',
  moon: 'linear-gradient(160deg, #19263d, #647d9d)',
  golden: 'linear-gradient(160deg, #66503a, #c8a86c)',
};

export const TreasurePreview = memo(function TreasurePreview({
  island,
}: {
  island: TreasureIslandId;
}) {
  const scene = useMemo(() => {
    const boxes = [
      ...terrainBoxes('forest', island),
      ...baseDecor('forest', island),
      ...PIECE_ORDER.flatMap((id) =>
        pieceBoxes(id, 'forest', island),
      ),
    ];

    const bounds = boundsOf(boxes, 18);
    const items = sortItems(
      buildItems(`preview-${island}`, boxes),
    );

    return { bounds, items };
  }, [island]);

  const { bounds, items } = scene;

  return (
    <div
      className="relative flex h-48 items-center justify-center overflow-hidden sm:h-60"
      style={{ background: BACKGROUNDS[island] }}
    >
      <svg
        viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
        className="h-full w-full p-3"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {items.map((item) =>
          item.faces.map((face) => (
            <polygon
              key={face.key}
              points={face.points}
              fill={face.fill}
              stroke={face.fill}
              strokeWidth="0.5"
            />
          )),
        )}
      </svg>
    </div>
  );
});
