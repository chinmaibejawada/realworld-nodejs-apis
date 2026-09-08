import Article from "./articleModel";
import ArticleTag from "./articleTagModel";
import User from "./authModel";
import Favorite from "./favoriteModel";
import Tag from "./tagListModel";
import Follow from "./followModel";
import ArticleComment from "./articelCommentModel";

Article.belongsToMany(Tag, {
  through: ArticleTag,
  foreignKey: "article_id",
  otherKey: "tag_id",
  as: "tags",
});

Tag.belongsToMany(Article, {
  through: ArticleTag,
  foreignKey: "tag_id",
  otherKey: "article_id",
  as: "articles",
});

ArticleTag.belongsTo(Article, {
  foreignKey: "article_id",
  as: "article",
});

ArticleTag.belongsTo(Tag, {
  foreignKey: "tag_id",
  as: "tag",
});

Article.belongsTo(User, {
  foreignKey: "author_id",
  as: "author",
});

User.hasMany(Article, {
  foreignKey: "author_id",
  as: "articles",
});

User.belongsToMany(Article, {
  through: Favorite,
  foreignKey: "user_id",
  otherKey: "article_id",
  as: "favoriteArticles",
});

Article.belongsToMany(User, {
  through: Favorite,
  foreignKey: "article_id",
  otherKey: "user_id",
  as: "favoritedBy",
});

Favorite.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

Favorite.belongsTo(Article, {
  foreignKey: "article_id",
  as: "article",
});

User.hasMany(Follow, {
  foreignKey: "follower_id",
  as: "following",
});

User.hasMany(Follow, {
  foreignKey: "following_id",
  as: "followers",
});

Follow.belongsTo(User, {
  foreignKey: "follower_id",
  as: "follower",
});

Follow.belongsTo(User, {
  foreignKey: "following_id",
  as: "followingUser",
});

Article.hasMany(ArticleComment, {
  foreignKey: "article_id",
  as: "comments",
});

ArticleComment.belongsTo(Article, {
  foreignKey: "article_id",
  as: "article",
});

User.hasMany(ArticleComment, {
  foreignKey: "author_id",
  as: "comments",
});

ArticleComment.belongsTo(User, {
  foreignKey: "author_id",
  as: "author",
});
