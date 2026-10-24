import type { ChangeEvent, FormEvent } from "react";
import { CheckSquare, Plus, Search, Trash2, X } from "lucide-react";

type LibraryToolbarProps = {
  imageCount: number;
  search: string;
  uploading: boolean;
  selectionMode: boolean;
  selectedCount: number;
  deleting: boolean;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onToggleSelection: () => void;
  onBulkDelete: () => void;
};

export default function LibraryToolbar({ imageCount, search, uploading, selectionMode, selectedCount, deleting, onSearchChange, onSearch, onUpload, onToggleSelection, onBulkDelete }: LibraryToolbarProps) {
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch();
  }

  return <>
    <section className="hero-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR PERSONAL ARCHIVE</div><h1>A home for your images.</h1><p className="muted">A thoughtful space for everything you want to keep.</p></div>
      <div className="library-actions">
        <button className="button secondary selection-toggle" type="button" onClick={onToggleSelection}>
          {selectionMode ? <><X size={15} /> Cancel selection</> : <><CheckSquare size={15} /> Select photos</>}
        </button>
        {selectionMode && <button className="button danger bulk-delete-button" type="button" disabled={selectedCount === 0 || deleting} onClick={onBulkDelete}>
          <Trash2 size={15} />{deleting ? "Deleting…" : `Delete selected (${selectedCount})`}
        </button>}
        <label className={`button primary upload-button ${uploading ? "disabled" : ""}`}>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/tiff" multiple disabled={uploading} onChange={onUpload} />
          <Plus className="upload-icon" aria-hidden="true" size={17} />{uploading ? "Uploading…" : "Add images"}
        </label>
      </div>
    </section>

    <section className="library-toolbar">
      <div className="library-heading">
        <div className="library-title-row"><h2>Your collection</h2><span className="count-badge">{imageCount}</span></div>
        <p className="muted small">{imageCount === 1 ? "One image saved" : `${imageCount} images saved`}</p>
      </div>
      <form className="search-form" onSubmit={submitSearch}>
        <Search className="search-icon" aria-hidden="true" size={16} />
        <input aria-label="Search images" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search your images" />
        <button type="submit">Search</button>
      </form>
    </section>
  </>;
}
