"use client";

import { ArrowDownToLine, CalendarDays, FileImage, Ruler, Tag, X } from "lucide-react";
import ImageDetailsEditor from "@/components/image-details-editor";
import { formatFileSize } from "@/types/image";
import type { ImageRecord } from "@/types/image";

export default function PhotoPreview({ image, onClose, onSave }: {
  image: ImageRecord;
  onClose: () => void;
  onSave: (image: ImageRecord, tags: string, description: string) => Promise<void>;
}) {
  return <div className="photo-overlay" onMouseDown={onClose}>
    <section className="photo-dialog" role="dialog" aria-modal="true" aria-labelledby="photo-title" onMouseDown={(event) => event.stopPropagation()}>
      <div className="photo-stage"><img src={`/api/media/${image.id}?size=thumbnail`} alt={image.description || image.filename} /></div>
      <aside className="photo-details">
        <div className="photo-details-head">
          <div><span className="detail-kicker">IMAGE DETAILS</span><h2 id="photo-title">{image.filename}</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close preview"><X size={19} /></button>
        </div>
        <dl className="photo-metadata">
          <div><dt><CalendarDays size={14} /> Added</dt><dd>{new Date(image.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</dd></div>
          <div><dt><Ruler size={14} /> Dimensions</dt><dd>{image.width} × {image.height} px</dd></div>
          <div><dt><ArrowDownToLine size={14} /> File size</dt><dd>{formatFileSize(image.size)}</dd></div>
          <div><dt><FileImage size={14} /> Format</dt><dd>{image.mimeType.replace("image/", "").toUpperCase()}</dd></div>
        </dl>
        <div className="photo-tags">
          <div className="detail-section-title"><Tag size={14} /> Edit tags and description</div>
        </div>
        <ImageDetailsEditor image={image} onSave={onSave} />
        <div className="photo-actions">
          <a className="button primary" href={`/api/media/${image.id}`} download><ArrowDownToLine size={15} /> Download original</a>
          <button className="button secondary" onClick={onClose}>Close preview</button>
        </div>
      </aside>
    </section>
  </div>;
}
