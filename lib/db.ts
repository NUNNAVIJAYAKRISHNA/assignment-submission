import mongoose from "mongoose";

const MONGO_DB_URI = process.env.MONGO_DB_URI;

if (!MONGO_DB_URI) {
  throw new Error("Please define the MONGO_DB_URI environment variable inside .env");
}

const isCloudflareWorkers =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/**
 * Global is used here to maintain a cached connection across hot reloads
 * in development and across invocations in Node.js serverless (e.g. Vercel).
 * Cloudflare Workers isolates I/O per request, so connections cannot be shared across requests there.
 */
interface MongooseCache {
  conn: mongoose.Mongoose | null;
  promise: Promise<mongoose.Mongoose> | null;
}

declare global {
  var mongoose: MongooseCache | undefined;
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function connectDB(): Promise<mongoose.Mongoose> {
  if (isCloudflareWorkers) {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    return mongoose.connect(MONGO_DB_URI!, {
      bufferCommands: false,
      maxPoolSize: 1,
    });
  }

  if (cached!.conn) {
    return cached!.conn;
  }

  if (!cached!.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached!.promise = mongoose.connect(MONGO_DB_URI!, opts).then((m) => {
      console.log("MongoDB Connected");
      return m;
    });
  }

  try {
    cached!.conn = await cached!.promise;
  } catch (e) {
    cached!.promise = null;
    throw e;
  }

  return cached!.conn;
}

export default connectDB;