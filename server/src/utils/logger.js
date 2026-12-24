import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import winston from "winston";

const moduleDirectory = dirname(fileURLToPath(import.meta.url));
const logsDirectory = resolve(moduleDirectory, "../../logs");
mkdirSync(logsDirectory, { recursive: true });

const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

const transports = [
  new winston.transports.File({
    filename: resolve(logsDirectory, "error.log"),
    level: "error",
    format: jsonFormat,
  }),
  new winston.transports.File({
    filename: resolve(logsDirectory, "combined.log"),
    format: jsonFormat,
  }),
];

if (process.env.NODE_ENV !== "production") {
  transports.push(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, stack }) =>
          `${timestamp} ${level}: ${stack || message}`,
        ),
      ),
    }),
  );
}

const logger = winston.createLogger({
  level: "info",
  transports,
});

export default logger;
