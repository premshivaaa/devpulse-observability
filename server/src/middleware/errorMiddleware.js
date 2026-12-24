import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { ZodError } from "zod";
import AppError from "../utils/AppError.js";

export const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server`, 404));
};

export const errorHandler = (err, _req, res, _next) => {
  let error = err;

  if (err instanceof ZodError) {
    error = new AppError("Invalid request data", 400);
    error.errors = err.flatten();
  } else if (err instanceof mongoose.Error.CastError) {
    error = new AppError("Invalid value", 400);
  } else if (err instanceof mongoose.Error.ValidationError) {
    error = new AppError("Validation failed", 400);
  } else if (err.code === 11000) {
    error = new AppError("A record with this value already exists", 409);
  } else if (err instanceof jwt.JsonWebTokenError) {
    error = new AppError("Not authorized", 401);
  }

  const statusCode = error.statusCode || 500;
  const response = {
    status: error.status || "error",
    message: statusCode >= 500
      && (!error.isOperational || process.env.NODE_ENV === "production")
      ? "Internal server error"
      : error.message,
  };

  if (error.errors) response.errors = error.errors;
  if (process.env.NODE_ENV === "development") response.stack = error.stack;

  return res.status(statusCode).json(response);
};
