import { useEffect, useEffectEvent } from "react";

export function useEscape(onEscape: () => void) {
  const handle = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") onEscape();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => handle(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
}
