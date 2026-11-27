export interface Collection {
  readonly id: string;
  readonly name: string;
  readonly position: number;
  readonly entryIds: readonly string[];
}
