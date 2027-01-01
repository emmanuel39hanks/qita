import type { Draft, DrawKind } from "@/features/map/draw-tool";
import { distance, m2 } from "@/shared/lib/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

export function DrawBar({ kind, draft, onCancel }: { kind: DrawKind; draft: Draft; onCancel: () => void }) {
  const measuring = kind === "measure";
  const help = measuring
    ? draft.corners
      ? "Click to add points"
      : "Click where to start"
    : draft.corners < 3
      ? "Click the corners of your plot"
      : "Click the first corner to finish";
  const size = measuring
    ? draft.lengthM > 0 && `${distance(draft.lengthM)}${draft.corners > 2 ? `, ${m2(draft.areaM2)} inside` : ""}`
    : draft.areaM2 > 0 && m2(draft.areaM2);
  return (
    <Card
      role="status"
      className="absolute inset-x-0 bottom-10 z-20 mx-auto flex w-max max-w-[92vw] items-center gap-4 py-2 pr-2 pl-5 text-sm"
    >
      <span>{help}</span>
      {size && <span className="font-semibold tabular-nums">{size}</span>}
      <Button tone="quiet" className="h-9!" onClick={onCancel}>
        {measuring ? "Done" : "Cancel"}
      </Button>
    </Card>
  );
}
