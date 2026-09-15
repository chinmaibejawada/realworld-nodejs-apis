import { Router } from "express";
import { getTags } from "../controllers/tagController";

const tagRouter = Router();

tagRouter.get("/tags", getTags);

export default tagRouter;
