import { calculators, topics } from "./guide.js";
import { prepare, familyConflict, childCounts } from "./tools.js";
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
  const { amounts, error } = prepare(v);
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
    if (!keys.some((f) => amounts[f])) continue;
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
  const invalid = Object.entries(amounts).find(([, n]) => n === null);
  const blocker =
    error ||
    (!v.desk?.linked.extra && amounts.additional > 0 && !amounts.people
      ? "가족 추가공제에는 기본공제 가족이 필요합니다."
      : "") ||
    (invalid ? "잘못된 숫자를 다시 입력하세요." : familyConflict(amounts)) ||
    (!v.desk?.linked.extra &&
    amounts.selfAdditional &&
    ![1e6, 2e6, 3e6].includes(amounts.selfAdditional)
      ? "본인 경로우대·장애인 공제액을 확인하세요."
      : "");
  amounts.additional =
    (amounts.additional || 0) + (amounts.selfAdditional || 0);
  const checkDuplicate = Boolean(
    v.otherTax &&
    (amounts.firstBorn || amounts.secondBorn || amounts.laterBorn),
  );
  const signature = JSON.stringify([
    amounts.firstBorn,
    amounts.secondBorn,
    amounts.laterBorn,
    v.otherTax,
  ]);
  const duplicate = checkDuplicate && v.confirmOther !== signature;
  if (duplicate) amounts.otherTax = 0;
  const waiting = blocker
    ? blocker
    : !v.salary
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
            : duplicate
              ? "그 외 공제액 입력에서 출산·입양 중복 여부를 확인하세요."
              : "";
  return {
    entries,
    blocker:
      blocker ||
      (duplicate ||
      (amounts.salary > 70e6 && amounts.culture) ||
      (amounts.rent &&
        v.rentRole &&
        v.rentRole !== "single" &&
        v.spouse == null)
        ? "예상 환급액의 미확인 공제 입력을 확인하세요."
        : ""),
    waiting,
    checkDuplicate,
    signature,
    amounts,
    sums: calculate(amounts),
    refund: settle(amounts),
  };
}
export function pending(k, v) {
  if (
    (k === "kid" && v.laterBorn === null) ||
    calculators[k][1].some((id) => v[id] === null) ||
    (k === "school" &&
      Object.keys(v).some(
        (id) => /^(school|college)\d+$/.test(id) && v[id] === null,
      ))
  )
    return "잘못된 숫자를 다시 입력하세요.";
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
const clean = (s) => s.toLowerCase().replace(/[^가-힣ㄱ-ㅎa-z0-9]/g, "");
const aliases = [
  [/아빠|엄마|아버지|어머니|부모님|직계존속/g, "부모"],
  [/실손의료보험|실손보험|실비/g, "실손"],
  [/주담대|주택담보대출|장기주택저당차입금/g, "주택담보"],
  [
    /회사를?옮겼(는데|어요)?|직장을?옮겼(는데|어요)?|전직장|종전근무지|중도입사자|이직했(는데|어요)?/g,
    "이직",
  ],
  [/별거|따로살/g, "따로"],
  [/월세액/g, "월세"],
  [/전세자금대출/g, "전세대출"],
  [/고향사랑기부제/g, "고향사랑"],
  [/경단녀/g, "경력단절"],
  [/해외|외국/g, "국외"],
  [/병원비|치료비/g, "의료비"],
  [/신차|새차/g, "신차"],
  [/헬스클럽|체력단련장/g, "헬스장"],
  [/와이프|남편|아내/g, "배우자"],
  [/알바/g, "아르바이트"],
  [/기부영수증/g, "기부금영수증"],
  [/아이들|우리애/g, "자녀"],
  [/현금영수증|현영/g, "현금영수증"],
  [/종소세/g, "종합소득세"],
  [/주택청약|청약통장/g, "청약"],
  [/원천징수영수증|원천징수영수증서|원천영수증|원징/g, "원천징수"],
  [/중기청년/g, "중소기업청년"],
  [/개인형퇴직연금/g, "irp"],
];
const normalize = (s) =>
  aliases.reduce((t, [pattern, word]) => t.replace(pattern, word), clean(s));
const cache = new WeakMap();
function index(item) {
  if (!cache.has(item)) {
    const parts = [
      item.q,
      item.keywords,
      item.cat + " " + topics[item.topic][0],
      item.a,
      item.ask,
      item.note,
      item.criteria,
    ];
    cache.set(
      item,
      parts.map((v) => ({
        plain: normalize(v || ""),
        initial: initial(clean(v || "")),
      })),
    );
  }
  return cache.get(item);
}
const intentRules = [
  [/월세.*(연봉|총급여|만원|\d원)|(?:연봉|총급여|만원).*월세/, "월세 공제율"],
  [/부모.*(총급여|알바|아르바이트|근로소득|급여|월급)/, "부양가족 소득 기준"],
  [/청약.*(해지|중도인출)/, "주택청약저축은"],
  [/국민연금.*부모|부모.*국민연금/, "부모님이 국민연금을"],
  [/카드.*(얼마부터|최저|얼마써|얼마이상)/, "총급여의 25%보다"],
  [/실손.*(받|빼|차감|제외)/, "실손보험금을 받은"],
  [/부모.*(주소|거주지).*(달|다르|다른)/, "따로 사는 부모님"],
  [
    /^(부모랑?|부모님|부모가|부모는|부모)?장애인(부모|이세요|인데요)?$/,
    "장애인 가족은",
  ],
  [/헬스장.*(피티|pt)/, "헬스장과 수영장"],
  [/연말정산.*놓/, "회사 제출 마감일"],
];
const wording = [
  [/월새|월쎄|월세비/g, "월세"],
  [/신용카트|신용카드으/g, "신용카드"],
  [/의료비용|의료빕/g, "의료비"],
  [/실손보헙|실비보헙/g, "실손"],
  [/부양가죡|부양가좍/g, "부양가족"],
  [/주택청약통장/g, "청약"],
  [/국민연긍/g, "국민연금"],
  [/연봉/g, "총급여"],
  [/헬쓰장/g, "헬스장"],
  [/월샛집/g, "월세"],
];
export function interpret(query) {
  const cleanQuery = wording.reduce(
    (s, [r, t]) => s.replace(r, t),
    query.trim(),
  );
  const money = [];
  // Read units inside each 만/억 group before multiplying, e.g. 5천5백만.
  const group = String.raw`\d[\d,]*(?:\.\d+)?(?:\s*[천백십]\s*\d*){0,3}`;
  const pattern = new RegExp(
    `(?:${group}\\s*억\\s*)?${group}\\s*(?:억|만|원)\\s*원?`,
    "g",
  );
  const terms = cleanQuery
    .replace(pattern, (token) => {
      const raw = token.replace(/[\s,원]/g, "");
      let amount = 0,
        n = 0;
      for (const [, num, unit, scale] of raw.matchAll(
        /(\d+(?:\.\d+)?)([천백십]?)([억만]?)/g,
      )) {
        n += Number(num) * ({ 천: 1000, 백: 100, 십: 10 }[unit] || 1);
        if (scale) {
          amount += n * (scale === "억" ? 1e8 : 1e4);
          n = 0;
        }
      }
      const total = Math.round(amount + n);
      if (Number.isSafeInteger(total)) money.push(total);
      return " ";
    })
    .split(/\s*(?:그리고|하고 |이랑 |랑 |인데 |이랑$|[+&/]|와 |과 )\s*/)
    .map((t) => t.trim())
    .filter(Boolean);
  const topics = [
    "월세",
    "신용카드",
    "실손",
    "의료비",
    "국민연금",
    "청약",
    "기부금",
    "이직",
    "퇴직금",
    "자녀",
    "교육비",
    "보험료",
    "장애인",
    "주택담보",
    "부모",
    "중소기업",
    "연금저축",
    "전세대출",
    "헬스장",
    "부양가족",
  ];
  return {
    cleanQuery,
    money,
    terms,
    topics: topics.filter((t) => normalize(cleanQuery).includes(t)),
  };
}
function parse(query) {
  const raw = query
    .toLowerCase()
    .replace(/[?!.。,]/g, "")
    .trim();
  const terms = raw
    .replace(/(회사|직장)을?를?\s*옮겼(는데|어요)?/g, "이직")
    .replace(/주택\s*담보\s*대출/g, "주택담보대출")
    .replace(/살아도|사는|살고|사는데|살아요|살면/g, " ")
    .replace(/(아빠|엄마|부모님|배우자|자녀)(이랑|랑|가|이|도|은|는)/g, "$1 ")
    .split(/\s+/)
    .filter(
      (w) =>
        !/^(작년에|올해|제가|저는|이번에|혹시|어떻게|받을|수|되나요|있나요|있을까요|가능한가요|가능할까요|궁금해요|해요|되죠|좀|있어요|되나|받나요|되죠|지금|제가|경우|때|어디서|어떡하죠|될까요)$/.test(
          w,
        ),
    )
    .map((w) =>
      normalize(
        w.replace(
          /(.{2,})(이랑은|이랑|하고|랑|은|는|을|를|가|이|도|에서|으로|인데|까지|인가요|있는데|나요|했는데|했어요|인데요|받았어요|받았는데|이에요)$/,
          "$1",
        ),
      ),
    )
    .filter(Boolean);
  const full = normalize(raw);
  const intent = intentRules.find(([pattern]) => pattern.test(full))?.[1];
  return { full, intent, terms: [...new Set(terms)] };
}
function score(item, { full, terms, intent }) {
  if (intent && item.q.includes(intent)) return 1000;
  if (!full) return 0;
  const fields = index(item);
  const fieldFor = (w) =>
    fields.findIndex((f) =>
      /^[ㄱ-ㅎ]+$/.test(w) ? f.initial.includes(w) : f.plain.includes(w),
    );
  const whole = fieldFor(full);
  let points = whole >= 0 ? [160, 125, 68, 48, 25, 18, 16][whole] : 0;
  let hits = 0;
  for (const term of terms) {
    const pos = fieldFor(term);
    if (pos >= 0) {
      hits++;
      points += [45, 36, 16, 13, 9, 6, 5][pos];
    }
  }
  if (hits === terms.length && hits) return points + 100;
  if (whole >= 0) return points;
  // A partial sentence must match at least two terms, including a topic-specific term.
  if (
    hits >= 2 &&
    hits / terms.length >= 0.6 &&
    terms.some(
      (t) =>
        !["공제", "연말정산", "신청", "세액공제", "소득공제"].includes(t) &&
        [0, 1].includes(fieldFor(t)),
    )
  )
    return points / 2;
  return 0;
}
export function searchQuestions(items, query) {
  if (!query.trim()) return items;
  const info = interpret(query);
  const parsed = parse(info.cleanQuery);
  const parts =
    info.terms.length > 1 || info.money.length
      ? info.terms
          .filter((t) => info.topics.some((k) => normalize(t).includes(k)))
          .map(parse)
      : [];

  return items
    .map((item) => ({
      item,
      score: Math.max(
        score(item, parsed),
        ...parts.map((p) => score(item, p) * 0.8),
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}
export function matching(item, query) {
  return searchQuestions([item], query).length > 0;
}

export function reviewWarnings(v, answers = {}) {
  const desk = v.desk,
    links = desk?.linked || {},
    warnings = [];
  if (links.family && failed(eligibility("family", answers, v)))
    warnings.push(
      "부양가족 요건 미충족으로 연동한 가족 공제가 제외됩니다. 요건 답변을 다시 확인하세요.",
    );
  if (
    links.family &&
    !desk.syncKids &&
    ["firstBorn", "secondBorn", "laterBorn"].some(
      (k) => Number(childCounts(desk)[k]) > Number(v[k] || 0),
    )
  )
    warnings.push(
      "출산·입양 신고가 등록됐습니다. 자녀 공제의 출산·입양 입력을 확인하세요.",
    );
  if (links.giving && v.otherTax)
    warnings.push(
      "기타 세액공제에 연동한 기부금이 중복되지 않았는지 확인하세요.",
    );
  if (links.mortgage && v.otherSpecial)
    warnings.push(
      "그 외 특별소득공제에 주택대출 이자가 포함돼 있는지 확인하세요.",
    );
  if (links.sme && v.otherTax)
    warnings.push("기타 세액공제에 중소기업 감면을 다시 입력하지 마세요.");
  if (v.rent && (v.debit || v.credit))
    warnings.push(
      "월세 세액공제 신청분은 카드·현금영수증 사용액에서 제외하세요.",
    );
  if (links.mortgage && (v.rent || v.saving || v.loan))
    warnings.push("주택 보유 기간과 연말 무주택 요건을 항목별로 확인하세요.");
  if (links.extra && desk.extra.child && !desk.extra.spouse && v.married)
    warnings.push(
      "혼인 신고와 한부모 공제 조건이 함께 입력됐습니다. 연말 배우자 유무를 확인하세요.",
    );
  return warnings;
}
