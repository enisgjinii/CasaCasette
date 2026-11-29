import { createContext } from 'react'

/** False in offscreen scenes (quotation snapshot): they ignore temporary editor state such as opened doors. */
export const EditorStateContext = createContext(true)
