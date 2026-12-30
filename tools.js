import { earnedDeduction, settle } from "./tax.js";
import { pensionDeduction } from "./benefits.js";

export const relationships = {
  parent: "부모·조부모",
  child: "자녀·손자녀",
  spouse: "배우자",
  sibling: "형제자매",
};
export const kinds = {
  none: "소득 없음",
  salary: "근로소득만",
  pension: "연금소득만",
  other: "그 외 소득",
  mixed: "여러 소득",
  unknown: "미확인",
};
export const tools = {
  family: "부양가족 판정",
  income: "소득금액",
  pensionIncome: "연금소득",
  extra: "추가 인적공제",
  sme: "중소기업 감면",
  mortgage: "주택대출 이자",
  work: "중도 입사",
  giving: "기부금",
  compare: "맞벌이 비교",
};
export const relatedTool = {
  family: "family",
  job: "work",
  donate: "giving",
  sme: "sme",
  mortgage: "mortgage",
  kid: "compare",
};
export const blankMember = () => ({});
export function incomeTest(m) {
  const includes = (t) => m.kind === t || m.kind === "mixed";
  const salary = includes("salary") ? m.salary : 0;
  const pension = includes("pension") ? m.pension : 0;
  const other = includes("other") ? m.other : 0;
  const known =
    m.kind &&
    m.kind !== "unknown" &&
    [salary, pension, other].every((n) => n != null);
  if (!known) return { pass: null };
  const wageNet = salary - earnedDeduction(salary);
  const deduction = pensionDeduction(pension);
  const net = pension - deduction;
  const total = wageNet + net + other;
  const onlySalary = m.kind === "salary";
  return {
    pass: onlySalary ? salary <= 5e6 : total <= 1e6,
    wageNet,
    net,
    deduction,
    total,
    onlySalary,
  };
}
export function judge(m) {
  const income = incomeTest(m);
  const year = m.year;
  const validYear = year >= 1900 && year <= 2026;
  const ageFree = m.rel === "spouse" || m.disabled === "yes";
  const allowed =
    validYear &&
    (m.rel === "parent"
      ? year <= 1966
      : m.rel === "child"
        ? year >= 2006
        : m.rel === "sibling"
          ? year <= 1966 || year >= 2006
          : false);
  const age = !m.rel
    ? null
    : ageFree || allowed
      ? true
      : !validYear || m.disabled !== "no"
        ? null
        : false;
  const answer = (a) => (a === "yes" ? true : a === "no" ? false : null);
  const checks = { "나이 요건": age, "소득 요건": income.pass };
  if (m.rel !== "spouse") checks["실제 부양"] = answer(m.support);
  if (m.rel === "sibling")
    checks["동거 또는 일시퇴거 특례"] = answer(m.together);
  checks["다른 사람과 중복 없음"] =
    m.duplicate === "yes" ? false : m.duplicate === "no" ? true : null;
  const states = Object.values(checks);
  const pass = states.includes(false)
    ? false
    : states.includes(null)
      ? null
      : true;
  return { income, checks, pass, amount: pass ? 1500000 : 0 };
}
export function additional(d, salary) {
  const income =
    salary === undefined ? undefined : salary - earnedDeduction(salary);
  const senior = ((d.senior || 0) + Number(!!d.selfSenior)) * 1e6;
  const disabled = ((d.disabled || 0) + Number(!!d.selfDisabled)) * 2e6;
  const parent = !d.spouse && d.child ? 1e6 : 0;
  const female =
    !parent && d.female && (d.spouse || d.head) && income <= 30e6 ? 5e5 : 0;
  return {
    income,
    senior,
    disabled,
    parent,
    female,
    amount: senior + disabled + parent + female,
  };
}
const isDate = (s) =>
  Boolean(
    /^2026-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s,
  );
