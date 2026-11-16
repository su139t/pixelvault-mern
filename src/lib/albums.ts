import { Album } from "@/models/album";
import { Types } from "mongoose";

export async function removeImagesFromAlbums(ownerId: string, imageIds: Types.ObjectId[]) {
  if (!imageIds.length) return;
  const albums = await Album.find({ owner: ownerId, imageIds: { $in: imageIds } });
  const removed = new Set(imageIds.map(String));
  for (const album of albums) {
    album.imageIds = album.imageIds.filter((imageId: Types.ObjectId) => !removed.has(String(imageId)));
    if (album.coverImage && removed.has(String(album.coverImage))) album.coverImage = album.imageIds[0] ?? null;
    await album.save();
  }
}
