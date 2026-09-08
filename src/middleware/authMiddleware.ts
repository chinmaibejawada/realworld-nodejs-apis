import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ERROR_MESSAGES } from "../constants/messages";
import env from "../config/env";

const authenticate = (req: Request, res: Response, next: NextFunction) => {
  console.log("getthhhhhhhhhhhhhh", req.body, req.headers, "getArticle");

  const authorization = req.headers.authorization;

  console.log(authorization, "jvjjjjjjjjjjjjjjjjjjjjjjjjjj");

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

    console.log(decoded, res.locals.userId);

    next();
  } catch (error) {
    console.log("getArticlechinmai@");

    return res.status(401).json({
      errors: {
        token: [ERROR_MESSAGES.IS_INVALID],
      },
    });
  }
};

export default authenticate;
