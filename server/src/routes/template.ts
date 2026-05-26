import { Router } from "express";
import multer from "multer";
import { parseDocxPlaceholders } from "../utils/docx.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

export const templateRouter = Router();

templateRouter.post("/parse", upload.single("template"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "请上传模板文档" });
    }

    if (!req.file.originalname.toLowerCase().endsWith(".docx")) {
      return res.status(400).json({ message: "仅支持上传 .docx 模板" });
    }

    const fields = await parseDocxPlaceholders(req.file.buffer);
    return res.json({ fields });
  } catch (error) {
    const message = error instanceof Error ? error.message : "模板解析失败";
    return res.status(400).json({ message });
  }
});

