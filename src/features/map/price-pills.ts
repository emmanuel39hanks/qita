import { Marker, type GeoJSONSource, type Map as MapLibre } from "maplibre-gl";
import type { Use } from "@/domain/feasibility";
import type { Currency } from "@/domain/planning/cities";
import { money, USE_COLOR } from "@/shared/lib/format";

type Props = {
  cluster?: boolean;
  cluster_id?: number;
  point_count?: number;
  id?: number;
  value?: number;
  currency: Currency;
  use?: Use;
};

const EVERY_MS = 120;

/** White pills over the map: a price for one plot, a count for a group. */
export class PricePills {
  private pills = new Map<string, Marker>();
  private selectedId: number | null = null;
  private hidden = false;
  private updatedAt = 0;
  private old = false;

  constructor(
    private map: MapLibre,
    private onSelect: (id: number) => void,
  ) {
    // The map paints up to 60 times a second. Groups change far less often, so look a few times a second and once at the end.
    map.on("render", () => {
      if (performance.now() - this.updatedAt > EVERY_MS) this.update();
    });
    map.on("idle", this.update);
  }

  show({ selectedId, hidden }: { selectedId: number | null; hidden: boolean }) {
    this.selectedId = selectedId;
    this.hidden = hidden;
    this.update();
  }

  /** Call before the plots change. Group ids are used again for other groups, so the old pills cannot be kept. */
  renew() {
    this.old = true;
  }

  private update = () => {
    // Without this check, MapLibre reports an error when the map is closed or its graphics card is reset.
    if (!this.map.getSource("points") || !this.map.isSourceLoaded("points")) return;
    if (this.old) {
      for (const pill of this.pills.values()) pill.remove();
      this.pills.clear();
      this.old = false;
    }
    this.updatedAt = performance.now();
    const seen = new Set<string>();
    for (const f of this.map.querySourceFeatures("points")) {
      const p = f.properties as Props;
      const key = p.cluster ? `c${p.cluster_id}` : `p${p.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!this.pills.has(key))
        this.pills.set(key, this.create(p, (f.geometry as unknown as { coordinates: [number, number] }).coordinates));
    }
    for (const [key, pill] of this.pills) {
      if (!seen.has(key)) {
        pill.remove();
        this.pills.delete(key);
        continue;
      }
      // The open plot already shows its value in the card, and a pill would cover its building.
      pill.getElement().style.display = this.hidden || key === `p${this.selectedId}` ? "none" : "";
    }
  };

  private create(p: Props, at: [number, number]): Marker {
    const el = document.createElement("button");
    el.type = "button";
    el.className = p.cluster ? "pill group" : "pill";
    el.textContent = p.cluster ? `${p.point_count} plots` : p.value ? money(p.value, p.currency) : "No fit";
    if (p.use) el.style.setProperty("--dot", USE_COLOR[p.use]);
    el.onclick = (e) => {
      e.stopPropagation();
      if (p.cluster) void this.openGroup(p.cluster_id!, at);
      else this.onSelect(p.id!);
    };
    return new Marker({ element: el }).setLngLat(at).addTo(this.map);
  }

  private async openGroup(id: number, center: [number, number]) {
    const zoom = await this.map.getSource<GeoJSONSource>("points")!.getClusterExpansionZoom(id);
    this.map.easeTo({ center, zoom: zoom + 0.4 });
  }
}
