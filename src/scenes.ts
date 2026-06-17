export type Scene = "title" | "play" | "result";

export interface SceneState {
  scene: Scene;
}

export function createSceneState(): SceneState {
  return { scene: "title" };
}
