import { calculators, topics } from "./guide.js";
import { calculate, settle } from "./tax.js";

export const topicKeys = (k) =>
  k === "kid" ? ["kid", "birth"] : k === "house" ? ["house", "loan"] : [k];
export const calculatorFor = (k) => ({ birth: "kid", loan: "house" })[k] || k;
export function eligibility(k, answers, v) {
  const statuses = topics[k][2]?.split("|").map((_, i) => answers[k + i]) || [];
  if (
    (k === "rent" && v.salary > 80000000) ||
    (k === "house" && v.salary > 70000000)
  )
    return "급여 상한 초과";
  if (statuses.includes("아니요")) return "요건 미충족";
  if (statuses.length && statuses.every((a) => a === "예")) return "확인 완료";
  return "미확인";
}
export const failed = (s) => s === "급여 상한 초과" || s === "요건 미충족";
const specialFields = {
  family: ["people", "additional"],
  marriage: ["married"],
  house: ["saving"],
  loan: ["loan"],
  birth: ["firstBorn", "secondBorn", "laterBorn"],
  kid: ["kids"],
};
export function evaluate(v, answers = {}) {
  const amounts = { ...v };
  const entries = [];
  for (const k of [
    ...Object.keys(calculators),
    "loan",
    "birth",
    "marriage",
    "family",
  ]) {
    const keys =
      specialFields[k] ||
      calculators[k][1].filter(
        (f) => f !== "salary" && f !== "spouse" && f !== "cardKids",
      );
    if (k === "school")
      keys.push(
        ...Object.keys(v).filter((id) => /^(school|college)\d+$/.test(id)),
      );
    if (!keys.some((f) => v[f])) continue;
    const state = eligibility(k, answers, v);
    entries.push({ k, state });
    if (failed(state)) for (const field of keys) amounts[field] = 0;
  }
  if (failed(eligibility("family", answers, v))) {
    // This check covers the whole set of declared dependents. Re-enter eligible relatives separately.
    if (v.cardKids && !entries.some((e) => e.k === "family"))
      entries.push({ k: "family", state: "요건 미충족" });
    amounts.cardKids = 0;
  }
  const birthCount =
    Number(!!amounts.firstBorn) +
    Number(!!amounts.secondBorn) +
    (amounts.laterBorn || 0);
  const checkDuplicate = Boolean(
    v.otherTax && (v.firstBorn || v.secondBorn || v.laterBorn),
  );
  const signature = JSON.stringify([
    v.firstBorn,
    v.secondBorn,
    v.laterBorn,
    v.otherTax,
  ]);
  const duplicate = checkDuplicate && v.confirmOther !== signature;
  if (duplicate) amounts.otherTax = 0;
  const waiting = !v.salary
    ? "연간 총급여를 입력하세요."
    : v.paid === undefined || v.localPaid === undefined
      ? "기납부 소득세와 지방소득세를 모두 입력하세요. 납부액이 없으면 0을 입력하세요."
      : amounts.rent &&
          v.rentRole &&
          v.rentRole !== "single" &&
          v.spouse === undefined
        ? "월세 항목에 상대방의 실제 월세액을 입력하세요."
        : amounts.salary > 70e6 && amounts.culture
          ? "문화체육 사용액을 결제수단별 일반 사용액으로 옮겨 주세요."
          : Math.max(amounts.kids || 0, amounts.cardKids || 0, birthCount) >
              (amounts.people || 0)
            ? "기본공제 가족 수와 부양가족 요건을 확인하세요. 자녀도 가족 수에 포함합니다."
            : duplicate
              ? "그 외 공제액 입력에서 출산·입양 중복 여부를 확인하세요."
              : "";
  return {
    entries,
    waiting,
    checkDuplicate,
    signature,
    amounts,
    sums: calculate(amounts),
    refund: settle(amounts),
  };
}
export function pending(k, v) {
  if (calculators[k][1].includes("salary") && !v.salary)
    return "연간 총급여를 입력하세요.";
  if (
    k === "rent" &&
    v.rentRole &&
    v.rentRole !== "single" &&
    v.spouse === undefined
  )
    return "상대방이 낸 연간 월세액을 입력하세요.";
  if (k === "card" && v.salary > 70e6 && v.culture)
    return "문화체육 사용액을 결제수단별 일반 사용액으로 옮기세요.";
  if (!evaluateFields(k, v))
    return k === "kid"
      ? "자녀 수 또는 출산·입양 내역을 입력하세요."
      : "공제받을 금액을 입력하세요.";
  return "";
}
function evaluateFields(k, v) {
  const fields =
    k === "school"
      ? Object.keys(v).filter((key) =>
          /^(study|school\d*|college\d*)$/.test(key),
        )
      : calculators[k][1];
  return (
    fields.some(
      (key) =>
        !["salary", "spouse", "cardKids"].includes(key) && v[key] !== undefined,
    ) ||
    (k === "kid" && (v.firstBorn || v.secondBorn || v.laterBorn))
  );
}

const initial = (s) =>
  Array.from(s, (ch) => {
    const n = ch.charCodeAt(0) - 44032;
    return n >= 0 && n < 11172
      ? "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor(n / 588)]
      : ch;
  }).join("");
const clean = (s) => s.toLowerCase().replace(/[\s·?.,/!]/g, "");
const aliases = [
  [/아빠|엄마|아버지|어머니|부모님|직계존속/g, "부모"],
  [/실손의료보험|실손보험|실비/g, "실손"],
  [/주담대|주택담보대출|장기주택저당차입금/g, "주택담보"],
  [/회사를?옮겼|전직장|종전근무지|중도입사자/g, "이직"],
  [/별거|따로살/g, "따로"],
  [/월세액/g, "월세"],
  [/전세자금대출/g, "전세대출"],
];
const normalize = (s) =>
  aliases.reduce((t, [pattern, word]) => t.replace(pattern, word), clean(s));
export function matching(item, query) {
  if (!query.trim()) return true;
  const text = [
    item.cat,
    item.q,
    item.a,
    item.keywords,
    topics[item.topic][0],
  ].join(" ");
  const hay = normalize(text);
  if (hay.includes(normalize(query))) return true;
  const words = query
    .toLowerCase()
    .replace(/[?!.,]/g, "")
    .replace(/회사\s*를?\s*옮겼/g, "이직")
    .replace(/주택\s*담보\s*대출/g, "주택담보대출")
    .replace(/살아도|사는|살고|사는데|살아요|살면/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        !/^(작년에|올해|제가|저는|혹시|어떻게|받을|수|되나요|있나요|있을까요|가능한가요|가능할까요|궁금해요|해요|되죠|좀|있어요|되나)$/.test(
          w,
        ),
    )
    .map((w) =>
      normalize(
        w
          .replace(/이직는데/g, "이직")
          .replace(
            /(.{2,})(이랑|이랑은|하고|랑|은|는|을|를|가|이|도|에서|으로|인데|까지|인가요|있는데|나요)$/,
            "$1",
          ),
      ),
    )
    .filter(Boolean);
  return (
    words.length > 0 &&
    words.every((w) =>
      /^[ㄱ-ㅎ]+$/.test(w) ? initial(clean(text)).includes(w) : hay.includes(w),
    )
  );
}
