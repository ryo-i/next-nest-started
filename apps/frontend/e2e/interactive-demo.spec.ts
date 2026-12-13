import { expect, test } from "@playwright/test";

test.use({
  launchOptions: {
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  },
});

test("立方体は押した瞬間に一度だけ反応し、サウンドがオンなら離す前に音が鳴る", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      if (this.type === "sine" && this.context.state === "running") {
        const data = document.documentElement.dataset;
        data.sineStarts = String(Number(data.sineStarts ?? 0) + 1);
      }
      return start.call(this, when);
    };
  });
  await page.route("**/persons", (route) => route.fulfill({ json: [] }));
  await page.goto("/");

  const demo = page.getByRole("region", { name: "3D・サウンドデモ" });
  const canvas = demo.locator("canvas");
  const cube = demo.getByRole("button", { name: "立方体を動かす" });
  const sound = demo.getByRole("switch", { name: "サウンド" });
  const status = demo.getByRole("status");
  const sineStarts = async () =>
    Number((await page.locator("html").getAttribute("data-sine-starts")) ?? 0);
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  const firstFrame = await canvas.screenshot();
  await expect
    .poll(async () => (await canvas.screenshot()).equals(firstFrame))
    .toBe(false);
  await expect(sound).toHaveAttribute("aria-checked", "false");

  await cube.click({ position: { x: 5, y: 5 } });
  await expect(status).toContainText("立方体をタップ");
  const beforeFirstTap = await sineStarts();
  await cube.hover();
  await page.mouse.down();
  await expect(status).toHaveText("立方体が反応しました（1 回）。");
  await page.mouse.up();
  await expect(status).toHaveText("立方体が反応しました（1 回）。");
  expect(await sineStarts()).toBe(beforeFirstTap);

  await sound.click();
  await expect(sound).toHaveAttribute("aria-checked", "true");
  const afterSoundOn = await sineStarts();
  await cube.hover();
  await page.mouse.down();
  await expect(status).toHaveText("立方体が反応しました（2 回）。");
  await expect.poll(sineStarts).toBeGreaterThan(afterSoundOn);
  const whileHeld = await sineStarts();
  await page.mouse.up();
  await expect(status).toHaveText("立方体が反応しました（2 回）。");
  expect(await sineStarts()).toBe(whileHeld);

  await sound.click();
  await expect(sound).toHaveAttribute("aria-checked", "false");
  const afterSoundOff = await sineStarts();
  await cube.press("Enter");
  await expect(status).toHaveText("立方体が反応しました（3 回）。");
  expect(await sineStarts()).toBe(afterSoundOff);
});

test("WebGL 2 を使えない場合も人物一覧とデモの案内が表示される", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      contextId: string,
      options?: unknown,
    ) {
      return contextId === "webgl2"
        ? null
        : getContext.call(this, contextId, options);
    } as typeof getContext;
  });
  await page.route("**/persons", (route) => route.fulfill({ json: [] }));
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "人物一覧" })).toBeVisible();
  const demo = page.getByRole("region", { name: "3D・サウンドデモ" });
  await expect(demo.getByRole("status")).toHaveText(
    "この環境では WebGL 2 を利用できません。",
  );
  await expect(demo.getByRole("switch", { name: "サウンド" })).toHaveCount(0);
});
