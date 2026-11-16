import type { ImageAIMetadata } from "@/types/mirage";

export type ImageRecord = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  tags: string[];
  description: string;
  createdAt: string;
  isFavorite?: boolean;
  trashedAt?: string | null;
  albumNames?: string[];
  ai?: ImageAIMetadata;
};

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
