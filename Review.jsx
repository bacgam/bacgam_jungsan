import { useState } from "react";
import { judge, relationships } from "./tools.js";
import { won } from "./tax.js";
import { topics, calculators, deduction } from "./guide.js";
import { failed } from "./consultation.js";

function criteria(m) {
  const { pass, checks } = judge(m);
  const reason = Object.entries(checks)
    .filter(([, ok]) => !ok)
    .map(([k, v]) => k + (v === null ? " 미확인" : " 미충족"))
    .join(", ");
  const when = (test) => (pass === false ? false : !pass ? null : test);
  const year = m.year >= 1900 && m.year <= 2026;
  return [
    [
      "기본공제",
      pass,
      reason || "입력한 나이·소득·부양 및 중복 요건 충족",
      "family",
    ],
    [
      "경로우대",
      when(year ? m.year <= 1956 : null),
      reason ||
        "1956년생까지 해당합니다. 가족관계증명서에서 출생연도를 확인하세요.",
      "family",
    ],
    [
      "장애인",
      when(m.disabled === "yes" ? true : m.disabled === "no" ? false : null),
      reason || "세법상 장애인 여부를 장애인증명서 등으로 확인하세요.",
      "family",
    ],
    [
      "자녀세액",
      m.rel && m.rel !== "child" ? false : when(year ? m.year <= 2016 : null),
      m.rel && m.rel !== "child"
        ? "자녀·손자녀에 한해 검토합니다."
        : reason ||
          "일반 자녀세액공제는 2016년생까지입니다. 출산·입양 공제는 별도입니다.",
      "kid",
    ],
    [
      "의료비",
      null,
      "나이·소득만으로 제외하지 않습니다. 실제 부담자, 다른 가족의 공제 여부와 실손 보전액을 확인하세요.",
      "medical",
    ],
    [
      "교육비",
      m.rel === "parent" && m.disabled === "no" ? false : null,
      m.rel === "parent"
        ? "직계존속 일반 교육비는 제외합니다. 장애인 특수교육비는 별도로 확인하세요."
        : "실제 납부자, 교육기관, 학자금 대출과 장학금, 가족 간 중복 여부를 확인하세요.",
      "school",
    ],
  ];
}
export function FamilyGrid({ desk, update, go, blocked }) {
  const [which, select] = useState(0);
  const rows = desk.members.map(criteria);
  const [label, , why, topic] = rows[desk.selected][which];
  return (
    <section className="familyGrid">
      <h3>가족별 공제 한눈에 보기</h3>
      <p className="note">
        항목을 누르면 해당 가족의 판단 근거와 서류를 볼 수 있습니다.{" "}
        {blocked
          ? "가족 정보를 확인한 뒤 연동하세요."
          : "개별 요건 기준이며, 추가·자녀 공제는 별도로 신청합니다."}
      </p>
      <div className="scrollGrid">
        <table>
          <thead>
            <tr>
              <th>가족</th>
              {rows[0].map(([key]) => (
                <th key={key}>{key}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i}>
                <th>
                  {relationships[desk.members[i].rel] || "가족"} {i + 1}
                </th>
                {cells.map(([key, ok], j) => (
                  <td key={key}>
                    <button
                      type="button"
                      aria-label={`가족 ${i + 1} ${key} ${ok === null ? "확인" : ok ? "충족" : "제외"}`}
                      aria-pressed={desk.selected === i && which === j}
                      data-status={String(ok)}
                      onClick={() => {
                        select(j);
                        update({ ...desk, selected: i });
                      }}
                    >
                      {ok === null ? "확인" : ok ? "충족" : "제외"}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="reason">
        <b>
          가족 {desk.selected + 1} · {label}
        </b>
        <p>{why}</p>
        <button onClick={() => go(5, topic)}>필요 서류 보기 ↗</button>
      </div>
    </section>
  );
}

export function Calculation({ id, sums, amounts: a, entries, Link }) {
  const c = sums[id];
  const used = entries.filter(
    (e) =>
      e.k === id ||
      (id === "house" && e.k === "loan") ||
      (id === "kid" && e.k === "birth"),
  );
  const details = {
    rent: [
      ["요건 반영 후 납부액", won(a.rent || 0)],
      ["한도 적용 후", won(sums.rent.rentBase)],
      ["적용률", sums.rent.rentRate + "%"],
    ],
    card: [
      ["최저 사용액", won(sums.card.threshold)],
      ["한도 적용 전", won(sums.card.raw)],
      ["기본 + 추가 한도", won(sums.card.limit) + " + " + won(sums.card.extra)],
    ],
    medical: [
      ["최저 사용액", won(sums.medical.threshold)],
      ...sums.medical.steps,
    ],
    house: [
      ["청약", won(sums.house.saved)],
      ["임차 원리금", won(sums.house.amount - sums.house.saved)],
    ],
    school: [
      ["한도 적용 후 교육비", won(sums.school.base)],
      ["적용률", "15%"],
    ],
    pension: [
      ["합산 한도 적용 후", won(sums.pension.base)],
      ["적용률", sums.pension.rate + "%"],
    ],
    insurance: [
      ["일반 12%", won(sums.insurance.general)],
      ["장애인 전용 15%", won(sums.insurance.special)],
    ],
    kid: [
      ["일반 자녀", won(sums.kid.general)],
      ["출산·입양", won(sums.kid.birth)],
    ],
  };
  const source =
    { medical: "medRule", school: "schoolLaw", card: "cardRule" }[id] || "main";
  return (
    <details className="explain">
      <summary>계산 근거 상세보기</summary>
      <p>{calculators[id][2]}</p>
      {used.map((e) => (
        <p key={e.k}>
          {topics[e.k][0]} ·{" "}
          {failed(e.state)
            ? "요건 미충족으로 제외"
            : e.state === "미확인"
              ? "요건 충족 가정"
              : e.state}
        </p>
      ))}
      <dl>
        {[...details[id], [deduction(id) + "액", won(c.amount)]].map(
          ([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ),
        )}
      </dl>
      <div className="refs">
        <Link id={source} />
      </div>
    </details>
  );
}

export function Ledger({ r, amounts: a, sums, linked }) {
  const amounts = [
    ["인적공제", r.personal],
    ["국민연금 등", a.publicPension],
    ["그 외 일반 소득공제", a.otherIncome],
    ["사회보험료", a.social, true],
    ["그 외 특별소득공제", a.otherSpecial, true],
    ["주택대출 이자", r.interest, true],
    ...Object.entries(sums).map(([id, c]) => [
      calculators[id][0] + " " + deduction(id),
      id === "house" && r.standard ? c.saved : c.amount,
      ["medical", "insurance", "school", "rent"].includes(id),
    ]),
    ["근로소득 세액공제", r.wage],
    ["혼인", a.married ? 500000 : 0],
    ["기부금 반영액", r.donation],
    ["기타 세액공제", a.otherTax],
    ["표준세액공제", r.standard ? 130000 : 0],
  ];
  return (
    <details className="explain">
      <summary>정산 근거와 반영 내역</summary>
      <p>
        총급여 {won(a.salary)} − 근로소득공제 {won(r.earned)} − 소득공제{" "}
        {won(r.deductions)} → 과세표준 {won(r.base)}
      </p>
      <p>
        인적공제는 (본인 1명 + 가족 {a.people || 0}명) × 각 150만 원에 추가공제{" "}
        {won(a.additional || 0)}을 더합니다. 가족 수는{" "}
        {linked.family ? "부양가족 판정" : "직접 입력"}, 추가공제는{" "}
        {linked.extra ? "실무 계산기" : "직접 입력"} 기준입니다.
      </p>
      <dl>
        {amounts
          .filter(([, v]) => v)
          .map(([name, v, omit]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{r.standard && omit ? "표준 선택 · 제외" : won(v)}</dd>
            </div>
          ))}
      </dl>
      {r.standard && (
        <p>
          표준세액공제 선택으로 임차 원리금·주택대출 이자, 일반·특례기부금 등
          개별 공제를 제외합니다.
        </p>
      )}
      <p>
        세액공제 한도 적용 전 {won(r.credits)} · 적용 후 {won(r.appliedCredits)}
        <br />
        산출세액 {won(r.tax)} − 감면 {won(r.relief)} − 적용 세액공제{" "}
        {won(r.appliedCredits)} → 결정 소득세 {won(r.due)} (최저 0원)
      </p>
      <p>
        소득세와 지방소득세 각각 결정세액에서 기납부액을 빼고 10원 미만을 버린
        뒤 합산합니다.
      </p>
    </details>
  );
}
