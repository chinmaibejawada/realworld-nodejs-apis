import { NextFunction, Request, Response } from "express";

import User from "../models/authModel";
import Follow from "../models/followModel";

import { ERROR_MESSAGES } from "../constants/messages";

const sendProfileResponse = (res: Response, following: boolean, user: any) => {
  return res.status(200).json({
    profile: {
      username: user?.username,
      bio: user?.bio,
      image: user?.image,
      following,
    },
  });
};

const findUserByUsername = async (username: string) => {
  const user = await User.findOne({
    where: {
      username,
    },
  });

  return user;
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
    console.error("GET PROFILE ERROR:", error);

    return res.status(500).json({
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

const folllowUser = async (req: Request, res: Response, next: NextFunction) => {
  const username = req.params.username as string;

  try {
    const userId = res.locals.userId;
    console.log("Logged-in user ID:", userId);
    console.log("User to follow:", username);
    const user = await findUserByUsername(username);

    if (!user) {
      return res.status(404).json({
        errors: {
          profile: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    if (Number(userId) === Number(user.id)) {
      return res.status(400).json({
        errors: {
          profile: ["You cannot follow yourself"],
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

      console.log("FOLLOW CREATED");
      console.log("follower_id:", userId);
      console.log("following_id:", user.id);
    } else {
      console.log("ALREADY FOLLOWING");
    }

    return sendProfileResponse(res, true, user);
  } catch (error) {
    console.error("FOLLOW USER ERROR:", error);

    return res.status(500).json({
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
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

    console.log("Logged-in user ID:", userId);
    console.log("User to unfollow:", username);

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

      console.log("FOLLOW DELETED");
      console.log("follower_id:", userId);
      console.log("following_id:", user.id);
    } else {
      console.log("NOT FOLLOWING");
    }

    return sendProfileResponse(res, false, user);
  } catch (error) {
    console.error("UNFOLLOW USER ERROR:", error);

    return res.status(500).json({
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

export { getprofile, folllowUser, unfollowUser };
