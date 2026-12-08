function escapeJqlString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function historyJql(plate: string, excludeKey: string): string {
  const escapedPlate = escapeJqlString(plate.trim());
  const escapedKey = escapeJqlString(excludeKey.trim());
  return `text ~ "\\"${escapedPlate}\\"" AND key != "${escapedKey}" ORDER BY created DESC`;
}
