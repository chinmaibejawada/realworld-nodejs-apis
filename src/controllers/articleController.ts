import { NextFunction, Request, Response } from "express";
import Article from "../models/articleModel";
import Tag from "../models/tagListModel";
import ArticleTag from "../models/articleTagModel";
import User from "../models/authModel";
import Favorite from "../models/favoriteModel";
import { Op } from "sequelize";
import Follow from "../models/followModel";
import ArticleComment from "../models/articelCommentModel";
import { ERROR_MESSAGES } from "../constants/messages";
type ArticleWithRelations = Article & {
  tags?: Tag[];
  author?: User;
};
type CommentWithAuthor = ArticleComment & { author?: User };

const articleIncludes = [
  {
    model: User,
    as: "author",
    attributes: ["username", "bio", "image"],
  },
  {
    model: Tag,
    as: "tags",
    attributes: ["name"],
    through: { attributes: [] },
    required: false,
  },
];

const emptyArticleList = (res: Response) =>
  res.status(200).json({ articles: [], articlesCount: 0 });

const getPagination = (req: Request) => {
  const toNonNegativeInteger = (value: unknown, fallback: number) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
  };

  return {
    limit: toNonNegativeInteger(req.query.limit, 20),
    offset: toNonNegativeInteger(req.query.offset, 0),
  };
};

const getUserId = (value: unknown) => {
  const userId = Number(value);
  return Number.isInteger(userId) && userId > 0 ? userId : undefined;
};

const getFavoriteMetadata = async (articleIds: number[], userId?: number) => {
  if (articleIds.length === 0) {
    return {
      favoriteArticleIds: new Set<number>(),
      favoriteCounts: new Map<number, number>(),
    };
  }

  const favorites = await Favorite.findAll({
    where: { article_id: { [Op.in]: articleIds } },
    attributes: ["article_id", "user_id"],
    raw: true,
  });
  const favoriteArticleIds = new Set<number>();
  const favoriteCounts = new Map<number, number>();

  for (const favorite of favorites as Array<{
    article_id: number;
    user_id: number;
  }>) {
    const articleId = Number(favorite.article_id);
    favoriteCounts.set(articleId, (favoriteCounts.get(articleId) ?? 0) + 1);
    if (userId !== undefined && Number(favorite.user_id) === userId) {
      favoriteArticleIds.add(articleId);
    }
  }

  return { favoriteArticleIds, favoriteCounts };
};

const getFollowingAuthorIds = async (
  userId: number | undefined,
  authorIds: number[],
) => {
  if (userId === undefined || authorIds.length === 0) return new Set<number>();

  const follows = await Follow.findAll({
    where: { follower_id: userId, following_id: { [Op.in]: authorIds } },
    attributes: ["following_id"],
    raw: true,
  });
  return new Set(
    (follows as Array<{ following_id: number }>).map(({ following_id }) =>
      Number(following_id),
    ),
  );
};

const findArticleWithRelations = (slug: string) =>
  Article.findOne({ where: { slug }, include: articleIncludes });

const createUniqueSlug = async (title: string) => {
  const baseSlug = title
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-");

  let slug = baseSlug;
  let suffix = 2;
  while (await Article.findOne({ where: { slug }, attributes: ["id"] })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return slug;
};

const formatFullArticle = async (
  article: ArticleWithRelations,
  userId: number | undefined,
  favorited?: boolean,
) => {
  const [{ favoriteArticleIds, favoriteCounts }, followingAuthorIds] =
    await Promise.all([
      getFavoriteMetadata([article.id], userId),
      getFollowingAuthorIds(userId, [article.author_id]),
    ]);

  return formatArticleResponse(
    article,
    favorited ?? favoriteArticleIds.has(article.id),
    favoriteCounts.get(article.id) ?? 0,
    followingAuthorIds.has(article.author_id),
  );
};
const formatArticleResponse = (
  article: ArticleWithRelations,
  favorited: boolean,
  favoritesCount: number,
  following: boolean,
) => {
  return {
    article: {
      slug: article.slug,
      title: article.title,
      description: article.description,
      body: article.body,
      tagList: article.tags?.map((tag) => tag.name) ?? [],
      createdAt: article.created_at,
      updatedAt: article.updated_at,
      favorited,
      favoritesCount,
      author: {
        username: article.author?.username,
        bio: article.author?.bio,
        image: article.author?.image,
        following,
      },
    },
  };
};
const createArticleList = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { title, description, body, tagList = [] } = req.body.article || {};

    if (!title || !description || !body) {
      return res.status(422).json({
        errors: {
          article: ["is invalid"],
        },
      });
    }

    const userId = getUserId(res.locals.userId);

    if (!userId) {
      return res.status(401).json({
        errors: {
          token: ["Unauthorized"],
        },
      });
    }

    const slug = await createUniqueSlug(title);

    const article = await Article.create({
      slug,
      title,
      description,
      body,
      author_id: userId,
    });

    if (Array.isArray(tagList)) {
      for (const tagName of tagList) {
        if (!tagName || typeof tagName !== "string") {
          continue;
        }

        const [tag] = await Tag.findOrCreate({
          where: {
            name: tagName,
          },
          defaults: {
            name: tagName,
          },
        });

        await ArticleTag.findOrCreate({
          where: {
            article_id: article.id,
            tag_id: tag.id,
          },
          defaults: {
            article_id: article.id,
            tag_id: tag.id,
          },
        });
      }
    }

    const articleWithRelations = await Article.findByPk(article.id, {
      include: articleIncludes,
    });
    if (!articleWithRelations) {
      return res
        .status(404)
        .json({ errors: { article: ["Article not found"] } });
    }
    const formattedArticle = formatArticleResponse(
      articleWithRelations as ArticleWithRelations,
      false,
      0,
      false,
    );
    return res.status(201).json(formattedArticle);
  } catch (error) {
    next(error);
  }
};

