import { Router } from "express";
import authenticate from "../middleware/authMiddleware";
import { optionallyAuthenticate } from "../middleware/authMiddleware";
import {
  addComment,
  createArticleList,
  deleteArticle,
  deleteComment,
  favoriteArticle,
  getArticle,
  getArticleBySlug,
  getArticleFeed,
  getComments,
  unfavoriteArticle,
  updateArticle,
} from "../controllers/articleController";
import { validatarticle } from "../middleware/validationMiddleware";
const articleRouter = Router();
articleRouter.post(
  "/articles",
  authenticate,
  validatarticle,
  createArticleList,
);
articleRouter.get("/articles", optionallyAuthenticate, getArticle);
articleRouter.get("/articles/feed", authenticate, getArticleFeed);
articleRouter.get("/articles/:slug", optionallyAuthenticate, getArticleBySlug);
articleRouter.put("/articles/:slug", authenticate, updateArticle);
articleRouter.delete("/articles/:slug", authenticate, deleteArticle);
articleRouter.post("/articles/:slug/favorite", authenticate, favoriteArticle);
articleRouter.delete(
  "/articles/:slug/favorite",
  authenticate,
  unfavoriteArticle,
);
articleRouter.get("/articles/:slug/comments", getComments);
articleRouter.post("/articles/:slug/comments", authenticate, addComment);
articleRouter.delete(
  "/articles/:slug/comments/:id",
  authenticate,
  deleteComment,
);
export default articleRouter;
