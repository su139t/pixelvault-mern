"use client";

import { useState } from "react";
import { ArrowDownToLine, ArrowUpRight, FileImage, PencilLine, Trash2 } from "lucide-react";
import ImageDetailsEditor from "@/components/image-details-editor";
import { formatFileSize } from "@/types/image";
import type { ImageRecord } from "@/types/image";

type ImageCardProps = {
  image: ImageRecord;
  onPreview: (image: ImageRecord) => void;
  onSave: (image: ImageRecord, tags: string, description: string) => Promise<void>;
  onDelete: (image: ImageRecord) => void;
};

export default function ImageCard({ image, onPreview, onSave, onDelete }: ImageCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [didRetryImage, setDidRetryImage] = useState(false);

  const imageUrl = `/api/media/${image.id}?size=thumbnail&retry=${retryCount}`;
  const retryImage = () => {
    setImageFailed(false);
    setDidRetryImage(false);
    setRetryCount((count) => count + 1);
  };

  return <article className="image-card">
    <div className="image-card-media">
      {imageFailed ? <div className="image-card-fallback" role="img" aria-label={`${image.filename} unavailable`}>
        <FileImage size={25} strokeWidth={1.6} />
        <span>Image unavailable</span>
        <button type="button" onClick={retryImage}>Retry</button>
      </div> : <button className="image-preview" type="button" onClick={() => onPreview(image)} aria-label={`Preview ${image.filename}`}>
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
      <button className="details-toggle" onClick={() => setExpanded((open) => !open)}><PencilLine size={12} />{expanded ? "Hide details" : "Edit details"}</button>
      {expanded && <>
        <ImageDetailsEditor image={image} onSave={onSave} />
        <div className="card-actions"><span /><button className="button danger compact" onClick={() => onDelete(image)}><Trash2 size={13} />Delete</button></div>
      </>}
    </div>
  </article>;
}
