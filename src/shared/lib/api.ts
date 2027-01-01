import type { Polygon } from "geojson";
import type { AskReply } from "@/contracts/assistant";
import type { ReportRequest } from "@/contracts/reports";
import type { Changes } from "@/domain/feasibility";
import type { PlotDetail, PlotPoint, Station } from "@/domain/plots";

/** An error with a message we can show as it is. */
export class ApiError extends Error {}

async function send(url: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError("We could not reach the server. Check your connection and try again.");
  }
  if (!res.ok) throw new ApiError((await res.json().catch(() => null))?.error ?? "Something went wrong. Try again.");
  return res;
}
const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const request = async <T>(url: string, init?: RequestInit) => (await (await send(url, init)).json()) as T;
const post = <T>(url: string, body: unknown) => request<T>(url, json(body));

async function report(req: ReportRequest): Promise<{ name: string; file: Blob }> {
  const res = await send("/api/reports", json(req));
  return {
    name: /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "report.pdf",
    file: await res.blob(),
  };
}

/** Every call the browser makes to our backend. */
export const api = {
  plots: () => request<PlotPoint[]>("/api/plots"),
  plot: (id: number) => request<PlotDetail>(`/api/plots/${id}`),
  measure: (shape: Polygon) => post<PlotDetail>("/api/measure", shape),
  ask: (question: string, plotId: number | null, changes: Changes | null) =>
    post<AskReply>("/api/ask", { question, plotId, changes }),
  stations: () => request<Station[]>("/api/stations"),
  report,
  /** The number changes when the tile contents do, so browsers drop their saved copies. */
  tiles: () => `${location.origin}/api/tiles/{z}/{x}/{y}?v=3`,
};

export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");
