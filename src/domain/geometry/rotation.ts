export function normalizeHeading(degrees: number) {
  return ((Math.round((degrees % 360) * 10) % 3600 + 3600) % 3600) / 10
}

/** Exact axis-aligned bounds of the rotated rectangular footprint. */
export function rotatedFootprint(width: number, depth: number, degrees: number): [number, number] {
  const angle = degrees * Math.PI / 180
  // Eliminate the floating point residue at right angles.
  const x = Math.round(Math.abs(Math.cos(angle)) * 1e12) / 1e12
  const z = Math.round(Math.abs(Math.sin(angle)) * 1e12) / 1e12
  return [width * x + depth * z, width * z + depth * x]
}
