import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ERROR_MESSAGES } from "../constants/messages";
import env from "../config/env";

const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    return res.status(401).json({
      errors: {
        token: [ERROR_MESSAGES.MISSING_TOKEN],
      },
    });
  }

  const [type, token] = authorization.split(" ");

  if (type !== "Token" || !token) {
    return res.status(401).json({
      errors: {
        token: [ERROR_MESSAGES.IS_INVALID],
      },
    });
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret as string) as {
      userId: number;
    };

    res.locals.userId = decoded.userId;

    next();
  } catch (error) {
    return res.status(401).json({
      errors: {
        token: [ERROR_MESSAGES.IS_INVALID],
      },
    });
  }
};

export const optionallyAuthenticate = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.headers.authorization) return next();
  return authenticate(req, res, next);
};

export default authenticate;
