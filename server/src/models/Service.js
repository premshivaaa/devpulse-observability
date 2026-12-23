import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    environment: {
      type: String,
      enum: ["production", "staging", "development"],
      default: "production",
    },
    status: {
      type: String,
      enum: ["Healthy", "Degraded", "Down"],
      default: "Healthy",
    },
    errorRateThreshold: {
      type: Number,
      default: 10,
      min: 1,
      max: 100,
    },
    uptimePercentage: {
      type: Number,
      default: 100,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

const Service = mongoose.models.Service || mongoose.model("Service", serviceSchema);

export default Service;
