import { Request, Response, NextFunction } from "express";
import { ERROR_MESSAGES } from "../constants/messages";
import { sendValidationErrors } from "../utils/validation";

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
  if (sendValidationErrors(res, errors)) {
    return;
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

  if (sendValidationErrors(res, errors)) {
    return;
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

  if (sendValidationErrors(res, errors)) {
    return;
  }

  next();
};
const validateProfile = (req: Request, res: Response, next: NextFunction) => {
  const username = req.params.username as string;
  if (!username || username.trim() === "") {
    return res
      .status(422)
      .json({ errors: { username: [ERROR_MESSAGES.REQUIRED] } });
  }
  next();
};
const validatarticle = (req: Request, res: Response, next: NextFunction) => {
  const errors: { [key: string]: string[] } = {};

  const { title, description, body, tagList } = req.body.article || {};

  if (!title) {
    errors.title = [ERROR_MESSAGES.REQUIRED];
  }

  if (!description) {
    errors.description = [ERROR_MESSAGES.REQUIRED];
  }

  if (!body) {
    errors.body = [ERROR_MESSAGES.REQUIRED];
  }
  if (sendValidationErrors(res, errors)) {
    return;
  }

  next();
};

export {
  validateRegister,
  validateLogin,
  validateUpdateUser,
  validateProfile,
  validatarticle,
};
