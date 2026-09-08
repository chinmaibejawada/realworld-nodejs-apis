import { DataTypes, Model } from "sequelize";
import sequelize from "../config/dbconfig";

class Favorite extends Model {
  declare id: number;
  declare user_id: number;
  declare article_id: number;
}

Favorite.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    article_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: "favorites",
    timestamps: false,

    indexes: [
      {
        unique: true,
        fields: ["user_id", "article_id"],
      },
    ],
  },
);

export default Favorite;
