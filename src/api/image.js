import http from "./index.js";

export const reviewImageFeatures = (runId, batchId, imageId, input) =>
  http.put(
    `${batch(runId, batchId)}/images/${encodeURIComponent(imageId)}/review`,
    input,
  );

const batches = (runId) => `/runs/${encodeURIComponent(runId)}/image-batches`;
const batch = (runId, batchId) =>
  `${batches(runId)}/${encodeURIComponent(batchId)}`;
export const listImageBatches = (runId) => http.get(batches(runId));
export const getImageBatch = (runId, batchId) =>
  http.get(batch(runId, batchId));
export const uploadImageBatch = (runId, form) =>
  http.post(batches(runId), form);
export const recognizeImages = (runId, batchId) =>
  http.post(`${batch(runId, batchId)}/recognize`);
export const previewImages = (runId, batchId) =>
  http.post(`${batch(runId, batchId)}/preview`);
export const confirmImageRule = (runId, batchId, code, input) =>
  http.put(
    `${batch(runId, batchId)}/clarifications/${encodeURIComponent(code)}`,
    input,
  );
export const executeImages = (runId, batchId, previewToken) =>
  http.post(`${batch(runId, batchId)}/execute`, {
    previewToken,
    confirmed: true,
  });
