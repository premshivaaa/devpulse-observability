import mongoose from "mongoose";

const logEntrySchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
      index: true,
    },
    logLevel: {
      type: String,
      enum: ["INFO", "WARN", "ERROR", "FATAL"],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    stackTrace: {
      type: String,
      default: null,
    },
    responseTimeMs: {
      type: Number,
      default: 0,
      min: 0,
    },
    metadata: {
      type: Map,
      of: String,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true },
);

logEntrySchema.index({ serviceId: 1, timestamp: -1 });

const LogEntry =
  mongoose.models.LogEntry || mongoose.model("LogEntry", logEntrySchema);

export default LogEntry;
