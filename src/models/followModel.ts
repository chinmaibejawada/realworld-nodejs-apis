import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../config/dbconfig";

interface FollowAttributes {
  id: number;
  follower_id: number;
  following_id: number;
  created_at?: Date;
  updated_at?: Date;
}

interface FollowCreationAttributes extends Optional<FollowAttributes, "id"> {}

class Follow
  extends Model<FollowAttributes, FollowCreationAttributes>
  implements FollowAttributes
{
  public id!: number;
  public follower_id!: number;
  public following_id!: number;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

Follow.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    follower_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    following_id: {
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
    tableName: "follows",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);

export default Follow;
