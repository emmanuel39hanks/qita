import type { Feature } from "geojson";
import { useEffect, useEffectEvent, useState } from "react";
import { api } from "@/shared/lib/api";

const NONE: Feature[] = [];

/** The building each plot would get, loaded the first time something wants to draw them. */
export function useFuture(wanted: boolean, onError: (message: string) => void): Feature[] {
  const [buildings, setBuildings] = useState<Feature[] | null>(null);
  const fail = useEffectEvent(onError);
  const needed = wanted && !buildings;
  useEffect(() => {
    if (!needed) return;
    let gone = false;
    api
      .buildings()
      .then((b) => {
        if (!gone) setBuildings(b.features);
      })
      .catch(() => {
        if (!gone) fail("The future buildings did not load. Switch back to Today and try again.");
      });
    return () => {
      gone = true;
    };
  }, [needed]);
  return buildings ?? NONE;
}
