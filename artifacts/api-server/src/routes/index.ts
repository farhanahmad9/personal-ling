import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import vocabularyRouter from "./vocabulary";
import lessonsRouter from "./lessons";
import quizResultsRouter from "./quizResults";
import openaiConversationsRouter from "./openai/conversations";
import translateRouter from "./translate";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(vocabularyRouter);
router.use(lessonsRouter);
router.use(quizResultsRouter);
router.use(openaiConversationsRouter);
router.use(translateRouter);

export default router;
