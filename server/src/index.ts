import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { dataRouter } from "./routes/data.js";
import { templateRouter } from "./routes/template.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/template", templateRouter);
app.use("/api/data", dataRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = error instanceof Error ? error.message : "服务异常";
  res.status(500).json({ message });
});

app.listen(port, () => {
  console.log(`server listening on http://localhost:${port}`);
});

