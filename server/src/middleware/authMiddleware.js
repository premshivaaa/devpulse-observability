import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";

export const protect = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match || !process.env.JWT_SECRET) {
    return next(new AppError("Not authorized", 401));
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    if (typeof payload !== "object" || !payload.sub) {
      return next(new AppError("Not authorized", 401));
    }

    const user = await User.findById(payload.sub).select("-password");
    if (!user) {
      return next(new AppError("Not authorized", 401));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};
