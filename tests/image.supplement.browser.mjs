// Read-only browser inspection of separately executed real-image supplementary batches.
import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";

const evidence = resolve("../delivery/evidence");
const context = JSON.parse(
  await readFile(join(evidence, "supplement-summary.json"), "utf8"),
);
const origin = process.env.IMAGE_FRONTEND_ORIGIN || "http://127.0.0.1:5176";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const checks = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const go = async (id) => {
    await page.goto(`${origin}/images?runId=${context.runId}&batchId=${id}`);
    await expect(page.locator(".mapping-table tbody tr")).not.toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 0));
  };
  await go(context.fullBatchId);
  await expect(
    page.locator(".mapping-table tbody tr[data-state=COMPLETED]"),
  ).toHaveCount(20);
  await page.getByRole("button", { name: /配件 o/ }).click();
  const accessoryRows = page.locator(".mapping-table tbody tr");
  await expect(accessoryRows).toHaveCount(3);
  const rows = await accessoryRows.allTextContents();
  expect(rows.some((text) => text.includes("S21"))).toBe(true);
  expect(rows.some((text) => text.includes("S22"))).toBe(true);
  expect(rows.some((text) => text.includes("S23"))).toBe(true);
  expect(
    rows.every(
      (text) => text.includes("可见服饰配件") || text.includes("已验证源文件"),
    ),
  ).toBe(true);
  await page.screenshot({
    path: join(evidence, "supplement-accessories.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "查看全部类别", exact: true }).click();
  await page.screenshot({
    path: join(evidence, "supplement-all-seven.png"),
    fullPage: true,
  });
  checks.push({
    name: "all-seven-completed-under-clearly-marked-test-color-rule",
    completed: 20,
    accessorySources: ["S21", "S22", "S23"],
    passed: true,
  });

  await go(context.colorWithB);
  await page.getByRole("button", { name: /颜色图 yc/ }).click();
  await expect(page.locator(".mapping-table")).toContainText("06_S09");
  await expect(page.locator(".mapping-table tbody tr")).toHaveAttribute(
    "data-state",
    "COMPLETED",
  );
  await page.screenshot({
    path: join(evidence, "supplement-color-with-b.png"),
    fullPage: true,
  });
  checks.push({ name: "color-b-excluding-main-a", passed: true });

  await go(context.colorWithoutB);
  await page.getByRole("button", { name: /颜色图 yc/ }).click();
  await expect(page.locator(".mapping-table tbody tr")).toHaveAttribute(
    "data-state",
    "MISSING",
  );
  await expect(page.locator(".mapping-table")).toContainText(
    "缺少有人物主体的颜色图",
  );
  await page.screenshot({
    path: join(evidence, "supplement-color-without-b.png"),
    fullPage: true,
  });
  checks.push({
    name: "color-missing-after-b-removed-and-new-batch-imported",
    passed: true,
  });

  await go(context.missingBack);
  await expect(
    page.locator(".mapping-table tbody tr").filter({ hasText: "yz(3)" }),
  ).toHaveAttribute("data-state", "COMPLETED");
  const data = (
    await (
      await page.request.get(
        `${origin}/api/runs/${context.runId}/image-batches/${context.missingBack}`,
      )
    ).json()
  ).data;
  const main = data.mappings.filter((row) =>
    /^yz\([1-4]\)/.test(row.targetName),
  );
  expect(new Set(main.map((row) => row.imageId)).size).toBe(4);
  expect(main.every((row) => row.state === "COMPLETED")).toBe(true);
  await page.getByRole("button", { name: /主图 yz/ }).click();
  await page.screenshot({
    path: join(evidence, "supplement-missing-back.png"),
    fullPage: true,
  });
  checks.push({
    name: "missing-back-replaced-with-four-different-real-pictures",
    passed: true,
  });
  expect(errors).toEqual([]);
  await writeFile(
    join(evidence, "supplement-browser-results.json"),
    JSON.stringify(
      { executedAt: new Date().toISOString(), checks, errors },
      null,
      2,
    ),
  );
  console.log(
    `Supplementary image browser checks passed (${checks.length} groups)`,
  );
} finally {
  await browser.close();
}
