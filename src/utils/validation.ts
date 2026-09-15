import { Response } from "express";

export const sendValidationErrors = (
  res: Response,
  errors: Record<string, string[]>,
) => {
  if (Object.keys(errors).length > 0) {
    res.status(422).json({ errors });
    return true;
  }

  return false;
};
