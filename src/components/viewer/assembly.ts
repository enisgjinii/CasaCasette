/** Build-up stages shown on the landing page: base, walls, openings, roof. */
export const ASSEMBLY_STAGES = 4

export interface AssemblyPart {
  stage: number
  order: number
  /** Starting offset, in the parent's local frame, before the part settles at zero. */
  from: [number, number, number]
}

/** `userData` for a wrapper group that the assembly animation may move. */
export const assemblyPart = (stage: number, order: number, from: AssemblyPart['from']): { assemble: AssemblyPart } => ({
  assemble: { stage, order, from },
})
