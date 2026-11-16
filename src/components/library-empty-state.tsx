import { Images } from "lucide-react";

export default function LibraryEmptyState({ searching, section = "photos" }: { searching: boolean; section?: string }) {
  const emptyCopy = section === "favorites"
    ? { title: "No favourites yet", description: "Tap the heart on a photo to keep it close." }
    : section === "trash"
      ? { title: "Trash is empty", description: "Deleted photos will appear here, where you can restore them or remove them permanently." }
      : section === "albums"
        ? { title: "No photos in this album", description: "Add photos from your library or choose another album." }
        : { title: "Your collection starts here", description: "Add a few images and make this space your own." };
  return <div className="empty-state">
    <div className="empty-art"><Images size={22} strokeWidth={1.7} /></div>
    <h3>{searching ? "Nothing found just yet" : emptyCopy.title}</h3>
    <p>{searching ? "Try a different name, tag, or description." : emptyCopy.description}</p>
    {!searching && <span className="empty-hint">JPG · PNG · WEBP · GIF · TIFF</span>}
  </div>;
}
