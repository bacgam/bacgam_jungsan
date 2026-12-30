import { searchQuestions, interpret, reviewWarnings } from "../consultation.js";
import { sources } from "../guide.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluate,
  pending,
  matching,
  calculatorFor,
  eligibility,
} from "../consultation.js";
import { faq, topics } from "../guide.js";
const eq = assert.equal;
const base = { salary: 55000000, paid: 3500000, localPaid: 350000 };
test("월세 요건 미충족 시 공제 제외, 재확인 시 복원", () => {
  const v = { ...base, rent: 12000000 };
  const result = evaluate(v, { rent1: "아니요" });
  eq(result.refund.delta, 660000);
  eq(result.sums.rent.amount, 0);
  eq(evaluate(v, { rent1: "모름" }).entries[0].state, "미확인");
  eq(evaluate(v).refund.delta, -1067000);
  eq(v.rent, 12000000);
});
test("부부 합산 한도는 세대주부터 배분", () => {
  const head = evaluate({
    ...base,
    rent: 8000000,
    spouse: 6000000,
    rentRole: "head",
  }).sums.rent;
  const partner = evaluate({
    ...base,
    rent: 6000000,
    spouse: 8000000,
    rentRole: "partner",
  }).sums.rent;
  eq(head.amount, 1360000);
  eq(head.otherBase, 2000000);
  eq(partner.amount, 340000);
  eq(head.rentBase + partner.rentBase, 10000000);
  eq(
    evaluate({ ...base, rent: 1000000, rentRole: "partner", spouse: 12e6 }).sums
      .rent.amount,
    0,
  );
});
test("기납부세액 빈칸은 0과 구별, 부부 신청 시 상대 금액 필수", () => {
  assert.ok(evaluate({ salary: 30000000 }).waiting);
  assert.ok(evaluate({ salary: 30000000, paid: 0 }).waiting);
  eq(evaluate({ salary: 30000000, paid: 0, localPaid: 0 }).waiting, "");
  assert.ok(evaluate({ ...base, rent: 5e6, rentRole: "head" }).waiting);
  assert.ok(pending("rent", { rent: 8e6 }));
  assert.ok(pending("card", { salary: 5e7 }));
});
test("출산·입양 전용 요건과 일반 자녀 요건 독립, 기타 중복 확인", () => {
  const v = { ...base, people: 1, firstBorn: true };
  eq(evaluate(v, { kid1: "아니요" }).refund.delta, 82500);
  eq(evaluate(v, { birth0: "아니요" }).sums.kid.amount, 0);
  const dup = evaluate({ ...v, otherTax: 300000 });
  assert.ok(dup.waiting);
  eq(dup.refund.delta, 82500);
  eq(
    evaluate({ ...v, otherTax: 300000, confirmOther: dup.signature }).waiting,
    "",
  );
  assert.ok(
    evaluate({ ...v, otherTax: 310000, confirmOther: dup.signature }).waiting,
  );
  eq(faq.find((q) => q.q.includes("올해 출산")).topic, "birth");
  eq(calculatorFor("birth"), "kid");
});
test("주택마련저축과 전세대출 요건을 독립적으로 반영", () => {
  const v = { ...base, saving: 3000000, loan: 10000000 };
  eq(evaluate(v, { loan1: "아니요" }).sums.house.amount, 1200000);
  eq(evaluate({ ...v, salary: 75e6 }).sums.house.amount, 4000000);
  eq(eligibility("loan", {}, { salary: 75e6 }), "미확인");
  eq(calculatorFor("loan"), "house");
});
test("의료비·교육비·카드·가족·혼인 제외", () => {
  const v = evaluate(
    {
      ...base,
      normal: 5e6,
      school2: 3e6,
      credit: 30e6,
      people: 1,
      married: true,
    },
    {
      medical1: "아니요",
      school0: "아니요",
      card0: "아니요",
      family1: "아니요",
      marriage0: "아니요",
    },
  );
  eq(v.refund.delta, evaluate(base).refund.delta);
});
test("동의어와 문장, 초성으로 해당 상담 찾기", () => {
  for (const [q, k] of Object.entries({
    "월세 공제 되나요": "rent",
    "부모님 따로 살아도 되나요": "family",
    "부모님이랑 따로 살아요": "family",
    ㅂㅇㄱㅈ: "family",
    아빠: "family",
    주택담보대출: "mortgage",
    "작년에 회사 옮겼는데": "job",
    "전세 대출": "loan",
    실비: "medical",
  })) {
    assert.ok(
      faq.some((i) => matching(i, q) && i.topic === k),
      q,
    );
  }
  assert.equal(faq.filter((i) => matching(i, "없는검색어123")).length, 0);
  assert.ok(topics.birth[2] && !topics.birth[2].includes("2016"));
});
test("상담 168건의 직원 답변·인턴 메모·출처와 북마크 ID", () => {
  eq(faq.length, 168);
  eq(new Set(faq.map((i) => i.q)).size, faq.length);
  eq(new Set(faq.map((i) => i.cat)).size, 10);
  for (const [index, i] of faq.entries()) {
    eq(i.id, index);
    assert.ok(i.a.length > 0 && i.a.length <= 120, i.q);
    assert.ok(i.ask.endsWith("?") && i.note.length > 9, i.q);
    assert.ok(sources[i.source][1].startsWith("https://"));
  }
  assert.equal(faq[0].topic, "family");
  assert.equal(faq[22].topic, "card");
});
test("구어체·초성·약어 검색 결과의 첫 번째 답변", () => {
  for (const [q, pattern] of [
    ["아빠 국민연금", /국민연금/],
    ["작년에 회사 옮겼는데", /전 직장/],
    ["ㅂㅇㄱㅈ", /부양가족/],
    ["주담대", /주택담보/],
    ["실비", /실손/],
    ["중소기업 청년 감면", /청년/],
    ["경단녀", /경력/],
    ["해외 병원비", /외국 병원/],
    ["부모님 따로 살아도 되나요", /따로 사는/],
    ["전세 대출", /전세자금/],
  ])
    assert.match(searchQuestions(faq, q)[0].q, pattern);
});
test("상담 문장 첫 결과", () => {
  for (const [s, id] of [
    ["국민연금 받는 아빠", 37],
    ["신용카드 얼마부터", 117],
    ["실비 받은거 빼야하나요", 2],
    ["어머니랑 주소가 달라요", 0],
    ["아버지 장애인", 49],
    ["연말정산 놓쳤어요", 153],
  ])
    eq(searchQuestions(faq, s)[0]?.id, id, s);
});

