export const READING_STATUSES = [
  { id: 'currently-reading', label: 'Currently Reading' },
  { id: 'want-to-read', label: 'Want to Read' },
  { id: 'read', label: 'Read' },
] as const;
export type ReadingStatus = (typeof READING_STATUSES)[number]['id'];
export function isReadingStatus(value: unknown): value is ReadingStatus {
  return READING_STATUSES.some((status) => status.id === value);
}
export function statusLabel(status: ReadingStatus): string {
  return READING_STATUSES.find((item) => item.id === status)?.label ?? status;
}