const getArticle = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getUserId(res.locals.userId);

    const tag = req.query.tag as string | undefined;
    const author = req.query.author as string | undefined;
    const favorited = req.query.favorited as string | undefined;

    const { limit, offset } = getPagination(req);

    const articleWhere: any = {};

    // Filter by author
    if (author) {
      const authorUser = await User.findOne({
        where: {
          username: author,
        },
        attributes: ["id"],
      });

      if (!authorUser) {
        return emptyArticleList(res);
      }

      articleWhere.author_id = authorUser.id;
    }

    if (favorited !== undefined) {
      const favoritingUser = await User.findOne({
        where: { username: favorited },
        attributes: ["id"],
      });

      if (!favoritingUser) {
        return emptyArticleList(res);
      }

      const userFavorites = await Favorite.findAll({
        where: {
          user_id: favoritingUser.id,
        },
        attributes: ["article_id"],
        raw: true,
      });

      const favoriteIds = userFavorites.map(
        (favorite: any) => favorite.article_id,
      );

      if (favoriteIds.length === 0) {
        return emptyArticleList(res);
      }

      articleWhere.id = { [Op.in]: favoriteIds };
    }

    // Tag filter
    const tagInclude: any = {
      model: Tag,
      as: "tags",
      attributes: ["name"],
      through: {
        attributes: [],
      },
      required: false,
    };

    if (tag) {
      tagInclude.where = {
        name: tag,
      };

      tagInclude.required = true;
    }

    const authorInclude = { ...articleIncludes[0], required: true };

    const result = await Article.findAndCountAll({
      where: articleWhere,

      include: [authorInclude, tagInclude],

      order: [
        ["created_at", "DESC"],
        ["id", "DESC"],
      ],

      limit,
      offset,

      distinct: true,
    });

    const { favoriteArticleIds, favoriteCounts } = await getFavoriteMetadata(
      result.rows.map((article) => article.id),
      userId,
    );
    const articles = result.rows.map((article) => {
      const { body, ...articleResponse } = formatArticleResponse(
        article as ArticleWithRelations,
        favoriteArticleIds.has(article.id),
        favoriteCounts.get(article.id) ?? 0,
        false,
      ).article;
      return articleResponse;
    });

    return res.status(200).json({
      articles,
      articlesCount: result.count,
    });
  } catch (error) {
    next(error);
  }
};

