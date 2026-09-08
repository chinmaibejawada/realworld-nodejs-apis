import { DataTypes, Model } from "sequelize";
import sequelize from "../config/dbconfig";

class ArticleTag extends Model {
  declare id: number;
  declare article_id: number;
  declare tag_id: number;
}

ArticleTag.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    article_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    tag_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: "article_tags",
    timestamps: false,
  },
);

export default ArticleTag;
