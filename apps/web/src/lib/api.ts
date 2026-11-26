/** Base URL of the back end, set at build time. Empty means "no back end configured". */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export interface ReportPayload {
  eveningDate: string;
  lat: number;
  lon: number;
  gpsAccuracyM?: number;
  outcome: "seen" | "not_seen" | "clouded_out";
  opticalAid: "eye" | "binoculars" | "telescope" | "camera";
  observedAt: string;
  skyClarity?: "clear" | "hazy" | "partly_cloudy" | "cloudy";
  notes?: string;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new Error("No API configured (set VITE_API_URL)");
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const api = {
  health: () => call<{ ok: boolean; store: string }>("/health"),
  submitReport: (r: ReportPayload) => call<any>("/reports", { method: "POST", body: JSON.stringify(r) }),
  reports: (date: string) => call<any[]>(`/reports?date=${date}`),
  scorecard: () =>
    call<{ usable: number; scores: { criterion: string; n: number; accuracy: number | null; brier: number | null }[] }>(
      "/scorecard",
    ),
};
