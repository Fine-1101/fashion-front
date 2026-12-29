<script setup>
import { computed, nextTick, ref, watch } from "vue";
import FeatureReview from "./FeatureReview.vue";
import { useRoute, useRouter } from "vue-router";
import {
  FolderOpen,
  ScanSearch,
  Files,
  Image as ImageIcon,
  RefreshCw,
  Download,
  AlertTriangle,
} from "lucide-vue-next";
import {
  listImageBatches,
  getImageBatch,
  uploadImageBatch,
  recognizeImages,
  previewImages,
  confirmImageRule,
  executeImages,
  reviewImageFeatures,
} from "../../api/image.js";

defineProps({ run: Object });
const route = useRoute();
const router = useRouter();
const runId = computed(() => String(route.query.runId || ""));
const batchId = computed(() => String(route.query.batchId || ""));
const batch = ref(null),
  batches = ref([]),
  busy = ref(""),
  loading = ref(false);
const error = ref(""),
  notice = ref(""),
  files = ref([]),
  skippedFiles = ref(0);
const sourceRef = ref(""),
  authorizedBy = ref(""),
  authorized = ref(false),
  outputFolder = ref(""),
  picker = ref(null);
const executionConfirmed = ref(false),
  filterCategory = ref(""),
  filterState = ref("");
const editor = ref(""),
  answer = ref(""),
  confirmedBy = ref(""),
  directions = ref([]),
  shotTypes = ref([]);
const largeImage = ref(null),
  imageDialog = ref(null);
