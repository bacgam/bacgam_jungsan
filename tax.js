// 2026년 귀속. 모든 금액은 원, 비율 계산은 원 미만 버림.
import { giving, housingInterest, reduction } from "./benefits.js";
const { min, max, floor } = Math;
const percent = (amount, rate) => floor((amount * rate) / 100);
const positive = (n) => max(n, 0);
export const fmt = (n) => n.toLocaleString("ko-KR");
export const won = (n) => fmt(n) + "원";
export function earnedDeduction(s) {
  if (s <= 5000000) return percent(s, 70);
  if (s <= 15000000) return 3500000 + percent(s - 5000000, 40);
  if (s <= 45000000) return 7500000 + percent(s - 15000000, 15);
  if (s <= 100000000) return 12000000 + percent(s - 45000000, 5);
  return min(20000000, 14750000 + percent(s - 100000000, 2));
}
const brackets = [
  [1e9, 45, 384060000],
  [5e8, 42, 174060000],
  [3e8, 40, 94060000],
  [15e7, 38, 37060000],
  [88e6, 35, 15360000],
  [50e6, 24, 6240000],
  [14e6, 15, 840000],
  [0, 6, 0],
];
export function incomeTax(base) {
  const [start, rate, fixed] = brackets.find(([a]) => base > a || !a);
  return { rate, tax: fixed + percent(base - start, rate) };
}
export function wageCredit(s, tax) {
  const cap =
    s <= 33e6
      ? 740000
      : s <= 70e6
        ? max(660000, 740000 - ((s - 33e6) * 8) / 1000)
        : s <= 12e7
          ? max(500000, 660000 - (s - 70e6) / 2)
          : max(200000, 500000 - (s - 12e7) / 2);
  return floor(
    min(
      cap,
      tax <= 1300000 ? percent(tax, 55) : 715000 + percent(tax - 1300000, 30),
    ),
  );
}
export function cards({
  salary = 0,
  credit = 0,
  debit = 0,
  market = 0,
  transit = 0,
  culture = 0,
  cardKids = 0,
}) {
  const low = salary <= 70e6;
  const limit =
    (low ? 3e6 : 2500000) + min(cardKids, 2) * (low ? 500000 : 250000);
  const threshold = salary / 4;
  const general = debit + (low ? culture : 0);
  const special = market + transit;
  const raw =
    positive(credit - threshold) * 15 +
    positive(general - positive(threshold - credit)) * 30 +
    positive(special - positive(threshold - credit - general)) * 40;
  const extra = min(
    low ? 3e6 : 2e6,
    floor((special * 40 + (low ? culture * 30 : 0)) / 100),
  );
  return {
    threshold: floor(threshold),
    limit,
    raw: floor(raw / 100),
    extra,
    amount: salary ? min(floor(raw / 100), limit + extra) : 0,
  };
}
export function medical({
  salary = 0,
  normal = 0,
  uncapped = 0,
  baby = 0,
  fertility = 0,
}) {
  let remaining = percent(salary, 3);
  const threshold = remaining;
  let amount = 0;
  const steps = [];
  for (const [n, rate, limit, label] of [
    [normal, 15, 7e6, "일반"],
    [uncapped, 15, Infinity, "한도 없음"],
    [baby, 20, Infinity, "미숙아 등"],
    [fertility, 30, Infinity, "난임"],
  ]) {
    const base = min(positive(n - remaining), limit);
    if (n) steps.push([label, won(base) + " × " + rate + "%"]);
    amount += percent(base, rate);
    remaining = positive(remaining - n);
  }
  return { amount: salary ? amount : 0, threshold, steps };
}
export const kidsCredit = (k) =>
  k >= 2 ? 550000 + (k - 2) * 400000 : k ? 250000 : 0;
