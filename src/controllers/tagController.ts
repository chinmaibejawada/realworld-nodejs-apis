import { Request, Response } from "express";
import { ERROR_MESSAGES } from "../constants/messages";
import Tag from "../models/tagListModel";

export const getTags = async (_req: Request, res: Response) => {
  try {
    const tags = await Tag.findAll({
      attributes: ["name"],
      order: [["name", "ASC"]],
    });

    return res.status(200).json({ tags: tags.map((tag) => tag.name) });
  } catch (error) {
    return res.status(500).json({
      errors: { tags: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR] },
    });
  }
};
