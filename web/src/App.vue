<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import type { UploadFile } from "element-plus";
import { defaultPeopleOptions } from "./config/people";
import { parseTemplate, generateRecords } from "./utils/api";
import { generateMultipleDocuments, generateSingleDocument } from "./utils/docx";

type RecordItem = Record<string, string>;

const templateFile = ref<File | null>(null);
const sampleFile = ref<File | null>(null);
const templateFields = ref<Record<string, string>>({});
const jsonText = ref("{\n  \n}");
const selectedNames = ref<string[]>([]);
const generatedRecords = ref<RecordItem[]>([]);
const exportMode = ref<"single" | "multiple">("single");
const outputName = ref("批量生成文档");
const loading = ref({
  parsing: false,
  generating: false,
  exporting: false,
});

const hasTemplate = computed(() => Object.keys(templateFields.value).length > 0);
const tableColumns = computed(() => {
  const firstRecord = generatedRecords.value[0];
  return firstRecord ? Object.keys(firstRecord) : Object.keys(templateFields.value);
});

function handleTemplateChange(file: File) {
  templateFile.value = file;
}

function handleSampleChange(file: File) {
  sampleFile.value = file;
}

function onTemplateUploadChange(uploadFile: UploadFile) {
  if (uploadFile.raw) {
    handleTemplateChange(uploadFile.raw);
  }
}

function onSampleUploadChange(uploadFile: UploadFile) {
  if (uploadFile.raw) {
    handleSampleChange(uploadFile.raw);
  }
}

function getParsedJson(): Record<string, string> {
  const parsed = JSON.parse(jsonText.value) as unknown;
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new Error("结构化 JSON 必须是对象");
  }

  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    normalized[key] = typeof value === "string" ? value : String(value ?? "");
  }

  return normalized;
}

function formatJson() {
  try {
    jsonText.value = JSON.stringify(getParsedJson(), null, 2);
    ElMessage.success("JSON 已格式化");
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "JSON 格式错误");
  }
}

async function parseCurrentTemplate() {
  if (!templateFile.value) {
    ElMessage.warning("请先上传模板文档");
    return;
  }

  loading.value.parsing = true;
  try {
    const fields = await parseTemplate(templateFile.value);
    templateFields.value = fields;
    jsonText.value = JSON.stringify(fields, null, 2);
    generatedRecords.value = [];
    ElMessage.success("模板解析成功");
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "模板解析失败");
  } finally {
    loading.value.parsing = false;
  }
}

async function batchGenerate() {
  if (!hasTemplate.value) {
    ElMessage.warning("请先解析模板");
    return;
  }

  if (!sampleFile.value) {
    ElMessage.warning("请上传示例文档");
    return;
  }

  if (selectedNames.value.length === 0) {
    ElMessage.warning("请至少选择一个人员");
    return;
  }

  loading.value.generating = true;
  try {
    const parsedJson = getParsedJson();
    const records = await generateRecords({
      sampleFile: sampleFile.value,
      templateJson: JSON.stringify(parsedJson),
      selectedNames: selectedNames.value,
      templateFields: templateFields.value,
    });

    generatedRecords.value = records;
    jsonText.value = JSON.stringify(parsedJson, null, 2);
    ElMessage.success("批量生成完成");
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "批量生成失败");
  } finally {
    loading.value.generating = false;
  }
}

async function exportDocuments() {
  if (!templateFile.value) {
    ElMessage.warning("模板文件不存在，请重新上传");
    return;
  }

  if (generatedRecords.value.length === 0) {
    ElMessage.warning("请先生成并确认表格数据");
    return;
  }

  loading.value.exporting = true;
  try {
    if (exportMode.value === "single") {
      await generateSingleDocument(generatedRecords.value, templateFile.value, outputName.value);
    } else {
      await generateMultipleDocuments(generatedRecords.value, templateFile.value, outputName.value);
    }
    ElMessage.success("文档导出完成");
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "文档导出失败");
  } finally {
    loading.value.exporting = false;
  }
}
</script>

<template>
  <div class="page-shell">
    <section class="hero">
      <div>
        <p class="eyebrow">Node + LangChain + Tongyi + Vue3</p>
        <h1>DOCX 模版批量填充工作台</h1>
        <p class="hero-copy">
          上传模版文档，提取字段并编辑结构化 JSON，再结合示例文档为多个人员生成完整内容，最后在浏览器里直接导出 DOCX。
        </p>
      </div>
    </section>

    <section class="panel-grid">
      <article class="panel">
        <div class="panel-header">
          <h2>1. 模版解析</h2>
          <el-button type="primary" :loading="loading.parsing" @click="parseCurrentTemplate">
            解析模版
          </el-button>
        </div>
        <div class="upload-row">
          <el-upload
            :auto-upload="false"
            :show-file-list="false"
            accept=".docx"
            :on-change="onTemplateUploadChange"
          >
            <el-button>上传模版 DOCX</el-button>
          </el-upload>
          <span class="file-name">{{ templateFile?.name || "未选择文件" }}</span>
        </div>
      </article>

      <article class="panel">
        <div class="panel-header">
          <h2>2. 结构化 JSON</h2>
          <el-button @click="formatJson">格式化 JSON</el-button>
        </div>
        <el-input
          v-model="jsonText"
          type="textarea"
          :rows="16"
          placeholder="解析后的 JSON 会显示在这里，可直接编辑"
        />
      </article>
    </section>

    <section class="panel-grid">
      <article class="panel">
        <div class="panel-header">
          <h2>3. 批量生成</h2>
          <el-button type="primary" :loading="loading.generating" @click="batchGenerate">
            生成每人数据
          </el-button>
        </div>
        <div class="controls">
          <el-select
            v-model="selectedNames"
            multiple
            collapse-tags
            collapse-tags-tooltip
            placeholder="选择人员"
          >
            <el-option
              v-for="person in defaultPeopleOptions"
              :key="person"
              :label="person"
              :value="person"
            />
          </el-select>
          <el-upload
            :auto-upload="false"
            :show-file-list="false"
            accept=".docx"
            :on-change="onSampleUploadChange"
          >
            <el-button>上传示例 DOCX</el-button>
          </el-upload>
          <span class="file-name">{{ sampleFile?.name || "未选择示例文件" }}</span>
        </div>
      </article>

      <article class="panel">
        <div class="panel-header">
          <h2>4. 导出设置</h2>
          <el-button type="success" :loading="loading.exporting" @click="exportDocuments">
            生成文档
          </el-button>
        </div>
        <div class="controls controls-compact">
          <el-radio-group v-model="exportMode">
            <el-radio-button label="single">单个文档</el-radio-button>
            <el-radio-button label="multiple">多个文档</el-radio-button>
          </el-radio-group>
          <el-input v-model="outputName" placeholder="输出文件名" />
        </div>
      </article>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2>5. 结果预览</h2>
        <span class="muted">表格内容可直接修改，导出时使用这里的最终结果</span>
      </div>
      <el-table :data="generatedRecords" border empty-text="暂无数据">
        <el-table-column
          v-for="column in tableColumns"
          :key="column"
          :label="column"
          :min-width="180"
        >
          <template #default="{ row }">
            <el-input v-model="row[column]" type="textarea" :rows="2" />
          </template>
        </el-table-column>
      </el-table>
    </section>
  </div>
</template>
