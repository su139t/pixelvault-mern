import { apiFetch, apiUrl } from "@/services/api.js";
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, Images, Layers3, Trash2 } from "lucide-react";
import { notify } from "@/lib/toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PixelVaultLogo from "@/components/brand/pixelvault-logo";
import AuthScreen from "@/components/auth-screen";
import DashboardHeader from "@/components/dashboard-header";
import ImageCard from "@/components/image-card";
import LibraryEmptyState from "@/components/library-empty-state";
import LibraryToolbar from "@/components/library-toolbar";
import PhotoPreview from "@/components/photo-preview";
export default function Dashboard() {
    const [user, setUser] = useState(null);
    const [checkedAuth, setCheckedAuth] = useState(false);
    const [images, setImages] = useState([]);
    const [albums, setAlbums] = useState([]);
    const [section, setSection] = useState("photos");
    const [activeAlbumId, setActiveAlbumId] = useState("");
    const [selectedAlbumId, setSelectedAlbumId] = useState("");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("newest");
    const [fileType, setFileType] = useState("");
    const [aiStatus, setAiStatus] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [totalImages, setTotalImages] = useState(0);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadedCount, setUploadedCount] = useState(0);
    const [uploadTotal, setUploadTotal] = useState(0);
    const [uploadCurrent, setUploadCurrent] = useState(0);
    const [deleting, setDeleting] = useState(false);
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedImageIds, setSelectedImageIds] = useState(() => new Set());
    const [error, setError] = useState("");
    const [previewImage, setPreviewImage] = useState(null);
    const [previewInfoOpen, setPreviewInfoOpen] = useState(false);
    const [theme, setTheme] = useState("light");
    const [themeLoaded, setThemeLoaded] = useState(false);
    const [albumDialog, setAlbumDialog] = useState(null);
    const [editingAlbum, setEditingAlbum] = useState(null);
    const [albumSaving, setAlbumSaving] = useState(false);
    const [confirmation, setConfirmation] = useState(null);
    const [newAlbumName, setNewAlbumName] = useState("");
    const [newAlbumDescription, setNewAlbumDescription] = useState("");
    const aiQueue = useRef(Promise.resolve());
    function requestConfirmation(next) {
        setConfirmation(next);
    }
    const loadUser = useCallback(async () => {
        const response = await apiFetch("/api/auth/me", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok)
            throw new Error(result.error || "Could not check your PixelVault session.");
        setUser(result.user);
        setCheckedAuth(true);
        return Boolean(result.user);
    }, []);
    const loadAlbums = useCallback(async () => {
        try {
            const response = await apiFetch("/api/albums", { cache: "no-store" });
            const result = await response.json();
            if (response.ok)
                setAlbums(result.albums);
        }
        catch {
            setError("Could not load albums.");
        }
    }, []);
    const loadImages = useCallback(async (query = "", selectedSection = "photos", albumId = "", pageNumber = 1, append = false, silent = false) => {
        if (!append && !silent)
            setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({
                view: selectedSection === "albums" ? "photos" : selectedSection,
                page: String(pageNumber), sort,
            });
            if (query)
                params.set("q", query);
            if (fileType)
                params.set("type", fileType);
            if (aiStatus)
                params.set("aiStatus", aiStatus);
            if (dateFrom)
                params.set("from", dateFrom);
            if (dateTo)
                params.set("to", dateTo);
            const path = selectedSection === "albums" && albumId ? `/api/albums/${albumId}${query ? `?q=${encodeURIComponent(query)}` : ""}` : `/api/images?${params}`;
            const response = await apiFetch(path, { cache: "no-store" });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not load images.");
            const loadedImages = selectedSection === "albums" && albumId ? result.album.images : result.images;
            const visibleImages = loadedImages;
            setImages((current) => append ? [...current, ...visibleImages] : visibleImages);
            setPage(pageNumber);
            setHasMore(Boolean(result.hasMore));
            setTotalImages(selectedSection === "albums" && albumId ? result.album.imageCount : result.total ?? visibleImages.length);
        }
        catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Could not load images.");
        }
        finally {
            if (!append && !silent)
                setLoading(false);
        }
    }, [aiStatus, dateFrom, dateTo, fileType, sort]);
    const imageGroups = images.reduce((groups, image) => {
        const label = new Date(image.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" });
        const last = groups[groups.length - 1];
        if (last?.label === label)
            last.images.push(image);
        else
            groups.push({ label, images: [image] });
        return groups;
    }, []);
    const selectedImages = images.filter((image) => selectedImageIds.has(image.id));
    const allSelectedFavorite = selectedImages.length > 0 && selectedImages.every((image) => image.isFavorite);
    useEffect(() => { void loadUser(); }, [loadUser]);
    useEffect(() => {
        const savedTheme = window.localStorage.getItem("pixelvault-theme");
        if (savedTheme === "dark" || savedTheme === "light") {
            setTheme(savedTheme);
        }
        setThemeLoaded(true);
    }, []);
    useEffect(() => {
        if (!themeLoaded)
            return;
        document.documentElement.dataset.theme = theme;
        window.localStorage.setItem("pixelvault-theme", theme);
    }, [theme, themeLoaded]);
    useEffect(() => { if (user) {
        void loadImages(search, section, activeAlbumId);
        void loadAlbums();
    } }, [user, section, activeAlbumId, sort, fileType, aiStatus, dateFrom, dateTo, loadImages, loadAlbums]);
    useEffect(() => {
        if (!user || !images.some((image) => image.ai?.status === "pending" || image.ai?.status === "processing"))
            return;
        const timer = window.setTimeout(async () => {
            try {
                const path = section === "albums" && activeAlbumId
                    ? `/api/albums/${activeAlbumId}`
                    : `/api/images?view=${section === "photos" || section === "albums" ? "photos" : section}${search ? `&q=${encodeURIComponent(search)}` : ""}`;
                const response = await apiFetch(path, { cache: "no-store" });
                if (response.ok) {
                    const result = await response.json();
                    setImages(section === "albums" && activeAlbumId ? result.album.images : result.images);
                }
            }
            catch {
                // Keep the pending status visible; the next poll will retry.
            }
        }, 2500);
        return () => window.clearTimeout(timer);
    }, [activeAlbumId, images, search, section, user]);
    useEffect(() => {
        if (!previewImage)
            return;
        const previousOverflow = document.body.style.overflow;
        const closeOnEscape = (event) => { if (event.key === "Escape")
            setPreviewImage(null); };
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", closeOnEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", closeOnEscape);
        };
    }, [previewImage]);
    function uploadOneFile(file, onProgress) {
        const form = new FormData();
        form.append("files", file, file.name);
        return new Promise((resolve, reject) => {
            const request = new XMLHttpRequest();
            request.open("POST", apiUrl("/api/images"));
            request.withCredentials = true;
            request.upload.addEventListener("progress", (progressEvent) => {
                if (progressEvent.lengthComputable)
                    onProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
            });
            request.addEventListener("load", () => {
                try {
                    resolve({ status: request.status, body: JSON.parse(request.responseText) });
                }
                catch {
                    reject(new Error("Upload failed. The server returned an invalid response."));
                }
            });
            request.addEventListener("error", () => reject(new Error("Upload failed. Check your connection and try again.")));
            request.addEventListener("abort", () => reject(new Error("Upload was cancelled.")));
            request.send(form);
        });
    }
    function enqueueAiAnalysis(imageId) {
        if (!imageId)
            return;
        aiQueue.current = aiQueue.current.catch(() => undefined).then(async () => {
            const response = await apiFetch(`/api/images/${encodeURIComponent(imageId)}/analyze`, { method: "POST" });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not start AI processing for this photo.");
            if (result.status === "failed")
                throw new Error("AI processing failed for this photo.");
        }).catch((analysisError) => {
            const message = analysisError instanceof Error ? analysisError.message : "AI processing failed.";
            notify.warning(`Photo uploaded, but ${message}`);
        });
    }
    async function upload(event) {
        const files = event.target.files;
        if (!files?.length)
            return;
        if (files.length > 10) {
            setError("Upload up to 10 images at a time.");
            notify.warning("Upload up to 10 images at a time.");
            event.target.value = "";
            return;
        }
        const selectedFiles = Array.from(files);
        setUploading(true);
        setUploadProgress(0);
        setUploadedCount(0);
        setUploadTotal(selectedFiles.length);
        setUploadCurrent(1);
        setError("");
        let completed = 0;
        const failures = [];
        try {
            for (let index = 0; index < selectedFiles.length; index += 1) {
                const file = selectedFiles[index];
                setUploadCurrent(index + 1);
                setUploadProgress(0);
                try {
                    const result = await uploadOneFile(file, setUploadProgress);
                    if (result.status < 200 || result.status >= 300)
                        throw new Error(result.body.error || "Could not upload this photo.");
                    const image = result.body.uploaded?.[0];
                    completed += result.body.uploaded?.length || 1;
                    setUploadedCount(completed);
                    setUploadProgress(100);
                    setSelectedImageIds(new Set());
                    if (image?.id)
                        enqueueAiAnalysis(image.id);
                    await loadImages(search, section, activeAlbumId, 1, false, true);
                }
                catch (uploadError) {
                    const message = uploadError instanceof Error ? uploadError.message : "Upload failed.";
                    failures.push(`${file.name}: ${message}`);
                }
            }
            if (completed > 0)
                notify.success(`${completed} of ${selectedFiles.length} photo${selectedFiles.length === 1 ? "" : "s"} uploaded. AI descriptions are processing in the background.`);
            if (failures.length > 0) {
                const errorMessage = failures.length === 1 ? failures[0] : `${failures.length} photos failed to upload. ${failures[0]}`;
                setError(errorMessage);
                notify.error(errorMessage);
            }
        }
        finally {
            setUploading(false);
            event.target.value = "";
        }
    }
    const saveImage = useCallback(async (image, tagsText, description) => {
        setError("");
        try {
            const response = await apiFetch(`/api/images/${image.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tags: tagsText.split(",").map((tag) => tag.trim()).filter(Boolean), description }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not save image details.");
            setImages((current) => current.map((item) => item.id === image.id ? { ...item, tags: result.image.tags, description: result.image.description } : item));
            setPreviewImage((current) => current?.id === image.id ? { ...current, tags: result.image.tags, description: result.image.description } : current);
        }
        catch (saveError) {
            const message = saveError instanceof Error ? saveError.message : "Could not save image details.";
            setError(message);
            throw new Error(message);
        }
    }, []);
    async function saveOrganization(image, changes) {
        try {
            const response = await apiFetch(`/api/images/${image.id}`, {
                method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changes),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not update photo.");
            const updatedImage = { ...image, ...result.image };
            const shouldHide = section === "favorites" && !updatedImage.isFavorite;
            setImages((current) => shouldHide ? current.filter((item) => item.id !== image.id) : current.map((item) => item.id === image.id ? updatedImage : item));
            setPreviewImage((current) => current?.id === image.id ? shouldHide ? null : updatedImage : current);
        }
        catch (saveError) {
            const message = saveError instanceof Error ? saveError.message : "Could not update photo.";
            setError(message);
            notify.error(message);
        }
    }
    async function restoreImage(image) {
        const response = await apiFetch(`/api/images/${image.id}`, { method: "POST" });
        const result = await response.json();
        if (!response.ok) {
            setError(result.error || "Could not restore photo.");
            return;
        }
        setImages((current) => current.filter((item) => item.id !== image.id));
        setPreviewImage(null);
        notify.success("Photo restored to your library.");
    }
    async function permanentlyDeleteImage(image) {
        requestConfirmation({
            title: "Delete this photo permanently?",
            description: `${image.filename} and its Telegram copy will be deleted. This cannot be undone.`,
            confirmLabel: "Delete permanently",
            onConfirm: () => { void performPermanentlyDeleteImage(image); },
        });
    }
    async function performPermanentlyDeleteImage(image) {
        const response = await apiFetch(`/api/images/${image.id}?permanent=true`, { method: "DELETE" });
        const result = await response.json();
        if (!response.ok) {
            const message = result.error || "Could not permanently delete photo.";
            setError(message);
            notify.error(message);
            return;
        }
        setImages((current) => current.filter((item) => item.id !== image.id));
        setPreviewImage(null);
        await loadAlbums();
        notify.success("Photo permanently deleted.");
    }
    async function trashImage(image) {
        requestConfirmation({
            title: "Move this photo to Trash?",
            description: "You can restore it from Trash for a limited time.",
            confirmLabel: "Move to Trash",
            onConfirm: () => { void performTrashImage(image); },
        });
    }
    async function performTrashImage(image) {
        const response = await apiFetch(`/api/images/${image.id}`, { method: "DELETE" });
        const result = await response.json();
        if (!response.ok) {
            const message = result.error || "Could not move photo to Trash.";
            setError(message);
            notify.error(message);
            return;
        }
        setImages((current) => current.filter((item) => item.id !== image.id));
        setPreviewImage(null);
        notify.success("Photo moved to Trash. You can restore it later.");
    }
    async function restoreSelectedImages() {
        const ids = Array.from(selectedImageIds);
        if (!ids.length)
            return;
        const response = await apiFetch("/api/images/bulk", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, action: "restore" }),
        });
        const result = await response.json();
        if (!response.ok) {
            const message = result.error || "Could not restore selected photos.";
            setError(message);
            notify.error(message);
            return;
        }
        setImages((current) => current.filter((image) => !selectedImageIds.has(image.id)));
        setSelectedImageIds(new Set());
        notify.success(`${result.updatedCount} photos restored.`);
    }
    async function createAlbum() {
        if (albumSaving)
            return;
        const name = newAlbumName.trim();
        if (!name) {
            notify.warning("Enter an album name.");
            return;
        }
        setAlbumSaving(true);
        try {
            const response = await apiFetch("/api/albums", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description: newAlbumDescription.trim() }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not create album.");
            setAlbums((current) => [result.album, ...current]);
            setActiveAlbumId(result.album.id);
            setSection("albums");
            setAlbumDialog(null);
            setNewAlbumName("");
            setNewAlbumDescription("");
            notify.success("Album created.");
        }
        catch (error) {
            const message = error instanceof Error ? error.message : "Could not create album.";
            setError(message);
            notify.error(message);
        }
        finally {
            setAlbumSaving(false);
        }
    }
    async function deleteAlbum(album) {
        requestConfirmation({
            title: `Delete “${album.name}”?`,
            description: "The album will be removed. Its photos will stay in your library.",
            confirmLabel: "Delete album",
            onConfirm: () => { void performDeleteAlbum(album); },
        });
    }
    async function performDeleteAlbum(album) {
        const response = await apiFetch(`/api/albums/${album.id}`, { method: "DELETE" });
        const result = await response.json();
        if (!response.ok) {
            setError(result.error || "Could not delete album.");
            return;
        }
        setAlbums((current) => current.filter((item) => item.id !== album.id));
        if (activeAlbumId === album.id)
            setActiveAlbumId("");
        notify.success("Album deleted. Photos remain in your library.");
    }
    async function editAlbum(album) {
        setEditingAlbum(album);
        setNewAlbumName(album.name);
        setNewAlbumDescription(album.description);
        setAlbumDialog("edit");
    }
    async function saveAlbum() {
        if (!editingAlbum || albumSaving)
            return;
        const name = newAlbumName.trim();
        if (!name) {
            notify.warning("Enter an album name.");
            return;
        }
        setAlbumSaving(true);
        try {
            const response = await apiFetch(`/api/albums/${editingAlbum.id}`, {
                method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description: newAlbumDescription.trim() }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not update album.");
            setAlbums((current) => current.map((item) => item.id === editingAlbum.id ? { ...item, ...result.album } : item));
            setAlbumDialog(null);
            setEditingAlbum(null);
            notify.success("Album details updated.");
        }
        catch (error) {
            const message = error instanceof Error ? error.message : "Could not update album.";
            setError(message);
            notify.error(message);
        }
        finally {
            setAlbumSaving(false);
        }
    }
    async function setAlbumCover(album, imageId) {
        const response = await apiFetch(`/api/albums/${album.id}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ coverImageId: imageId || null }),
        });
        const result = await response.json();
        if (!response.ok) {
            setError(result.error || "Could not update album cover.");
            return;
        }
        setAlbums((current) => current.map((item) => item.id === album.id ? { ...item, ...result.album } : item));
    }
    async function applyBulkOrganization(field, value) {
        const ids = Array.from(selectedImageIds);
        if (!ids.length)
            return;
        const response = await apiFetch("/api/images/bulk", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, field, value }),
        });
        const result = await response.json();
        if (!response.ok) {
            setError(result.error || "Could not update selected photos.");
            return;
        }
        setSelectedImageIds(new Set());
        notify.success(`${result.updatedCount} photos updated.`);
        await loadImages(search, section, activeAlbumId);
    }
    async function addSelectedToAlbum() {
        if (!selectedAlbumId || selectedImageIds.size === 0)
            return;
        const response = await apiFetch(`/api/albums/${selectedAlbumId}/images`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imageIds: Array.from(selectedImageIds) }),
        });
        const result = await response.json();
        if (!response.ok) {
            setError(result.error || "Could not add photos to the album.");
            return;
        }
        setSelectedImageIds(new Set());
        await loadAlbums();
        notify.success("Selected photos added to album.");
    }
    async function addImageToAlbum(image, albumId) {
        const response = await apiFetch(`/api/albums/${albumId}/images`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imageIds: [image.id] }),
        });
        const result = await response.json();
        if (!response.ok) {
            setError(result.error || "Could not add photo to album.");
            return;
        }
        await loadAlbums();
        notify.success("Photo added to album.");
    }
    async function removeFromActiveAlbum(ids) {
        if (!activeAlbumId || !ids.length)
            return;
        const response = await apiFetch(`/api/albums/${activeAlbumId}/images`, {
            method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imageIds: ids }),
        });
        const result = await response.json();
        if (!response.ok) {
            const message = result.error || "Could not remove photos from album.";
            setError(message);
            notify.error(message);
            return;
        }
        setImages((current) => current.filter((image) => !ids.includes(image.id)));
        setSelectedImageIds(new Set());
        await loadAlbums();
    }
    async function clearTrash(expiredOnly) {
        requestConfirmation({
            title: expiredOnly ? "Delete expired photos?" : "Empty Trash?",
            description: expiredOnly
                ? "Photos that passed the retention period will be permanently deleted along with their Telegram copies."
                : "Every photo in Trash and its Telegram copy will be permanently deleted. This cannot be undone.",
            confirmLabel: expiredOnly ? "Delete expired" : "Empty Trash",
            onConfirm: () => { void performClearTrash(expiredOnly); },
        });
    }
    async function performClearTrash(expiredOnly) {
        const response = await apiFetch(`/api/images/trash${expiredOnly ? "?expired=true" : ""}`, { method: "DELETE" });
        const result = await response.json();
        if (!response.ok) {
            const message = result.error || "Could not empty Trash.";
            setError(message);
            notify.error(message);
            return;
        }
        setSelectedImageIds(new Set());
        await Promise.all([loadImages(search, section, activeAlbumId), loadAlbums()]);
        notify.success(`${result.deletedCount} ${result.deletedCount === 1 ? "photo" : "photos"} permanently deleted.`);
    }
    function toggleImageSelection(image) {
        setSelectedImageIds((current) => {
            const next = new Set(current);
            if (next.has(image.id))
                next.delete(image.id);
            else
                next.add(image.id);
            return next;
        });
    }
    function toggleSelectionMode() {
        setSelectionMode((current) => !current);
        setSelectedImageIds(new Set());
    }
    function toggleSelectLoaded() {
        setSelectedImageIds(selectedImageIds.size === images.length
            ? new Set()
            : new Set(images.map((image) => image.id)));
    }
    async function deleteSelectedImages() {
        const ids = Array.from(selectedImageIds);
        if (!ids.length || deleting)
            return;
        const noun = ids.length === 1 ? "photo" : "photos";
        const permanent = section === "trash";
        requestConfirmation({
            title: permanent ? `Delete ${ids.length} ${noun} permanently?` : `Move ${ids.length} ${noun} to Trash?`,
            description: permanent
                ? "These photos and their Telegram copies will be deleted. This cannot be undone."
                : "You can restore these photos from Trash for a limited time.",
            confirmLabel: permanent ? "Delete permanently" : "Move to Trash",
            onConfirm: () => { void performDeleteSelectedImages(ids, permanent); },
        });
    }
    async function performDeleteSelectedImages(ids, permanent) {
        if (!ids.length || deleting)
            return;
        setDeleting(true);
        setError("");
        try {
            const response = await apiFetch(`/api/images/bulk${permanent ? "?permanent=true" : ""}`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not delete selected photos.");
            const deletedIds = new Set(result.deletedIds);
            setImages((current) => current.filter((image) => !deletedIds.has(image.id)));
            setSelectedImageIds(new Set());
            setSelectionMode(false);
            notify.success(`${result.deletedCount} ${result.deletedCount === 1 ? "photo" : "photos"} ${permanent ? "permanently deleted" : "moved to Trash"}.`);
        }
        catch (deleteError) {
            const message = deleteError instanceof Error ? deleteError.message : "Could not delete selected photos.";
            setError(message);
            notify.error(message);
        }
        finally {
            setDeleting(false);
        }
    }
    async function logout() {
        await apiFetch("/api/auth/logout", { method: "POST" });
        setUser(null);
        setImages([]);
    }
    if (!checkedAuth)
        return <main className="center-page"><PixelVaultLogo variant="icon" size="md" className="loading-logo-mark"/><p className="loading-copy">Opening your library…</p></main>;
    if (!user)
        return <AuthScreen onSignedIn={loadUser}/>;
    const currentAlbum = albums.find((album) => album.id === activeAlbumId);
    const sectionTitle = section === "favorites" ? "Favourites" : section === "trash" ? "Trash" : section === "albums" ? (currentAlbum?.name ?? "Albums") : "Photos";
    const sectionSubtitle = section === "albums" && currentAlbum ? `${currentAlbum.imageCount} ${currentAlbum.imageCount === 1 ? "photo" : "photos"}` : section === "trash" ? "Recently deleted photos" : section === "favorites" ? "The photos you love most" : "All your moments, in one place";
    return <main className="app-shell">
    <DashboardHeader displayName={user.displayName} search={search} onSearchChange={setSearch} onSearch={() => { setSelectedImageIds(new Set()); void loadImages(search, section, activeAlbumId); }} theme={theme} onToggleTheme={() => setTheme((current) => current === "light" ? "dark" : "light")} onLogout={logout}/>
    <nav className="library-nav" aria-label="Photo library">
      <PixelVaultLogo variant="full" size="md" className="library-nav-brand"/>
      <div className="library-nav-links">{[
            ["photos", "Photos", Images], ["albums", "Albums", Layers3], ["favorites", "Favourites", Heart], ["trash", "Trash", Trash2],
        ].map(([key, label, Icon]) => <button type="button" key={key} className={`library-nav-item ${section === key ? "active" : ""}`} onClick={() => { setSection(key); setActiveAlbumId(""); setSelectedImageIds(new Set()); }}><Icon size={18}/>{label}{key === "albums" && <span className="nav-count">{albums.length}</span>}</button>)}</div>
    </nav>
    <div className="library-content">
    <LibraryToolbar imageCount={totalImages} title={sectionTitle} subtitle={sectionSubtitle} uploading={uploading} selectionMode={selectionMode} onUpload={upload} onToggleSelection={toggleSelectionMode} allLoadedSelected={selectedImageIds.size === images.length && images.length > 0} onSelectLoaded={toggleSelectLoaded}/>

    {section !== "albums" && <div className="photo-filters" aria-label="Photo filters">
      <label>Sort<Select value={sort} onValueChange={setSort}><SelectTrigger className="app-select-trigger filter-select" aria-label="Sort photos"><SelectValue/></SelectTrigger><SelectContent>{[["newest", "Newest first"], ["oldest", "Oldest first"], ["filename", "Filename"], ["largest", "Largest file"]].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label>
      <label>Type<Select value={fileType || "all"} onValueChange={(value) => setFileType(value === "all" ? "" : value)}><SelectTrigger className="app-select-trigger filter-select" aria-label="Filter by file type"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem>{[["image/jpeg", "JPEG"], ["image/png", "PNG"], ["image/webp", "WebP"], ["image/gif", "GIF"], ["image/tiff", "TIFF"]].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label>
      <label>AI status<Select value={aiStatus || "all"} onValueChange={(value) => setAiStatus(value === "all" ? "" : value)}><SelectTrigger className="app-select-trigger filter-select" aria-label="Filter by AI status"><SelectValue/></SelectTrigger><SelectContent>{[["all", "All AI statuses"], ["pending", "Pending"], ["processing", "Processing"], ["completed", "Completed"], ["failed", "Failed"]].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label>
      <label>From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)}/></label>
      <label>To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)}/></label>
    </div>}

    {section === "albums" && <section className="albums-heading">
      {activeAlbumId ? <>
        <button className="button secondary compact" type="button" onClick={() => setActiveAlbumId("")}>All albums</button>
        <h2>{albums.find((album) => album.id === activeAlbumId)?.name ?? "Album"}</h2>
        {albums.find((album) => album.id === activeAlbumId) && <button className="button secondary compact" type="button" onClick={() => void editAlbum(albums.find((album) => album.id === activeAlbumId))}>Edit details</button>}
        {albums.find((album) => album.id === activeAlbumId) && images.length > 0 && <Select value={albums.find((album) => album.id === activeAlbumId)?.coverImageId || "none"} onValueChange={(value) => void setAlbumCover(albums.find((album) => album.id === activeAlbumId), value === "none" ? "" : value)}><SelectTrigger className="app-select-trigger album-cover-select" aria-label="Album cover photo"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">Choose cover photo</SelectItem>{images.map((image) => <SelectItem key={image.id} value={image.id}>{image.filename}</SelectItem>)}</SelectContent></Select>}
        {albums.find((album) => album.id === activeAlbumId) && <button className="button danger compact" type="button" onClick={() => void deleteAlbum(albums.find((album) => album.id === activeAlbumId))}>Delete album</button>}
      </> : <><h2>Your albums</h2><button className="button primary compact" type="button" onClick={() => { setNewAlbumName(""); setNewAlbumDescription(""); setAlbumDialog("create"); }}><Layers3 size={14}/> Create album</button></>}
    </section>}

    {section === "trash" && <section className="albums-heading trash-heading"><div><h2>Trash</h2><p>Photos stay here until you empty Trash. Retention defaults to 30 days; set TRASH_RETENTION_DAYS to change the cleanup threshold.</p></div><div className="trash-actions"><button className="button secondary compact" type="button" onClick={() => void clearTrash(true)}>Delete expired</button><button className="button danger compact" type="button" onClick={() => void clearTrash(false)}>Empty Trash</button></div></section>}

    {section === "albums" && !activeAlbumId && albums.length > 0 && <div className="album-grid">
      {albums.map((album) => <button className="album-card" key={album.id} type="button" onClick={() => setActiveAlbumId(album.id)}>
        {album.coverImageId ? <img src={apiUrl(`/api/media/${album.coverImageId}?size=thumbnail`)} alt="" loading="lazy"/> : <span className="album-cover-empty"><Layers3 size={24}/></span>}
        <span className="album-card-info"><strong>{album.name}</strong><small>{album.imageCount} {album.imageCount === 1 ? "photo" : "photos"}</small></span>
      </button>)}
    </div>}

    {selectionMode && selectedImageIds.size > 0 && <div className="bulk-toolbar" role="toolbar" aria-label="Bulk photo actions">
      <span>{selectedImageIds.size} selected</span>
      {section === "trash" ? <>
        <button type="button" onClick={() => void restoreSelectedImages()}>Restore</button>
        <button type="button" className="bulk-danger" onClick={() => void deleteSelectedImages()}><Trash2 size={14}/> Delete permanently</button>
      </> : <>
        <button type="button" onClick={() => void applyBulkOrganization("isFavorite", !allSelectedFavorite)}><Heart size={14}/> {allSelectedFavorite ? "Unfavourite" : "Favourite"}</button>
        <button type="button" className="bulk-danger" onClick={() => void deleteSelectedImages()}><Trash2 size={14}/> Move to Trash</button>
        {section === "albums" && activeAlbumId && <button type="button" onClick={() => void removeFromActiveAlbum(Array.from(selectedImageIds))}>Remove from album</button>}
        {albums.length > 0 && <><Select value={selectedAlbumId} onValueChange={setSelectedAlbumId}><SelectTrigger className="app-select-trigger bulk-album-select" aria-label="Choose album"><SelectValue placeholder="Choose album…"/></SelectTrigger><SelectContent>{albums.map((album) => <SelectItem key={album.id} value={album.id}>{album.name}</SelectItem>)}</SelectContent></Select><button type="button" disabled={!selectedAlbumId} onClick={() => void addSelectedToAlbum()}>Add to album</button></>}
      </>}
    </div>}

    {uploading && <div className="upload-progress" role="status" aria-live="polite">
      <div className="upload-progress-heading"><span>{uploadProgress === 100 ? `Saving image ${uploadCurrent} of ${uploadTotal}…` : `Uploading image ${uploadCurrent} of ${uploadTotal}…`}</span><span>{uploadProgress}%</span></div>
      <div className="upload-progress-track" role="progressbar" aria-label="Image upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress}>
        <div className="upload-progress-fill" style={{ width: `${uploadProgress}%` }}/>
      </div>
      <p>{uploadedCount} / {uploadTotal} photos uploaded</p>
    </div>}
    {error && <div className="error-box global-error" role="alert">{error}</div>}
    {loading && <div className="gallery-grid gallery-skeleton" aria-label="Loading photos" aria-busy="true">{Array.from({ length: 8 }, (_, index) => <div className="image-card" key={index}><Skeleton className="skeleton-photo"/><Skeleton className="skeleton-line"/><Skeleton className="skeleton-line short"/></div>)}</div>}
    {!loading && images.length === 0 && !(section === "albums" && !activeAlbumId) && <LibraryEmptyState searching={Boolean(search)} section={section}/>}
    {!loading && section === "albums" && !activeAlbumId && albums.length === 0 && <div className="empty-state"><div className="empty-art"><Layers3 size={21}/></div><h3>No albums yet</h3><p>Create an album to group photos for trips, events, and projects.</p><button className="button primary compact" type="button" onClick={() => { setNewAlbumName(""); setNewAlbumDescription(""); setAlbumDialog("create"); }}>Create album</button></div>}
    {!loading && images.length > 0 && imageGroups.map((group) => <section className="photo-date-group" key={group.label}><h3>{group.label}</h3><div className="gallery-grid">
      {group.images.map((image) => <ImageCard key={image.id} image={image} onPreview={(item, showInfo = false) => { setPreviewImage(item); setPreviewInfoOpen(showInfo); }} selectionMode={selectionMode} isSelected={selectedImageIds.has(image.id)} onToggleSelect={toggleImageSelection} onToggleFavorite={(item) => void saveOrganization(item, { isFavorite: !item.isFavorite })} isTrash={section === "trash"} onRestore={(item) => void restoreImage(item)} onPermanentDelete={(item) => void permanentlyDeleteImage(item)}/>)}
    </div></section>)}
    {!loading && hasMore && <button className="button secondary load-more" type="button" onClick={() => void loadImages(search, section, activeAlbumId, page + 1, true)}>Load more photos</button>}

    <footer className="footer-note"><Images size={14} strokeWidth={1.7}/> Your private photo library</footer>
    </div>
    <Dialog open={albumDialog !== null} onOpenChange={(open) => { if (!open && !albumSaving)
        setAlbumDialog(null); }}>
      <DialogContent className="album-dialog-content">
        <form className="album-dialog-form" onSubmit={(event) => { event.preventDefault(); void (albumDialog === "edit" ? saveAlbum() : createAlbum()); }}>
          <DialogHeader className="album-dialog-header">
            <DialogTitle>{albumDialog === "edit" ? "Edit album" : "Create album"}</DialogTitle>
            <DialogDescription>{albumDialog === "edit" ? "Update the name or description for this collection." : "Give this collection a name. You can add photos now or later."}</DialogDescription>
          </DialogHeader>
          <label className="album-form-label">Album name<input autoFocus maxLength={100} value={newAlbumName} onChange={(event) => setNewAlbumName(event.target.value)} placeholder="Weekend away" required/></label>
          <label className="album-form-label">Description <span className="optional-label">Optional</span><textarea maxLength={500} rows={3} value={newAlbumDescription} onChange={(event) => setNewAlbumDescription(event.target.value)} placeholder="Add a note about this album"/></label>
          <DialogFooter className="album-dialog-actions">
            <button className="button secondary compact" type="button" onClick={() => setAlbumDialog(null)} disabled={albumSaving}>Cancel</button>
            <button className="button primary compact" type="submit" disabled={!newAlbumName.trim() || albumSaving}>{albumSaving && <Spinner />} {albumDialog === "edit" ? "Save changes" : "Create album"}</button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <AlertDialog open={confirmation !== null} onOpenChange={(open) => { if (!open)
        setConfirmation(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirmation?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="button secondary compact">Cancel</AlertDialogCancel>
          <AlertDialogAction className="button danger compact" onClick={() => { const action = confirmation?.onConfirm; setConfirmation(null); action?.(); }}>{confirmation?.confirmLabel ?? "Confirm"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {previewImage && <PhotoPreview image={previewImage} initialInfoOpen={previewInfoOpen} onClose={() => setPreviewImage(null)} onSave={saveImage} onPrevious={() => { const index = images.findIndex((item) => item.id === previewImage.id); if (index > 0)
            setPreviewImage(images[index - 1]); }} onNext={() => { const index = images.findIndex((item) => item.id === previewImage.id); if (index >= 0 && index < images.length - 1)
            setPreviewImage(images[index + 1]); }} onFavorite={(image) => void saveOrganization(image, { isFavorite: !image.isFavorite })} onTrash={(image) => void trashImage(image)} isTrash={section === "trash"} onRestore={(image) => void restoreImage(image)} onPermanentDelete={(image) => void permanentlyDeleteImage(image)} albums={albums} onAddToAlbum={(image, albumId) => void addImageToAlbum(image, albumId)}/>}
  </main>;
}