const reviewImage = ref(null);
let loadSequence = 0;
const categoryNames = {
  yz: "主图",
  yc: "颜色图",
  ya: "海报",
  yo: "模特展示",
  yk: "面料",
  yb: "商品指数",
  o: "配件",
};
const stateNames = {
  PREVIEW: "待复制",
  MISSING: "缺图 / 待确认",
  SKIPPED: "已跳过",
  CONFLICT: "存在冲突",
  COMPLETED: "已完成",
};
const recognitionNames = {
  PENDING: "待识别",
  SUCCESS: "识别成功",
  FAILED: "识别失败",
  SKIPPED: "已有标准命名",
};
const stageNames = {
  IMPORTED: "已导入",
  RECOGNIZING: "识别中",
  RECOGNIZED: "识别完成",
  REVIEWED: "已复核，需重新预览",
  RECOGNIZED_WITH_ERRORS: "部分识别失败",
  RULES_UPDATED: "规则已更新，需重新预览",
  PREVIEWED: "已生成预览",
  PARTIAL: "部分完成",
  COMPLETED: "已完成",
};
const directionNames = {
  FRONT: "正面",
  SIDE: "侧面",
  BACK: "背面",
  OBLIQUE: "斜侧面",
  UNKNOWN: "方向不明",
};
const shotNames = {
  UPPER: "上半身",
  FULL: "全身",
  LOWER: "下半身",
  DETAIL: "细节",
  OTHER: "其他景别",
};
const categories = computed(
  () =>
    batch.value?.categories ||
    Object.entries(categoryNames).map(([code, label]) => ({ code, label })),
);
const mappings = computed(() =>
  (batch.value?.mappings || []).filter(
    (row) =>
      (!filterCategory.value || row.category === filterCategory.value) &&
      (!filterState.value || row.state === filterState.value),
  ),
);
const imageById = computed(() =>
  Object.fromEntries(
    (batch.value?.images || []).map((image) => [image.imageId, image]),
  ),
);
const completed = computed(() => (batch.value?.counts.COMPLETED || 0) > 0);
const colorLocked = computed(() =>
  batch.value?.mappings.some(
    (row) =>
      row.category === "yc" &&
      (row.state === "COMPLETED" || row.reason.startsWith("已输出文件")),
  ),
);
const pending = computed(() =>
  batch.value?.images.some(
    (image) => image.features.recognitionState === "PENDING",
  ),
);
const failed = computed(
  () =>
    batch.value?.images.filter(
      (image) => image.features.recognitionState === "FAILED",
    ).length || 0,
);
const totalSize = computed(() =>
  (files.value.reduce((sum, file) => sum + file.size, 0) / 1048576).toFixed(1),
);
const selectedDirectory = computed(
  () => files.value[0]?.webkitRelativePath?.split("/")[0] || "",
);
const hasPoster = computed(() =>
  batch.value?.images.some((image) =>
    /^ya(?:\(\d+\))?\.(jpe?g|png|webp)$/i.test(
      image.relativePath.split("/").pop(),
    ),
  ),
);
function applyBatch(value) {
  if (value.previewToken !== batch.value?.previewToken)
    executionConfirmed.value = false;
  batch.value = value;
}
watch(
  () => [runId.value, batchId.value],
  async ([run, id], [previousRun] = []) => {
    const sequence = ++loadSequence;
    batch.value = null;
    error.value = "";
    notice.value = "";
    executionConfirmed.value = false;
    editor.value = "";
    reviewImage.value = null;
    if (run !== previousRun) {
      files.value = [];
      batches.value = [];
      authorized.value = false;
      filterCategory.value = "";
      filterState.value = "";
    }
    if (!run) return;
    if (!/^\d+$/.test(run) || (id && !/^\d+$/.test(id))) {
      error.value = "任务或批次编号格式不正确。";
      return;
    }
    loading.value = true;
    try {
      const [items, detail] = await Promise.all([
        listImageBatches(run),
        id ? getImageBatch(run, id) : null,
      ]);
      if (sequence !== loadSequence) return;
      batches.value = items;
      if (detail) applyBatch(detail);
    } catch (failure) {
      if (sequence === loadSequence) error.value = failure.message;
    } finally {
      if (sequence === loadSequence) loading.value = false;
    }
  },
  { immediate: true },
);
function chooseFiles(event) {
  const selected = Array.from(event.target.files || []);
  files.value = selected.filter((file) =>
    /\.(jpe?g|png|webp)$/i.test(file.name),
  );
  skippedFiles.value = selected.length - files.value.length;
  error.value = "";
  notice.value = "";
  event.target.value = "";
}
async function perform(name, action) {
  if (busy.value) return;
  const run = runId.value,
    id = batchId.value;
  busy.value = name;
  error.value = "";
  notice.value = "";
  try {
    await action(run, id);
  } catch (failure) {
    if (runId.value === run && batchId.value === id)
      error.value = failure.message;
  } finally {
    busy.value = "";
  }
}
async function upload() {
  await perform("导入图片", async (run) => {
    if (files.value.length > 200)
      throw new Error("每批最多导入 200 张图片，请缩小选择范围。");
    if (files.value.some((file) => file.size > 20 * 1048576))
      throw new Error("单张图片不得超过 20 MB。");
    if (files.value.reduce((sum, file) => sum + file.size, 0) > 512 * 1048576)
      throw new Error("每批图片总大小不得超过 512 MB。");
    const form = new FormData();
    for (const file of files.value) {
      form.append("files", file, file.name);
      form.append("relativePaths", file.webkitRelativePath || file.name);
    }
    form.append("sourceRef", sourceRef.value);
    form.append("authorizedBy", authorizedBy.value);
    form.append("authorized", String(authorized.value));
    if (outputFolder.value.trim())
      form.append("outputFolder", outputFolder.value.trim());
    const result = await uploadImageBatch(run, form);
    if (runId.value !== run) return;
    files.value = [];
    await router.replace({
      query: { ...route.query, batchId: result.batchId },
    });
    applyBatch(result);
    notice.value = `已导入 ${result.images.length} 张图片，目录层级已保留。`;
  });
}
async function recognize() {
  await perform("识别图片", async (run, id) => {
    const result = await recognizeImages(run, id);
    if (runId.value !== run || batchId.value !== id) return;
    applyBatch(result.batch);
    notice.value = `本次识别成功 ${result.newlyRecognized} 张，失败 ${result.failed} 张，复用已有记录 ${result.reused} 张。`;
  });
}
async function preview() {
  await perform("生成预览", async (run, id) => {
    const result = await previewImages(run, id);
    if (runId.value !== run || batchId.value !== id) return;
    applyBatch(result);
    notice.value = "映射已保存。请核对缺图、跳过和冲突，再确认输出。";
  });
}
async function execute() {
  const token = batch.value?.previewToken;
  if (!executionConfirmed.value || !token) return;
  await perform("输出副本", async (run, id) => {
    const result = await executeImages(run, id, token);
    if (runId.value !== run || batchId.value !== id) return;
    applyBatch(result.batch);
    notice.value = `本次复制 ${result.copied} 张，核对已完成 ${result.alreadyCompleted} 张，冲突 ${result.conflicts} 项。`;
    if (result.failures.length) error.value = result.failures.join("；");
  });
}
async function refresh() {
  await perform("刷新批次", async (run, id) => {
    const result = await getImageBatch(run, id);
    if (runId.value === run && batchId.value === id) applyBatch(result);
  });
}
function editRule(code) {
  editor.value = code;
  const latest = batch.value?.options.clarifications
    .filter((item) => item.code === code)
    .at(-1);
  answer.value = latest?.answer || "";
  confirmedBy.value = "";
  directions.value = latest?.directions || [];
  shotTypes.value = latest?.shotTypes || [];
}
async function confirmRule() {
  const code = editor.value;
  const input = {
    answer: answer.value,
    confirmedBy: confirmedBy.value,
    directions: directions.value,
    shotTypes: shotTypes.value,
  };
  await perform("保存澄清", async (run, id) => {
    const result = await confirmImageRule(run, id, code, input);
    if (runId.value !== run || batchId.value !== id) return;
    applyBatch(result);
    editor.value = "";
    notice.value = "已保留确认记录，旧预览已失效，请重新生成映射。";
  });
}
function featuresText(feature) {
  if (!feature) return "—";
  if (feature.recognitionState !== "SUCCESS")
    return feature.failureReason || recognitionNames[feature.recognitionState];
  return [
    feature.hasPerson ? "有人物" : "无人物",
    directionNames[feature.direction],
    shotNames[feature.shotType],
    feature.isFlatLay ? "平铺" : "",
    feature.isFabricDetail ? "面料特写" : "",
    ...feature.accessories,
  ]
    .filter(Boolean)
    .join(" · ");
}
async function editFeatures(image) {
  reviewImage.value = image;
  await nextTick();
  document
    .querySelector(".feature-review")
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}
async function saveFeatureReview(input) {
  const imageId = reviewImage.value.imageId;
  await perform("保存特征复核", async (run, id) => {
    const result = await reviewImageFeatures(run, id, imageId, input);
    if (runId.value !== run || batchId.value !== id) return;
    applyBatch(result);
    reviewImage.value = null;
    notice.value = "特征复核已保存，原模型记录保留，请重新生成预览。";
  });
}
function openImage(image) {
  largeImage.value = image;
  imageDialog.value?.showModal();
}
function downloadReport() {
  if (!batch.value) return;
  const report = { exportedAt: new Date().toISOString(), ...batch.value };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `image-batch-${batch.value.batchId}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<template>
  <div class="image-page">
    <div class="row title">
      <div>
        <h1>图片处理</h1>
        <p class="subtitle">按特征选图，先预览再输出，保留每一张原图。</p>
      </div>
      <span class="tag">P01–P10</span>
    </div>
    <div v-if="!runId" class="card onboarding">
      <FolderOpen />
      <h2>从一个任务开始</h2>
      <p>点击右上角“新建任务”，再选择需要整理的图片文件夹。</p>
    </div>
    <template v-else>
      <div v-if="error" class="message failure" role="alert">{{ error }}</div>
      <div v-if="notice" class="message success" role="status">
        {{ notice }}
      </div>
      <section class="card panel">
        <div class="section-title">
          <span class="step-number">1</span>
          <h2>选择图片与登记来源</h2>
        </div>
        <p class="hint">
          支持
          JPG、PNG、WebP，包含所选文件夹的全部子目录。请单独选择业务图片目录，避开缩略拼图和输出文件。
        </p>
        <input
          ref="picker"
          class="file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          webkitdirectory
          directory
          multiple
          aria-label="图片文件夹"
          @change="chooseFiles"
        />
        <div class="row wrap">
          <button :disabled="!!busy" @click="picker.click()">
            <FolderOpen />选择文件夹</button
          ><span v-if="files.length" class="selection"
            >{{ selectedDirectory }} · {{ files.length }} 张 ·
            {{ totalSize }} MB</span
          ><span v-if="skippedFiles" class="hint"
            >已略过 {{ skippedFiles }} 个非支持格式文件</span
          >
        </div>
        <div class="form-grid">
          <label class="wide"
            >图片来源与许可说明<textarea
              v-model="sourceRef"
              aria-label="图片来源与许可说明"
              rows="2"
              placeholder="填写来源网站或图片清单、使用许可及适用范围"
              :disabled="!!busy"
            ></textarea></label
          ><label
            >授权确认人<input
              v-model="authorizedBy"
              aria-label="授权确认人"
              maxlength="200"
              :disabled="!!busy" /></label
          ><label
            >输出子目录（留空自动生成）<input
              v-model="outputFolder"
              aria-label="输出子目录"
              placeholder="例如 课程演示/第一批"
              :disabled="!!busy"
          /></label>
        </div>
        <label class="check-line"
          ><input
            v-model="authorized"
            type="checkbox"
            :disabled="!!busy"
          />我确认有权使用所选图片，并允许将图片发送至配置的视觉模型进行识别。</label
        >
        <button
          class="primary"
          :disabled="
            !!busy ||
            !files.length ||
            !authorized ||
            !sourceRef.trim() ||
            !authorizedBy.trim()
          "
          @click="upload"
        >
          {{ busy === "导入图片" ? "正在导入…" : "导入图片" }}
        </button>
      </section>
      <section class="card panel">
        <div class="row wrap batch-toolbar">
          <label class="batch-select"
            >历史批次<select
              aria-label="历史图片批次"
              :value="batchId"
              :disabled="!!busy || loading"
              @change="
                router.replace({
                  query: {
                    ...route.query,
                    batchId: $event.target.value || undefined,
                  },
                })
              "
            >
              <option value="">请选择已导入批次</option>
              <option
                v-for="item in batches"
                :key="item.batchId"
                :value="item.batchId"
              >
                #{{ item.batchId }} · {{ item.sourceRef.slice(0, 36) }}
              </option>
            </select></label
          ><span v-if="batch" class="tag">{{
            stageNames[batch.stage] || batch.stage
          }}</span>
          <div class="spacer"></div>
          <button v-if="batch" :disabled="!!busy" @click="refresh">
            <RefreshCw />刷新</button
          ><button v-if="batch" :disabled="!!busy" @click="downloadReport">
            <Download />导出批次记录
          </button>
        </div>
        <div v-if="!batch && !loading" class="row wrap categories">
          <span v-for="(label, code) in categoryNames" :key="code" class="tag"
            >{{ label }} {{ code }}</span
          >
        </div>
        <p v-if="loading" class="hint" role="status">正在读取批次记录…</p>
        <div v-else-if="!batch" class="empty">
          <ImageIcon />
          <p>导入图片或选择历史批次，开始识别与选图。</p>
        </div>
        <template v-else>
          <div class="batch-meta">
            <p><strong>来源</strong> {{ batch.sourceRef }}</p>
            <p>
              <strong>授权</strong> {{ batch.options.authorizedBy }} ·
              {{ String(batch.options.authorizedAt).replace("T", " ") }}
            </p>
            <p>
              <strong>输出位置</strong>
              <span class="path">{{ batch.outputDir }}</span>
            </p>
            <p>
              <strong>已导入</strong>
              {{ batch.images.length }} 张，子目录层级已保留
            </p>
          </div>
          <div class="section-title">
            <span class="step-number">2</span>
            <h2>识别特征与七类选图</h2>
          </div>
          <div class="row wrap actions">
            <button
              class="primary"
              :disabled="!!busy || completed"
              @click="recognize"
            >
              <ScanSearch />{{
                busy === "识别图片"
                  ? "视觉模型识别中…"
                  : failed
                    ? `重试失败图片（${failed}）`
                    : "识别与选图"
              }}</button
            ><button :disabled="!!busy || pending" @click="preview">
              <Files />{{
                busy === "生成预览" ? "正在生成…" : "预览映射"
              }}</button
            ><button
              :disabled="!!busy || colorLocked"
              @click="editRule('COLOR_MEANING')"
            >
              记录颜色图澄清</button
            ><button
              v-if="hasPoster"
              :disabled="!!busy"
              @click="editRule('POSTER_SKIP')"
            >
              确认海报专项规则
            </button>
          </div>
          <p v-if="busy === '识别图片'" class="hint" role="status">
            正在逐张调用视觉模型，成功结果会保存，失败项可单独重试。请等待当前操作完成。
          </p>
          <p v-if="completed" class="hint">
            已输出副本保留原映射。待澄清的颜色图可补充确认后重新预览，重新识别图片请新建批次。
          </p>
          <div
            v-for="text in batch.notices"
            :key="text"
            class="message warning"
          >
            <AlertTriangle />{{ text }}
          </div>
          <form v-if="editor" class="rule-editor" @submit.prevent="confirmRule">
            <h3>
              {{
                editor === "COLOR_MEANING"
                  ? "确认颜色图规则"
                  : "确认海报专项规则"
              }}
            </h3>
            <p class="hint">
              {{
                editor === "COLOR_MEANING"
                  ? "原话为“优先选择下面或者侧面的有人物主体的图片”。请记录业务代表对“下面”的解释，再选择相应优先特征。"
                  : "本目录或子目录已有任一 ya 图片时，当前按专项规则跳过整组海报。请记录业务代表对该规则的确认。"
              }}
            </p>
            <label
              >业务确认后的解释<textarea
                v-model="answer"
                aria-label="业务确认后的解释"
                rows="3"
                required
                maxlength="4000"
                :disabled="!!busy"
              ></textarea>
            </label>
            <template v-if="editor === 'COLOR_MEANING'"
              ><fieldset>
                <legend>优先方向</legend>
                <label
                  v-for="(label, value) in directionNames"
                  :key="value"
                  class="check-line"
                  ><input
                    v-model="directions"
                    type="checkbox"
                    :value="value"
                    :disabled="!!busy"
                  />{{ label }}</label
                >
              </fieldset>
              <fieldset>
                <legend>优先景别</legend>
                <label
                  v-for="(label, value) in shotNames"
                  :key="value"
                  class="check-line"
                  ><input
                    v-model="shotTypes"
                    type="checkbox"
                    :value="value"
                    :disabled="!!busy"
                  />{{ label }}</label
                >
              </fieldset></template
            >
            <label
              >业务确认人<input
                v-model="confirmedBy"
                aria-label="业务确认人"
                required
                maxlength="200"
                :disabled="!!busy"
            /></label>
            <div class="row wrap">
              <button
                class="primary"
                type="submit"
                :disabled="
                  !!busy ||
                  !answer.trim() ||
                  !confirmedBy.trim() ||
                  (editor === 'COLOR_MEANING' &&
                    !directions.length &&
                    !shotTypes.length)
                "
              >
                保存澄清记录</button
              ><button type="button" :disabled="!!busy" @click="editor = ''">
                取消
              </button>
            </div>
          </form>
          <div class="row wrap categories">
            <button
              v-for="item in categories"
              :key="item.code"
              class="tag category"
              :class="{ selected: filterCategory === item.code }"
              :aria-pressed="filterCategory === item.code"
              @click="
                filterCategory = filterCategory === item.code ? '' : item.code
              "
            >
              <strong>{{ item.label }} {{ item.code }}</strong
              ><span v-if="batch.mappings.length"
                >已选 {{ item.selected }} · 缺 {{ item.missing
                }}<template v-if="item.skipped">
                  · 跳过 {{ item.skipped }}</template
                ><template v-if="item.conflicts">
                  · 冲突 {{ item.conflicts }}</template
                ></span
              >
            </button>
          </div>
          <div class="row wrap table-toolbar">
            <h3>映射预览</h3>
            <div class="spacer"></div>
            <label
              >状态筛选<select v-model="filterState" aria-label="映射状态筛选">
                <option value="">全部状态</option>
                <option
                  v-for="(label, value) in stateNames"
                  :key="value"
                  :value="value"
                >
                  {{ label }}
                </option>
              </select></label
            ><button v-if="filterCategory" @click="filterCategory = ''">
              查看全部类别
            </button>
          </div>
          <div class="scroll">
            <table class="mapping-table">
              <thead>
                <tr>
                  <th>原图</th>
                  <th>相对路径与特征</th>
                  <th>目标文件名</th>
                  <th>选图原因</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in mappings"
                  :key="row.mappingId"
                  :data-state="row.state"
                >
                  <td>
                    <button
                      v-if="row.imageId"
                      class="thumbnail"
                      :aria-label="`查看原图 ${row.relativePath}`"
                      @click="openImage(imageById[row.imageId])"
                    >
                      <img
                        :src="row.previewUrl"
                        :alt="row.relativePath"
                        loading="lazy"
                      /></button
                    ><span v-else>—</span>
                  </td>
                  <td>
                    <span class="relative-path">{{
                      row.relativePath || "暂无对应图片"
                    }}</span><small>{{
                      featuresText(imageById[row.imageId]?.features)
                    }}</small>
                  </td>
                  <td>
                    <strong>{{ row.targetName }}</strong>
                  </td>
                  <td>{{ row.reason }}</td>
                  <td>
                    <span class="state" :class="row.state.toLowerCase()">{{
                      stateNames[row.state]
                    }}</span>
                  </td>
                </tr>
                <tr v-if="!mappings.length">
                  <td colspan="5" class="table-empty">
                    {{
                      batch.mappings.length
                        ? "当前筛选条件下没有映射。"
                        : "识别完成后，点击“预览映射”查看目标文件。"
                    }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <details class="originals" :open="!batch.mappings.length">
            <summary>原始图片与识别结果（{{ batch.images.length }}）</summary>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>图片</th>
                    <th>相对路径</th>
                    <th>识别状态</th>
                    <th>可见特征</th>
                    <th>调用编号</th>
                    <th>特征复核</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="image in batch.images" :key="image.imageId">
                    <td>
                      <button
                        class="thumbnail"
                        :aria-label="`查看原图 ${image.relativePath}`"
                        @click="openImage(image)"
                      >
                        <img
                          :src="image.previewUrl"
                          :alt="image.relativePath"
                          loading="lazy"
                        />
                      </button>
                    </td>
                    <td class="relative-path">{{ image.relativePath }}</td>
                    <td>
                      {{ recognitionNames[image.features.recognitionState] }}
                    </td>
                    <td>{{ featuresText(image.features) }}</td>
                    <td>{{ image.features.callId || "—" }}</td>
                    <td>
                      <button
                        :disabled="
                          !!busy ||
                          completed ||
                          image.features.recognitionState !== 'SUCCESS'
                        "
                        @click="editFeatures(image)"
                      >
                        复核特征</button
                      ><small v-if="image.features.reviews?.length"
                        >已复核 {{ image.features.reviews.length }} 次</small
                      >
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <FeatureReview
              v-if="reviewImage"
              :image="reviewImage"
              :busy="!!busy"
              @save="saveFeatureReview"
              @cancel="reviewImage = null"
            />
            <details
              v-for="image in batch.images.filter(
                (item) => item.features.reviews?.length,
              )"
              :key="image.imageId"
              class="history"
            >
              <summary>{{ image.relativePath }} 的特征复核记录</summary>
              <article
                v-for="(review, index) in image.features.reviews"
                :key="index"
              >
                <strong
                  >{{ review.reviewedBy }} ·
                  {{ String(review.reviewedAt).replace("T", " ") }}</strong
                >
                <p>{{ review.reason }}</p>
                <p>
                  复核前
                  {{
                    featuresText({
                      ...review.before,
                      recognitionState: "SUCCESS",
                    })
                  }}
                </p>
                <p>
                  复核后
                  {{
                    featuresText({
                      ...review.after,
                      recognitionState: "SUCCESS",
                    })
                  }}
                </p>
              </article>
            </details>
          </details>
          <details v-if="batch.options.clarifications.length" class="history">
            <summary>
              业务澄清与确认记录（{{ batch.options.clarifications.length }}）
            </summary>
            <article
              v-for="(item, index) in batch.options.clarifications"
              :key="index"
            >
              <strong>{{ item.question }}</strong>
              <p>{{ item.answer }}</p>
              <small
                >{{ item.confirmedBy }} ·
                {{ String(item.confirmedAt).replace("T", " ") }}</small
              >
            </article>
          </details>
          <div class="execution">
            <div class="section-title">
              <span class="step-number">3</span>
              <h2>确认并输出副本</h2>
            </div>
            <div class="counts">
              <span v-for="(label, value) in stateNames" :key="value"
                >{{ label }} <strong>{{ batch.counts[value] }}</strong></span
              >
            </div>
            <p class="hint">
              仅复制“待复制”项。缺图、跳过和冲突项保留原因。原图和已有目标文件保持不变。
            </p>
            <label class="check-line"
              ><input
                v-model="executionConfirmed"
                type="checkbox"
                :disabled="!!busy || !batch.previewToken"
              />我已核对当前映射及输出位置，确认执行副本输出。</label
            ><button
              class="primary"
              :disabled="!!busy || !batch.previewToken || !executionConfirmed"
              @click="execute"
            >
              <Files />{{ busy === "输出副本" ? "正在输出…" : "执行重命名" }}
            </button>
          </div>
        </template>
      </section>
    </template>
    <dialog
      ref="imageDialog"
      class="image-dialog"
      @click="
        (event) => {
          if (event.target === imageDialog) imageDialog.close();
        }
      "
    >
      <div v-if="largeImage">
        <div class="row">
          <strong>{{ largeImage.relativePath }}</strong><button
            aria-label="关闭图片预览"
            @click="imageDialog.close()"
          >
            关闭
          </button>
        </div>
        <img :src="largeImage.previewUrl" :alt="largeImage.relativePath" />
        <p>{{ featuresText(largeImage.features) }}</p>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.image-page {
  min-width: 0;
}
.title {
  justify-content: space-between;
  align-items: flex-start;
}
.subtitle {
  color: #667085;
  margin: 8px 0 0;
  font-size: 14px;
}
.panel {
  padding: 24px;
  margin-bottom: 20px;
}
.section-title {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0 0 14px;
}
h2 {
  font-size: 17px;
  margin: 0;
}
h3 {
  font-size: 15px;
  margin: 0;
}
.step-number {
  display: grid;
  place-items: center;
  background: #edf3ff;
  color: #175cd3;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  font-weight: 700;
}
.hint {
  color: #667085;
  font-size: 13px;
  line-height: 1.7;
}
.file-input {
  display: none;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin: 18px 0;
}
label {
  font-size: 13px;
  font-weight: 500;
  color: #344054;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wide {
  grid-column: 1/-1;
}
input:not([type="checkbox"]),
textarea,
select {
  width: 100%;
  box-sizing: border-box;
  font: inherit;
  border: 1px solid #d0d5dd;
  border-radius: 7px;
  padding: 10px 12px;
  background: white;
  color: #1f2937;
}
textarea {
  resize: vertical;
  min-height: 66px;
}
input:focus,
textarea:focus,
select:focus {
  outline: 2px solid #b2ccff;
  outline-offset: 1px;
}
.check-line {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.6;
  margin: 14px 0;
}
input[type="checkbox"] {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 2px 0 0;
  accent-color: #175cd3;
}
.selection {
  color: #175cd3;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.batch-toolbar {
  margin-bottom: 20px;
  align-items: flex-end;
}
.batch-select {
  min-width: 230px;
  max-width: 430px;
  flex: 1;
}
.batch-meta {
  font-size: 13px;
  background: #f8fafc;
  border: 1px solid #e4e7ec;
  border-radius: 8px;
  padding: 10px 16px;
  margin-bottom: 24px;
  line-height: 1.7;
}
.batch-meta p {
  margin: 6px 0;
  overflow-wrap: anywhere;
}
.batch-meta strong {
  color: #475467;
  margin-right: 12px;
}
.actions {
  margin-bottom: 18px;
}
.message {
  padding: 12px 14px;
  margin-bottom: 14px;
  font-size: 13px;
  line-height: 1.7;
  border: 1px solid;
  border-radius: 8px;
  overflow-wrap: anywhere;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.message svg {
  flex: 0 0 18px;
  margin-top: 2px;
}
.failure {
  background: #fef3f2;
  border-color: #fecdca;
  color: #b42318;
}
.success {
  background: #ecfdf3;
  border-color: #abefc6;
  color: #067647;
}
.warning {
  background: #fffaeb;
  border-color: #fedf89;
  color: #934a00;
}
.categories {
  gap: 10px;
  margin: 24px 0;
}
.category {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  height: auto;
  min-height: 84px;
  gap: 5px;
  line-height: 1.6;
  white-space: normal;
  padding: 12px 14px;
  border: 1px solid #e4e7ec;
  background: white;
  color: #344054;
  border-radius: 8px;
  min-width: 160px;
  max-width: 100%;
}
.category strong,
.category span {
  display: block;
  flex-shrink: 0;
  white-space: normal;
  overflow-wrap: anywhere;
}
.category span {
  font-size: 12px;
  color: #667085;
  font-weight: 400;
}
.category.selected {
  border-color: #175cd3;
  background: #eff4ff;
}
.rule-editor {
  background: #f8fafc;
  border: 1px solid #d0d5dd;
  padding: 18px;
  border-radius: 8px;
  margin: 16px 0;
  display: grid;
  gap: 14px;
}
fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  border: 1px solid #e4e7ec;
  border-radius: 6px;
  padding: 6px 12px;
}
legend {
  font-size: 13px;
  color: #475467;
}
fieldset .check-line {
  margin: 6px 0;
}
.table-toolbar {
  margin: 18px 0 12px;
  align-items: center;
}
.table-toolbar label {
  flex-direction: row;
  align-items: center;
}
.table-toolbar select {
  width: 155px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 820px;
}
th {
  background: #f8fafc;
  white-space: nowrap;
}
td,
th {
  padding: 12px;
  border-bottom: 1px solid #eaecf0;
  text-align: left;
  vertical-align: middle;
}
td small {
  display: block;
  color: #667085;
  margin-top: 7px;
  line-height: 1.6;
}
.mapping-table td:nth-child(2) {
  min-width: 180px;
  max-width: 260px;
}
.mapping-table td:nth-child(4) {
  min-width: 170px;
  max-width: 350px;
  line-height: 1.7;
}
.relative-path,
.path {
  overflow-wrap: anywhere;
}
.thumbnail {
  padding: 3px;
  border: 1px solid #eaecf0;
  border-radius: 6px;
  background: white;
  width: 76px;
  height: 86px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.thumbnail img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.state {
  display: inline-block;
  white-space: nowrap;
  border-radius: 6px;
  padding: 4px 7px;
  font-size: 12px;
  background: #f2f4f7;
}
.preview {
  background: #eff4ff;
  color: #175cd3;
}
.missing,
.conflict {
  background: #fffaeb;
  color: #934a00;
}
.completed {
  background: #ecfdf3;
  color: #067647;
}
.skipped {
  color: #475467;
}
.table-empty {
  color: #667085;
  text-align: center;
  padding: 36px;
}
.originals,
.history {
  margin-top: 24px;
}
summary {
  cursor: pointer;
  color: #344054;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 0;
}
.history article {
  padding: 12px 16px;
  border-left: 3px solid #b2ccff;
  background: #f8fafc;
  margin: 10px 0;
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.history small {
  color: #667085;
}
.execution {
  border-top: 1px solid #eaecf0;
  padding-top: 24px;
  margin-top: 24px;
}
.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 22px;
  font-size: 13px;
  color: #475467;
}
.counts strong {
  color: #101828;
  margin-left: 4px;
}
.onboarding {
  padding: 48px 24px;
  text-align: center;
  color: #667085;
}
.onboarding svg {
  width: 40px;
  height: 40px;
  margin-bottom: 16px;
}
.onboarding h2 {
  color: #344054;
}
.image-dialog {
  border: 0;
  border-radius: 12px;
  padding: 20px;
  max-width: min(1000px, 92vw);
  max-height: 90vh;
  overflow: auto;
}
.image-dialog::backdrop {
  background: #101828aa;
}
.image-dialog .row {
  justify-content: space-between;
  gap: 20px;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.image-dialog img {
  display: block;
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
  margin: 16px auto;
}
.image-dialog p {
  font-size: 13px;
  color: #667085;
}
@media (max-width: 640px) {
  .panel {
    padding: 16px;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
  .batch-select {
    min-width: 0;
    width: 100%;
    flex-basis: 100%;
  }
  .category {
    flex: 1;
    min-width: 110px;
  }
  .table-toolbar label {
    width: 100%;
  }
  .table-toolbar select {
    flex: 1;
  }
  .image-dialog {
    padding: 12px;
  }
  .image-dialog .row {
    align-items: flex-start;
  }
}
</style>
