import { Request, Response, NextFunction } from "express";
import { ERROR_MESSAGES } from "../constants/messages";

const validateRegister = (req: Request, res: Response, next: NextFunction) => {
  const errors: Record<string, string[]> = {};
  const { username, email, password } = req.body.user;

  if (!username) {
    errors.username = [ERROR_MESSAGES.REQUIRED];
  }

  if (!email) {
    errors.email = [ERROR_MESSAGES.REQUIRED];
  }

  if (!password) {
    errors.password = [ERROR_MESSAGES.REQUIRED];
  }

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ errors });
  }

  next();
};

const validateLogin = (req: Request, res: Response, next: NextFunction) => {
  const errors: Record<string, string[]> = {};
  const { email, password } = req.body.user;

  if (!email) {
    errors.email = [ERROR_MESSAGES.REQUIRED];
  }

  if (!password) {
    errors.password = [ERROR_MESSAGES.REQUIRED];
  }

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ errors });
  }

  next();
};

const validateUpdateUser = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const errors: Record<string, string[]> = {};
  const { email, username, password } = req.body.user;

  if (email === "" || email === null) {
    errors.email = [ERROR_MESSAGES.REQUIRED];
  }

  if (username === "" || username === null) {
    errors.username = [ERROR_MESSAGES.REQUIRED];
  }

  if (password === "" || password === null) {
    errors.password = [ERROR_MESSAGES.REQUIRED];
  }

  if (password !== undefined && password !== null && password.length < 8) {
    errors.password = [ERROR_MESSAGES.PASSWORD_TOO_SHORT];
  }

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ errors });
  }

  next();
};

export { validateRegister, validateLogin, validateUpdateUser };
