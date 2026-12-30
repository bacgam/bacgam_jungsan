import { FamilyGrid } from "./Review.jsx";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import {
  Copy,
  Calculator,
  ArrowRight,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";
import {
  tools,
  relationships,
  kinds,
  judge,
  additional,
  periods,
  compare,
  validateDesk,
  blankMember,
  emptyDesk,
} from "./tools.js";
import { earnedDeduction, settle, won, fmt, calculate } from "./tax.js";
import { housingInterest, giving } from "./benefits.js";
import { failed, eligibility } from "./consultation.js";

const refs = {
  family: ["family", "living"],
  income: ["family", "income"],
  pensionIncome: ["annuity", "family"],
  extra: ["extra"],
  sme: ["sme", "reduction"],
  mortgage: ["housing"],
  work: ["main", "special"],
  giving: ["giving", "special"],
  compare: ["family", "main"],
};
const links = {
  family: "기본공제 가족 수",
  extra: "추가 인적공제액",
  sme: "중소기업 감면 및 근로세액공제 조정",
  mortgage: "주택대출 이자 소득공제",
  giving: "기부금 세액공제",
};
const yesNo = { yes: "예", no: "아니요", unknown: "모름" };
export function Money({
  label,
  value,
  onChange,
  unit = "원",
  max = 12,
  placeholder,
}) {
  return (
    <label className="money">
      {label}
      <span>
        <input
          type="text"
          autoComplete="off"
          inputMode="numeric"
          aria-label={label}
          onKeyDown={(e) => {
            if (value === null && ["Backspace", "Delete"].includes(e.key))
              onChange(undefined);
          }}
          aria-invalid={value === null}
          placeholder={placeholder ?? (unit === "년생" ? "예) 1963" : "0")}
          value={value == null ? "" : unit === "년생" ? value : fmt(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const el = e.target,
              raw = el.value
                .trim()
                .replace(unit === "원" ? /원$/ : /$/, "")
                .trim()
                .replaceAll(",", "");
            if (!/^\d*$/.test(raw) || raw.length > max || (!raw && el.value))
              return onChange(null);
            const tail = el.value
              .slice(el.selectionStart)
              .replace(/\D/g, "").length;
            onChange(raw === "" ? undefined : Number(raw));
            if (tail)
              requestAnimationFrame(() => {
                if (document.activeElement !== el) return;
                let at = el.value.length,
                  n = tail;
                while (at > 0 && n > 0) if (/\d/.test(el.value[--at])) n--;
                el.setSelectionRange(at, at);
              });
          }}
        />
        {unit}
      </span>
      {value === null && (
        <small role="alert">
          {unit} 단위 숫자를 {max}자리까지 다시 입력하세요.
        </small>
      )}
    </label>
  );
}
function Options({ value, label, options, onChange }) {
  return (
    <fieldset className="toolOptions">
      <legend>{label}</legend>
      <div className="filters">
        {Object.entries(options).map(([k, name]) => (
          <button
            key={k}
            aria-pressed={value === k}
            onClick={() => onChange(k)}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
function FamilyTabs({ desk, update }) {
  const { members, selected } = desk;
  return (
    <div className="memberTabs">
      <div className="filters">
        {members.map((member, i) => (
          <button
            key={i}
            aria-pressed={selected === i}
            onClick={() => update({ ...desk, selected: i })}
          >
            {relationships[member.rel] || "가족"} {i + 1}
          </button>
        ))}
        <Button
          variant="secondary"
          size="small"
          leadingIcon={Plus}
          onClick={() =>
            update({
              ...desk,
              members: [...members, blankMember()],
              selected: members.length,
            })
          }
        >
          가족 추가
        </Button>
        {members.length > 1 && (
          <Button
            variant="ghost"
            size="small"
            leadingIcon={Trash2}
            onClick={() =>
              update({
                ...desk,
                members: members.filter((_, i) => i !== selected),
                selected: Math.max(0, selected - 1),
              })
            }
          >
            선택 삭제
          </Button>
        )}
      </div>
    </div>
  );
}
function WorkDates({ d, patch }) {
  const change = (key, i, field, value) =>
    patch({
      [key]: d[key].map((row, j) =>
        i === j ? { ...row, [field]: value } : row,
      ),
    });
  const del = (key, i) =>
    d[key].length > 1 && (
      <button
        className="icon"
        aria-label={
          (key === "ranges" ? "근무기간" : "지출") + (i + 1) + " 삭제"
        }
        onClick={() => patch({ [key]: d[key].filter((_, j) => i !== j) })}
      >
        <Trash2 />
      </button>
    );
  const date = (key, i, field, label) => (
    <label className="money">
      {label}
      <input
        type="date"
        aria-label={label + " " + (i + 1)}
        min="2026-01-01"
        max="2026-12-31"
        value={d[key][i][field] || ""}
        onChange={(e) => change(key, i, field, e.target.value)}
      />
    </label>
  );
  const { rows } = periods(d.ranges, d.expenses);
  return (
    <>
      <p className="note">
        2026년에 근무한 구간만 입력하세요. 계속 재직 중이면 종료일은 12월
        31일입니다. 전 직장과 겹치는 날짜는 한 번만 셉니다.
      </p>
      {d.ranges.map((_, i) => (
        <div className="dates" key={i}>
          {date("ranges", i, "from", "근무 시작일")}
          {date("ranges", i, "to", "근무 종료일")}
          {del("ranges", i)}
        </div>
      ))}
      <Button
        variant="secondary"
        size="small"
        leadingIcon={Plus}
        onClick={() => patch({ ranges: [...d.ranges, {}] })}
      >
        근무기간 추가
      </Button>
      <h3>지출 내역</h3>
      {d.expenses.map((row, i) => (
        <div className="expense" key={i}>
          <div className="dates">
            {date("expenses", i, "date", "지출일")}
            <Money
              label={"지출액 " + (i + 1)}
              value={row.amount}
              onChange={(n) => change("expenses", i, "amount", n)}
            />
            {del("expenses", i)}
          </div>
          <div className="expenseType">
            <select
              aria-label={"지출 구분 " + (i + 1)}
              value={row.type}
              onChange={(e) => change("expenses", i, "type", e.target.value)}
            >
              <option value="work">근로기간 · 카드, 의료비, 교육비 등</option>
              <option value="annual">연간 · 기부금, 연금계좌 등</option>
            </select>
            <b>{rows?.[i] == null ? "입력 대기" : rows[i] ? "포함" : "제외"}</b>
          </div>
        </div>
      ))}
      <Button
        size="small"
        variant="secondary"
        leadingIcon={Plus}
        onClick={() => patch({ expenses: [...d.expenses, { type: "work" }] })}
      >
        지출 추가
      </Button>
    </>
  );
}
export default function Desk({
  desk,
  values,
  amounts,
  blocker,
  tool,
  setTool,
  go,
  answers,
  copy,
  input,
  Link,
  update,
}) {
  const memberMode = ["family", "income", "pensionIncome"].includes(tool);
  const m = desk.members[desk.selected];
  const d = memberMode ? m : desk[tool];
  function patch(fields) {
    const changed = { ...d, ...fields };
    if (fields.kind && memberMode)
      for (const k of ["salary", "other", "pension"])
        if (changed[k] === null) delete changed[k];
    if (fields.full) delete changed.target;
    if (fields.rel && d.rel !== fields.rel) {
      delete changed.event;
      delete changed.year;
      delete changed.support;
      delete changed.together;
    }
    if (memberMode)
      update({
        ...desk,
        members: desk.members.map((row, i) =>
          i === desk.selected ? changed : row,
        ),
      });
    else update({ ...desk, [tool]: changed });
  }
  const field = (id, label, unit, max) => (
    <Money
      key={id}
      value={d[id]}
      label={label}
      unit={unit}
      max={max}
      onChange={(v) => patch({ [id]: v })}
    />
  );
  const toggle = (id, label) => (
    <Checkbox
      key={id}
      isSelected={!!d[id]}
      onChange={(v) => patch({ [id]: v })}
    >
      {label}
    </Checkbox>
  );
  const choice = (id, label, options = yesNo) => (
    <Options
      key={id}
      label={label}
      options={options}
      value={d[id]}
      onChange={(v) => patch({ [id]: v })}
    />
  );
  const salary = values.salary;
  const results = desk.members.map(judge),
    active = results[desk.selected],
    inc = active.income;
  const passed = results.filter((r) => r.pass).length;
  const issue = validateDesk(tool, desk, values);
  const familyFail = failed(eligibility("family", answers, values));
  const linked = desk.linked[tool];
  const target = links[tool];
  let form,
    detail = [],
    foot = "",
    label = "",
    result = "",
    aside,
    warning = issue;
  if (memberMode) {
    const family = tool === "family",
      pension = tool === "pensionIncome";
    const ageFree = m.rel === "spouse" || m.disabled === "yes";
    const complete = family ? active.pass : inc.pass;
    const checks = family ? active.checks : { "소득 요건": inc.pass };
    const includes = (k) => d.kind === "mixed" || d.kind === k;
    const validPension = includes("pension");
    form = (
      <>
        <FamilyTabs desk={desk} update={update} />
        {family && (
          <>
            {choice("rel", "근로자와의 관계", relationships)}
            {choice("disabled", "세법상 장애인인가요?")}
            {field("year", "출생연도", "년생", 4)}
            <small>
              {ageFree
                ? "기본공제 나이 제한은 없습니다. 경로우대나 자녀세액공제 확인 시 출생연도를 입력하세요."
                : "부모는 1966년생까지, 자녀는 2006년생부터, 형제자매는 두 범위 중 하나입니다."}
            </small>
          </>
        )}
        {family &&
          d.rel === "child" &&
          choice("event", "2026년 출산·입양 신고 순서 (해당 시)", {
            none: "해당 없음",
            firstBorn: "첫째",
            secondBorn: "둘째",
            laterBorn: "셋째 이상",
          })}
        <h3>가족의 연간 소득</h3>
        {pension && (
          <p className="note">
            연금소득만 있으면 ‘연금소득만’, 급여 등도 있으면 ‘여러 소득’을
            선택하세요. 해당 가족의 소득 판정과 입력값을 공유합니다.
          </p>
        )}
        {choice("kind", "소득 종류", kinds)}
        {includes("salary") && field("salary", "가족의 연간 총급여")}
        {validPension && (
          <>
            {field("pension", "과세 대상 총연금액")}
            <small>
              비과세·분리과세분을 뺀 금액입니다. 연금소득공제를 빼기 전 금액을
              입력하세요.
            </small>
          </>
        )}
        {includes("other") && field("other", "그 외 합산 소득금액")}
        {d.kind === "mixed" && (
          <small>
            소득이 없는 칸은 0으로 입력하세요. 근로소득만 있다면 ‘근로소득만’을
            선택하세요.
          </small>
        )}
        {includes("other") && (
          <small>
            사업소득은 필요경비 차감 후 금액으로, 퇴직·양도소득은 과세되는
            소득금액으로 합산하세요. 비과세·분리과세는 제외합니다.
          </small>
        )}
        {family && (
          <>
            {d.rel !== "spouse" &&
              choice(
                "support",
                "실제로 생계를 함께하거나 생활비를 부담하나요?",
              )}
            {d.rel === "sibling" &&
              choice(
                "together",
                "같이 살거나 취학 등 일시퇴거 요건에 해당하나요?",
              )}
            {choice(
              "duplicate",
              "다른 가족이 이미 이 분을 기본공제에 신청했나요?",
            )}
          </>
        )}
        {!family && (
          <Button variant="secondary" onClick={() => setTool("family")}>
            부양가족 판정 이어서 하기
          </Button>
        )}
      </>
    );
    if (pension && !validPension)
      warning = "연금소득이 포함된 소득 종류를 선택하세요.";
    if (!family && inc.pass === null && !warning)
      warning = "소득 종류와 해당 소득 금액을 입력하세요.";
    if (family && familyFail)
      warning =
        "공제 요건 확인에서 부양가족이 미충족으로 표시됐습니다. 해당 답변을 먼저 재확인하세요.";
    label = family
      ? "선택한 가족의 기본공제"
      : pension
        ? "연금소득금액"
        : "합산 소득금액";
    result = family
      ? familyFail ||
        desk.members.filter((m) => m.rel === "spouse").length > 1 ||
        complete === null
        ? "추가 확인"
        : complete
          ? "150만 원 가능"
          : "대상 제외"
      : inc.pass === null || warning
        ? "—"
        : won(pension ? inc.net : inc.total);
    detail = Object.entries(checks).map(([name, state]) => [
      name,
      state === null ? "미확인" : state ? "충족" : "미충족",
    ]);
    if (inc.pass !== null) {
      if (includes("salary")) detail.push(["근로소득금액", won(inc.wageNet)]);
      if (validPension)
        detail.push(
          ["연금소득공제", won(inc.deduction)],
          ["연금소득금액", won(inc.net)],
        );
      if (!inc.onlySalary) detail.push(["합산 소득금액", won(inc.total)]);
      detail.push([
        "적용 기준",
        inc.onlySalary ? "총급여 500만 원 이하" : "소득금액 100만 원 이하",
      ]);
    }
    if (family && !warning) {
      detail.push(
        ["조건을 충족한 가족", passed + "명 / " + results.length + "명"],
        ["해당 가족 기본공제 합계", won(passed * 1500000)],
      );
    }
    if (family) {
      aside = familyFail ? (
        <Button variant="secondary" onClick={() => go(4, "family")}>
          기존 요건 다시 확인
        </Button>
      ) : null;
    }
    foot = family
      ? "이름 없이 한 사람당 한 번만 등록하세요. 본인은 정산에서 별도로 포함됩니다. 추가공제는 별도 입력하며 자녀 항목은 선택 연동할 수 있습니다."
      : "근로소득만 있으면 총급여 기준을 적용합니다. 소득 요건만으로 가족의 기본공제가 확정되지는 않습니다.";
  } else if (tool === "extra") {
    const a = additional(d, salary);
    form = (
      <>
        <p className="note">
          본인은 체크하고 기본공제 대상 가족만 인원에 입력하세요. 한 사람이
          경로우대와 장애인에 모두 해당할 수 있습니다.
        </p>
        <div className="gridfields inputs">
          {toggle("selfSenior", "본인 만 70세 이상 (1956년생까지)")}
          {toggle("selfDisabled", "본인 세법상 장애인")}
          {field("senior", "가족 중 만 70세 이상 (본인 제외)", "명", 2)}
          {field("disabled", "가족 중 세법상 장애인 (본인 제외)", "명", 2)}
        </div>
        {toggle("spouse", "본인에게 법률상 배우자가 있습니다")}
        {!d.spouse &&
          toggle(
            "child",
            "본인의 기본공제 대상 직계비속 또는 입양자가 있습니다",
          )}
        {toggle("female", "본인이 여성입니다")}
        {d.female &&
          !d.spouse &&
          toggle("head", "본인이 세대주이며 기본공제 대상 부양가족이 있습니다")}
        {d.female && input("salary")}
      </>
    );
    label = "예상 추가 소득공제";
    result = won(a.amount);
    detail = [
      ["경로우대", won(a.senior)],
      ["장애인", won(a.disabled)],
      ["한부모", won(a.parent)],
      ["부녀자", won(a.female)],
    ];
    if (d.female && salary) detail.push(["근로소득금액", won(a.income)]);
    foot =
      "한부모와 부녀자 요건이 겹치면 한부모 100만 원만 적용합니다. 부녀자 공제의 종합소득금액 3천만 원 기준은 근로소득만 있는 것으로 계산합니다.";
  } else if (tool === "mortgage") {
    const used = calculate(amounts).house.amount;
    const a = housingInterest(d, used);
    form = (
      <>
        <p className="note">
          장기주택저당차입금의 일반 한도를 계산합니다. 2015년 이후 신규 차입한
          일반 대출 기준입니다. 기존 특례·대환 등은 별도 검토하세요.
        </p>
        {field("years", "약정 상환기간 (완전한 연수)", "년", 2)}
        {field("interest", "올해 실제 낸 이자 (원금 제외)")}
        {toggle("fixed", "법정 고정금리 요건 충족")}
        {toggle("direct", "법정 비거치식 분할상환 요건 충족")}
        {toggle(
          "confirm",
          "연말 세대 주택 수, 취득 시기별 기준시가, 차입일·명의 등 나머지 공제 요건을 확인했습니다.",
        )}
        <Button variant="secondary" onClick={() => go(2, "house")}>
          청약·전세대출 입력
        </Button>
      </>
    );
    label = "추가 이자 소득공제";
    result = won(a.amount);
    detail = [
      ["주택자금 통합 한도", won(a.limit)],
      ["청약·임차차입금 공제", won(used)],
      ["이자 공제 가능 한도", won(a.remaining)],
    ];
    foot =
      "10년 이상 15년 미만은 두 방식 중 하나 이상에 해당해야 합니다. 15년 이상은 해당 방식 수에 따라 연 800만·1,800만·2,000만 원 한도입니다.";
  } else if (tool === "sme") {
    const a = settle({ ...amounts, sme: d });
    form = (
      <>
        {input("salary")}
        {choice("kind", "중소기업 취업자 감면 유형", {
          young: "청년 · 90%",
          senior: "60세 이상 · 70%",
          disabled: "장애인 · 70%",
          career: "경력단절 · 70%",
        })}
        <p className="note">
          청년은 원칙적으로 계약일에 만 15~34세이며 병역 이행 기간은 최대 6년
          차감합니다. 청년은 5년, 그 외는 3년간 적용합니다.
        </p>
        {toggle("full", "총급여 전액이 감면 대상 기간의 적격 급여입니다")}
        {!d.full && field("target", "감면 대상 기간의 급여 합계")}
        {toggle(
          "confirm",
          "대상자, 업종, 감면기간과 제외 사유를 확인했습니다.",
        )}
        <p className="note">
          예상 환급액에 입력한 소득공제 등을 사용합니다. 이직·기간 종료로 일부만
          해당하면 전액 체크를 해제하세요.
        </p>
      </>
    );
    label = "예상 소득세 감면액";
    result = won(a.relief);
    detail = [
      ["산출세액", won(a.tax)],
      [
        "대상 급여 비율",
        salary
          ? ((d.full ? 1 : (d.target || 0) / salary) * 100).toFixed(2) + "%"
          : "—",
      ],
      ["조정된 근로소득 세액공제", won(a.wage)],
      ["감면 후 결정 소득세", won(a.due)],
    ];
    foot =
      "연 200만 원 한도입니다. 감면 비율에 따라 근로소득 세액공제도 줄어듭니다. 감면액 전체가 환급되지는 않습니다.";
  } else if (tool === "giving") {
    const income = (salary || 0) - earnedDeduction(salary || 0),
      a = giving(d, income);
    form = (
      <>
        {input("salary")}
        <p className="note">
          2026년에 낸 적격 기부금만 입력하세요. 정치자금·고향사랑은 본인 기부만
          가능합니다. 이월분과 우리사주조합 기부는 별도 확인하세요.
        </p>
        <div className="inputs gridfields">
          {field("special", "특례기부금")}
          {field("other", "일반기부금 · 종교 외")}
          {field("religion", "일반기부금 · 종교단체")}
          {field("political", "정치자금")}
          {field("home", "고향사랑기부금")}
        </div>
        {d.home > 2e5 &&
          toggle(
            "disaster",
            "고향사랑 20만 원 초과분 전체가 특별재난지역 우대 대상입니다.",
          )}
      </>
    );
    label = "예상 기부금 세액공제";
    result = won(a.total);
    detail = [
      ["근로소득금액", won(income)],
      ["특례 인정액", won(a.special)],
      ["일반기부금 한도", won(a.generalCap)],
      ["일반 인정액", won(a.general)],
      ["특례·일반 세액공제", won(a.regular)],
      ["정치자금 세액공제", won(a.politicalCredit)],
      ["고향사랑 세액공제", won(a.homeCredit)],
    ];
    foot =
      "산출세액 제한 전 금액입니다. 표준세액공제가 선택되면 일반·특례기부금은 중복 적용하지 않습니다. 특별재난지역과 일반 지역 기부가 섞여 있으면 확인이 필요합니다.";
  } else if (tool === "work") {
    const a = periods(d.ranges, d.expenses);
    form = <WorkDates {...{ d, patch }} />;
    warning =
      a.error ||
      (a.rows.includes(null) ? "지출 날짜와 금액을 모두 입력하세요." : "");
    label = "기간 요건에 맞는 지출";
    result = won(a.included || 0);
    detail = [
      ["근무일 수 (중복 제외)", (a.days || 0) + "일"],
      ["근로기간 밖 제외액", won(a.excluded || 0)],
    ];
    foot =
      "근무기간에 따른 지출 분류입니다. 포함된 금액을 항목별 계산기에 나눠 입력하세요. 세액공제율과 한도는 아직 적용하지 않았습니다.";
  } else {
    const rows = compare(d),
      best = rows[0];
    form = (
      <>
        <p className="note">
          두 분 모두 공제할 수 있는 자녀만 입력하세요. 같은 자녀의 기본공제와
          일반 자녀세액공제는 한 사람에게 배정합니다.
        </p>
        <div className="inputs gridfields">
          {field("a", "본인 연간 총급여")}
          {field("b", "배우자 연간 총급여")}
          {field("younger", "기본공제만 해당하는 자녀", "명", 2)}
          {field("older", "일반 자녀세액공제도 해당", "명", 2)}
        </div>
        <small>2017년생은 2026년 일반 자녀세액공제 대상에서 제외됩니다.</small>
        <details>
          <summary>부부별 기타 공제액 입력</summary>
          <div className="inputs gridfields">
            {["a", "b"].flatMap((k) =>
              [
                ["Pension", "국민연금 등"],
                ["Social", "건강·고용보험 등"],
                ["Deduct", "그 외 일반 소득공제"],
              ].map(([key, name]) =>
                field(k + key, (k === "a" ? "본인 " : "배우자 ") + name),
              ),
            )}
          </div>
        </details>
      </>
    );
    warning = !best
      ? "두 분의 총급여와 기본공제 자녀 수(합계 1~12명)를 입력하세요."
      : "";
    label = "가장 낮은 합산 결정세액";
    result = best ? won(best.total) : "—";
    if (best) {
      const baseline = rows.find((r) => r.bc === 0);
      detail = [
        ["본인 기본 / 자녀세액", best.ac + "명 / " + best.ak + "명"],
        ["배우자 기본 / 자녀세액", best.bc + "명 / " + best.bk + "명"],
        ["본인 결정세액", won(best.a)],
        ["배우자 결정세액", won(best.b)],
        [
          "본인이 전부 신청할 때보다",
          won(baseline.total - best.total) + " 절감",
        ],
      ];
      form = (
        <>
          {form}
          <h3>배분별 결정세액 · 지방소득세 포함</h3>
          <div className="alloc">
            <table>
              <thead>
                <tr>
                  <th>본인</th>
                  <th>배우자</th>
                  <th>합산 세액</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    className={row.total === best.total ? "best" : ""}
                    key={row.ac + "-" + row.ak}
                  >
                    <td>
                      {row.ac} / {row.ak}
                    </td>
                    <td>
                      {row.bc} / {row.bk}
                    </td>
                    <td>{won(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            각 열은 기본공제 인원 / 일반 자녀세액공제 인원입니다. 최저액이 같은
            조합은 모두 강조됩니다.
          </small>
        </>
      );
    }
    foot =
      "입력한 소득공제와 자녀 배분만 반영한 모의 비교입니다. 의료비·교육비, 카드 한도 변화, 출산·입양, 감면은 제외합니다. 부부의 실제 정산액과 다를 수 있습니다.";
  }
  if (
    tool === "mortgage" &&
    [values.loan, values.saving, values.salary].includes(null)
  )
    warning = "청약·전세대출과 총급여 입력을 확인하세요.";
  if (tool === "sme" && blocker) warning ||= blocker;
  if (
    (tool === "work" && d.expenses.some((e) => e.amount === null)) ||
    (tool === "compare" && Object.values(d).includes(null)) ||
    (memberMode && [d.year, d.salary, d.other, d.pension].includes(null)) ||
    (["extra", "giving", "sme"].includes(tool) && salary === null)
  )
    warning = "잘못된 숫자를 다시 입력하세요.";
  const empty = emptyDesk();
  function clear() {
    if (memberMode) {
      update({
        ...desk,
        members: desk.members.map((r, i) =>
          i === desk.selected ? blankMember() : r,
        ),
      });
    } else
      update({
        ...desk,
        [tool]: empty[tool],
        linked: { ...desk.linked, [tool]: false },
      });
  }
  return (
    <div className="toolsPage">
      <div role="group" className="toolNav" aria-label="실무 계산 항목">
        {Object.entries(tools).map(([key, name]) => (
          <button
            key={key}
            aria-pressed={tool === key}
            onClick={() => setTool(key)}
          >
            {name}
            {desk.linked[key] && <span aria-label="연동 중"> •</span>}
          </button>
        ))}
      </div>
      <div className="two">
        <section className="panel pad toolForm" key={tool}>
          <div className="heading">
            <h2>
              {memberMode ? <UsersRound /> : <Calculator />}
              {tools[tool]}
            </h2>
            <Button variant="ghost" size="small" onClick={clear}>
              {memberMode ? "선택 가족 초기화" : "항목 초기화"}
            </Button>
          </div>
          {form}
          {tool === "family" && (
            <FamilyGrid {...{ desk, update, go }} blocked={!!warning} />
          )}
        </section>
        <section className="panel pad sticky">
          <h2>계산 결과</h2>
          <div className="sum" role="status">
            <div>
              <span>{label}</span>
              <strong>
                {warning && (!memberMode || warning.includes("잘못된"))
                  ? "—"
                  : result}
              </strong>
            </div>
            {warning && <p>{warning}</p>}
          </div>
          {(!warning || memberMode) && (
            <dl>
              {detail.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {aside}
          <p className="note">{foot}</p>
          {target && (
            <div className="linkBox">
              <Checkbox
                isDisabled={!!warning && !linked}
                isSelected={!!linked}
                onChange={(active) =>
                  update({
                    ...desk,
                    linked: { ...desk.linked, [tool]: active },
                    syncKids:
                      tool === "family" && !active ? false : desk.syncKids,
                  })
                }
              >
                예상 환급액에 연동
              </Checkbox>
              {tool === "family" && linked && (
                <Checkbox
                  isSelected={!!desk.syncKids}
                  onChange={(syncKids) => update({ ...desk, syncKids })}
                >
                  자녀세액공제·출산 입양·카드 한도 인원도 자동 연동
                </Checkbox>
              )}
              <small>
                {target}에 반영합니다. 같은 항목의 수동 입력값은 연동 중
                사용하지 않습니다.
              </small>
            </div>
          )}
          <div className="actions">
            {!warning && (
              <Button
                variant="secondary"
                leadingIcon={Copy}
                onClick={() =>
                  copy(
                    [
                      "2026년 귀속 " + tools[tool],
                      label + " " + result,
                      ...detail.map((row) => row.join(" ")),
                      foot,
                    ].join("\n"),
                  )
                }
              >
                결과 복사
              </Button>
            )}
            {target && (
              <Button
                className="purple"
                trailingIcon={ArrowRight}
                onClick={() => go(3)}
              >
                정산 결과 보기
              </Button>
            )}
          </div>
          <div className="refs">
            {refs[tool].map((id) => (
              <Link id={id} key={id} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
