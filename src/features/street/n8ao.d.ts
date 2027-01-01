/** The parts of n8ao that the street uses. The package has no types of its own. */
declare module "n8ao" {
  import type { Camera, Scene, WebGLRenderTarget } from "three";
  import { Pass } from "three/addons/postprocessing/Pass.js";

  export class N8AOPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number);
    beautyRenderTarget: WebGLRenderTarget;
    configuration: Record<string, unknown>;
    setQualityMode(mode: "Performance" | "Low" | "Medium" | "High" | "Ultra"): void;
  }
}
