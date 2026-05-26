import createReport from "docx-templates";
import JSZip from "jszip";
import { saveAs } from "file-saver";

export async function getFileContent(file: File): Promise<ArrayBuffer> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsArrayBuffer(file);
    reader.onload = (event) => {
      const result = event.target?.result as ArrayBuffer | null;
      if (!result) {
        reject(new Error("文件内容为空"));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error("文件读取失败"));
  });
}

function createPageBreakParagraph(): string {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

export async function mergeDocuments(doc1: Uint8Array, doc2: Uint8Array): Promise<Uint8Array> {
  const zip1 = await JSZip.loadAsync(doc1);
  const zip2 = await JSZip.loadAsync(doc2);
  const doc1Xml = await zip1.file("word/document.xml")?.async("text");
  const doc2Xml = await zip2.file("word/document.xml")?.async("text");

  if (!doc1Xml || !doc2Xml) {
    throw new Error("无法读取文档内容");
  }

  const doc2BodyMatch = doc2Xml.match(/<w:body[^>]*>([\s\S]*?)<\/w:body>/);
  if (!doc2BodyMatch) {
    throw new Error("无法解析第二个文档内容");
  }

  const doc2Body = doc2BodyMatch[1].replace(/<w:sectPr[\s\S]*?<\/w:sectPr>/, "");
  const mergedXml = doc1Xml.replace(
    /(<w:body[^>]*>)([\s\S]*?)(<w:sectPr[\s\S]*?<\/w:sectPr>\s*<\/w:body>)/,
    `$1$2${createPageBreakParagraph()}${doc2Body}$3`,
  );

  zip1.file("word/document.xml", mergedXml);
  return await zip1.generateAsync({ type: "uint8array" });
}

export async function renderDocx(templateFile: File, data: Record<string, string>): Promise<Uint8Array> {
  const templateContent = await getFileContent(templateFile);
  return await createReport({
    template: new Uint8Array(templateContent),
    data,
    cmdDelimiter: ["{", "}"],
    noSandbox: true,
  });
}

export async function generateSingleDocument(
  records: Array<Record<string, string>>,
  templateFile: File,
  outputName: string,
): Promise<void> {
  if (records.length === 0) {
    throw new Error("没有可导出的数据");
  }

  const pages: Uint8Array[] = [];
  const templateContent = await getFileContent(templateFile);

  for (const record of records) {
    const report = await createReport({
      template: new Uint8Array(templateContent),
      data: record,
      cmdDelimiter: ["{", "}"],
      noSandbox: true,
    });
    pages.push(report);
  }

  let merged = pages[0];
  if (!merged) {
    throw new Error("首个文档生成失败");
  }

  for (let index = 1; index < pages.length; index += 1) {
    const page = pages[index];
    if (page) {
      merged = await mergeDocuments(merged, page);
    }
  }

  const blobBuffer = Uint8Array.from(merged).buffer;
  saveAs(
    new Blob([blobBuffer], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    `${outputName}.docx`,
  );
}

export async function generateMultipleDocuments(
  records: Array<Record<string, string>>,
  templateFile: File,
  outputName: string,
): Promise<void> {
  if (records.length === 0) {
    throw new Error("没有可导出的数据");
  }

  const templateContent = await getFileContent(templateFile);
  const zip = new JSZip();

  for (const [index, record] of records.entries()) {
    const report = await createReport({
      template: new Uint8Array(templateContent),
      data: record,
      cmdDelimiter: ["{", "}"],
      noSandbox: true,
    });
    const suffix = record["姓名"] || record.name || String(index + 1);
    zip.file(`${outputName}-${suffix}.docx`, report);
  }

  const content = await zip.generateAsync({ type: "blob" });
  saveAs(content, `${outputName}.zip`);
}
