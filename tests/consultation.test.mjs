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
