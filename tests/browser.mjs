import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("request", (req) => {
    if (req.url().startsWith("http")) errors.push(req.url());
  });
  p.setDefaultTimeout(3500);
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.evaluate(() => document.fonts.ready);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const go = (name) => btn(name).click();
  const enter = (key, n) => p.getByLabel(key, { exact: true }).fill(String(n));
  const summary = async (value) =>
    assert.ok((await p.locator(".sum").innerText()).includes(value));
  await p.locator(".mark").first().click();
  await p.locator(".search input").fill("실비");
  assert.equal(await p.locator(".question").count(), 1);
  await p.locator(".search input").press("Enter");
  await p.locator("dialog").waitFor();
  await p.getByRole("checkbox").first().check({ force: true });
  await go("요건 확인");
  for (const el of await btn("예").all()) await el.click();
  await summary("기본 요건을 충족");
  await go("제출 서류 확인");
  assert.equal(await p.getByRole("checkbox").first().isChecked(), true);
  await go("상담 홈");
  await p.getByLabel("연간 총급여").pressSequentially("55000000");
  await enter("연간 월세 납부액", 12e6);
  await summary("1,700,000원");
  await go("상세 계산기 열기");
  await go("교육비");
  await go("대학생 추가");
  await enter("대학생 1인", 12e6);
  await enter("대학생 2번째", 1e6);
  await summary("1,500,000원");
  await enter("대학생 1인", 0);
  await enter("대학생 2번째", 0);
  await go("예상 환급액 보기");
  await enter("기납부 소득세", 35e5);
  await enter("기납부 지방소득세", 35e4);
  await summary("1,067,000원");
  await go("새 상담");
  await go("초기화하고 시작");
  await summary("연간 총급여를 입력");
  assert.equal(await p.locator(".mark.on").count(), 1);
  await p.locator(".segments button").nth(1).click();
  await enter("연간 총급여", 5e7);
  await enter("일반 부양가족 의료비 (실손 제외)", 25e5);
  await summary("150,000원");
  await p.locator(".segments button").nth(2).click();
  await enter("일반 신용카드", 16e6);
  await summary("525,000원");
  await go("새 상담");
  await go("초기화하고 시작");
  await enter("연간 월세 납부액", 8e6);
  await summary("총급여를 입력");
  await enter("연간 총급여", 55e6);
  await go("상세 계산기 열기");
  await go("부부 신청 · 세대주");
  await summary("상대방");
  await enter("상대방이 낸 연간 월세액", 6e6);
  await summary("1,360,000원");
  await go("부부 신청 · 배우자");
  await enter("상대방이 낸 연간 월세액", 8e6);
  await enter("연간 월세 납부액", 6e6);
  await summary("340,000원");
  await p.getByText("계산 근거 상세보기").click();
  assert.match(await p.locator(".explain").innerText(), /2,000,000원/);

  await go("단독 신청");
  await enter("연간 월세 납부액", 12e6);
  await p.locator("main .reviewLinks button").first().click();
  await btn("아니요").nth(1).click();
  await go("계산하기");
  await summary("요건 미충족");
  await go("예상 환급액 보기");
  await summary("계산 대기");
  await enter("기납부 소득세", 3500000);
  await summary("계산 대기");
  await enter("기납부 지방소득세", 350000);
  await summary("660,000원");
  await p.getByText("정산 근거와 반영 내역").click();
  assert.match(await p.locator(".explain").innerText(), /결정 소득세/);
  await summary("추가 납부");
  await go("새 상담");
  await go("초기화하고 시작");
  await go("공제 계산기");
  await go("주택자금");
  await enter("연간 총급여", 75000000);
  await enter("전세대출 원리금 상환액", 10000000);
  await summary("4,000,000원");
  await p
    .getByRole("group", { name: "전세대출 원리금" })
    .getByRole("button", { name: "공제 요건 확인" })
    .click();
  assert.equal(
    await p.locator(".pad h2").first().innerText(),
    "전세대출 원리금",
  );
  await go("새 상담");
  await go("초기화하고 시작");
  await p.locator(".search input").fill("출산하거나");
  await p.locator(".question button").first().click();
  await go("요건 확인");
  assert.equal(
    await p.locator(".pad h2").first().innerText(),
    "출산·입양 세액공제",
  );
  for (const el of await btn("예").all()) await el.click();
  await go("계산하기");
  await p.locator(".birth label").first().click();
  await summary("300,000원");
  await go("예상 환급액 보기");
  await enter("연간 총급여", 55000000);
  await enter("기납부 소득세", 3500000);
  await enter("기납부 지방소득세", 350000);
  await enter("기본공제 가족 수 (본인 제외)", 1);
  await summary("82,500원");
  await p.locator("summary").filter({ hasText: "그 외 공제액" }).click();
  await enter("기타 세액공제액", 300000);
  await summary("중복 여부");
  await enter("기타 세액공제액", "");
  await summary("82,500원");
  await p.keyboard.press("Control+k");
  assert.equal(
    await p
      .locator(".search input")
      .evaluate((el) => el === document.activeElement),
    true,
  );
  const search = p.locator(".search input");
  assert.equal(await p.locator(".question").count(), 168);
  await search.fill("아빠 국민연금");
  await search.press("ArrowDown");
  await search.press("Enter");
  await p.locator("dialog").waitFor();
  assert.match(await p.locator("dialog h2").innerText(), /국민연금/);
  assert.ok((await p.locator(".staff li").count()) > 0);
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value) => {
          window.copiedText = value;
        },
      },
    }),
  );
  await go("답변 복사");
  assert.equal(
    await p.evaluate(() => window.copiedText),
    await p.locator(".employee p").innerText(),
  );
  await p.keyboard.press("Escape");
  await search.fill("ㅂㅇㄱㅈ");
  assert.ok((await p.locator(".question").count()) > 0);
  await search.fill("");
  await go("세액감면");
  assert.equal(await p.locator(".question").count(), 9);
  await search.fill("청년");
  assert.ok((await p.locator(".question").count()) > 0);
  await p.locator(".question button").first().click();
  assert.match(
    await p.locator(".refs a").first().getAttribute("href"),
    /239023/,
  );
  await p.keyboard.press("Escape");
  await p.reload();
  await go("실무 계산기");
  await go("부모·조부모");
  await btn("아니요").nth(0).click();
  await p.getByLabel("출생연도").fill("1963");
  await go("근로소득만");
  await p.getByLabel("가족의 연간 총급여").fill("4500000");
  await btn("예").nth(1).click();
  await btn("아니요").nth(2).click();
  await summary("150만 원 가능");
  await enter("가족의 연간 총급여", "450만원");
  await summary("잘못된");
  assert.equal(await btn("결과 복사").count(), 0);
  await enter("가족의 연간 총급여", 4500000);
  await summary("150만 원 가능");
  await go("가족 1 경로우대 제외");
  assert.match(await p.locator(".reason").innerText(), /1956/);
  await p.locator(".linkBox label").first().click();
  await go("정산 결과 보기");
  await enter("연간 총급여", 55000000);
  await enter("기납부 소득세", 0);
  await enter("기납부 지방소득세", 0);
  await p.locator("summary").filter({ hasText: "자녀" }).first().click();
  await p.locator("summary").filter({ hasText: "신용카드" }).first().click();
  await enter("카드 한도 대상 자녀 수", "오류");
  await enter("일반 신용카드", 55000000);
  await enter("자녀세액공제 대상 인원", 1);
  await summary("잘못된");
  await enter("카드 한도 대상 자녀 수", 1);
  await summary("연동한 자녀");
  await enter("카드 한도 대상 자녀 수", "오류");
  assert.ok(await p.locator(".checkPanel").isVisible());
  await go("실무 계산기");
  await go("자녀·손자녀");
  await enter("출생연도", 2015);
  await go("해당 없음");
  await btn("예").nth(1).click();
  await p.locator(".linkBox label").last().click();
  await go("정산 결과 보기");
  await summary("3,410,000원");
  assert.match(
    await p
      .locator("summary")
      .filter({ hasText: "신용카드" })
      .first()
      .innerText(),
    /3,500,000원/,
  );
  await go("실무 계산기");
  await go("중도 입사");
  await enter("근무 시작일 1", "2026-04-01");
  await enter("근무 종료일 1", "2026-12-31");
  await enter("지출일 1", "2026-04-01");
  await enter("지출액 1", 123456);
  await summary("123,456원");
  await enter("지출일 1", "2026-03-31");
  await summary("0원");
  for (const width of [1366, 320]) {
    await p.setViewportSize({ width, height: 860 });
    const tabs = await p.locator(".toolNav button").all();
    assert.equal(tabs.length, 9);
    for (const tab of tabs) {
      await tab.click();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        await tab.innerText(),
      );
    }
  }
  await p.setViewportSize({ width: 1366, height: 860 });
  await p.reload();
  for (const size of [1440, 1024, 768, 390, 320]) {
    await p.setViewportSize({ width: size, height: 860 });
    for (let i = 0; i < 9; i++) {
      if (size <= 900) await go("메뉴 열기");
      await p.locator("nav button").nth(i).click();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        size,
        "page " + i + " at " + size,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "OK · offline HTML, search, eligibility, documents, shared values, totals, reset, bookmarks, shortcut, 45 layouts, 18 calculator layouts",
  );
} finally {
  await browser.close();
}
