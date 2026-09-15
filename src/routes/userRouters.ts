import { Router } from "express";
import authenticate from "../middleware/authMiddleware";
import { validateUpdateUser } from "../middleware/validationMiddleware";
import { getCurrentUser, updateUser } from "../controllers/authController";
const userRouter = Router();
userRouter.get("/user", authenticate, getCurrentUser);
userRouter.put("/user", authenticate, validateUpdateUser, updateUser);

export default userRouter;
