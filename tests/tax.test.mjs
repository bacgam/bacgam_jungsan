import test from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  cards,
  medical,
  earnedDeduction,
  incomeTax,
  wageCredit,
  settle,
} from "../tax.js";
import { faq, labels, topics, sources, calculators } from "../guide.js";
const eq = assert.equal;
test("근로소득공제의 경계와 한도", () => {
  for (const [s, d] of [
    [0, 0],
    [5e6, 3500000],
    [15e6, 7500000],
    [45e6, 12e6],
    [1e8, 14750000],
    [5e8, 20e6],
  ])
    eq(earnedDeduction(s), d);
});
test("누진세율 여덟 구간", () => {
  for (const [s, t] of [
    [14e6, 840000],
    [50e6, 6240000],
    [88e6, 15360000],
    [15e7, 37060000],
    [3e8, 94060000],
    [5e8, 174060000],
    [1e9, 384060000],
    [11e8, 429060000],
  ])
    eq(incomeTax(s).tax, t);
});
test("근로소득 세액공제 한도", () => {
  for (const [s, c] of [
    [33e6, 740000],
    [35e6, 724000],
    [70e6, 660000],
    [71e6, 500000],
    [121e6, 200000],
  ])
    eq(wageCredit(s, 8e6), c);
  eq(wageCredit(15e6, 1e6), 550000);
});
test("월세 세액공제 급여 경계와 부부 합산", () => {
  const rent = (salary, spouse) =>
    calculate({ salary, rent: 12e6, rentRole: "partner", spouse }).rent.amount;
  eq(rent(55e6), 1700000);
  eq(rent(55e6 + 1), 1500000);
  eq(rent(80e6, 4e6), 900000);
  eq(rent(80e6 + 1), 0);
  eq(rent(33e6, 11e6), 0);
});
test("카드 문턱 소진 순서와 추가 한도", () => {
  eq(cards({ salary: 40e6, credit: 10e6 }).amount, 0);
  eq(
    cards({ salary: 40e6, credit: 8e6, debit: 3e6, market: 1e6 }).amount,
    700000,
  );
  eq(
    cards({ salary: 40e6, credit: 8e6, culture: 1e6, transit: 2e6 }).amount,
    400000,
  );
  eq(
    cards({ salary: 70e6, credit: 80e6, transit: 10e6, cardKids: 2 }).amount,
    7e6,
  );
  eq(
    cards({ salary: 70e6 + 1, credit: 80e6, market: 10e6, cardKids: 1 }).amount,
    4750000,
  );
});
test("의료비 일반 한도, 3% 미달과 난임·미숙아", () => {
  eq(medical({ salary: 50e6, normal: 1e6 }).amount, 0);
  eq(medical({ salary: 50e6, normal: 10e6, uncapped: 1e6 }).amount, 1200000);
  eq(
    medical({ salary: 50e6, normal: 1e6, baby: 1e6, fertility: 1e6 }).amount,
    400000,
  );
});
test("연금저축 및 IRP 합계", () => {
  eq(
    calculate({ salary: 55e6, pension: 10e6, irp: 5e6 }).pension.amount,
    1350000,
  );
  eq(calculate({ salary: 55e6 + 1, pension: 10e6 }).pension.amount, 720000);
});
test("학생별 교육비 한도와 보험료 각각 적용", () => {
  const c = calculate({
    study: 10e6,
    school: 6e6,
    school2: 1e6,
    college: 12e6,
    insurance: 2e6,
    disabledPolicy: 2e6,
  });
  eq(c.school.amount, 3450000);
  eq(c.insurance.amount, 270000);
});
test("자녀 및 출산 공제", () => {
  eq(calculate({ kids: 3, secondBorn: true }).kid.amount, 1450000);
  eq(calculate({ kids: 1, firstBorn: true }).kid.amount, 550000);
});
test("주택마련저축과 원리금 합산 한도", () => {
  eq(calculate({ salary: 70e6, saving: 4e6, loan: 9e6 }).house.amount, 4e6);
  eq(
    calculate({ salary: 70e6 + 1, saving: 3e6, loan: 1e6 }).house.amount,
    400000,
  );
});
test("표준세액공제와 개별 공제 비교, 지방세 포함", () => {
  const s = settle({ salary: 55e6 });
  eq(s.standard, true);
  eq(s.base, 41e6);
  eq(s.due, 4100000);
  eq(s.delta, 4510000);
  const r = settle({
    salary: 55e6,
    rent: 12e6,
    paid: 3500000,
    localPaid: 350000,
  });
  eq(r.standard, false);
  eq(r.due, 2530000);
  eq(r.local, 253000);
  eq(r.delta, -1067000);
  eq(settle({ salary: 55e6, social: 2e6 }).standard, false);
  eq(settle({ salary: 5e6, paid: 50000 }).delta, -50000);
});
test("모든 답변에 유효한 출처와 증빙이 연결됨", () => {
  for (const x of faq) {
    assert.ok(topics[x.topic]);
    assert.ok(sources[x.source]);
  }
  for (const [key, [, fields]] of Object.entries(calculators)) {
    assert.ok(topics[key][2]);
    for (const id of fields) assert.ok(labels[id]);
  }
});
