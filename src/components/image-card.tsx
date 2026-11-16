"use client";

import { useState } from "react";
import { Check, Heart, Info, RotateCcw, Trash2 } from "lucide-react";
import type { ImageRecord } from "@/types/image";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ImageCardProps = {
  image: ImageRecord;
  onPreview: (image: ImageRecord, showInfo?: boolean) => void;
  selectionMode: boolean;
  isSelected: boolean;
  onToggleSelect: (image: ImageRecord) => void;
  onToggleFavorite: (image: ImageRecord) => void;
  isTrash?: boolean;
  onRestore?: (image: ImageRecord) => void;
  onPermanentDelete?: (image: ImageRecord) => void;
};

export default function ImageCard({ image, onPreview, selectionMode, isSelected, onToggleSelect, onToggleFavorite, isTrash = false, onRestore, onPermanentDelete }: ImageCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [didRetryImage, setDidRetryImage] = useState(false);
  const imageUrl = `/api/media/${image.id}?size=thumbnail&retry=${retryCount}`;

  return <article className={`image-card ${isSelected ? "is-selected" : ""}`}>
    <div className="image-card-media">
      {selectionMode && <button
        className={`image-card-select ${isSelected ? "selected" : ""}`}
        type="button"
        onClick={() => onToggleSelect(image)}
        aria-label={isSelected ? "Deselect photo" : "Select photo"}
        aria-pressed={isSelected}
      >{isSelected && <Check size={15} strokeWidth={3} />}</button>}
      {imageFailed ? <div className="image-card-fallback" role="img" aria-label="Photo unavailable">
        <span>Photo unavailable</span>
        <button type="button" onClick={() => { setImageFailed(false); setDidRetryImage(false); setRetryCount((count) => count + 1); }}>Retry</button>
      </div> : <button className={`image-preview ${selectionMode ? "selection-mode" : ""}`} type="button" onClick={() => selectionMode ? onToggleSelect(image) : onPreview(image)} aria-label={selectionMode ? `${isSelected ? "Deselect" : "Select"} photo` : "Open photo"}>
        <img src={imageUrl} alt={image.description || "Photo"} loading="lazy" decoding="async" onError={() => {
          if (!didRetryImage) {
            setDidRetryImage(true);
            setRetryCount((count) => count + 1);
          } else setImageFailed(true);
        }} />
      </button>}
      <div className="image-card-actions" aria-label="Photo actions">
        {isTrash ? <>
          <Tooltip><TooltipTrigger asChild><button type="button" aria-label="Restore photo" onClick={() => onRestore?.(image)}><RotateCcw size={17} /></button></TooltipTrigger><TooltipContent>Restore photo</TooltipContent></Tooltip>
          <Tooltip><TooltipTrigger asChild><button type="button" aria-label="Permanently delete photo" onClick={() => onPermanentDelete?.(image)}><Trash2 size={17} /></button></TooltipTrigger><TooltipContent>Delete permanently</TooltipContent></Tooltip>
        </> : <>
          <Tooltip><TooltipTrigger asChild><button type="button" aria-label={image.isFavorite ? "Remove from favourites" : "Add to favourites"} className={image.isFavorite ? "is-active" : ""} onClick={() => onToggleFavorite(image)}><Heart size={17} fill={image.isFavorite ? "currentColor" : "none"} /></button></TooltipTrigger><TooltipContent>{image.isFavorite ? "Remove from favourites" : "Add to favourites"}</TooltipContent></Tooltip>
          <Tooltip><TooltipTrigger asChild><button type="button" aria-label="Photo information" onClick={() => onPreview(image, true)}><Info size={17} /></button></TooltipTrigger><TooltipContent>Photo information</TooltipContent></Tooltip>
        </>}
      </div>
      {image.isFavorite && !isTrash && <span className="favorite-indicator" aria-label="Favourite"><Heart size={14} fill="currentColor" /></span>}
    </div>
  </article>;
}
