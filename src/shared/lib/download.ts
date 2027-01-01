export function downloadFile(name: string, file: Blob) {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  // Safari needs a moment to start the download before the address goes away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const downloadJson = (name: string, data: unknown, type = "application/json") =>
  downloadFile(name, new Blob([JSON.stringify(data, null, 2)], { type }));
