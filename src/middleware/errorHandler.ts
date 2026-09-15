import { NextFunction, Request, Response } from "express";
import { ERROR_MESSAGES } from "../constants/messages";

const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  console.error(error);

  return res.status(500).json({
    message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
  });
};

export default errorHandler;
