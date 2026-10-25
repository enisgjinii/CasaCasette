/** Mutable input channel for on-screen controls; read every frame by the walkthrough rig (no React re-renders). */
export const walkInput = { forward: 0, strafe: 0, turn: 0 }

export const resetWalkInput = () => {
  walkInput.forward = 0
  walkInput.strafe = 0
  walkInput.turn = 0
}
