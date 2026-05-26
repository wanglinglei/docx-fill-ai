import { Router } from "express";
import multer from "multer";
import { generateStructuredData } from "../services/tongyi.js";
import { extractDocxText } from "../utils/docx.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

export const dataRouter = Router();

dataRouter.post("/generate", upload.single("sampleFile"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "请上传示例文档" });
    }

    const { templateJson, selectedNames, templateFields } = req.body;

    if (!templateJson || !selectedNames || !templateFields) {
      return res.status(400).json({ message: "缺少必要参数" });
    }

    const parsedTemplateJson = JSON.parse(templateJson) as Record<string, unknown>;
    const parsedSelectedNames = JSON.parse(selectedNames) as string[];
    const parsedTemplateFields = JSON.parse(templateFields) as Record<string, string>;

    if (!Array.isArray(parsedSelectedNames) || parsedSelectedNames.length === 0) {
      return res.status(400).json({ message: "请至少选择一个人员" });
    }

    const sampleText = await extractDocxText(req.file.buffer);
    const records = await generateStructuredData({
      sampleText,
      templateFields: parsedTemplateFields,
      templateJson: parsedTemplateJson,
      selectedNames: parsedSelectedNames,
    });

    return res.json({ records });
  } catch (error) {
    const message = error instanceof Error ? error.message : "批量生成失败";
    return res.status(500).json({ message });
  }
});

