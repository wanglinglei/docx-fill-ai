import { ChatAlibabaTongyi } from "@langchain/community/chat_models/alibaba_tongyi";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import type { GenerateDataResult, TemplateFields } from "../types/docx.js";

const resultItemSchema = z.record(z.string(), z.string());
const resultSchema = z.array(resultItemSchema);

function buildPrompt(
  templateFields: TemplateFields,
  baseTemplate: Record<string, unknown>,
  names: string[],
  sampleText: string,
): string {
  return [
    "你要根据示例文档内容，为每个人员生成一份结构化数据。",
    "要求：",
    "1. 输出必须是 JSON 数组，数组长度与人员数量一致。",
    "2. 每个对象必须包含模板里的全部字段，禁止新增无关字段。",
    "3. baseTemplate 中已有非空值的字段必须原样保留，不能改写。",
    "4. 姓名字段如果存在，必须填写为当前人员姓名。",
    "5. 空字符串字段需要结合示例文档的完整内容风格和语义进行补全。",
    "6. 不要输出解释性文本，只返回结构化结果。",
    "",
    `模板字段: ${JSON.stringify(Object.keys(templateFields), null, 2)}`,
    `基础模板: ${JSON.stringify(baseTemplate, null, 2)}`,
    `人员列表: ${JSON.stringify(names, null, 2)}`,
    "示例文档内容:",
    sampleText,
  ].join("\n");
}

function mergeFixedValues(
  templateJson: Record<string, unknown>,
  generated: GenerateDataResult,
  personName: string,
): GenerateDataResult {
  const merged: GenerateDataResult = {};

  for (const [key, value] of Object.entries(templateJson)) {
    const stringValue = typeof value === "string" ? value : value == null ? "" : String(value);
    const generatedValue = generated[key] ?? "";
    merged[key] = stringValue.trim() !== "" ? stringValue : String(generatedValue ?? "");
  }

  if ("姓名" in merged) {
    merged["姓名"] = personName;
  }

  if ("name" in merged) {
    merged.name = personName;
  }

  return merged;
}

export async function generateStructuredData(params: {
  sampleText: string;
  templateFields: TemplateFields;
  templateJson: Record<string, unknown>;
  selectedNames: string[];
}): Promise<GenerateDataResult[]> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  const modelName = process.env.TONGYI_MODEL || "qwen-plus";

  if (!apiKey) {
    throw new Error("缺少 DASHSCOPE_API_KEY 环境变量");
  }

  const model = new ChatAlibabaTongyi({
    alibabaApiKey: apiKey,
    modelName,
    temperature: 0.3,
  });

  const structuredModel = model.withStructuredOutput(resultSchema);
  const response = await structuredModel.invoke([
    new SystemMessage("你是一个严谨的文档结构化助手，必须返回满足要求的 JSON 数组。"),
    new HumanMessage(
      buildPrompt(
        params.templateFields,
        params.templateJson,
        params.selectedNames,
        params.sampleText,
      ),
    ),
  ]);

  if (response.length !== params.selectedNames.length) {
    throw new Error("模型返回的数据条数和人员数量不一致");
  }

  return response.map((item: GenerateDataResult, index: number) => {
    const personName = params.selectedNames[index] ?? "";
    const normalizedItem: GenerateDataResult = {};

    for (const key of Object.keys(params.templateFields)) {
      normalizedItem[key] = typeof item[key] === "string" ? item[key] : String(item[key] ?? "");
    }

    return mergeFixedValues(params.templateJson, normalizedItem, personName);
  });
}
