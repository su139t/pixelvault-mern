"use client";

import { useState } from "react";
import { ArrowDownToLine, ArrowUpRight, Check, FileImage } from "lucide-react";
import { formatFileSize } from "@/types/image";
import type { ImageRecord } from "@/types/image";

type ImageCardProps = {
  image: ImageRecord;
  onPreview: (image: ImageRecord) => void;
  selectionMode: boolean;
  isSelected: boolean;
  onToggleSelect: (image: ImageRecord) => void;
};

export default function ImageCard({ image, onPreview, selectionMode, isSelected, onToggleSelect }: ImageCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [didRetryImage, setDidRetryImage] = useState(false);

  const imageUrl = `/api/media/${image.id}?size=thumbnail&retry=${retryCount}`;
  const retryImage = () => {
    setImageFailed(false);
    setDidRetryImage(false);
    setRetryCount((count) => count + 1);
  };

  return <article className={`image-card ${isSelected ? "is-selected" : ""}`}>
    <div className="image-card-media">
      {selectionMode && <button
        className={`image-card-select ${isSelected ? "selected" : ""}`}
        type="button"
        onClick={() => onToggleSelect(image)}
        aria-label={isSelected ? `Deselect ${image.filename}` : `Select ${image.filename}`}
        aria-pressed={isSelected}
      >{isSelected && <Check size={15} strokeWidth={3} />}</button>}
      {imageFailed ? <div className="image-card-fallback" role="img" aria-label={`${image.filename} unavailable`}>
        <FileImage size={25} strokeWidth={1.6} />
        <span>Image unavailable</span>
        <button type="button" onClick={retryImage}>Retry</button>
      </div> : <button className={`image-preview ${selectionMode ? "selection-mode" : ""}`} type="button" onClick={() => selectionMode ? onToggleSelect(image) : onPreview(image)} aria-label={selectionMode ? `${isSelected ? "Deselect" : "Select"} ${image.filename}` : `Preview ${image.filename}`}>
        <img src={imageUrl} alt={image.description || image.filename} loading="lazy" onError={() => {
          if (!didRetryImage) {
            setDidRetryImage(true);
            setRetryCount((count) => count + 1);
          } else setImageFailed(true);
        }} />
        <span className="image-card-overlay" />
        <span className="image-card-info">
          <span className="image-card-title">{image.filename}</span>
          {image.description && <span className="image-card-description">{image.description}</span>}
        </span>
      </button>}
      <div className="image-card-actions">
        <button type="button" aria-label="Open image" title="Open image" onClick={() => onPreview(image)}><ArrowUpRight size={16} /></button>
        <a href={`/api/media/${image.id}`} download aria-label={`Download ${image.filename}`} title="Download image" onClick={(event) => event.stopPropagation()}><ArrowDownToLine size={16} /></a>
      </div>
    </div>

    <div className="image-info">
      <div className="filename-row"><strong title={image.filename}>{image.filename}</strong></div>
      <div className="file-meta">{image.width} × {image.height} · {formatFileSize(image.size)} · {new Date(image.createdAt).toLocaleDateString()}</div>
      {image.tags.length > 0 && <div className="tag-list">{image.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>}
    </div>
  </article>;
}
