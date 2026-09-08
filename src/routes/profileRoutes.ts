import { Router } from "express";
import { validateProfile } from "../middleware/validationMiddleware";
import {
  getprofile,
  folllowUser,
  unfollowUser,
} from "../controllers/profileController";
import authenticate from "../middleware/authMiddleware";
const profileRouter = Router();

profileRouter.get("/profiles/:username", validateProfile, getprofile);
profileRouter.post(
  "/profiles/:username/follow",
  validateProfile,
  authenticate,
  folllowUser,
);
profileRouter.delete(
  "/profiles/:username/follow",
  validateProfile,
  authenticate,
  unfollowUser,
);

export default profileRouter;
