import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";
import Service from "../models/Service.js";
import LogEntry from "../models/LogEntry.js";

const demoPassword = "DevPulse@123";

const randomBetween = (minimum, maximum) =>
  Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;

const stackTraces = {
  ERROR: [
    "Error: Database connection timed out\n    at PaymentRepository.query (src/payments/repository.js:42:11)",
    "Error: Authentication token expired\n    at AuthMiddleware.verify (src/auth/middleware.js:18:7)",
    "Error: Search cluster returned 503\n    at SearchClient.execute (src/search/client.js:67:13)",
  ],
  FATAL: [
    "FatalError: Critical payment worker process crashed\n    at Worker.shutdown (src/workers/payment.js:91:9)",
    "FatalError: Out of memory while indexing documents\n    at Indexer.flush (src/search/indexer.js:134:5)",
  ],
};

const seed = async () => {
  const { MONGO_URI } = process.env;
  if (!MONGO_URI) {
    throw new Error("MONGO_URI is not set");
  }

  await mongoose.connect(MONGO_URI);

  await Promise.all([
    LogEntry.deleteMany({}),
    Service.deleteMany({}),
    User.deleteMany({}),
  ]);

  const [demoUser] = await User.create([
    {
      email: "demo@devpulse.io",
      password: demoPassword,
      name: "DevOps Engineer",
      role: "engineer",
    },
  ]);

  const services = await Service.create([
    {
      name: "Auth-API",
      environment: "production",
      status: "Healthy",
      errorRateThreshold: 10,
      uptimePercentage: 99.98,
      ownerId: demoUser._id,
    },
    {
      name: "Payment-Gateway",
      environment: "production",
      status: "Degraded",
      errorRateThreshold: 10,
      uptimePercentage: 94.2,
      ownerId: demoUser._id,
    },
    {
      name: "Notification-Worker",
      environment: "staging",
      status: "Healthy",
      errorRateThreshold: 15,
      uptimePercentage: 99.91,
      ownerId: demoUser._id,
    },
    {
      name: "Search-Indexer",
      environment: "development",
      status: "Healthy",
      errorRateThreshold: 20,
      uptimePercentage: 99.95,
      ownerId: demoUser._id,
    },
  ]);

  const serviceProfiles = [
    {
      service: services[0],
      messages: [
        ["INFO", "JWT verification completed"],
        ["WARN", "Elevated authentication retry count"],
      ],
    },
    {
      service: services[1],
      messages: [
        ["INFO", "Payment charge processed"],
        ["WARN", "Payment provider latency above baseline"],
        ["ERROR", "Payment provider request failed"],
        ["FATAL", "Payment worker terminated after repeated failures"],
      ],
    },
    {
      service: services[2],
      messages: [
        ["INFO", "Notification delivered"],
        ["WARN", "Delivery queue depth is increasing"],
        ["ERROR", "Webhook delivery returned a 500 response"],
      ],
    },
    {
      service: services[3],
      messages: [
        ["INFO", "Search index batch completed"],
        ["WARN", "Indexer is approaching memory limit"],
        ["ERROR", "Search shard refresh failed"],
      ],
    },
  ];

  const logEntries = [];
  const now = Date.now();
  const sixHoursMs = 6 * 60 * 60 * 1000;

  for (let index = 0; index < 60; index += 1) {
    const profile = serviceProfiles[index % serviceProfiles.length];
    let level;

    if (profile.service.name === "Payment-Gateway") {
      level = index % 5 === 0 ? "FATAL" : index % 3 === 0 ? "ERROR" : index % 2 === 0 ? "WARN" : "INFO";
    } else if (index % 13 === 0) {
      level = "FATAL";
    } else if (index % 5 === 0) {
      level = "ERROR";
    } else if (index % 3 === 0) {
      level = "WARN";
    } else {
      level = "INFO";
    }

    const matchingMessages = profile.messages.filter(([messageLevel]) =>
      messageLevel === level,
    );
    const message = matchingMessages.length
      ? matchingMessages[0][1]
      : profile.messages.find(([messageLevel]) => messageLevel === "INFO")[1];

    logEntries.push({
      serviceId: profile.service._id,
      logLevel: level,
      message,
      stackTrace:
        level === "ERROR" || level === "FATAL"
          ? stackTraces[level][index % stackTraces[level].length]
          : null,
      responseTimeMs: randomBetween(20, 950),
      metadata: {
        requestId: `demo-${String(index + 1).padStart(3, "0")}`,
        environment: profile.service.environment,
        source: "demo-seed",
      },
      timestamp: new Date(now - randomBetween(0, sixHoursMs)),
    });
  }

  await LogEntry.insertMany(logEntries);

  console.log(
    `Seed complete: 1 user, ${services.length} services, ${logEntries.length} log entries.`,
  );
};

try {
  await seed();
  await mongoose.disconnect();
  process.exitCode = 0;
} catch (error) {
  await mongoose.disconnect();
  console.error("Seed failed:", error);
  process.exitCode = 1;
}
