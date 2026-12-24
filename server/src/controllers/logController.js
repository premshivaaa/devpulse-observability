import mongoose from "mongoose";
import { z } from "zod";
import LogEntry from "../models/LogEntry.js";
import Service from "../models/Service.js";
import AppError from "../utils/AppError.js";

const logLevels = ["INFO", "WARN", "ERROR", "FATAL"];

const createLogSchema = z
  .object({
    serviceId: z.string().refine(mongoose.isValidObjectId, "Invalid service ID"),
    logLevel: z.enum(logLevels),
    message: z.string().trim().min(1),
    stackTrace: z.string().nullable().optional(),
    responseTimeMs: z.number().min(0).optional(),
    metadata: z.record(z.string()).optional(),
    timestamp: z.coerce.date().optional(),
  })
  .strict();

const getLogFilter = (query) => {
  const filter = {};

  if (query.serviceId) {
    if (!mongoose.isValidObjectId(query.serviceId)) {
      return { error: "Invalid service ID" };
    }
    filter.serviceId = query.serviceId;
  }

  if (query.logLevel) {
    if (!logLevels.includes(query.logLevel)) {
      return { error: "Invalid log level" };
    }
    filter.logLevel = query.logLevel;
  }

  if (query.search) {
    const escapedSearch = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.message = { $regex: escapedSearch, $options: "i" };
  }

  return { filter };
};

const updateServiceHealth = async (serviceId) => {
  const [service, recentLogs] = await Promise.all([
    Service.findById(serviceId),
    LogEntry.find({ serviceId }).sort({ timestamp: -1, _id: -1 }).limit(20).select("logLevel"),
  ]);

  if (!service) return;

  const errorCount = recentLogs.filter(
    (log) => log.logLevel === "ERROR" || log.logLevel === "FATAL",
  ).length;
  const errorRate = recentLogs.length ? (errorCount / recentLogs.length) * 100 : 0;
  const hasFatal = recentLogs.some((log) => log.logLevel === "FATAL");

  service.status = hasFatal
    || errorRate >= service.errorRateThreshold * 2
    ? "Down"
    : errorRate >= service.errorRateThreshold
      ? "Degraded"
      : "Healthy";
  service.uptimePercentage = 100 - errorRate;
  await service.save();
};

export const ingestLog = async (req, res, next) => {
  const result = createLogSchema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }

  try {
    const serviceExists = await Service.exists({
      _id: result.data.serviceId,
      ownerId: req.user._id,
    });
    if (!serviceExists) return next(new AppError("Service not found", 404));

    const logEntry = await LogEntry.create(result.data);
    await updateServiceHealth(logEntry.serviceId);
    return res.status(201).json(logEntry);
  } catch (error) {
    return next(error);
  }
};

