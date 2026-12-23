import { Router } from "express";
import {
  createService,
  deleteService,
  getService,
  listServices,
  updateService,
} from "../controllers/serviceController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);
router.route("/").get(listServices).post(createService);
router.route("/:id").get(getService).patch(updateService).delete(deleteService);

export default router;
