import { NextFunction, Request, Response } from "express";
import User from "../models/authModel";
import { Op } from "sequelize";
import { generateToken } from "../utils/jwt";
import { ERROR_MESSAGES } from "../constants/messages";
const getUserResponse = (user: User, token: string) => ({
  email: user.email,
  token,
  username: user.username,
  bio: user.bio,
  image: user.image,
});
const register = async (req: Request, res: Response, next: NextFunction) => {
  const { username, email, password } = req.body.user;

  try {
    const existingUser = await User.findOne({
      where: { [Op.or]: [{ username }, { email }] },
    });
    if (existingUser) {
      if (existingUser.username === username) {
        return res.status(409).json({
          errors: { username: [ERROR_MESSAGES.ALREADY_TAKEN] },
        });
      }
      if (existingUser.email === email) {
        return res
          .status(409)
          .json({ errors: { email: [ERROR_MESSAGES.ALREADY_TAKEN] } });
      }
    }
    const user = await User.create({
      username,
      email,
      password,
      bio: null,
      image: null,
    });
    const token = generateToken(user.id);
    return res.status(201).json({
      user: getUserResponse(user, token),
    });
  } catch (error) {
    next(error);
  }
};
const login = async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body.user;

  try {
    const user = await User.findOne({ where: { email } });
    if (!user || user.password !== password) {
      return res.status(401).json({
        errors: {
          credentials: [ERROR_MESSAGES.INVALID_CREDENTIALS],
        },
      });
    }
    const token = generateToken(user.id);
    res.status(200).json({
      user: getUserResponse(user, token),
    });
  } catch (error) {
    next(error);
  }
};
const getCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = res.locals.userId;

    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(401).json({
        errors: {
          token: [ERROR_MESSAGES.IS_INVALID],
        },
      });
    }

    return res.status(200).json({
      user: getUserResponse(
        user,
        req.headers.authorization?.split(" ")[1] ?? "",
      ),
    });
  } catch (error) {
    next(error);
  }
};
const updateUser = async (req: Request, res: Response, next: NextFunction) => {
  const { email, username, password, bio, image } = req.body.user;

  try {
    const userId = res.locals.userId;
    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(401).json({
        errors: {
          token: [ERROR_MESSAGES.IS_INVALID],
        },
      });
    }

    await user.update({
      ...(email !== undefined && { email }),

      ...(username !== undefined && { username }),

      ...(password !== undefined && { password }),

      ...(bio !== undefined && {
        bio: bio === "" ? null : bio,
      }),

      ...(image !== undefined && {
        image: image === "" ? null : image,
      }),
    });

    return res.status(200).json({
      user: getUserResponse(
        user,
        req.headers.authorization?.split(" ")[1] ?? "",
      ),
    });
  } catch (error) {
    next(error);
  }
};
export { register, login, getCurrentUser, updateUser };
