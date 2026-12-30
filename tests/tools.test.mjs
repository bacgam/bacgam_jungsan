import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyDesk,
  judge,
  incomeTest,
  periods,
  compare,
  additional,
} from "../tools.js";
import {
  giving,
  housingInterest,
  reduction,
  pensionDeduction,
} from "../benefits.js";
import { evaluate } from "../consultation.js";
import { settle } from "../tax.js";
const eq = assert.equal;
const person = {
  rel: "parent",
  year: 1966,
  disabled: "no",
  kind: "salary",
  salary: 4500000,
  support: "yes",
  duplicate: "no",
};
const base = { salary: 55e6, paid: 3500000, localPaid: 350000 };
test("부양가족의 관계, 나이, 실제 부양, 동거, 중복과 미확인", () => {
  eq(judge(person).amount, 1500000);
  eq(judge({ ...person, year: 1967 }).pass, false);
  eq(judge({ ...person, year: 1970, disabled: "yes" }).pass, true);
  eq(
    judge({ ...person, rel: "spouse", support: undefined, year: undefined })
      .pass,
    true,
  );
  eq(judge({ ...person, rel: "child", year: 2006 }).pass, true);
  eq(judge({ ...person, rel: "sibling", year: 2006 }).pass, null);
  eq(
    judge({ ...person, rel: "sibling", year: 2006, together: "yes" }).pass,
    true,
  );
  eq(
    judge({ ...person, rel: "sibling", year: 1999, together: "yes" }).pass,
    false,
  );
  eq(judge({ ...person, support: "unknown" }).pass, null);
  eq(judge({ ...person, duplicate: "yes" }).pass, false);
  eq(judge({}).pass, null);
});
test("근로소득만 있는 경우와 여러 소득 구분", () => {
  eq(incomeTest({ ...person, salary: 5e6 }).pass, true);
  eq(incomeTest({ ...person, salary: 5000001 }).pass, false);
  eq(
    incomeTest({ ...person, kind: "mixed", other: 100, pension: 0 }).pass,
    false,
  );
  eq(incomeTest({ kind: "other", other: 1e6 }).pass, true);
  eq(incomeTest({ kind: "other", other: 1000001 }).pass, false);
  eq(incomeTest({ kind: "mixed", salary: 5e6 }).pass, null);
});
test("연금소득공제 구간·상한과 기본공제 경계", () => {
  for (const [p, x] of [
    [0, 0],
    [3500000, 3500000],
    [7e6, 4900000],
    [14e6, 6300000],
    [15e6, 6400000],
    [50e6, 9e6],
  ])
    eq(pensionDeduction(p), x);
  eq(incomeTest({ kind: "pension", pension: 5166666 }).pass, true);
  eq(incomeTest({ kind: "pension", pension: 5166667 }).pass, false);
});
test("경로·장애 중복 허용, 한부모 우선 및 부녀자 소득 제한", () => {
  eq(
    additional(
      { disabled: 1, senior: 1, female: true, head: true, child: true },
      25e6,
    ).amount,
    4e6,
  );
  eq(additional({ spouse: true, female: true }, 25e6).amount, 500000);
  eq(additional({ spouse: true, female: true }, 55e6).amount, 0);
});
test("근무지 기간 합집합, 입퇴사 경계 및 연간 기부금 예외", () => {
  const r = periods(
    [
      { from: "2026-01-01", to: "2026-01-20" },
      { from: "2026-01-18", to: "2026-01-31" },
    ],
    [
      { type: "work", date: "2026-01-31", amount: 100 },
      { type: "work", date: "2026-02-01", amount: 10 },
      { type: "annual", date: "2026-02-01", amount: 40 },
    ],
  );
  eq(r.days, 31);
  eq(r.included, 140);
  eq(r.excluded, 10);
  assert.ok(periods([{ from: "2026-02-29", to: "2026-03-05" }], []).error);
  assert.ok(periods([{ from: "2026-04-20", to: "2026-04-01" }], []).error);
});
test("중소기업 감면율과 상한, 근로세액공제 조정", () => {
  const r = reduction(1e6, 550000, 5e7, { kind: "young", full: true });
  eq(r.relief, 900000);
  eq(r.wage, 55000);
  eq(
    reduction(1e6, 550000, 5e7, { kind: "senior", target: 25e6 }).relief,
    350000,
  );
  eq(reduction(5e6, 660000, 5e7, { kind: "young", full: true }).relief, 2e6);
  eq(reduction(0, 0, 5e7, { kind: "senior", full: true }).relief, 0);
});
test("대출 상환 조건별 한도와 주택 공제 합산", () => {
  for (const [years, fixed, direct, expected] of [
    [9, true, true, 0],
    [10, false, false, 0],
    [10, true, false, 6e6],
    [15, false, false, 8e6],
    [15, true, false, 18e6],
    [15, true, true, 20e6],
  ]) {
    eq(
      housingInterest({ years, fixed, direct, interest: 30e6 }).amount,
      expected,
    );
  }
  eq(
    housingInterest({ years: 15, fixed: true, interest: 20e6 }, 4e6).amount,
    14e6,
  );
});
test("기부금 유형별 구간, 종교단체 및 소득 한도", () => {
  eq(giving({ political: 1e5 }, 5e7).total, 90909);
  eq(giving({ home: 2e5 }, 5e7).total, 130909);
  eq(giving({ home: 3e5, disaster: true }, 5e7).total, 160909);
  eq(giving({ special: 11e6 }, 5e7).regular, 18e5);
  eq(giving({ religion: 3e6, other: 1e6 }, 1e7).general, 2e6);
  eq(giving({ special: 1e7, other: 1e6 }, 1e7).general, 0);
});
test("맞벌이 배분 전수 비교와 중복 방지", () => {
  const rows = compare({ a: 80e6, b: 30e6, older: 2, younger: 1 });
  eq(rows.length, 6);
  for (const r of rows) {
    eq(r.ac + r.bc, 3);
    eq(r.ak + r.bk, 2);
    assert.ok(r.total >= rows[0].total);
  }
  eq(compare({ a: 2e7, b: 3e7 }).length, 0);
});
test("실무 계산 연동 시 기존 수동 입력 대체 및 해제 후 복구", () => {
  const desk = emptyDesk();
  desk.members = [
    { ...person, year: 1956 },
    { ...person, duplicate: "yes" },
  ];
  desk.extra = { senior: 1 };
  desk.sme = { kind: "young", confirm: true, full: true };
  desk.giving = { other: 2e6 };
  desk.mortgage = { years: 15, interest: 2000000, confirm: true };
  const v = {
    ...base,
    additional: 2000000,
    people: 4,
    donationCredit: 550000,
    desk,
  };
  const original = settle(v);
  desk.linked = {
    family: true,
    extra: true,
    sme: true,
    giving: true,
    mortgage: true,
  };
  const r = evaluate(v);
  eq(r.waiting, "");
  eq(r.amounts.people, 1);
  eq(r.amounts.additional, 1e6);
  eq(r.refund.donation, 300000);
  eq(r.refund.interest, 2000000);
  eq(r.refund.relief, 2e6);
  desk.members.push({});
  assert.ok(evaluate(v).waiting);
  desk.linked = {};
  eq(evaluate(v).refund.delta, original.delta);
});

