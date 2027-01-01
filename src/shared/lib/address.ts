/** Changes one thing in the address bar and leaves the rest. Null takes it out. */
export function setParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  window.history.replaceState(null, "", url);
}
export const getParam = (name: string) => new URLSearchParams(window.location.search).get(name);
