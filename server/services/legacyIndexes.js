import Image from '../models/Image.js';
import AIMetadata from '../models/AIMetadata.js';

let imageIndexMigration;
let aiIndexMigration;

async function indexesOrEmpty(collection) {
  try { return await collection.indexes(); }
  catch (error) { if (error.code === 26) return []; throw error; }
}

export async function removeLegacyImageIndexes() {
  imageIndexMigration ??= (async () => {
    const indexes = await indexesOrEmpty(Image.collection);
    const legacy = indexes.find((index) => index.unique && index.key?.uniqueId === 1 && Object.keys(index.key).length === 1);
    if (legacy?.name) await Image.collection.dropIndex(legacy.name);
  })();
  try { await imageIndexMigration; }
  catch (error) { imageIndexMigration = undefined; throw error; }

  aiIndexMigration ??= (async () => {
    const indexes = await indexesOrEmpty(AIMetadata.collection);
    const legacy = indexes.find((index) => index.name === 'imageId_1' || (index.unique && index.key?.imageId === 1 && Object.keys(index.key).length === 1));
    if (legacy?.name) await AIMetadata.collection.dropIndex(legacy.name);
  })();
  try { await aiIndexMigration; }
  catch (error) { aiIndexMigration = undefined; throw error; }
}
