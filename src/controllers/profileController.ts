import { NextFunction, Request, Response } from "express";

import User from "../models/authModel";
import Follow from "../models/followModel";

import { ERROR_MESSAGES } from "../constants/messages";

const sendProfileResponse = (res: Response, following: boolean, user: User) => {
  return res.status(200).json({
    profile: {
      username: user?.username,
      bio: user?.bio,
      image: user?.image,
      following,
    },
  });
};

const findUserByUsername = (username: string) => {
  return User.findOne({
    where: { username },
  });
};

const getprofile = async (req: Request, res: Response, next: NextFunction) => {
  const username = req.params.username as string;

  try {
    const user = await findUserByUsername(username);

    if (!user) {
      return res.status(404).json({
        errors: {
          profile: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    return sendProfileResponse(res, false, user);
  } catch (error) {
    next(error);
  }
};

const folllowUser = async (req: Request, res: Response, next: NextFunction) => {
  const username = req.params.username as string;

  try {
    const userId = res.locals.userId;
    const user = await findUserByUsername(username);

    if (!user) {
      return res.status(404).json({
        errors: {
          profile: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    const existingFollow = await Follow.findOne({
      where: {
        follower_id: userId,
        following_id: user.id,
      },
    });

    if (!existingFollow) {
      await Follow.create({
        follower_id: userId,
        following_id: user.id,
      });
    }

    return sendProfileResponse(res, true, user);
  } catch (error) {
    next(error);
  }
};
const unfollowUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const username = req.params.username as string;

  try {
    const userId = res.locals.userId;
    const user = await findUserByUsername(username);

    if (!user) {
      return res.status(404).json({
        errors: {
          profile: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    const existingFollow = await Follow.findOne({
      where: {
        follower_id: userId,
        following_id: user.id,
      },
    });

    if (existingFollow) {
      await existingFollow.destroy();
    }

    return sendProfileResponse(res, false, user);
  } catch (error) {
    next(error);
  }
};

export { getprofile, folllowUser, unfollowUser };
