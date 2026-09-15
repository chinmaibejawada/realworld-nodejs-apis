import jwt from "jsonwebtoken";
import env from "../config/env";

const generateToken = (userId: number) => {
  return jwt.sign({ userId }, env.jwtSecret as string, {
    expiresIn: "1d",
  });
};

export { generateToken };
