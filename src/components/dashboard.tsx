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
    setUploading(true);
    setError("");
    setMessage("Uploading images to Telegram…");
    try {
      const form = new FormData();
      Array.from(files).forEach((file) => form.append("files", file));
      const response = await fetch("/api/images", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      setMessage(`${result.uploaded.length} image${result.uploaded.length === 1 ? "" : "s"} uploaded.`);
      await loadImages(search);
    } catch (uploadError) {
      setMessage("");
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

  async function removeImage(image: ImageRecord) {
    if (!window.confirm(`Delete “${image.filename}” from PixelVault and Telegram Saved Messages?`)) return;
    setError("");
    try {
      const response = await fetch(`/api/images/${image.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete image.");
      setImages((current) => current.filter((item) => item.id !== image.id));
      setMessage("Image deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete image.");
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
      onSearchChange={setSearch}
      onSearch={() => void loadImages(search)}
      onUpload={upload}
    />

    {message && <div className="notice" role="status">{message}</div>}
    {error && <div className="error-box global-error" role="alert">{error}</div>}
    {loading && <div className="empty-state"><div className="spinner" /><p>Loading your images…</p></div>}
    {!loading && images.length === 0 && <LibraryEmptyState searching={Boolean(search)} />}
    {!loading && images.length > 0 && <div className="gallery-grid">
      {images.map((image) => <ImageCard key={image.id} image={image} onPreview={setPreviewImage} onSave={saveImage} onDelete={removeImage} />)}
    </div>}

    <footer className="footer-note"><Images size={14} strokeWidth={1.7} /> Your originals and thumbnails are stored in your Telegram Saved Messages.</footer>
    {previewImage && <PhotoPreview image={previewImage} onClose={() => setPreviewImage(null)} onSave={saveImage} />}
  </main>;
}