test("부모만 연동한 경우 자녀·출산·카드·한부모 공제 거부", () => {
  const desk = emptyDesk();
  desk.members = [person];
  desk.linked.family = true;
  for (const item of [{ kids: 1 }, { firstBorn: true }, { cardKids: 1 }])
    assert.ok(evaluate({ ...base, desk, ...item }).waiting);
  desk.members = [{ ...person, rel: "child", year: 2017 }];
  assert.ok(evaluate({ ...base, desk, kids: 1 }).waiting);
  desk.members[0].year = 2016;
  eq(evaluate({ ...base, desk, kids: 1 }).waiting, "");
  desk.members[0].event = "firstBorn";
  eq(evaluate({ ...base, desk, firstBorn: true }).waiting, "");
  desk.members = [person];
  desk.linked.extra = true;
  desk.extra.child = true;
  assert.ok(evaluate({ ...base, desk }).waiting);
});
test("본인 공제 유지 및 추가공제 초과 방지", () => {
  const desk = emptyDesk();
  desk.linked.extra = true;
  desk.extra = { selfSenior: true, selfDisabled: true };
  eq(
    evaluate({ ...base, desk }, { family0: "아니요" }).amounts.additional,
    3e6,
  );
  desk.extra.disabled = 99;
  assert.ok(evaluate({ ...base, desk }).waiting);
});
test("연동 대기 시 이전 수동값을 사용하지 않음", () => {
  const desk = emptyDesk();
  desk.linked = { family: true, extra: true, giving: true };
  const v = { ...base, desk, people: 4, additional: 1e6, donationCredit: 1e6 };
  const a = evaluate(v);
  assert.ok(a.blocker);
  eq(a.amounts.people, 0);
  eq(a.amounts.additional, 0);
  eq(a.amounts.donationCredit, 0);
  desk.linked = {};
  eq(evaluate(v).amounts.people, 4);
});
test("연동 가족 경로·장애 요건 개별 상한", () => {
  const desk = emptyDesk();
  desk.linked = { family: true, extra: true };
  desk.members = [person];
  for (const d of [{ senior: 1 }, { disabled: 1 }]) {
    desk.extra = d;
    assert.ok(evaluate({ ...base, desk }).waiting);
  }
  desk.extra = { senior: 1, disabled: 1 };
  desk.members = [{ ...person, year: 1956, disabled: "yes" }];
  eq(evaluate({ ...base, desk }).amounts.additional, 3e6);
});
test("배우자 등록 시 한부모 공제 차단", () => {
  const desk = emptyDesk();
  desk.linked = { family: true, extra: true };
  desk.members = [
    { ...person, rel: "spouse" },
    { ...person, rel: "child", year: 2015 },
  ];
  desk.extra = { child: true };
  assert.ok(evaluate({ ...base, desk }).waiting);
  desk.extra.spouse = true;
  eq(evaluate({ ...base, desk }).amounts.additional, 0);
});

test("자녀 선택 연동 후 가족 변경, 연동 해제, 출산 순서 중복", () => {
  const desk = emptyDesk();
  desk.members = [
    { ...person, rel: "child", year: 2015, event: "none" },
    { ...person, rel: "child", year: 2026, event: "secondBorn" },
  ];
  desk.linked.family = true;
  desk.syncKids = true;
  const v = { ...base, desk, kids: 2, firstBorn: true };
  const r = evaluate(v);
  eq(r.waiting, "");
  eq(r.amounts.kids, 1);
  eq(r.amounts.cardKids, 2);
  eq(r.sums.kid.amount, 750000);
  desk.members[0].event = "secondBorn";
  assert.ok(evaluate(v).waiting);
  desk.members.shift();
  eq(evaluate(v).sums.kid.amount, 500000);
  desk.linked.family = false;
  eq(evaluate(v).amounts.kids, 2);
});