export const listLogs = async (req, res, next) => {
  const { filter, error } = getLogFilter(req.query);
  if (error) return next(new AppError(error, 400));

  const limit = Number(req.query.limit ?? 50);
  const page = Number(req.query.page ?? 1);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500
    || !Number.isInteger(page) || page < 1) {
    return next(new AppError("Invalid pagination parameters", 400));
  }

  try {
    const serviceFilter = { ownerId: req.user._id };
    if (req.query.serviceId) {
      const ownedService = await Service.exists({ _id: req.query.serviceId, ownerId: req.user._id });
      if (!ownedService) return next(new AppError("Service not found", 404));
      serviceFilter._id = req.query.serviceId;
    }
    const ownedServices = await Service.find(serviceFilter).select("_id");
    filter.serviceId = { $in: ownedServices.map((service) => service._id) };

    const [logs, total] = await Promise.all([
      LogEntry.find(filter)
        .populate("serviceId", "name environment")
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      LogEntry.countDocuments(filter),
    ]);

    return res.json({ logs, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    return next(err);
  }
};

export const getLogMetrics = async (req, res, next) => {
  const { error } = getLogFilter({ serviceId: req.query.serviceId });
  if (error) return next(new AppError(error, 400));

  try {
    const serviceFilter = { ownerId: req.user._id };
    if (req.query.serviceId) {
      const ownedService = await Service.exists({ _id: req.query.serviceId, ownerId: req.user._id });
      if (!ownedService) return next(new AppError("Service not found", 404));
      serviceFilter._id = req.query.serviceId;
    }
    const ownedServices = await Service.find(serviceFilter).select("_id");
    const serviceIds = ownedServices.map((service) => service._id);
    const logMatch = [{ $match: { serviceId: { $in: serviceIds } } }];
    const [summaryRows, volumeOverTime, errorDistribution, alerts] = await Promise.all([
      LogEntry.aggregate([
        ...logMatch,
        {
          $group: {
            _id: null,
            totalLogs: { $sum: 1 },
            errorLogs: {
              $sum: { $cond: [{ $in: ["$logLevel", ["ERROR", "FATAL"]] }, 1, 0] },
            },
            avgLatencyMs: { $avg: "$responseTimeMs" },
          },
        },
      ]),
      LogEntry.aggregate([
        ...logMatch,
        {
          $group: {
            _id: { $dateTrunc: { date: "$timestamp", unit: "hour" } },
            INFO: { $sum: { $cond: [{ $eq: ["$logLevel", "INFO"] }, 1, 0] } },
            WARN: { $sum: { $cond: [{ $eq: ["$logLevel", "WARN"] }, 1, 0] } },
            ERROR: { $sum: { $cond: [{ $eq: ["$logLevel", "ERROR"] }, 1, 0] } },
            FATAL: { $sum: { $cond: [{ $eq: ["$logLevel", "FATAL"] }, 1, 0] } },
            avgLatencyMs: { $avg: "$responseTimeMs" },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            timeBucket: "$_id",
            INFO: 1,
            WARN: 1,
            ERROR: 1,
            FATAL: 1,
            avgLatencyMs: 1,
          },
        },
      ]),
      LogEntry.aggregate([
        ...logMatch,
        { $group: { _id: "$logLevel", count: { $sum: 1 } } },
        { $project: { _id: 0, level: "$_id", count: 1 } },
        { $sort: { level: 1 } },
      ]),
      LogEntry.aggregate([
        ...logMatch,
        { $sort: { timestamp: -1, _id: -1 } },
        {
          $group: {
            _id: "$serviceId",
            recentLevels: { $push: "$logLevel" },
          },
        },
        {
          $project: {
            recentLevels: { $slice: ["$recentLevels", 20] },
          },
        },
        {
          $project: {
            recentCount: { $size: "$recentLevels" },
            errorCount: {
              $size: {
                $filter: {
                  input: "$recentLevels",
                  as: "level",
                  cond: { $in: ["$$level", ["ERROR", "FATAL"]] },
                },
              },
            },
            hasFatal: { $in: ["FATAL", "$recentLevels"] },
          },
        },
        {
          $addFields: {
            errorRate: {
              $multiply: [{ $divide: ["$errorCount", "$recentCount"] }, 100],
            },
          },
        },
        { $lookup: { from: Service.collection.name, localField: "_id", foreignField: "_id", as: "service" } },
        { $unwind: "$service" },
        {
          $match: {
            $expr: { $gt: ["$errorRate", "$service.errorRateThreshold"] },
          },
        },
        {
          $project: {
            _id: "$service._id",
            name: "$service.name",
            environment: "$service.environment",
            status: "$service.status",
            errorRate: 1,
            errorRateThreshold: "$service.errorRateThreshold",
          },
        },
      ]),
    ]);

    const summary = summaryRows[0];
    return res.json({
      summary: {
        totalServices: serviceIds.length,
        totalLogs: summary?.totalLogs ?? 0,
        errorRate: summary ? (summary.errorLogs / summary.totalLogs) * 100 : 0,
        avgLatencyMs: summary?.avgLatencyMs ?? 0,
      },
      volumeOverTime,
      errorDistribution,
      alerts,
    });
  } catch (err) {
    return next(err);
  }
};

export const simulateLogs = async (req, res, next) => {
  try {
    const services = await Service.find({ ownerId: req.user._id }).select("_id");
    if (!services.length) {
      return next(new AppError("Register at least one service before simulating traffic", 400));
    }

    const scenarios = [
      ["INFO", "Health check completed", 24],
      ["INFO", "Request processed successfully", 87],
      ["WARN", "Request latency above target", 640],
      ["ERROR", "Database query failed", 1250],
      ["FATAL", "Service dependency unavailable", 4800],
      ["INFO", "Background job completed", 142],
      ["WARN", "Retrying transient request", 910],
      ["ERROR", "Upstream request timed out", 3000],
      ["INFO", "Cache hit", 12],
      ["INFO", "Configuration refreshed", 36],
      ["WARN", "Connection pool near capacity", 720],
      ["INFO", "Request processed successfully", 105],
      ["ERROR", "Unable to persist transaction", 1650],
      ["INFO", "Health check completed", 19],
      ["WARN", "Slow background job", 1100],
    ];
    const entries = scenarios.map(([logLevel, message, responseTimeMs], index) => ({
      serviceId: services[index % services.length]._id,
      logLevel,
      message,
      responseTimeMs,
      timestamp: new Date(Date.now() - (scenarios.length - index) * 60_000),
      ...(logLevel === "ERROR" || logLevel === "FATAL"
        ? {
            stackTrace: `Error: ${message}\n    at simulatedOperation (service.js:${index + 10}:15)\n    at processRequest (server.js:${index + 30}:9)`,
          }
        : {}),
    }));

    const logs = await LogEntry.insertMany(entries);
    const affectedServiceIds = [...new Set(entries.map((entry) => String(entry.serviceId)))];
    await Promise.all(affectedServiceIds.map(updateServiceHealth));

    return res.status(201).json({ inserted: logs.length, logs });
  } catch (error) {
    return next(error);
  }
};
