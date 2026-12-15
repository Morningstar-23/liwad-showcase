/** Shared mutable state read by the 3D background every frame (no React re-renders). */
export const sceneState = {
  accent: '#38bdf8',
  /** 0..1 how visible / energetic the scene is */
  intensity: 1,
  /** 0..1 page scroll progress */
  scroll: 0,
  /** -1..1 pointer position */
  mx: 0,
  my: 0,
  /** bumped to trigger a pulse in the scene */
  pulse: 0,
};
