import mongoose from "mongoose";

const cache = globalThis.__mongooseConnectionCache ??= { promise: null };

export const connectDB = async () => {
  const { MONGO_URI } = process.env;

  if (!MONGO_URI) {
    throw new Error("MONGO_URI is not set");
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(MONGO_URI)
      .then((connection) => {
        console.log("MongoDB connected");
        return connection;
      })
      .catch((error) => {
        cache.promise = null;
        throw error;
      });
  }

  await cache.promise;
};