const getArticleFeed = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = getUserId(res.locals.userId);

    if (!userId) {
      return res.status(401).json({
        errors: { article: [ERROR_MESSAGES.UNAUTHORIZED] },
      });
    }

    const { limit, offset } = getPagination(req);

    const follows = await Follow.findAll({
      where: {
        follower_id: userId,
      },
      attributes: ["following_id"],
      raw: true,
    });

    const followingIds = follows.map((follow: any) =>
      Number(follow.following_id),
    );

    if (followingIds.length === 0) {
      return emptyArticleList(res);
    }

    const result = await Article.findAndCountAll({
      where: {
        author_id: {
          [Op.in]: followingIds,
        },
      },

      include: articleIncludes,

      order: [["created_at", "DESC"]],

      limit,
      offset,

      distinct: true,
    });

    const { favoriteArticleIds, favoriteCounts } = await getFavoriteMetadata(
      result.rows.map((article) => article.id),
      userId,
    );
    const formattedArticles = result.rows.map((article) => {
      const { body, ...feedArticle } = formatArticleResponse(
        article as ArticleWithRelations,
        favoriteArticleIds.has(article.id),
        favoriteCounts.get(article.id) ?? 0,
        true,
      ).article;
      return feedArticle;
    });

    return res.status(200).json({
      articles: formattedArticles,
      articlesCount: result.count,
    });
  } catch (error) {
    next(error);
  }
};
const getArticleBySlug = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = String(req.params.slug);
    const userId = getUserId(res.locals.userId);
    const article = await findArticleWithRelations(slug);

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    return res
      .status(200)
      .json(await formatFullArticle(article as ArticleWithRelations, userId));
  } catch (error) {
    next(error);
  }
};

const updateArticle = async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const userId = res.locals.userId;
    const { article = {} } = req.body;
    if (!article || typeof article !== "object" || Array.isArray(article)) {
      return res.status(422).json({
        errors: {
          article: [ERROR_MESSAGES.IS_INVALID],
        },
      });
    }

    const existingArticle = await Article.findOne({
      where: { slug },
    });

    if (!existingArticle) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }
    if (Number(existingArticle.author_id) !== Number(userId)) {
      return res.status(403).json({
        errors: {
          article: [ERROR_MESSAGES.FORBIDDEN],
        },
      });
    }

    const errors: Record<string, string[]> = {};

    if (
      article.title !== undefined &&
      (article.title === null ||
        typeof article.title !== "string" ||
        article.title.trim() === "")
    ) {
      errors.title = [ERROR_MESSAGES.REQUIRED];
    }

    if (
      article.description !== undefined &&
      (article.description === null ||
        typeof article.description !== "string" ||
        article.description.trim() === "")
    ) {
      errors.description = [ERROR_MESSAGES.REQUIRED];
    }

    if (
      article.body !== undefined &&
      (article.body === null ||
        typeof article.body !== "string" ||
        article.body.trim() === "")
    ) {
      errors.body = [ERROR_MESSAGES.REQUIRED];
    }

    if (article.tagList !== undefined && !Array.isArray(article.tagList)) {
      errors.tagList = [ERROR_MESSAGES.INVALID_ARRAY];
    }

    if (Object.keys(errors).length > 0) {
      return res.status(422).json({
        errors,
      });
    }

    let updatedSlug = existingArticle.slug;

    if (article.title !== undefined) {
      updatedSlug = article.title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }

    await existingArticle.update({
      slug: updatedSlug,

      title:
        article.title !== undefined ? article.title : existingArticle.title,

      description:
        article.description !== undefined
          ? article.description
          : existingArticle.description,

      body: article.body !== undefined ? article.body : existingArticle.body,
    });
    if (Array.isArray(article.tagList)) {
      await ArticleTag.destroy({
        where: {
          article_id: existingArticle.id,
        },
      });

      for (const tagName of article.tagList) {
        let tag = await Tag.findOne({
          where: {
            name: tagName,
          },
        });

        if (!tag) {
          tag = await Tag.create({
            name: tagName,
          });
        }

        await ArticleTag.create({
          article_id: existingArticle.id,
          tag_id: tag.id,
        });
      }
    }
    const updatedArticle = await Article.findOne({
      where: { id: existingArticle.id },
      include: articleIncludes,
    });

    if (!updatedArticle) {
      return res.status(422).json({
        errors: {
          article: [ERROR_MESSAGES.IS_INVALID],
        },
      });
    }

    return res
      .status(200)
      .json(
        await formatFullArticle(
          updatedArticle as ArticleWithRelations,
          getUserId(userId),
        ),
      );
  } catch (error) {
    return res.status(422).json({
      errors: {
        article: [ERROR_MESSAGES.IS_INVALID],
      },
    });
  }
};

const deleteArticle = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { slug } = req.params;
    const userId = res.locals.userId;

    const article = await Article.findOne({
      where: { slug },
    });

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    if (Number(article.author_id) !== Number(userId)) {
      return res.status(403).json({
        errors: {
          article: [ERROR_MESSAGES.FORBIDDEN],
        },
      });
    }

    await article.destroy();

    return res.status(204).send();
  } catch (error) {
    next(error);
  }
};
const favoriteArticle = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = String(req.params.slug);
    const userId = res.locals.userId;

    if (!userId) {
      return res.status(401).json({
        errors: {
          article: [ERROR_MESSAGES.UNAUTHORIZED],
        },
      });
    }

    const article = await findArticleWithRelations(slug);

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    await Favorite.findOrCreate({
      where: { user_id: Number(userId), article_id: article.id },
      defaults: { user_id: Number(userId), article_id: article.id },
    });

    return res
      .status(200)
      .json(
        await formatFullArticle(
          article as ArticleWithRelations,
          Number(userId),
          true,
        ),
      );
  } catch (error) {
    next(error);
  }
};

