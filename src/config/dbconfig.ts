import { Sequelize } from "sequelize";
import "dotenv/config";
import env from "./env";

const sequelize = new Sequelize("realworldApis", "root", env.dbPassword, {
  host: "localhost",
  dialect: "mysql",
});
export default sequelize;
