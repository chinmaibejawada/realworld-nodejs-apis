import express from "express";
import authrouter from "./routes/authRouters";
import sequelize from "./config/dbconfig";
import userRouter from "./routes/userRouters";
import env from "./config/env";
import profileRouter from "./routes/profileRoutes";
import articleRouter from "./routes/articleRoutes";
import tagRouter from "./routes/tagRoutes";
import "./models/associations";

const app = express();

const PORT = env.port;
app.use(express.json());
app.use("/api", authrouter);
app.use("/api", userRouter);
app.use("/api", profileRouter);
app.use("/api", articleRouter);
app.use("/api", tagRouter);

const startServer = async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Error starting server:", error);
  }
};
startServer();
