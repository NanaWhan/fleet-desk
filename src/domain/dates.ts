const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeOffset(iso: string): string {
  return iso.trim().replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
}

export function formatDate(iso: string): string {
  const normalized = normalizeOffset(iso);
  if (normalized.length === 0) {
    return iso;
  }
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const day = date.getUTCDate();
  const month = MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = date.getUTCSeconds();

  if (hours === 0 && minutes === 0 && seconds === 0) {
    return `${day} ${month} ${year}`;
  }
  return `${day} ${month} ${year}, ${pad2(hours)}:${pad2(minutes)} UTC`;
}

export function formatPeriod(start: string, end: string): string {
  return `${formatDate(start)} to ${formatDate(end)}`;
}
