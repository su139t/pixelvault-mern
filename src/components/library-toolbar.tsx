import type { ChangeEvent, FormEvent } from "react";
import { Plus, Search } from "lucide-react";

type LibraryToolbarProps = {
  imageCount: number;
  search: string;
  uploading: boolean;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
};

export default function LibraryToolbar({ imageCount, search, uploading, onSearchChange, onSearch, onUpload }: LibraryToolbarProps) {
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch();
  }

  return <>
    <section className="hero-row">
      <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR PERSONAL ARCHIVE</div><h1>A home for your images.</h1><p className="muted">A thoughtful space for everything you want to keep.</p></div>
      <label className={`button primary upload-button ${uploading ? "disabled" : ""}`}>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/tiff" multiple disabled={uploading} onChange={onUpload} />
        <Plus className="upload-icon" aria-hidden="true" size={17} />{uploading ? "Uploading…" : "Add images"}
      </label>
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
