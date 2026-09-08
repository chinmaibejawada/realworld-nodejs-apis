import { Request, Response } from "express";
import Article from "../models/articleModel";
import Tag from "../models/tagListModel";
import ArticleTag from "../models/articleTagModel";
import User from "../models/authModel";
import Favorite from "../models/favoriteModel";
import { Op, where } from "sequelize";
import Follow from "../models/followModel";
import ArticleComment from "../models/articelCommentModel";
import { ERROR_MESSAGES } from "../constants/messages";

const createArticleList = async (req: Request, res: Response) => {
  try {
    console.log(req.headers, req.body, "cccccccccccccccccccccccccccc");

    const { title, description, body, tagList = [] } = req.body.article || {};

    // ------------------------------------
    // Validate request
    // ------------------------------------
    if (!title || !description || !body) {
      console.log("❌ 422 FROM VALIDATION");

      return res.status(422).json({
        errors: {
          article: ["is invalid"],
        },
      });
    }

    // ------------------------------------
    // Get logged-in user
    // Your authenticate middleware stores it here
    // ------------------------------------
    const userId = res.locals.userId;

    if (!userId) {
      return res.status(401).json({
        errors: {
          token: ["Unauthorized"],
        },
      });
    }

    // ------------------------------------
    // Generate slug
    // ------------------------------------
    const slug = title
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^\w-]+/g, "")
      .replace(/--+/g, "-");

    console.log("Generated slug:", slug);
    console.log("User ID:", userId);

    // ------------------------------------
    // Create article
    // ------------------------------------
    let article;

    try {
      article = await Article.create({
        slug,
        title,
        description,
        body,
        author_id: userId,
      });
    } catch (error: any) {
      console.error("ARTICLE CREATE ERROR:", error);

      // If MySQL says duplicate slug
      if (
        error.name === "SequelizeUniqueConstraintError" ||
        error.original?.code === "ER_DUP_ENTRY"
      ) {
        console.log("❌ 422 FROM VALIDATION");
        return res.status(422).json({
          errors: {
            slug: ["has already been taken"],
          },
        });
      }

      throw error;
    }

    // ------------------------------------
    // Create / find tags
    // ------------------------------------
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

    // ------------------------------------
    // Get author
    // ------------------------------------
    const author = await User.findOne({
      where: {
        id: userId,
      },
      attributes: ["username", "bio", "image"],
    });

    // ------------------------------------
    // Return response
    // ------------------------------------
    return res.status(201).json({
      article: {
        slug: article.slug,
        title: article.title,
        description: article.description,
        body: article.body,

        tagList: Array.isArray(tagList) ? tagList : [],

        createdAt: article.created_at,
        updatedAt: article.updated_at,

        favorited: false,
        favoritesCount: 0,

        author: {
          username: author?.username,
          bio: author?.bio,
          image: author?.image,
          following: false,
        },
      },
    });
  } catch (error: any) {
    console.error("CREATE ARTICLE ERROR:", error);

    return res.status(500).json({
      errors: {
        body: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
  }
};

const getArticle = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;

    const tag = req.query.tag as string | undefined;
    const author = req.query.author as string | undefined;
    const favorited = req.query.favorited as string | undefined;

    const limit = req.query.limit ? Number(req.query.limit) : 20;

    const offset = req.query.offset ? Number(req.query.offset) : 0;

    const articleWhere: any = {};

    if (author) {
      const authorUser = await User.findOne({
        where: {
          username: author,
        },
        attributes: ["id"],
      });

      if (!authorUser) {
        return res.status(200).json({
          articles: [],
          articlesCount: 0,
        });
      }

      articleWhere.author_id = authorUser.id;
    }
    if (favorited !== undefined) {
      if (!userId) {
        return res.status(200).json({
          articles: [],
          articlesCount: 0,
        });
      }

      const userFavorites = await Favorite.findAll({
        where: {
          user_id: userId,
        },
        attributes: ["article_id"],
        raw: true,
      });

      const favoriteIds = userFavorites.map(
        (favorite: any) => favorite.article_id,
      );

      if (favorited === "true") {
        if (favoriteIds.length === 0) {
          return res.status(200).json({
            articles: [],
            articlesCount: 0,
          });
        }

        articleWhere.id = {
          [Op.in]: favoriteIds,
        };
      } else {
        if (favoriteIds.length > 0) {
          articleWhere.id = {
            [Op.notIn]: favoriteIds,
          };
        }
      }
    }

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
    const authorInclude: any = {
      model: User,
      as: "author",
      attributes: ["username", "bio", "image"],
      required: true,
    };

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

    const articles = await Promise.all(
      result.rows.map(async (article: any) => {
        const favoritesCount = await Favorite.count({
          where: {
            article_id: article.id,
          },
        });

        let favoritedByUser = false;

        if (userId) {
          const favorite = await Favorite.findOne({
            where: {
              article_id: article.id,
              user_id: userId,
            },
          });

          favoritedByUser = !!favorite;
        }

        return {
          slug: article.slug,
          title: article.title,
          description: article.description,

          tagList: Array.isArray(article.tags)
            ? article.tags.map((tag: any) => tag.name)
            : [],

          createdAt: article.created_at,
          updatedAt: article.updated_at,

          favorited: favoritedByUser,
          favoritesCount,

          author: {
            username: article.author?.username || "",

            bio: article.author?.bio || "",

            image: article.author?.image || "",

            following: false,
          },
        };
      }),
    );

    return res.status(200).json({
      articles,
      articlesCount: result.count,
    });
  } catch (error) {
    console.error("GET /api/articles ERROR:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

const getArticleFeed = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;

    const limit = req.query.limit ? Number(req.query.limit) : 20;

    const offset = req.query.offset ? Number(req.query.offset) : 0;

    console.log("====================================");
    console.log("FEED USER ID:", userId);
    console.log("LIMIT:", limit);
    console.log("OFFSET:", offset);
    console.log("====================================");

    const follows = await Follow.findAll({
      where: {
        follower_id: userId,
      },
      attributes: ["following_id"],
      raw: true,
    });

    console.log("FOLLOW RECORDS:", follows);

    const followingIds = follows.map((follow: any) =>
      Number(follow.following_id),
    );

    console.log("FOLLOWING IDS:", followingIds);

    if (followingIds.length === 0) {
      return res.status(200).json({
        articles: [],
        articlesCount: 0,
      });
    }
    const result = await Article.findAndCountAll({
      where: {
        author_id: {
          [Op.in]: followingIds,
        },
      },

      include: [
        {
          model: User,
          as: "author",
          attributes: ["username", "bio", "image"],
        },

        {
          model: Tag,
          as: "tags",
          attributes: ["name"],
          through: {
            attributes: [],
          },
          required: false,
        },
      ],

      order: [["created_at", "DESC"]],

      limit,
      offset,

      distinct: true,
    });

    const articles = result.rows;
    const articlesCount = result.count;

    console.log("TOTAL FEED ARTICLES:", articlesCount);
    console.log("ARTICLES RETURNED:", articles.length);

    const formattedArticles = await Promise.all(
      articles.map(async (article: any) => {
        const favorite = await Favorite.findOne({
          where: {
            user_id: userId,
            article_id: article.id,
          },
        });
        const favoritesCount = await Favorite.count({
          where: {
            article_id: article.id,
          },
        });

        return {
          slug: article.slug,

          title: article.title,

          description: article.description,
          tagList: Array.isArray(article.tags)
            ? article.tags.map((tag: any) => tag.name)
            : [],
          createdAt: article.created_at,

          updatedAt: article.updated_at,

          favorited: !!favorite,

          favoritesCount,

          author: {
            username: article.author?.username || "",

            bio: article.author?.bio || "",

            image: article.author?.image || "",
            following: true,
          },
        };
      }),
    );

    return res.status(200).json({
      articles: formattedArticles,

      articlesCount,
    });
  } catch (error) {
    console.error("GET /api/articles/feed ERROR:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
const getArticleBySlug = async (req: Request, res: Response) => {
  try {
    const slug = req.params.slug;
    const userId = res.locals.userId;

    const article = await Article.findOne({
      where: {
        slug,
      },
      include: [
        {
          model: User,
          as: "author",
          attributes: ["username", "bio", "image"],
        },
        {
          model: Tag,
          as: "tags",
          attributes: ["name"],
          through: {
            attributes: [],
          },
          required: false,
        },
      ],
    });

    // Article not found
    if (!article) {
      return res.status(404).json({
        errors: {
          article: ["not found"],
        },
      });
    }

    let favorited = false;
    let following = false;

    if (userId) {
      const favorite = await Favorite.findOne({
        where: {
          user_id: Number(userId),
          article_id: Number(article.id),
        },
      });

      favorited = !!favorite;

      const follow = await Follow.findOne({
        where: {
          follower_id: Number(userId),
          following_id: Number(article.author_id),
        },
      });

      following = !!follow;
    }

    const favoritesCount = await Favorite.count({
      where: {
        article_id: Number(article.id),
      },
    });

    const articleData: any = article;

    return res.status(200).json({
      article: {
        slug: articleData.slug,

        title: articleData.title,

        description: articleData.description,

        body: articleData.body,

        tagList: Array.isArray(articleData.tags)
          ? articleData.tags.map((tag: any) => tag.name)
          : [],

        createdAt: articleData.created_at,

        updatedAt: articleData.updated_at,

        favorited,

        favoritesCount,

        author: {
          username: articleData.author?.username || "",

          bio: articleData.author?.bio || "",

          image: articleData.author?.image || "",

          following,
        },
      },
    });
  } catch (error) {
    console.error("GET ARTICLE BY SLUG ERROR:", error);

    return res.status(500).json({
      message: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
    });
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
      return res.status(422).json({
        errors: {
          article: [ERROR_MESSAGES.IS_INVALID],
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
      where: {
        id: existingArticle.id,
      },
      include: [
        {
          model: User,
          as: "author",
          attributes: ["username", "bio", "image"],
        },
        {
          model: Tag,
          as: "tags",
          attributes: ["name"],
          through: {
            attributes: [],
          },
          required: false,
        },
      ],
    });

    if (!updatedArticle) {
      return res.status(422).json({
        errors: {
          article: [ERROR_MESSAGES.IS_INVALID],
        },
      });
    }

    const articleData: any = updatedArticle;
    const favorite = await Favorite.findOne({
      where: {
        user_id: userId,
        article_id: articleData.id,
      },
    });
    const favoritesCount = await Favorite.count({
      where: {
        article_id: articleData.id,
      },
    });

    const following = await Follow.findOne({
      where: {
        follower_id: userId,
        following_id: articleData.author_id,
      },
    });
    return res.status(200).json({
      article: {
        slug: articleData.slug,
        title: articleData.title,
        description: articleData.description,
        body: articleData.body,

        tagList: Array.isArray(articleData.tags)
          ? articleData.tags.map((tag: any) => tag.name)
          : [],

        createdAt: articleData.created_at,
        updatedAt: articleData.updated_at,

        favorited: !!favorite,
        favoritesCount,

        author: {
          username: articleData.author?.username || "",
          bio: articleData.author?.bio || "",
          image: articleData.author?.image || "",
          following: !!following,
        },
      },
    });
  } catch (error) {
    console.error("PUT /api/articles/:slug ERROR:", error);

    return res.status(422).json({
      errors: {
        article: [ERROR_MESSAGES.IS_INVALID],
      },
    });
  }
};

const deleteArticle = async (req: Request, res: Response) => {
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
    console.error("DELETE /api/articles/:slug ERROR:", error);

    return res.status(500).json({
      errors: {
        article: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
  }
};
const favoriteArticle = async (req: Request, res: Response) => {
  try {
    const slug = req.params.slug;
    const userId = res.locals.userId;

    console.log("=================================");
    console.log("FAVORITE ARTICLE");
    console.log("userId:", userId);
    console.log("slug:", slug);
    console.log("=================================");

    if (!userId) {
      return res.status(401).json({
        errors: {
          article: [ERROR_MESSAGES.UNAUTHORIZED],
        },
      });
    }

    const article = await Article.findOne({
      where: {
        slug,
      },
      include: [
        {
          model: User,
          as: "author",
          attributes: ["username", "bio", "image"],
        },
        {
          model: Tag,
          as: "tags",
          attributes: ["name"],
          through: {
            attributes: [],
          },
          required: false,
        },
      ],
    });

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    let favorite = await Favorite.findOne({
      where: {
        user_id: Number(userId),
        article_id: Number(article.id),
      },
    });

    if (!favorite) {
      favorite = await Favorite.create({
        user_id: Number(userId),
        article_id: Number(article.id),
      });

      console.log("FAVORITE CREATED");
      console.log("user_id:", Number(userId));
      console.log("article_id:", Number(article.id));
    }

    const favoritesCount = await Favorite.count({
      where: {
        article_id: Number(article.id),
      },
    });

    const following = await Follow.findOne({
      where: {
        follower_id: Number(userId),
        following_id: Number(article.author_id),
      },
    });

    const articleData: any = article;

    return res.status(200).json({
      article: {
        slug: articleData.slug,
        title: articleData.title,
        description: articleData.description,
        body: articleData.body,

        tagList: Array.isArray(articleData.tags)
          ? articleData.tags.map((tag: any) => tag.name)
          : [],

        createdAt: articleData.created_at,
        updatedAt: articleData.updated_at,

        favorited: true,

        favoritesCount,

        author: {
          username: articleData.author?.username || "",

          bio: articleData.author?.bio || "",

          image: articleData.author?.image || "",

          following: !!following,
        },
      },
    });
  } catch (error) {
    console.error("POST /api/articles/:slug/favorite ERROR:", error);

    return res.status(500).json({
      errors: {
        article: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
  }
};

const unfavoriteArticle = async (req: Request, res: Response) => {
  try {
    const slug = req.params.slug;
    const userId = res.locals.userId;

    if (!userId) {
      return res.status(401).json({
        errors: {
          article: [ERROR_MESSAGES.UNAUTHORIZED],
        },
      });
    }

    const article = await Article.findOne({
      where: {
        slug,
      },
      include: [
        {
          model: User,
          as: "author",
          attributes: ["username", "bio", "image"],
        },
        {
          model: Tag,
          as: "tags",
          attributes: ["name"],
          through: {
            attributes: [],
          },
          required: false,
        },
      ],
    });

    if (!article) {
      return res.status(404).json({
        errors: {
          article: [ERROR_MESSAGES.NOT_FOUND],
        },
      });
    }

    const favorite = await Favorite.findOne({
      where: {
        user_id: Number(userId),
        article_id: Number(article.id),
      },
    });

    if (favorite) {
      await favorite.destroy();

      console.log("FAVORITE DELETED");
      console.log("user_id:", Number(userId));
      console.log("article_id:", Number(article.id));
    }

    const favoritesCount = await Favorite.count({
      where: {
        article_id: Number(article.id),
      },
    });

    const following = await Follow.findOne({
      where: {
        follower_id: Number(userId),
        following_id: Number(article.author_id),
      },
    });

    const articleData: any = article;

    return res.status(200).json({
      article: {
        slug: articleData.slug,
        title: articleData.title,
        description: articleData.description,
        body: articleData.body,

        tagList: Array.isArray(articleData.tags)
          ? articleData.tags.map((tag: any) => tag.name)
          : [],

        createdAt: articleData.created_at,
        updatedAt: articleData.updated_at,

        favorited: false,

        favoritesCount,

        author: {
          username: articleData.author?.username || "",

          bio: articleData.author?.bio || "",

          image: articleData.author?.image || "",

          following: !!following,
        },
      },
    });
  } catch (error) {
    console.error("DELETE /api/articles/:slug/favorite ERROR:", error);

    return res.status(500).json({
      errors: {
        article: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
  }
};

const getComments = async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const userId = res.locals.userId;

    console.log("=================================");
    console.log("GET COMMENTS");
    console.log("slug:", slug);
    console.log("userId:", userId);
    console.log("=================================");

    // Find article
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

    console.log("Article ID:", article.id);

    const comments = await ArticleComment.findAll({
      where: {
        article_id: Number(article.id),
      },
      order: [["created_at", "DESC"]],
    });

    console.log("Comments count:", comments.length);

    const formattedComments = await Promise.all(
      comments.map(async (comment: any) => {
        const author = await User.findOne({
          where: {
            id: Number(comment.author_id),
          },
          attributes: ["username", "bio", "image"],
        });

        let following = false;

        if (userId && Number(userId) !== Number(comment.author_id)) {
          const follow = await Follow.findOne({
            where: {
              follower_id: Number(userId),
              following_id: Number(comment.author_id),
            },
          });

          following = !!follow;
        }

        return {
          id: comment.id,
          createdAt: comment.created_at,
          updatedAt: comment.updated_at,
          body: comment.body,
          author: {
            username: author?.username || "",
            bio: author?.bio || "",
            image: author?.image || "",
            following,
          },
        };
      }),
    );

    return res.status(200).json({
      comments: formattedComments,
    });
  } catch (error) {
    console.error("=================================");
    console.error("GET COMMENTS ERROR:");
    console.error(error);
    console.error("=================================");

    return res.status(500).json({
      errors: {
        comments: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
  }
};
const addComment = async (req: Request, res: Response) => {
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
          body: [ERROR_MESSAGES.IS_INVALID],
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
    console.error("POST /api/articles/:slug/comments ERROR:", error);

    return res.status(500).json({
      errors: {
        comment: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
  }
};
const deleteComment = async (req: Request, res: Response) => {
  try {
    const { slug, id } = req.params;
    const userId = res.locals.userId;

    console.log("=================================");
    console.log("DELETE COMMENT");
    console.log("slug:", slug);
    console.log("comment id:", id);
    console.log("userId:", userId);
    console.log("=================================");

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

    console.log("COMMENT DELETED");
    console.log("comment id:", comment.id);

    return res.status(204).send();
  } catch (error) {
    console.error("=================================");
    console.error("DELETE COMMENT ERROR:");
    console.error(error);
    console.error("=================================");

    return res.status(500).json({
      errors: {
        comment: [ERROR_MESSAGES.INTERNAL_SERVER_ERROR],
      },
    });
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
