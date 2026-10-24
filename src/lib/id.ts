let counter = 0

/** Short, collision-resistant identifier for openings and projects. */
export function newId(prefix: string): string {
  counter += 1
  const rand = Math.random().toString(36).slice(2, 7)
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${rand}`
}
