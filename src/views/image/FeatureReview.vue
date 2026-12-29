<script setup>
import { ref, watch } from "vue";
const props = defineProps({ image: Object, busy: Boolean });
const emit = defineEmits(["save", "cancel"]);
const person = ref(false),
  direction = ref("UNKNOWN"),
  shot = ref("OTHER");
const flat = ref(false),
  fabric = ref(false),
  accessories = ref(""),
  reviewer = ref(""),
  reason = ref("");
const directions = {
  FRONT: "正面",
  SIDE: "侧面",
  BACK: "背面",
  OBLIQUE: "斜侧面",
  UNKNOWN: "方向不明",
};
const shots = {
  UPPER: "上半身",
  FULL: "全身",
  LOWER: "下半身",
  DETAIL: "细节",
  OTHER: "其他景别",
};
watch(
  () => props.image,
  (image) => {
    const f = image.features;
    person.value = f.hasPerson;
    direction.value = f.direction;
    shot.value = f.shotType;
    flat.value = f.isFlatLay;
    fabric.value = f.isFabricDetail;
    accessories.value = f.accessories.join("、");
    reviewer.value = "";
    reason.value = "";
  },
  { immediate: true },
);
function save() {
  emit("save", {
    values: {
      hasPerson: person.value,
      direction: direction.value,
      shotType: shot.value,
      isFlatLay: flat.value,
      isFabricDetail: fabric.value,
      accessories: accessories.value
        .split(/[,，、\n]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    },
    reviewedBy: reviewer.value,
    reason: reason.value,
  });
}
</script>

<template>
  <form class="feature-review" @submit.prevent="save">
    <h3>依据原图复核特征</h3>
    <p>
      修正会保留原模型调用与复核前后的特征，并使旧预览失效。请依据图片实际内容填写。
    </p>
    <div class="review-grid">
      <img :src="image.previewUrl" :alt="image.relativePath" />
      <div class="fields">
        <strong class="filename">{{ image.relativePath }}</strong>
        <label class="check"
          ><input
            v-model="person"
            type="checkbox"
            :disabled="busy"
          />有人物主体</label
        >
        <label
          >方向<select
            v-model="direction"
            aria-label="复核方向"
            :disabled="busy"
          >
            <option
              v-for="(label, value) in directions"
              :key="value"
              :value="value"
            >
              {{ label }}
            </option>
          </select></label
        >
        <label
          >景别<select v-model="shot" aria-label="复核景别" :disabled="busy">
            <option v-for="(label, value) in shots" :key="value" :value="value">
              {{ label }}
            </option>
          </select></label
        >
        <label class="check"
          ><input
            v-model="flat"
            type="checkbox"
            :disabled="busy"
          />服装平铺</label
        >
        <label class="check"
          ><input
            v-model="fabric"
            type="checkbox"
            :disabled="busy"
          />面料特写</label
        >
        <label
          >服饰配件（顿号或逗号分隔）<input
            v-model="accessories"
            aria-label="复核配件"
            :disabled="busy"
        /></label>
      </div>
    </div>
    <label
      >复核人<input
        v-model="reviewer"
        aria-label="特征复核人"
        required
        maxlength="200"
        :disabled="busy"
    /></label>
    <label
      >修正依据<textarea
        v-model="reason"
        aria-label="特征修正依据"
        rows="2"
        required
        maxlength="4000"
        :disabled="busy"
      ></textarea>
    </label>
    <div class="buttons">
      <button
        class="primary"
        type="submit"
        :disabled="busy || !reviewer.trim() || !reason.trim()"
      >
        保存特征复核</button
      ><button type="button" :disabled="busy" @click="emit('cancel')">
        取消复核
      </button>
    </div>
  </form>
</template>

<style scoped>
.feature-review {
  margin: 20px 0;
  padding: 20px;
  border: 1px solid #b2ccff;
  border-radius: 8px;
  background: #f8faff;
  display: grid;
  gap: 14px;
}
.feature-review h3 {
  margin: 0;
  font-size: 16px;
}
.feature-review p {
  margin: 0;
  font-size: 13px;
  color: #667085;
  line-height: 1.7;
}
.review-grid {
  display: grid;
  grid-template-columns: minmax(160px, 260px) 1fr;
  gap: 20px;
}
.review-grid img {
  width: 100%;
  height: 300px;
  object-fit: contain;
  background: white;
  border-radius: 6px;
}
.fields {
  display: grid;
  gap: 10px;
  align-content: start;
}
.filename {
  font-size: 13px;
  overflow-wrap: anywhere;
}
label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: #344054;
}
input:not([type="checkbox"]),
select,
textarea {
  box-sizing: border-box;
  max-width: 100%;
  padding: 9px 10px;
  border: 1px solid #d0d5dd;
  border-radius: 6px;
  font: inherit;
  color: #1f2937;
  background: white;
}
.check {
  flex-direction: row;
  align-items: center;
}
.check input {
  accent-color: #175cd3;
  width: 16px;
  height: 16px;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
@media (max-width: 640px) {
  .review-grid {
    grid-template-columns: 1fr;
  }
  .review-grid img {
    height: 220px;
  }
}
</style>
