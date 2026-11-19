import { apiUrl } from "@/services/api.js";
"use client";
import { useEffect, useState } from "react";
import { ArrowDownToLine, CalendarDays, ChevronLeft, ChevronRight, FileImage, Heart, Info, MoreHorizontal, RotateCcw, Ruler, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import ImageDetailsEditor from "@/components/image-details-editor";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatFileSize } from "@/utils/image.js";
export default function PhotoPreview({ image, initialInfoOpen = false, onClose, onSave, onPrevious, onNext, onFavorite, onTrash, isTrash, onRestore, onPermanentDelete, albums, onAddToAlbum }) {
    const [showInfo, setShowInfo] = useState(initialInfoOpen);
    const [showMenu, setShowMenu] = useState(false);
    const [albumId, setAlbumId] = useState("");
    const [zoom, setZoom] = useState(1);
    const ai = image.ai;
    const result = ai?.result;
    const objects = result?.objects ?? [];
    useEffect(() => {
        setShowInfo(initialInfoOpen);
        setShowMenu(false);
        setAlbumId("");
        setZoom(1);
    }, [image.id, initialInfoOpen]);
    useEffect(() => {
        const handleNavigation = (event) => {
            const target = event.target;
            if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? ""))
                return;
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
            }
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                onPrevious();
            }
            if (event.key === "ArrowRight") {
                event.preventDefault();
                onNext();
            }
        };
        window.addEventListener("keydown", handleNavigation);
        return () => window.removeEventListener("keydown", handleNavigation);
    }, [onClose, onNext, onPrevious]);
    return <div className="photo-overlay" onMouseDown={onClose}>
    <section className={`photo-dialog ${showInfo ? "with-info" : ""}`} role="dialog" aria-modal="true" aria-label="Photo viewer" onMouseDown={(event) => event.stopPropagation()}>
      <div className="viewer-main">
        <div className="viewer-topbar">
          <button className="viewer-control" type="button" onClick={onClose} aria-label="Close photo"><X size={20}/></button>
          <div className="viewer-top-actions">
            <button className="viewer-control" type="button" onClick={() => setZoom((value) => Math.max(1, +(value - 0.25).toFixed(2)))} aria-label="Zoom out" disabled={zoom <= 1}><ZoomOut size={18}/></button>
            <span className="viewer-zoom-level" aria-live="polite">{Math.round(zoom * 100)}%</span>
            <button className="viewer-control" type="button" onClick={() => setZoom((value) => Math.min(3, +(value + 0.25).toFixed(2)))} aria-label="Zoom in" disabled={zoom >= 3}><ZoomIn size={18}/></button>
            {!isTrash && <button className={`viewer-control ${image.isFavorite ? "favorite" : ""}`} type="button" onClick={() => onFavorite(image)} aria-label={image.isFavorite ? "Remove from favourites" : "Add to favourites"}><Heart size={19} fill={image.isFavorite ? "currentColor" : "none"}/></button>}
            <button className={`viewer-control ${showInfo ? "selected" : ""}`} type="button" onClick={() => setShowInfo((value) => !value)} aria-label={showInfo ? "Hide information" : "Show information"} aria-pressed={showInfo}><Info size={19}/></button>
            <div className="viewer-menu-wrap">
              <button className="viewer-control" type="button" onClick={() => setShowMenu((value) => !value)} aria-label="More photo actions" aria-expanded={showMenu}><MoreHorizontal size={20}/></button>
              {showMenu && <div className="viewer-more-menu" role="menu">
                {!isTrash && <button type="button" role="menuitem" onClick={() => { setShowMenu(false); onTrash(image); }}><Trash2 size={16}/> Move to Trash</button>}
                {isTrash && <>
                  <button type="button" role="menuitem" onClick={() => { setShowMenu(false); onRestore(image); }}><RotateCcw size={16}/> Restore photo</button>
                  <button type="button" role="menuitem" onClick={() => { setShowMenu(false); onPermanentDelete(image); }}><Trash2 size={16}/> Delete permanently</button>
                </>}
                <a role="menuitem" href={apiUrl(`/api/media/${image.id}`)} download onClick={() => setShowMenu(false)}><ArrowDownToLine size={16}/> Download original</a>
              </div>}
            </div>
          </div>
        </div>
        <div className="photo-stage">
          <img src={apiUrl(`/api/media/${image.id}?inline=true`)} alt={image.description || image.filename} style={{ transform: `scale(${zoom})`, transition: "transform 140ms ease" }}/>
          <button className="viewer-nav viewer-prev" type="button" aria-label="Previous photo" onClick={onPrevious}><ChevronLeft size={23}/></button>
          <button className="viewer-nav viewer-next" type="button" aria-label="Next photo" onClick={onNext}><ChevronRight size={23}/></button>
        </div>
      </div>
      {showInfo && <aside className="photo-details" aria-label="Photo information">
        <div className="photo-details-head">
          <div><span className="detail-kicker">PHOTO INFORMATION</span><h2>{image.filename}</h2></div>
          <button className="icon-button" type="button" onClick={() => setShowInfo(false)} aria-label="Close information panel"><X size={18}/></button>
        </div>
        <dl className="photo-metadata">
          <div><dt><CalendarDays size={15}/> Uploaded</dt><dd>{new Date(image.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</dd></div>
          <div><dt><Ruler size={15}/> Dimensions</dt><dd>{image.width} × {image.height} px</dd></div>
          <div><dt><ArrowDownToLine size={15}/> File size</dt><dd>{formatFileSize(image.size)}</dd></div>
          <div><dt><FileImage size={15}/> Format</dt><dd>{image.mimeType.replace("image/", "").toUpperCase()}</dd></div>
        </dl>
        {ai && <section className="ai-detail-section">
          <div className="ai-detail-heading"><span>AI DETAILS</span><strong className={`ai-status-label ai-${ai.status}`}>{ai.status}</strong></div>
          {result?.reasoning && <p className="ai-detail-description">{result.reasoning}</p>}
          {result?.scene && <dl className="ai-scene-details">
            {typeof result.scene.setting === "string" && <div><dt>Scene</dt><dd>{result.scene.setting}</dd></div>}
            {typeof result.scene.background === "string" && <div><dt>Background</dt><dd>{result.scene.background}</dd></div>}
            {typeof result.scene.lighting === "string" && <div><dt>Lighting</dt><dd>{result.scene.lighting}</dd></div>}
            {typeof result.scene.atmosphere === "string" && <div><dt>Atmosphere</dt><dd>{result.scene.atmosphere}</dd></div>}
          </dl>}
          {objects.length > 0 && <div className="ai-detail-objects"><div className="detail-section-title">Detected objects</div><ul>{objects.map((object, index) => <li key={`${object.id ?? object.name ?? "object"}-${index}`}><span>{object.name || "Object"}</span>{typeof object.position === "string" && <span>{object.position}</span>}</li>)}</ul></div>}
          {ai.generatedTags.length > 0 && <div className="ai-detail-tags"><div className="detail-section-title">AI tags</div><div className="tag-list">{ai.generatedTags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div></div>}
          {ai.ocrText && <div className="ai-detail-objects"><div className="detail-section-title">Text in image</div><p className="ai-detail-description">{ai.ocrText}</p></div>}
        </section>}
        <section className="viewer-album-section">
          <h3>Album membership</h3>
          {image.albumNames?.length ? <div className="album-membership-list">{image.albumNames.map((name) => <span className="tag" key={name}>{name}</span>)}</div> : <p className="album-membership-empty">Not in an album</p>}
        </section>
        {!isTrash && albums.length > 0 && <section className="viewer-album-section">
          <h3>Add to an album</h3>
          <div className="viewer-album-action"><Select value={albumId || ""} onValueChange={setAlbumId}><SelectTrigger className="app-select-trigger viewer-album-select" aria-label="Add photo to album"><SelectValue placeholder="Add to album…"/></SelectTrigger><SelectContent>{albums.map((album) => <SelectItem key={album.id} value={album.id}>{album.name}</SelectItem>)}</SelectContent></Select><button className="button secondary compact" type="button" disabled={!albumId} onClick={() => onAddToAlbum(image, albumId)}>Add</button></div>
        </section>}
        <section className="photo-tags"><h3>Edit details</h3><ImageDetailsEditor image={image} onSave={onSave}/></section>
      </aside>}
    </section>
  </div>;
}
