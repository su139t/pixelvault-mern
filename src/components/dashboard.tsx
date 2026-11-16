"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { Images } from "lucide-react";
import AuthScreen from "@/components/auth-screen";
import DashboardHeader from "@/components/dashboard-header";
import ImageCard from "@/components/image-card";
import LibraryEmptyState from "@/components/library-empty-state";
import LibraryToolbar from "@/components/library-toolbar";
import PhotoPreview from "@/components/photo-preview";
import type { ImageRecord } from "@/types/image";

type User = { displayName: string; username: string };

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);
  const [images, setImages] = useState<ImageRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [uploadTotal, setUploadTotal] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(() => new Set());
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [previewImage, setPreviewImage] = useState<ImageRecord | null>(null);

  const loadUser = useCallback(async () => {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    const result = await response.json();
    setUser(result.user);
    setCheckedAuth(true);
  }, []);

  const loadImages = useCallback(async (query = "") => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/images${query ? `?q=${encodeURIComponent(query)}` : ""}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load images.");
      setImages(result.images);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load images.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUser(); }, [loadUser]);
  useEffect(() => { if (user) void loadImages(); }, [user, loadImages]);
  useEffect(() => {
    if (!previewImage) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setPreviewImage(null); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [previewImage]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files?.length) return;
    if (files.length > 10) {
      setError("Upload up to 10 images at a time.");
      event.target.value = "";
      return;
    }
    const selectedFiles = Array.from(files);
    let completedUploads = 0;
    setUploading(true);
    setUploadProgress(0);
    setUploadedCount(0);
    setUploadTotal(selectedFiles.length);
    setError("");
    setMessage("Uploading images to Telegram…");
    try {
      for (const [index, file] of selectedFiles.entries()) {
        setUploadProgress(0);
        const form = new FormData();
        form.append("files", file);
        const result = await new Promise<{ status: number; body: { uploaded: ImageRecord[]; error?: string } }>((resolve, reject) => {
          const request = new XMLHttpRequest();
          request.open("POST", "/api/images");
          request.upload.addEventListener("progress", (progressEvent) => {
            if (progressEvent.lengthComputable) setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          });
          request.addEventListener("load", () => {
            try {
              resolve({ status: request.status, body: JSON.parse(request.responseText) as { uploaded: ImageRecord[]; error?: string } });
            } catch {
              reject(new Error("Upload failed. The server returned an invalid response."));
            }
          });
          request.addEventListener("error", () => reject(new Error("Upload failed. Check your connection and try again.")));
          request.addEventListener("abort", () => reject(new Error("Upload was cancelled.")));
          request.send(form);
        });
        if (result.status < 200 || result.status >= 300) throw new Error(result.body.error || `Could not upload ${file.name}.`);
        completedUploads = index + 1;
        setUploadProgress(100);
        setUploadedCount(completedUploads);
      }
      setMessage(`${completedUploads} image${completedUploads === 1 ? "" : "s"} uploaded.`);
      setSelectedImageIds(new Set());
      await loadImages(search);
    } catch (uploadError) {
      setMessage(completedUploads ? `${completedUploads} of ${selectedFiles.length} images uploaded before the error.` : "");
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  const saveImage = useCallback(async (image: ImageRecord, tagsText: string, description: string) => {
    setError("");
    try {
      const response = await fetch(`/api/images/${image.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: tagsText.split(",").map((tag) => tag.trim()).filter(Boolean), description }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save image details.");
      setImages((current) => current.map((item) => item.id === image.id ? { ...item, tags: result.image.tags, description: result.image.description } : item));
      setPreviewImage((current) => current?.id === image.id ? { ...current, tags: result.image.tags, description: result.image.description } : current);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Could not save image details.";
      setError(message);
      throw new Error(message);
    }
  }, []);

  function toggleImageSelection(image: ImageRecord) {
    setSelectedImageIds((current) => {
      const next = new Set(current);
      if (next.has(image.id)) next.delete(image.id);
      else next.add(image.id);
      return next;
    });
  }

  function toggleSelectionMode() {
    setSelectionMode((current) => !current);
    setSelectedImageIds(new Set());
  }

  async function deleteSelectedImages() {
    const ids = Array.from(selectedImageIds);
    if (!ids.length || deleting) return;
    const noun = ids.length === 1 ? "photo" : "photos";
    if (!window.confirm(`Delete ${ids.length} selected ${noun} from PixelVault and Telegram Saved Messages?`)) return;

    setDeleting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/images/bulk", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete selected photos.");
      const deletedIds = new Set<string>(result.deletedIds);
      setImages((current) => current.filter((image) => !deletedIds.has(image.id)));
      setSelectedImageIds(new Set());
      setSelectionMode(false);
      setMessage(`${result.deletedCount} ${result.deletedCount === 1 ? "photo" : "photos"} deleted.`);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete selected photos.");
    } finally {
      setDeleting(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setImages([]);
  }

  if (!checkedAuth) return <main className="center-page"><div className="loading-mark">PV</div><p className="loading-copy">Opening your library…</p></main>;
  if (!user) return <AuthScreen onSignedIn={loadUser} />;

  return <main className="app-shell">
    <DashboardHeader displayName={user.displayName} onLogout={logout} />
    <LibraryToolbar
      imageCount={images.length}
      search={search}
      uploading={uploading}
      selectionMode={selectionMode}
      selectedCount={selectedImageIds.size}
      deleting={deleting}
      onSearchChange={setSearch}
      onSearch={() => { setSelectedImageIds(new Set()); void loadImages(search); }}
      onUpload={upload}
      onToggleSelection={toggleSelectionMode}
      onBulkDelete={() => void deleteSelectedImages()}
    />

    {message && !uploading && <div className="notice" role="status">{message}</div>}
    {uploading && <div className="upload-progress" role="status" aria-live="polite">
      <div className="upload-progress-heading"><span>{uploadProgress === 100 ? "Saving image…" : `Uploading photo ${uploadedCount + 1} of ${uploadTotal}…`}</span><span>{uploadProgress}%</span></div>
      <div className="upload-progress-track" role="progressbar" aria-label="Image upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress}>
        <div className="upload-progress-fill" style={{ width: `${uploadProgress}%` }} />
      </div>
      <p>{uploadedCount} / {uploadTotal} photos uploaded</p>
    </div>}
    {error && <div className="error-box global-error" role="alert">{error}</div>}
    {loading && <div className="empty-state"><div className="spinner" /><p>Loading your images…</p></div>}
    {!loading && images.length === 0 && <LibraryEmptyState searching={Boolean(search)} />}
    {!loading && images.length > 0 && <div className="gallery-grid">
      {images.map((image) => <ImageCard
        key={image.id}
        image={image}
        onPreview={setPreviewImage}
        selectionMode={selectionMode}
        isSelected={selectedImageIds.has(image.id)}
        onToggleSelect={toggleImageSelection}
      />)}
    </div>}

    <footer className="footer-note"><Images size={14} strokeWidth={1.7} /> Your originals and thumbnails are stored in your Telegram Saved Messages.</footer>
    {previewImage && <PhotoPreview image={previewImage} onClose={() => setPreviewImage(null)} onSave={saveImage} />}
  </main>;
}