test("오타·금액·복합 질문을 검색하고 주제를 분리", () => {
  eq(
    interpret("연봉 5,500만원 월새 70만원").money.join(","),
    "55000000,700000",
  );
  assert.match(
    searchQuestions(faq, "연봉 5,500만원 월새 70만원")[0].q,
    /월세 공제율/,
  );
  assert.match(searchQuestions(faq, "아빠 급여 450만원")[0].q, /소득 기준/);
  const r = searchQuestions(faq, "월세 그리고 신용카드");
  for (const k of ["rent", "card"]) assert.ok(r.some((x) => x.topic === k));
});
test("중복 위험은 경고하며 정상 입력은 유지", () => {
  const v = {
    ...base,
    rent: 8e6,
    debit: 20e6,
    otherTax: 5000,
    desk: { linked: { giving: true }, giving: { other: 1e6 } },
  };
  eq(reviewWarnings(v).length, 2);
  eq(evaluate(v).waiting, "");
  eq(reviewWarnings(base).length, 0);
});

test("복합 한글 금액 및 월세 고시원 검색", () => {
  eq(
    interpret("연봉 5천5백만원 월세 70만원").money.join(","),
    "55000000,700000",
  );
  eq(interpret("1억 2천만원").money[0], 120000000);
  eq(interpret("1천200만원").money[0], 12000000);
  assert.match(searchQuestions(faq, "월세 고시원")[0].q, /고시원/);
  assert.ok(pending("kid", { kids: 1, laterBorn: null }));
});
test("수동 기부금·근로소득 세액공제와 적용 상한", () => {
  const d = evaluate({ ...base, donationCredit: 700000 }).refund;
  eq(d.donation, 700000);
  eq(d.credits, d.wage + d.donation);
  const r = evaluate({ ...base, salary: 1e7 }).refund;
  eq(r.appliedCredits, 180000);
  eq(r.credits, 229000);
});
test("적격 자녀 신고 누락만 경고", () => {
  const member = {
    rel: "child",
    kind: "none",
    year: 2026,
    duplicate: "no",
    support: "yes",
  };
  const desk = {
    linked: { family: true },
    members: [
      { ...member, event: "firstBorn" },
      { ...member, event: "secondBorn" },
    ],
  };
  const v = { desk, firstBorn: true };
  eq(reviewWarnings(v).length, 1);
  desk.members[1].duplicate = "yes";
  eq(reviewWarnings(v).length, 0);
});
