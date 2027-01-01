import { useCallback, useMemo, useSyncExternalStore } from "react";

/** What is stored, kept in memory so that drawing the page does not read the disk each time. */
const texts = new Map<string, string | null>();
const listeners = new Set<() => void>();
const tellAll = () => listeners.forEach((notify) => notify());
const listen = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
if (typeof window !== "undefined")
  // Another tab changed something. The key is null when it cleared everything.
  window.addEventListener("storage", (e) => {
    if (e.key === null) texts.clear();
    else texts.delete(e.key);
    tellAll();
  });

function readText(key: string): string | null {
  if (!texts.has(key)) {
    try {
      texts.set(key, localStorage.getItem(key));
    } catch {
      texts.set(key, null);
    }
  }
  return texts.get(key)!;
}

function parse<T>(text: string | null, read: (saved: unknown) => T): T {
  try {
    return read(text === null ? null : JSON.parse(text));
  } catch {
    return read(null);
  }
}

/**
 * State kept in this browser. `read` checks the saved value, which may be old or edited by hand. Define it outside the component.
 * Saving returns false when the browser would not store it. The value then lasts until the page is closed.
 */
export function useStored<T>(key: string, read: (saved: unknown) => T): [T, (change: (was: T) => T) => boolean] {
  const text = useSyncExternalStore(
    listen,
    () => readText(key),
    () => null,
  );
  const value = useMemo(() => parse(text, read), [text, read]);
  const save = useCallback(
    (change: (was: T) => T) => {
      // Starts from what is stored now, so two saves close together both count.
      const next = JSON.stringify(change(parse(readText(key), read)));
      texts.set(key, next);
      tellAll();
      try {
        localStorage.setItem(key, next);
        return true;
      } catch {
        return false;
      }
    },
    [key, read],
  );
  return [value, save];
}
