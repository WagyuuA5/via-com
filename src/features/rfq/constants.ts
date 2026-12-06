export const MAX_RFQ_ITEMS = 30;
export const MAX_RFQ_QTY = 1000;
export const MAX_RFQ_DURATION_DAYS = 1095;
export const MAX_RFQ_FILES = 3;
export const MAX_RFQ_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_RFQ_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isNotPastDate(isoDate: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  return isoDate >= getTodayIsoDate(now);
}