export function periods(ranges, expenses) {
  if (
    !ranges.length ||
    ranges.some((r) => !isDate(r.from) || !isDate(r.to) || r.from > r.to)
  )
    return { error: "각 근무지의 2026년 근무 시작일과 종료일을 확인하세요." };
  const days = new Set();
  for (const r of ranges)
    for (let day = Date.parse(r.from); day <= Date.parse(r.to); day += 86400000)
      days.add(day);
  const rows = expenses.map((e) =>
    !isDate(e.date) || e.amount == null
      ? null
      : e.type === "annual" || days.has(Date.parse(e.date)),
  );
  return {
    days: days.size,
    rows,
    included: expenses.reduce((s, e, i) => s + (rows[i] ? e.amount : 0), 0),
    excluded: expenses.reduce(
      (s, e, i) => s + (rows[i] === false ? e.amount : 0),
      0,
    ),
  };
}
// Move only children's basic deductions and ordinary child credits. Keep all other inputs fixed.
export function compare(d) {
  const younger = d.younger || 0,
    older = d.older || 0;
  if (!d.a || !d.b || (!younger && !older) || younger + older > 12) return [];
  const person = (prefix, count, kids) => {
    const r = settle({
      salary: d[prefix],
      people: count,
      kids,
      publicPension: d[prefix + "Pension"],
      social: d[prefix + "Social"],
      otherIncome: d[prefix + "Deduct"],
    });
    return r.due + r.local;
  };
  const rows = [];
  for (let i = 0; i <= older; i++)
    for (let j = 0; j <= younger; j++) {
      const a = person("a", i + j, i),
        b = person("b", older + younger - i - j, older - i);
      rows.push({
        ac: i + j,
        ak: i,
        bc: older + younger - i - j,
        bk: older - i,
        a,
        b,
        total: a + b,
      });
    }
  return rows.sort((a, b) => a.total - b.total);
}

