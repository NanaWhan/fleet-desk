function escapeJqlString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function searchablePlate(plate: string): string | null {
  const cleaned = plate
    .replace(/[^A-Za-z0-9 -]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function historyJql(plate: string, excludeKey: string): string {
  const cleanedPlate = searchablePlate(plate) ?? '';
  const escapedPlate = escapeJqlString(cleanedPlate);
  const escapedKey = escapeJqlString(excludeKey.trim());
  return `text ~ "\\"${escapedPlate}\\"" AND key != "${escapedKey}" ORDER BY created DESC`;
}
