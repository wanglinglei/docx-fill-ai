import JSZip from "jszip";

export async function getDocumentXml(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const documentXml = await zip.file("word/document.xml")?.async("text");

  if (!documentXml) {
    throw new Error("无法读取 DOCX 文档内容");
  }

  return documentXml;
}

export async function parseDocxPlaceholders(buffer: Buffer): Promise<Record<string, string>> {
  const documentXml = await getDocumentXml(buffer);
  const textContent = documentXml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const matches = textContent.match(/\{([^{}]+)\}/g) ?? [];
  const fields: Record<string, string> = {};

  for (const match of matches) {
    const key = match.replace(/[{}]/g, "").trim();
    if (key) {
      fields[key] = "";
    }
  }

  if (Object.keys(fields).length === 0) {
    throw new Error("模板中未找到可填写字段，请检查是否使用 {字段名} 占位符");
  }

  return fields;
}

export async function extractDocxText(buffer: Buffer): Promise<string> {
  const documentXml = await getDocumentXml(buffer);
  return documentXml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/\s+/g, " ")
    .trim();
}