function educationBase(v) {
  const limits = { school: 3000000, college: 9000000 };
  return Object.entries(v).reduce((total, [key, n]) => {
    const group = key.replace(/\d+$/, "");
    return total + (Object.hasOwn(limits, group) ? min(n, limits[group]) : 0);
  }, v.study || 0);
}
export function calculate(v) {
  const {
    salary: s = 0,
    rent = 0,
    spouse = 0,
    pension = 0,
    irp = 0,
    kids = 0,
    insurance = 0,
    disabledPolicy = 0,
    saving = 0,
    loan = 0,
  } = v;
  const rentRate = !s || s > 80e6 ? 0 : s <= 55e6 ? 17 : 15;
  // 세대주가 한도를 먼저 사용하고 합산 초과분은 배우자 월세에서 차감한다.
  const otherFirst = v.rentRole === "partner";
  const rentBase = min(rent, positive(10e6 - (otherFirst ? spouse : 0)));
  const otherBase = min(spouse, positive(10e6 - (otherFirst ? 0 : rent)));
  const joint = v.rentRole === "head" || otherFirst;
  const penRate = s ? (s <= 55e6 ? 15 : 12) : 0;
  const penBase = min(min(pension, 6e6) + irp, 9e6);
  const card = cards(v),
    med = medical(v);
  const saved = s && s <= 70e6 ? percent(min(saving, 3e6), 40) : 0;
  const housing = min(saved + percent(loan, 40), 4e6);
  const birthCredit =
    (v.firstBorn ? 300000 : 0) +
    (v.secondBorn ? 500000 : 0) +
    (v.laterBorn || 0) * 700000;
  return {
    rent: {
      amount: percent(rentBase, rentRate),
      rentBase,
      rentRate,
      otherBase,
      detail: !s
        ? "총급여와 월세액을 입력하세요"
        : !rentRate
          ? "총급여 8,000만 원 초과로 대상 제외"
          : "대상 월세 " +
            won(rentBase) +
            " × " +
            rentRate +
            "%" +
            (joint ? " · 상대방 대상 월세 " + won(otherBase) : ""),
    },
    medical: { ...med, detail: "총급여의 3% 기준액 " + won(med.threshold) },
    card: {
      ...card,
      detail:
        "최저 사용액 " +
        won(card.threshold) +
        " · 기본 한도 " +
        won(card.limit),
    },
    pension: {
      base: penBase,
      rate: penRate,
      amount: percent(penBase, penRate),
      detail: "대상 납입액 " + won(penBase) + " × " + penRate + "%",
    },
    kid: {
      general: kidsCredit(kids),
      birth: birthCredit,
      amount: kidsCredit(kids) + birthCredit,
      detail:
        "일반 " + won(kidsCredit(kids)) + " · 출산·입양 " + won(birthCredit),
    },
    insurance: {
      general: percent(min(insurance, 1e6), 12),
      special: percent(min(disabledPolicy, 1e6), 15),
      amount:
        percent(min(insurance, 1e6), 12) +
        percent(min(disabledPolicy, 1e6), 15),
      detail: "일반 12% · 장애인 전용 15% (각 100만 원 한도)",
    },
    school: {
      base: educationBase(v),
      amount: percent(educationBase(v), 15),
      detail: "각 항목 한도 적용 후 15%",
    },
    house: {
      amount: housing,
      saved,
      detail: "청약 " + won(saved) + " · 전세대출 " + won(housing - saved),
    },
  };
}
export function settle(v) {
  const {
    salary = 0,
    people = 0,
    additional = 0,
    publicPension = 0,
    social = 0,
    otherIncome = 0,
    otherSpecial = 0,
    otherTax = 0,
    paid = 0,
    localPaid = 0,
    married = false,
  } = v;
  const c = calculate(v);
  const earned = earnedDeduction(salary),
    income = salary - earned;
  const personal = (1 + people) * 1500000 + additional;
  const common = personal + publicPension + otherIncome + c.card.amount;
  const interest = v.mortgage
    ? housingInterest(v.mortgage, c.house.amount).amount
    : 0;
  const donated = giving(v.giving || {}, income);
  const regularDonation = v.giving ? donated.regular : v.donationCredit || 0;
  const specific = social + otherSpecial + interest;
  const specialCredit =
    c.insurance.amount +
    c.school.amount +
    c.medical.amount +
    c.rent.amount +
    regularDonation;
  function scenario(standard) {
    const deductions =
      common + (standard ? c.house.saved : specific + c.house.amount);
    const base = positive(income - deductions);
    const { tax, rate } = incomeTax(base);
    const { wage, relief } = reduction(
      tax,
      wageCredit(salary, tax),
      salary,
      v.sme,
    );
    const credits =
      wage +
      c.kid.amount +
      c.pension.amount +
      (married ? 500000 : 0) +
      otherTax +
      donated.homeCredit +
      donated.politicalCredit +
      (standard ? 130000 : specialCredit);
    const due = positive(tax - relief - credits);
    const local = floor(due / 10);
    const delta =
      Math.trunc((due - paid) / 10) * 10 +
      Math.trunc((local - localPaid) / 10) * 10;
    return {
      earned,
      income,
      personal,
      deductions,
      base,
      tax,
      rate,
      wage,
      relief,
      interest: standard ? 0 : interest,
      donation:
        donated.homeCredit +
        donated.politicalCredit +
        (standard ? 0 : regularDonation),
      appliedCredits: tax - relief - due,
      credits,
      due,
      local,
      delta,
      standard,
    };
  }
  const normal = scenario(false),
    standard = scenario(true);
  return standard.due < normal.due ? standard : normal;
}
