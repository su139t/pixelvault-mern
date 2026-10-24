import { Images } from "lucide-react";

export default function LibraryEmptyState({ searching }: { searching: boolean }) {
  return <div className="empty-state">
    <div className="empty-art"><Images size={22} strokeWidth={1.7} /></div>
    <h3>{searching ? "Nothing found just yet" : "Your collection starts here"}</h3>
    <p>{searching ? "Try a different name, tag, or description." : "Add a few images and make this space your own."}</p>
    {!searching && <span className="empty-hint">JPG · PNG · WEBP · GIF · TIFF</span>}
  </div>;
}
