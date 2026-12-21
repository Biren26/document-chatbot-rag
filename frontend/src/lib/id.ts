let counter = 0;

/** Unique within this browser tab; used for React keys and local records. */
export function createId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}`;
}
