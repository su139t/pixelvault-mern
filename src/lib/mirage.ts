import { createRequire } from "node:module";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { DetectedObject, MirageResult } from "@/types/mirage";

type CactusModule = {
  _malloc: (size: number) => number;
  _free: (pointer: number) => void;
  _cactus_load: (modelPointer: number, modelSize: bigint) => number;
  _cactus_models: () => number;
  _cactus_describe: (
    rgbPointer: number,
    width: number,
    height: number,
    optionsPointer: number,
    languagePointer: number,
    keywordsPointer: number,
    outputPointer: number,
    outputCapacity: number,
  ) => number;
  _cactus_last_error: () => number;
  HEAPU8: Uint8Array;
  UTF8ToString: (pointer: number) => string;
};

type CactusFactory = (options: { noInitialRun: boolean }) => Promise<CactusModule>;
type MirageRuntime = { module: CactusModule; modelPointer: number };

const visionCapability = 4;
const outputCapacity = 64 * 1024;
const modelPath = path.join(process.cwd(), "ai", "cactus", "models", "mirage.cact");
let runtimePromise: Promise<MirageRuntime> | undefined;
let inferenceQueue: Promise<void> = Promise.resolve();

function cactusPaths() {
  const directory = path.resolve(process.cwd(), "ai", "cactus");
  return {
    directory,
    script: path.join(directory, "cactus.js"),
  };
}

function cactusError(module: CactusModule) {
  const errorPointer = module._cactus_last_error();
  return errorPointer ? module.UTF8ToString(errorPointer) : "";
}

function allocate(module: CactusModule, size: number, allocations: number[]) {
  const pointer = module._malloc(size);
  if (!pointer) throw new Error("Cactus WASM memory allocation failed.");
  allocations.push(pointer);
  return pointer;
}

function allocateString(module: CactusModule, value: string, allocations: number[]) {
  const bytes = Buffer.from(`${value}\0`, "utf8");
  const pointer = allocate(module, bytes.length, allocations);
  module.HEAPU8.set(bytes, pointer);
  return pointer;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseMirageResult(output: string): MirageResult {
  if (!output.trim()) throw new Error("Mirage returned an empty response.");
  const parsed: unknown = JSON.parse(output);
  if (!isRecord(parsed)) throw new Error("Mirage response must be a JSON object.");

  const result = parsed;
  if (result.scene !== undefined && !isRecord(result.scene)) {
    throw new Error("Mirage response contains an invalid scene.");
  }
  for (const field of ["objects", "relations", "regions", "text", "events"] as const) {
    if (result[field] !== undefined && !Array.isArray(result[field])) {
      throw new Error(`Mirage response contains an invalid ${field} list.`);
    }
  }
  for (const field of ["objects", "relations", "regions", "events"] as const) {
    const items = result[field];
    if (Array.isArray(items) && !items.every(isRecord)) {
      throw new Error(`Mirage response contains an invalid ${field} item.`);
    }
  }
  if (Array.isArray(result.text) && !result.text.every((item) => typeof item === "string" || isRecord(item))) {
    throw new Error("Mirage response contains invalid extracted text.");
  }
  if (result.reasoning !== undefined && typeof result.reasoning !== "string") {
    throw new Error("Mirage response contains invalid reasoning text.");
  }
  return result as MirageResult;
}

async function initializeRuntime(): Promise<MirageRuntime> {
  const paths = cactusPaths();
  await Promise.all([access(paths.script), access(modelPath), access(path.join(paths.directory, "cactus.wasm"))]);

  const requireFromCactus = createRequire(path.join(paths.directory, "runtime.cjs"));
  const createCactus = requireFromCactus(paths.script) as CactusFactory;
  const module = await createCactus({ noInitialRun: true });
  const model = await readFile(modelPath);
  const modelPointer = module._malloc(model.byteLength);
  if (!modelPointer) throw new Error("Mirage model memory allocation failed.");

  try {
    module.HEAPU8.set(model, modelPointer);
    const loadResult = module._cactus_load(modelPointer, BigInt(model.byteLength));
    if (loadResult !== 0) {
      throw new Error(`Mirage model loading failed: ${cactusError(module) || `load result ${loadResult}`}`);
    }
    const capabilities = module._cactus_models();
    if ((capabilities & visionCapability) === 0) {
      throw new Error("Loaded Cactus model does not provide vision capability.");
    }
    return { module, modelPointer };
  } catch (error) {
    module._free(modelPointer);
    throw error;
  }
}

function getRuntime() {
  runtimePromise ??= initializeRuntime().catch((error: unknown) => {
    runtimePromise = undefined;
    throw error;
  });
  return runtimePromise;
}

function serializeInference<T>(inference: () => Promise<T>) {
  const result = inferenceQueue.then(inference, inference);
  inferenceQueue = result.then(() => undefined, () => undefined);
  return result;
}

export async function analyzeImage(imageBuffer: Buffer): Promise<MirageResult> {
  const { data, info } = await sharp(imageBuffer, { failOn: "error" })
    .rotate()
    .resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.channels !== 3 || !info.width || !info.height || data.length !== info.width * info.height * 3) {
    throw new Error("Sharp returned invalid RGB image data for Mirage.");
  }

  return serializeInference(async () => {
    const { module } = await getRuntime();
    const allocations: number[] = [];
    try {
      const rgbPointer = allocate(module, data.byteLength, allocations);
      const outputPointer = allocate(module, outputCapacity, allocations);
      const optionsPointer = allocateString(module, "{}", allocations);
      const languagePointer = allocateString(module, "en", allocations);
      const keywordsPointer = allocateString(module, "", allocations);
      module.HEAPU8.set(data, rgbPointer);
      module.HEAPU8.fill(0, outputPointer, outputPointer + outputCapacity);

      const describeResult = module._cactus_describe(
        rgbPointer,
        info.width,
        info.height,
        optionsPointer,
        languagePointer,
        keywordsPointer,
        outputPointer,
        outputCapacity,
      );
      const output = module.UTF8ToString(outputPointer);
      const finalError = cactusError(module);
      if (finalError) {
        console.error("Mirage inference failed", { describeResult, message: finalError });
        throw new Error("Mirage inference failed.");
      }
      return parseMirageResult(output);
    } finally {
      for (const pointer of allocations.reverse()) module._free(pointer);
    }
  });
}

export function getMirageModelId() {
  return "mirage";
}

export function getMirageTags(result: MirageResult) {
  const candidates = [result.scene?.setting, ...(result.objects ?? []).map((object: DetectedObject) => object.name)];
  return Array.from(new Set(candidates
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim().slice(0, 30))
    .filter(Boolean))).slice(0, 20);
}

export function getMirageSearchText(result: MirageResult) {
  const values: string[] = [];
  const ignoredKeys = new Set(["id", "bbox", "score", "mask", "segmentation"]);
  const collectText = (value: unknown, key = "") => {
    if (ignoredKeys.has(key.toLowerCase())) return;
    if (typeof value === "string") {
      values.push(value);
    } else if (Array.isArray(value)) {
      value.forEach((item) => collectText(item));
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([childKey, childValue]) => collectText(childValue, childKey));
    }
  };
  collectText(result);
  return Array.from(new Set(values.map((value) => value.trim().replace(/\s+/g, " ").toLowerCase()).filter(Boolean))).join(" ");
}