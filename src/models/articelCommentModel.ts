import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../config/dbconfig";

interface CommentAttributes {
  id: number;
  body: string;
  article_id: number;
  author_id: number;
  created_at?: Date;
  updated_at?: Date;
}

interface CommentCreationAttributes extends Optional<CommentAttributes, "id"> {}

class ArticleComment
  extends Model<CommentAttributes, CommentCreationAttributes>
  implements CommentAttributes
{
  public id!: number;
  public body!: string;
  public article_id!: number;
  public author_id!: number;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

ArticleComment.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    body: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    article_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    author_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: "comments",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);

export default ArticleComment;
