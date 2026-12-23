import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protect = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match || !process.env.JWT_SECRET) {
    return res.status(401).json({ message: "Not authorized" });
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);
    if (typeof payload !== "object" || !payload.sub) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const user = await User.findById(payload.sub).select("-password");
    if (!user) {
      return res.status(401).json({ message: "Not authorized" });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ message: "Not authorized" });
    }
    return next(error);
  }
};
