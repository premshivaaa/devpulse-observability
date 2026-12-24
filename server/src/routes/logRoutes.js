import { Router } from "express";
import {
  getLogMetrics,
  ingestLog,
  listLogs,
  simulateLogs,
} from "../controllers/logController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);
router.post("/simulate", simulateLogs);
router.get("/metrics", getLogMetrics);
router.route("/").get(listLogs).post(ingestLog);

export default router;
