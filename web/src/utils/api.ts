export async function parseTemplate(file: File): Promise<Record<string, string>> {
  const formData = new FormData();
  formData.append("template", file);

  const response = await fetch("/api/template/parse", {
    method: "POST",
    body: formData,
  });

  const payload = (await response.json()) as { fields?: Record<string, string>; message?: string };
  if (!response.ok || !payload.fields) {
    throw new Error(payload.message || "模板解析失败");
  }

  return payload.fields;
}

export async function generateRecords(params: {
  sampleFile: File;
  templateJson: string;
  selectedNames: string[];
  templateFields: Record<string, string>;
}): Promise<Array<Record<string, string>>> {
  const formData = new FormData();
  formData.append("sampleFile", params.sampleFile);
  formData.append("templateJson", params.templateJson);
  formData.append("selectedNames", JSON.stringify(params.selectedNames));
  formData.append("templateFields", JSON.stringify(params.templateFields));

  const response = await fetch("/api/data/generate", {
    method: "POST",
    body: formData,
  });

  const payload = (await response.json()) as {
    records?: Array<Record<string, string>>;
    message?: string;
  };

  if (!response.ok || !payload.records) {
    throw new Error(payload.message || "批量生成失败");
  }

  return payload.records;
}

