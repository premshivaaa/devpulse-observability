import mongoose from "mongoose";
import { z } from "zod";
import Service from "../models/Service.js";
import AppError from "../utils/AppError.js";

const createServiceSchema = z
  .object({
    name: z.string().trim().min(1),
    environment: z.enum(["production", "staging", "development"]).optional(),
    status: z.enum(["Healthy", "Degraded", "Down"]).optional(),
    errorRateThreshold: z.number().min(1).max(100).optional(),
    uptimePercentage: z.number().optional(),
  })
  .strict();

const updateServiceSchema = z
  .object({
    status: z.enum(["Healthy", "Degraded", "Down"]).optional(),
    environment: z.enum(["production", "staging", "development"]).optional(),
    errorRateThreshold: z.number().min(1).max(100).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "At least one field must be provided");

const validateServiceId = (id, next) => {
  if (mongoose.isValidObjectId(id)) return true;
  next(new AppError("Invalid service ID", 400));
  return false;
};

export const listServices = async (_req, res, next) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    return res.json(services);
  } catch (error) {
    return next(error);
  }
};

export const createService = async (req, res, next) => {
  const result = createServiceSchema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }

  try {
    const service = await Service.create({ ...result.data, ownerId: req.user._id });
    return res.status(201).json(service);
  } catch (error) {
    return next(error);
  }
};

export const getService = async (req, res, next) => {
  if (!validateServiceId(req.params.id, next)) return;

  try {
    const service = await Service.findById(req.params.id);
    if (!service) return next(new AppError("Service not found", 404));
    return res.json(service);
  } catch (error) {
    return next(error);
  }
};

export const updateService = async (req, res, next) => {
  if (!validateServiceId(req.params.id, next)) return;
  const result = updateServiceSchema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }

  try {
    const service = await Service.findByIdAndUpdate(req.params.id, result.data, {
      new: true,
      runValidators: true,
    });
    if (!service) return next(new AppError("Service not found", 404));
    return res.json(service);
  } catch (error) {
    return next(error);
  }
};

export const deleteService = async (req, res, next) => {
  if (!validateServiceId(req.params.id, next)) return;

  try {
    const service = await Service.findByIdAndDelete(req.params.id);
    if (!service) return next(new AppError("Service not found", 404));
    return res.json({ message: "Service deleted" });
  } catch (error) {
    return next(error);
  }
};
