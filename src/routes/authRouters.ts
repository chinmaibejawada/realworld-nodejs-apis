import { Router } from "express";
import {
  validateRegister,
  validateLogin,
} from "../middleware/validationMiddleware";
import { login, register } from "../controllers/authController";
const authrouter = Router();
authrouter.post("/users", validateRegister, register);

authrouter.post("/users/login", validateLogin, login);

export default authrouter;
