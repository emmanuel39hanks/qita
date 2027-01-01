/**
 * Remembers the result of a slow read. Plots only change when the data is loaded again, so an hour is safe.
 * Callers that arrive together share one read, and a failed read is not kept.
 */
export function cached<A extends unknown[], T>(
  read: (...args: A) => Promise<T>,
  { ttlMs = 60 * 60_000, max = 500, now = Date.now } = {},
) {
  const kept = new Map<string, { value: Promise<T>; until: number }>();
  return (...args: A): Promise<T> => {
    const key = args.join("/");
    const hit = kept.get(key);
    if (hit && hit.until > now()) return hit.value;
    const value = read(...args);
    kept.delete(key);
    kept.set(key, { value, until: now() + ttlMs });
    if (kept.size > max) kept.delete(kept.keys().next().value!);
    value.catch(() => {
      if (kept.get(key)?.value === value) kept.delete(key);
    });
    return value;
  };
}
