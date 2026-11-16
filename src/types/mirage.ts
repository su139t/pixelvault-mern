export type ProcessingStatus = "pending" | "processing" | "completed" | "failed";

export type Scene = {
  setting?: string;
  background?: string;
  lighting?: string;
  atmosphere?: string;
  [key: string]: unknown;
};

export type ObjectDescription = Record<string, unknown>;

export type DetectedObject = {
  id?: number | string;
  name?: string;
  bbox?: number[];
  score?: number;
  position?: string;
  description?: ObjectDescription | string;
  segmentation?: unknown;
  mask?: unknown;
  [key: string]: unknown;
};

export type Relation = {
  subject?: number | string;
  predicate?: string;
  object?: number | string;
  [key: string]: unknown;
};

export type Region = {
  [key: string]: unknown;
};

export type ExtractedText = string | {
  text?: string;
  [key: string]: unknown;
};

export type Event = {
  [key: string]: unknown;
};

export type MirageResult = {
  scene?: Scene;
  objects?: DetectedObject[];
  relations?: Relation[];
  regions?: Region[];
  text?: ExtractedText[];
  events?: Event[];
  reasoning?: string;
  [key: string]: unknown;
};

export type ImageAIMetadata = {
  status: ProcessingStatus;
  modelId: string;
  processedAt?: string;
  error?: string;
  generatedTags: string[];
  result?: MirageResult;
};