/** El PDF solo se puede descargar desde la web durante las 24 horas siguientes a la firma. */
export const DOWNLOAD_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isDownloadable(createdAt: string | null | undefined, now: Date): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  const current = now.getTime();
  if (Number.isNaN(created) || Number.isNaN(current)) return false;
  const elapsed = current - created;
  return elapsed >= 0 && elapsed <= DOWNLOAD_WINDOW_MS;
}
