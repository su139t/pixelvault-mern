import mongoose from "mongoose";

type CachedConnection = { connection: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const globalWithMongoose = globalThis as typeof globalThis & { mongooseCache?: CachedConnection };
const cached = (globalWithMongoose.mongooseCache ??= { connection: null, promise: null });

export async function connectToDatabase() {
  if (cached.connection) return cached.connection;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing. Copy .env.example to .env.local.");
  cached.promise ??= mongoose.connect(uri, { bufferCommands: false });
  cached.connection = await cached.promise;
  return cached.connection;
}