export const emptyDesk = () => ({
  members: [blankMember()],
  selected: 0,
  extra: {},
  mortgage: {},
  sme: { full: true },
  giving: {},
  compare: {},
  work: { ranges: [{}], expenses: [{ type: "work" }] },
  linked: {},
});
export function validateDesk(key, desk, v) {
  const d = desk[key],
    salary = v.salary;
  if (d && Object.values(d).includes(null))
    return "잘못된 숫자를 다시 입력하세요.";
  if (key === "family") {
    if (desk.members.some((m) => Object.values(m).includes(null)))
      return "잘못된 가족 정보를 다시 입력하세요.";
    if (
      ["firstBorn", "secondBorn"].some(
        (k) =>
          desk.members.filter(
            (m) => m.rel === "child" && m.event === k && judge(m).pass,
          ).length > 1,
      )
    )
      return "출산·입양 순서가 중복됩니다. 가족별 신고 순서를 확인하세요.";
    if (desk.members.filter((m) => m.rel === "spouse").length > 1)
      return "배우자는 한 명만 입력하세요.";
    if (
      desk.syncKids &&
      desk.members.some(
        (m) =>
          m.rel === "child" &&
          judge(m).pass &&
          (!(m.year >= 1900 && m.year <= 2026) || !m.event),
      )
    )
      return "자녀 연동을 위해 출생연도와 출산·입양 항목을 모두 선택하세요.";
    if (desk.members.some((m) => judge(m).pass === null))
      return "미확인 가족이 있습니다. 각 가족의 요건을 확인하세요.";
  }
  if (key === "extra") {
    const members = desk.members.filter((m) => judge(m).pass);
    if (
      desk.linked.family &&
      desk.members.some((m) => m.rel === "spouse") &&
      !d.spouse &&
      (d.child || d.female)
    )
      return "등록된 배우자가 있습니다. 법률상 배우자 여부를 확인하세요.";
    const count = desk.linked.family ? members.length : v.people || 0;
    if (
      desk.linked.family &&
      (d.senior >
        members.filter((m) => m.year >= 1900 && m.year <= 1956).length ||
        d.disabled > members.filter((m) => m.disabled === "yes").length)
    )
      return "연동한 가족의 출생연도와 장애 여부를 확인하세요.";
    if (d.senior > count || d.disabled > count)
      return "추가공제 가족 수가 기본공제 가족 수보다 많습니다.";
    if (
      !d.spouse &&
      d.child &&
      (!count ||
        (desk.linked.family && !members.some((m) => m.rel === "child")))
    )
      return "한부모 공제 대상 자녀를 확인하세요.";
    if (!d.spouse && d.female && d.head && !count)
      return "세대주의 기본공제 대상 가족을 확인하세요.";
  }
  if (key === "extra" && desk.linked.family && validateDesk("family", desk, v))
    return "연동된 부양가족 정보를 먼저 확인하세요.";
  if (key === "extra" && d.female && !salary)
    return "부녀자 공제 판정에 본인의 연간 총급여가 필요합니다.";
  if (key === "mortgage") {
    if (!d.years || d.interest === undefined)
      return "대출 기간과 올해 낸 이자를 입력하세요.";
    if (!d.confirm) return "주택·차입 요건 확인이 필요합니다.";
  }
  if (key === "sme") {
    if (!salary || !d.kind) return "연간 총급여와 감면 유형을 입력하세요.";
    if (!d.full && (!d.target || d.target > salary))
      return "감면 대상 급여는 0원보다 크고 총급여 이하여야 합니다.";
    if (!d.confirm) return "감면 대상자·업종과 기간을 확인하세요.";
  }
  if (key === "giving") {
    if (!salary) return "기부금 한도를 계산하려면 총급여를 입력하세요.";
    if (
      !["other", "religion", "special", "political", "home"].some(
        (k) => d[k] > 0,
      )
    )
      return "기부금액을 입력하세요.";
    if (d.home > 20e6) return "고향사랑기부금은 연 2천만 원 이하로 확인하세요.";
  }
  return "";
}
export function familyConflict(a) {
  const count = a.people || 0,
    desk = a.desk;
  const births =
    Number(!!a.firstBorn) + Number(!!a.secondBorn) + (a.laterBorn || 0);
  if (Math.max(a.kids || 0, a.cardKids || 0, births) > count)
    return "기본공제 가족 수와 부양가족 요건을 확인하세요. 자녀도 가족 수에 포함합니다.";
  if (!desk?.linked.family) return "";
  const children = desk.members.filter(
    (m) => m.rel === "child" && judge(m).pass,
  );
  if (
    a.kids > children.filter((m) => m.year >= 1900 && m.year <= 2016).length ||
    a.cardKids > children.length
  )
    return "연동한 자녀·손자녀의 수와 출생연도를 확인하세요.";
  for (const k of ["firstBorn", "secondBorn", "laterBorn"])
    if (Number(a[k] || 0) > children.filter((m) => m.event === k).length)
      return "부양가족 판정에서 자녀별 출산·입양 신고 순서를 확인하세요.";
  return "";
}
export function childCounts(desk) {
  const children = desk.members.filter(
    (m) => m.rel === "child" && judge(m).pass,
  );
  return {
    kids: children.filter((m) => m.year >= 1900 && m.year <= 2016).length,
    cardKids: children.length,
    firstBorn: children.some((m) => m.event === "firstBorn"),
    secondBorn: children.some((m) => m.event === "secondBorn"),
    laterBorn: children.filter((m) => m.event === "laterBorn").length,
  };
}
export function prepare(v) {
  const amounts = { ...v },
    desk = v.desk;
  let error = "";
  if (desk)
    for (const [k, active] of Object.entries(desk.linked)) {
      if (!active) continue;
      if (k === "family") {
        amounts.people = 0;
        if (desk.syncKids) Object.assign(amounts, childCounts(desk));
      }
      if (k === "extra") {
        amounts.additional = 0;
        amounts.selfAdditional = 0;
      }
      if (k === "giving") amounts.donationCredit = 0;
      const message = validateDesk(k, desk, v);
      if (message) {
        error ||= tools[k] + " · " + message;
        continue;
      }
      if (k === "family")
        amounts.people = desk.members.filter((m) => judge(m).pass).length;
      if (k === "extra") {
        const a = additional(desk.extra, v.salary);
        amounts.selfAdditional =
          (desk.extra.selfSenior ? 1e6 : 0) +
          (desk.extra.selfDisabled ? 2e6 : 0) +
          (desk.extra.spouse ? a.female : 0);
        amounts.additional = a.amount - amounts.selfAdditional;
      }
      if (k === "sme") amounts.sme = desk.sme;
      if (k === "mortgage") amounts.mortgage = desk.mortgage;
      if (k === "giving") {
        amounts.giving = desk.giving;
        amounts.donationCredit = 0;
      }
    }
  return { amounts, error };
}
