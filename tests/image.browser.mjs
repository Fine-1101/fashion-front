// Requires the dedicated local backend and the real results from local-runtime/verify-live.py.
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { readFile, writeFile, mkdir, stat, readdir } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";

const evidence = resolve("../delivery/evidence");
const context = JSON.parse(
  await readFile(join(evidence, "live-context.json"), "utf8"),
);
const recognition = JSON.parse(
  await readFile(join(evidence, "live-recognition.json"), "utf8"),
);
expect(recognition.failed).toBe(0);
expect(recognition.newlyRecognized).toBe(context.fileCount);
process.env.API_TARGET ||= "http://127.0.0.1:8086";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5179, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: "msedge", headless: true });
const checks = [];
const errors = [];
const hash = (data) => createHash("sha256").update(data).digest("hex");
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const url = server.resolvedUrls.local[0];
  const api = `${url}api/runs/${context.runId}/image-batches/${context.batchId}`;
  const route = `${url}images?runId=${context.runId}&batchId=${context.batchId}`;
  await page.goto(route);
  await expect(
    page.getByRole("heading", { name: "图片处理", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".categories .category")).toHaveCount(7);
  await expect(page.locator(".mapping-table tbody tr"))
    .toHaveCount(recognition.batch.mappings.length || 20)
    .catch(async () => {
      const response = await page.request.get(api);
      const value = (await response.json()).data;
      await expect(page.locator(".mapping-table tbody tr")).toHaveCount(
        value.mappings.length,
      );
    });
  const before = (await (await page.request.get(api)).json()).data;
  checks.push({
    name: "real-model-batch-restored",
    imageCount: before.images.length,
    mappings: before.mappings.length,
  });
  await page.getByRole("button", { name: /颜色图 yc/ }).click();
  await expect(page.locator(".mapping-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".mapping-table")).toContainText("待澄清");
  await page.getByRole("button", { name: "查看全部类别", exact: true }).click();
  await page.locator(".mapping-table .thumbnail").first().click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect
    .poll(() =>
      page.locator("dialog img").evaluate((image) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "关闭图片预览" }).click();
  checks.push({
    name: "category-filter-and-original-image-preview",
    passed: true,
  });

  const execute = page.getByRole("button", { name: "执行重命名", exact: true });
  await expect(execute).toBeDisabled();
  await page.getByRole("checkbox", { name: /我已核对当前映射/ }).check();
  await expect(execute).toBeEnabled();
  const firstResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/execute") &&
      response.request().method() === "POST",
  );
  await execute.click();
  const first = (await (await firstResponse).json()).data;
  expect(first.failures).toEqual([]);
  expect(first.copied + first.alreadyCompleted).toBeGreaterThan(0);
  await expect(page.getByRole("status")).toContainText("本次复制");
  const outputBefore = {};
  for (const mapping of first.batch.mappings.filter(
    (mapping) => mapping.state === "COMPLETED",
  )) {
    const file = join(first.batch.outputDir, mapping.targetName);
    const image = first.batch.images.find(
      (image) => image.imageId === mapping.imageId,
    );
    const bytes = await readFile(file);
    expect(hash(bytes)).toBe(image.features.sha256);
    outputBefore[mapping.targetName] = {
      hash: hash(bytes),
      mtimeMs: (await stat(file)).mtimeMs,
    };
  }
  const repeatedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/execute") &&
      response.request().method() === "POST",
  );
  await execute.click();
  const repeated = (await (await repeatedResponse).json()).data;
  expect(repeated.copied).toBe(0);
  expect(repeated.failures).toEqual([]);
  expect(repeated.alreadyCompleted).toBe(Object.keys(outputBefore).length);
  for (const [name, value] of Object.entries(outputBefore)) {
    expect(hash(await readFile(join(first.batch.outputDir, name)))).toBe(
      value.hash,
    );
    expect((await stat(join(first.batch.outputDir, name))).mtimeMs).toBe(
      value.mtimeMs,
    );
  }
  checks.push({
    name: "confirmed-copy-and-repeat-execution",
    firstCopied: first.copied,
    repeatedCopied: repeated.copied,
    preservedFiles: repeated.alreadyCompleted,
  });
  if (
    first.copied ||
    !(await stat(join(evidence, "live-execution-first.json")).catch(() => null))
  )
    await writeFile(
      join(evidence, "live-execution-first.json"),
      JSON.stringify(first, null, 2),
    );
  await writeFile(
    join(evidence, "live-execution-repeat.json"),
    JSON.stringify(repeated, null, 2),
  );
  await page.reload();
  await expect(
    page.locator(".mapping-table tbody tr[data-state=COMPLETED]"),
  ).toHaveCount(repeated.alreadyCompleted);
  await expect(execute).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "识别与选图", exact: true }),
  ).toBeDisabled();
  await page.screenshot({
    path: join(evidence, "image-desktop.png"),
    fullPage: true,
  });
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出批次记录", exact: true }).click();
  const download = await downloadEvent;
  const downloaded = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(downloaded.batchId).toBe(context.batchId);
  checks.push({ name: "refresh-persistence-and-export", passed: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: "图片处理", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({
    path: join(evidence, "image-mobile.png"),
    fullPage: true,
  });
  checks.push({ name: "mobile-layout", width: 390, passed: true });

  const freshRunResponse = await page.request.post(`${url}api/runs`, {
    data: {},
  });
  const freshRun = (await freshRunResponse.json()).data.runId;
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${url}images?runId=${freshRun}`);
  const sampleDir = resolve("test-results/image-upload-input/nested");
  await mkdir(sampleDir, { recursive: true });
  await writeFile(
    join(sampleDir, "sample.jpg"),
    await readFile(join(context.sourceDirectory, "独立穿搭", "S16.jpg")),
  );
  await page
    .getByLabel("图片文件夹", { exact: true })
    .setInputFiles(resolve("test-results/image-upload-input"));
  await page
    .getByLabel("图片来源与许可说明", { exact: true })
    .fill("浏览器上传测试，使用课程数据集许可范围内的单张样本。");
  await page.getByLabel("授权确认人", { exact: true }).fill("自动化浏览器测试");
  const importButton = page.getByRole("button", {
    name: "导入图片",
    exact: true,
  });
  await expect(importButton).toBeDisabled();
  await page.getByRole("checkbox", { name: /我确认有权使用所选图片/ }).check();
  const importResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/image-batches") &&
      response.request().method() === "POST",
  );
  await importButton.click();
  const imported = (await (await importResponse).json()).data;
  expect(imported.images[0].relativePath).toContain("nested/sample.jpg");
  await expect(
    page.getByRole("button", { name: "预览映射", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "执行重命名", exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(page.locator(".batch-toolbar .tag")).toContainText("已导入");
  checks.push({
    name: "browser-folder-upload-authorization-and-operation-order",
    passed: true,
  });
  const recognizedResponse = page.waitForResponse(response => response.url().endsWith('/recognize'), { timeout: 180000 });
  await page.getByRole('button', { name: '识别与选图', exact: true }).click();
  const recognized = (await (await recognizedResponse).json()).data;
  expect(recognized.failed).toBe(0);
  await page.getByRole('button', { name: '复核特征', exact: true }).click();
  await page.getByLabel('复核景别', { exact: true }).selectOption('LOWER');
  await page.getByLabel('特征复核人', { exact: true }).fill('Codex（AI辅助复核，教学测试）');
  await page.getByLabel('特征修正依据', { exact: true }).fill('依据原图核对，画面未包含头部，主体为腰部以下的裤装和腿部，按下半身景别记录。本记录用于验证复核流程。');
  const reviewedResponse = page.waitForResponse(response => response.url().endsWith('/review'));
  await page.getByRole('button', { name: '保存特征复核', exact: true }).click();
  const reviewed = (await (await reviewedResponse).json()).data;
  expect(reviewed.images[0].features.reviews.length).toBe(1);
  expect(reviewed.images[0].features.callId).toBe(recognized.batch.images[0].features.callId);
  const previewResponse = page.waitForResponse(response => response.url().endsWith('/preview'));
  await page.getByRole('button', { name: '预览映射', exact: true }).click();
  const correctedPreview = (await (await previewResponse).json()).data;
  expect(correctedPreview.mappings.find(mapping => mapping.targetName === 'ya(3).jpg').state).toBe('PREVIEW');
  await writeFile(join(evidence, 'live-feature-review.json'), JSON.stringify({ originalRecognition: recognized, reviewed, correctedPreview }, null, 2));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(evidence, 'image-feature-review.png'), fullPage: true });
  checks.push({ name: 'real-vision-feature-review-and-replanning', callId: reviewed.images[0].features.callId, preservedOriginal: true, passed: true });
  expect(errors).toEqual([]);
  await writeFile(
    join(evidence, "browser-image-results.json"),
    JSON.stringify(
      { executedAt: new Date().toISOString(), checks, errors },
      null,
      2,
    ),
  );
  console.log(`Image browser checks passed (${checks.length} groups)`);
} finally {
  await browser.close();
  await server.close();
}