const unfavoriteArticle = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const slug = String(req.params.slug);
    const userId = res.locals.userId;

    if (!userId) {
      return res.status(401).json({
        errors: {
          article: [ERROR_MESSAGES.UNAUTHORIZED],
        },
      });
    }

    const article = await findArticleWithRelations(slug);

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    await Favorite.destroy({
      where: { user_id: Number(userId), article_id: article.id },
    });

    return res
      .status(200)
      .json(
        await formatFullArticle(
          article as ArticleWithRelations,
          Number(userId),
          false,
        ),
      );
  } catch (error) {
    next(error);
  }
};

const getComments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;
    const userId = res.locals.userId;

    const article = await Article.findOne({
      where: {
        slug,
      },
    });

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    const comments = await ArticleComment.findAll({
      where: {
        article_id: Number(article.id),
      },
      include: [
        {
          model: User,
          as: "author",
          attributes: ["username", "bio", "image"],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    const currentUserId = getUserId(userId);
    const followingAuthorIds = await getFollowingAuthorIds(
      currentUserId,
      comments.map((comment) => comment.author_id),
    );
    const formattedComments = comments.map((comment) => {
      const commentWithAuthor = comment as CommentWithAuthor;
      return {
        id: comment.id,
        createdAt: comment.created_at,
        updatedAt: comment.updated_at,
        body: comment.body,
        author: {
          username: commentWithAuthor.author?.username || "",
          bio: commentWithAuthor.author?.bio || "",
          image: commentWithAuthor.author?.image || "",
          following: followingAuthorIds.has(comment.author_id),
        },
      };
    });

    return res.status(200).json({
      comments: formattedComments,
    });
  } catch (error) {
    next(error);
  }
};
const addComment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;
    const userId = res.locals.userId;

    if (!userId) {
      return res.status(401).json({
        errors: {
          body: [ERROR_MESSAGES.UNAUTHORIZED],
        },
      });
    }

    const { comment } = req.body;

    if (!comment || typeof comment.body !== "string" || !comment.body.trim()) {
      return res.status(422).json({
        errors: {
          body: [ERROR_MESSAGES.REQUIRED],
        },
      });
    }

    const article = await Article.findOne({
      where: {
        slug,
      },
    });

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    const newComment = await ArticleComment.create({
      body: comment.body,
      article_id: Number(article.id),
      author_id: Number(userId),
    });

    const author = await User.findOne({
      where: {
        id: Number(userId),
      },
      attributes: ["username", "bio", "image"],
    });

    let following = false;

    if (Number(userId) !== Number(newComment.author_id)) {
      const follow = await Follow.findOne({
        where: {
          follower_id: Number(userId),
          following_id: Number(newComment.author_id),
        },
      });

      following = !!follow;
    }

    return res.status(201).json({
      comment: {
        id: newComment.id,
        createdAt: newComment.created_at,
        updatedAt: newComment.updated_at,
        body: newComment.body,
        author: {
          username: author?.username || "",
          bio: author?.bio || "",
          image: author?.image || "",
          following,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
const deleteComment = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { slug, id } = req.params;
    const userId = res.locals.userId;
    if (!userId) {
      return res.status(401).json({
        errors: {
          body: [ERROR_MESSAGES.UNAUTHORIZED],
        },
      });
    }

    const article = await Article.findOne({
      where: {
        slug,
      },
    });

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    const comment = await ArticleComment.findOne({
      where: {
        id: Number(id),
        article_id: Number(article.id),
      },
    });

    if (!comment) {
      return res.status(404).json({
        errors: {
          comment: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    if (Number(comment.author_id) !== Number(userId)) {
      return res.status(403).json({
        errors: {
          comment: [ERROR_MESSAGES.FORBIDDEN],
        },
      });
    }

    await comment.destroy();
    return res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export {
  createArticleList,
  getArticle,
  getArticleFeed,
  getArticleBySlug,
  updateArticle,
  deleteArticle,
  favoriteArticle,
  unfavoriteArticle,
  getComments,
  addComment,
  deleteComment,
};
