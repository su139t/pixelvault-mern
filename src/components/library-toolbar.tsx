import type { ChangeEvent } from "react";
import { CheckSquare, Plus, X } from "lucide-react";

type LibraryToolbarProps = {
  imageCount: number;
  title: string;
  subtitle: string;
  uploading: boolean;
  selectionMode: boolean;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onToggleSelection: () => void;
  allLoadedSelected: boolean;
  onSelectLoaded: () => void;
};

export default function LibraryToolbar({ imageCount, title, subtitle, uploading, selectionMode, onUpload, onToggleSelection, allLoadedSelected, onSelectLoaded }: LibraryToolbarProps) {
  return <>
    <section className="hero-row">
      <div className="page-title"><h1>{title}</h1><p className="muted">{subtitle}</p></div>
      <div className="library-actions">
        <button className="button secondary selection-toggle" type="button" onClick={onToggleSelection}>
          {selectionMode ? <><X size={15} /> Cancel selection</> : <><CheckSquare size={15} /> Select photos</>}
        </button>
        {selectionMode && <button className="button secondary compact" type="button" onClick={onSelectLoaded}>{allLoadedSelected ? "Deselect loaded" : "Select loaded"}</button>}
        <label className={`button primary upload-button ${uploading ? "disabled" : ""}`}>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/tiff" multiple disabled={uploading} onChange={onUpload} />
          <Plus className="upload-icon" aria-hidden="true" size={17} />{uploading ? "Uploading…" : "Add images"}
        </label>
      </div>
    </section>

    <span className="visually-hidden" aria-live="polite">{imageCount} photos</span>
  </>;
}
