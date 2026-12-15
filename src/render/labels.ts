/**
 * Island labels live in the normal DOM above the canvas (crisp text, no extra React roots).
 * The label layer registers its elements here; the 3D view moves them every frame.
 */
export const labelElements = new Map<string, HTMLElement>();
