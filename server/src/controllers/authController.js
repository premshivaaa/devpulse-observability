import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";

const registerSchema = z
  .object({
    name: z.string().trim().min(1),
    email: z.string().email().transform((email) => email.toLowerCase()),
    password: z.string().min(6),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().email().transform((email) => email.toLowerCase()),
    password: z.string().min(1),
  })
  .strict();

const publicUser = (user) => {
  const userData = user.toObject();
  delete userData.password;
  return userData;
};

const createToken = (userId) =>
  jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });

export const register = async (req, res, next) => {
  const result = registerSchema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }

  if (!process.env.JWT_SECRET) {
    return next(new AppError("JWT_SECRET is not set", 500));
  }

  try {
    const user = await User.create(result.data);
    return res.status(201).json({ token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }

  try {
    const user = await User.findOne({ email: result.data.email }).select("+password");
    if (!user || !(await user.comparePassword(result.data.password))) {
      return next(new AppError("Invalid email or password", 401));
    }

    if (!process.env.JWT_SECRET) {
      return next(new AppError("JWT_SECRET is not set", 500));
    }

    return res.json({ token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

export const getCurrentUser = (req, res) => {
  return res.json(req.user);
};
