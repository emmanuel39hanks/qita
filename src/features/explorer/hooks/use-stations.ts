import { useEffect, useEffectEvent, useState } from "react";
import type { Station } from "@/domain/plots";
import { api } from "@/shared/lib/api";

const NONE: Station[] = [];

/** Metro stations, loaded the first time they are wanted. */
export function useStations(wanted: boolean, onError: (message: string) => void): Station[] {
  const [stations, setStations] = useState<Station[] | null>(null);
  const fail = useEffectEvent(onError);
  const needed = wanted && !stations;
  useEffect(() => {
    if (!needed) return;
    let gone = false;
    api
      .stations()
      .then((s) => {
        if (!gone) setStations(s);
      })
      .catch(() => {
        if (!gone) fail("The metro stations did not load. Turn the layer off and on to try again.");
      });
    return () => {
      gone = true;
    };
  }, [needed]);
  return stations ?? NONE;
}
