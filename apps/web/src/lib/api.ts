/** Base URL of the back end, set at build time. Empty means "no back end configured". */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export type Outcome = "seen" | "not_seen" | "clouded_out";
export type OpticalAid = "eye" | "binoculars" | "telescope" | "camera";

export interface ReportPayload {
  eveningDate: string;
  lat: number;
  lon: number;
  gpsAccuracyM?: number;
  outcome: Outcome;
  opticalAid: OpticalAid;
  observedAt: string;
  skyClarity?: "clear" | "hazy" | "partly_cloudy" | "cloudy";
  notes?: string;
  photo?: string;
}

export interface PublicReport {
  id: string;
  eveningDate: string;
  lat: number;
  lon: number;
  outcome: Outcome;
  opticalAid: OpticalAid;
  observedAt: string;
  hasPhoto: boolean;
  check: { plausibility: "consistent" | "surprising" | "impossible"; reasons: string[] };
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new Error("Reports aren't switched on for this site yet.");
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`The server said no (${res.status}).`);
  return res.json() as Promise<T>;
}

export const api = {
  health: () => call<{ ok: boolean; store: string }>("/health"),
  submitReport: (r: ReportPayload) => call<PublicReport>("/reports", { method: "POST", body: JSON.stringify(r) }),
  reports: (date: string) => call<PublicReport[]>(`/reports?date=${date}`),
  photoUrl: (id: string) => `${API_URL}/reports/${id}/photo`,
};

/** Shrink a photo in the browser to at most 1024 px and JPEG, so uploads stay small. */
export async function downscalePhoto(file: File, maxSide = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}
