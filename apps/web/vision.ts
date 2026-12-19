import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import loader from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url";
import binary from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url";
import fallbackLoader from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url";
import fallbackBinary from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url";

export async function createTracker() {
  const simd = await FilesetResolver.isSimdSupported();
  return PoseLandmarker.createFromOptions(
    {
      wasmLoaderPath: simd ? loader : fallbackLoader,
      wasmBinaryPath: simd ? binary : fallbackBinary,
    },
    {
      baseOptions: { modelAssetPath: "/pose.task" },
      runningMode: "VIDEO",
      numPoses: 2,
      minPoseDetectionConfidence: 0.62,
    },
  );
}
