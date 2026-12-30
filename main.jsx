import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  House,
  MessagesSquare,
  Calculator,
  Wallet,
  ClipboardCheck,
  Files,
  Bookmark,
  PanelLeft,
  Plus,
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  BookOpen,
  ShieldCheck,
  Copy,
  Check,
  X,
  RotateCcw,
  CalendarDays,
  Info,
  Search,
  FileCheck2,
  Megaphone,
  Menu,
  HelpCircle,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Kbd } from "@/components/base/kbd/kbd";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { faq, topics, calculators, labels, deduction, sources } from "./guide";
import { won } from "./tax";
import {
  evaluate,
  searchQuestions,
  calculatorFor,
  eligibility,
  failed,
  topicKeys,
  pending,
} from "./consultation";
import Desk, { Money } from "./Desk";
import { tools, relatedTool, emptyDesk, childCounts } from "./tools";
import { Calculation, Ledger } from "./Review.jsx";
import { interpret, reviewWarnings } from "./consultation.js";
import { Artwork } from "./Artwork";
import "./styles/globals.css";
import "./app.css";
import fontLicense from "./node_modules/pretendard/dist/LICENSE.txt?raw";

const pages = [
  ["상담 홈", House],
  ["상담 Q&A", MessagesSquare],
  ["공제 계산기", Calculator],
  ["예상 환급액", Wallet],
  ["공제 요건 확인", ClipboardCheck],
  ["제출 서류", Files],
  ["북마크", Bookmark],
  ["참고 자료", BookOpen],
  ["실무 계산기", UsersRound],
];
const cats = [
  "전체",
  "인적공제",
  "주택자금",
  "의료비",
  "신용카드",
  "교육비",
  "입퇴사",
  "세액감면",
  "기부금",
  "연금·보험",
  "신고·서류",
];
const calcKeys = Object.keys(calculators);
const names = ["kids", "people", "cardKids", "laterBorn"];
function followups(i) {
  if (i.id === 0)
    return [
      "다른 형제자매도 같은 부모님을 신청하셨나요?",
      "생활비를 보낸 기록이나 가족관계를 확인할 서류가 있나요?",
    ];
  const extra = {
    family: "다른 가족도 같은 분을 기본공제로 신청하셨나요?",
    rent: "연말 기준 세대의 주택 보유 여부와 총급여를 확인하셨나요?",
    medical: "보험금이나 공단 환급금 등으로 돌려받은 금액이 있나요?",
    school: "장학금이나 지원금을 제외하고 직접 부담한 금액은 얼마인가요?",
    card: "간소화 자료에서 해당 금액이 어떻게 구분돼 있나요?",
    job: "올해 근무한 회사별 입사일과 퇴사일을 확인하셨나요?",
    sme: "회사 담당자에게 감면 대상 업종인지 확인하셨나요?",
    donate: "기부금 영수증에 기재된 유형과 명의를 확인하셨나요?",
    loan: "주택 임차계약서와 대출 상환증명서가 있나요?",
    insurance: "보험료를 낸 분과 피보험자는 각각 누구인가요?",
    pension: "금융기관별 납입증명서를 준비하셨나요?",
  };
  const line = extra[i.topic];
  const similar = {
    family: /다른|형제|중복/,
    rent: /주택|급여/,
    medical: /보전|보험|환급/,
    school: /장학금|지원/,
    card: /간소화|분류/,
    job: /입사|퇴사|근무/,
    sme: /주된|회사.*대상/,
    donate: /유형|명의/,
    loan: /증명서/,
    insurance: /피보험자/,
    pension: /증명서/,
  };
  return line && !similar[i.topic]?.test(i.ask) ? [line] : [];
}
function Link({ id, children }) {
  return (
    <a href={sources[id][1]} target="_blank" rel="noreferrer">
      {children || sources[id][0]} <ArrowUpRight size={15} />
    </a>
  );
}
function Tag({ cat }) {
  return <span className={"tag t" + cats.indexOf(cat)}>{cat}</span>;
}
function Dialog({ close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label="상담 상세"
    >
      <article>
        <button className="icon close" aria-label="닫기" onClick={close}>
          <X />
        </button>
        {children}
      </article>
    </dialog>
  );
}
function App() {
  const [page, setPage] = useState(0),
    [menu, setMenu] = useState(false),
    [small, setSmall] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const [query, setQuery] = useState(""),
    [cat, setCat] = useState("전체"),
    [modal, setModal] = useState(null);
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("taxmate26") || "[]");
    } catch {
      return [];
    }
  });
  const [toast, setToast] = useState(""),
    clock = useRef();
  const [tool, setTool] = useState("family");
  const [values, setValues] = useState({}),
    [tab, setTab] = useState("rent"),
    [topic, setTopic] = useState("family");
  const [answers, setAnswers] = useState({}),
    [docs, setDocs] = useState({});
  function notify(s) {
    clearTimeout(clock.current);
    setToast(s);
    clock.current = setTimeout(() => setToast(""), 2200);
  }
  function go(next, key, search = "", filter = "전체") {
    setModal(null);
    setCursor(-1);
    setPage(next);
    setMenu(false);
    setQuery(search);
    setCat(filter);
    if (next === 8 && key) setTool(key);
    if (key && next === 2) setTab(key);
    if (key && (next === 4 || next === 5)) setTopic(key);
    window.scrollTo(0, 0);
  }
  function reset() {
    setValues({});
    setTool("family");
    setAnswers({});
    setDocs({});
    setTab("rent");
    setTopic("family");
    go(0);
    notify("새 상담을 시작합니다. 이전 입력을 지웠습니다.");
  }
  function toggle(id) {
    const next = saved.includes(id)
      ? saved.filter((i) => i !== id)
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem("taxmate26", JSON.stringify(next));
    } catch {
      notify("북마크는 현재 창에서만 유지됩니다.");
    }
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement("textarea");
      el.value = value;
      const container =
        document.querySelector("dialog[open] article") || document.body;
      container.append(el);
      el.select();
      let ok;
      try {
        ok = document.execCommand("copy");
      } finally {
        el.remove();
      }
      if (!ok) {
        window.prompt("내용을 선택해 직접 복사하세요.", value);
        return;
      }
    }
    notify("클립보드에 복사했습니다.");
  }
  useEffect(() => {
    function shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        go(1);
        requestAnimationFrame(() =>
          document.querySelector(".search input")?.focus(),
        );
      }
      if (e.key === "Escape") setMenu(false);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const home = page === 0;
  const results = searchQuestions(
    faq.filter(
      (i) =>
        (page !== 6 || saved.includes(i.id)) &&
        (cat === "전체" || cat === i.cat),
    ),
    query,
  );
  const searchInfo = interpret(query);
  const suggestions = searchInfo.topics.filter((t) => t !== query.trim());
  const visible = home ? results.slice(0, 6) : results;
  function selectCategory(c) {
    setCursor(-1);
    setCat(c);
  }
  function searchKeys(e) {
    if (e.nativeEvent.isComposing || !visible.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? (cursor + 1) % visible.length
          : cursor <= 0
            ? visible.length - 1
            : cursor - 1;
      setCursor(next);
      document
        .getElementById("question-" + visible[next].id)
        ?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter" && visible[cursor]) {
      e.preventDefault();
      e.stopPropagation();
      setModal(visible[cursor]);
    }
  }
  function searchField() {
    return (
      <div className="search" onKeyDownCapture={searchKeys}>
        <SearchField
          aria-label="상담 질문 검색"
          shape="rounded"
          fieldClassName="searchfield"
          clearLabel="검색어 지우기"
          placeholder={
            home
              ? "질문이나 초성으로 검색하세요"
              : "예) 아빠 국민연금, 전세 대출, ㅂㅇㄱㅈ"
          }
          value={query}
          onChange={(s) => {
            setQuery(s);
            setCursor(-1);
          }}
          onSubmit={() => {
            if (visible[cursor]) setModal(visible[cursor]);
            else if (results.length === 1) setModal(results[0]);
            else if (home) go(1, null, query, cat);
          }}
        />
        {!query && <Kbd>Ctrl K</Kbd>}
      </div>
    );
  }
  function bookmark(item) {
    const yes = saved.includes(item.id);
    return (
      <button
        className={"icon mark " + (yes ? "on" : "")}
        aria-label={item.q + (yes ? " 북마크 해제" : " 북마크 추가")}
        aria-pressed={yes}
        onClick={() => toggle(item.id)}
      >
        <Bookmark fill={yes ? "currentColor" : "none"} />
      </button>
    );
  }
  function questions() {
    return (
      <section className="panel questions">
        <div className="heading">
          <h2>
            {home ? (
              <>
                <MessagesSquare />
                {query ? (
                  <>
                    검색 결과 <em>{results.length}</em>
                  </>
                ) : (
                  "자주 묻는 질문"
                )}
              </>
            ) : (
              <>
                {page === 6 ? "저장한 질문" : "상담 질문"}{" "}
                <em>{results.length}</em>
              </>
            )}
          </h2>
          {home && (
            <button className="more" onClick={() => go(1, null, query, cat)}>
              전체 보기 <ChevronRight />
            </button>
          )}
        </div>
        <div className="filters">
          {(home ? cats.slice(0, 6) : cats).map((c) => (
            <button
              key={c}
              aria-pressed={cat === c}
              onClick={() => selectCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {query &&
          (searchInfo.money.length > 0 ||
            searchInfo.cleanQuery !== query.trim() ||
            suggestions.length > 0) && (
            <div className="searchExtras">
              {searchInfo.cleanQuery !== query.trim() && (
                <span>검색어 보정 · {searchInfo.cleanQuery}</span>
              )}
              {searchInfo.money.length > 0 && (
                <span>
                  인식 금액 {searchInfo.money.map(won).join(" · ")} (검색
                  참고용)
                </span>
              )}
              {suggestions.length > 0 && (
                <div className="filters">
                  <small>
                    {results.length ? "주제별 검색" : "관련 질문 찾기"}
                  </small>
                  {suggestions.map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        setCat("전체");
                        setCursor(-1);
                        setQuery(t);
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        {query && results.length > 0 && (
          <div className="resultHint" role="status">
            {results.length}건 중 {visible.length}건 표시 · 관련도순{" "}
            <span>↑ ↓ 선택 · Enter 열기</span>
          </div>
        )}
        <div className="rows">
          {visible.map((i, idx) => (
            <div
              key={i.id}
              id={"question-" + i.id}
              className={"question " + (idx === cursor ? "selected" : "")}
            >
              <button onClick={() => setModal(i)}>
                <Tag cat={i.cat} />
                <span>{i.q}</span>
              </button>
              {bookmark(i)}
            </div>
          ))}
          {!results.length && (
            <div className="empty">
              <Search />
              {page === 6 && !saved.length
                ? "질문 옆 북마크를 누르면 여기에 저장됩니다."
                : "일치하는 질문이 없습니다."}
              {cat !== "전체" && (
                <Button
                  variant="secondary"
                  onClick={() => selectCategory("전체")}
                >
                  전체 분야에서 검색
                </Button>
              )}
              <Button variant="secondary" onClick={() => go(1)}>
                전체 질문 보기
              </Button>
            </div>
          )}
        </div>
      </section>
    );
  }
  function docList(k) {
    const list = topics[k][1].split("|");
    return (
      <div className="doclist">
        {list.map((line, i) => (
          <Checkbox
            key={line}
            isSelected={!!docs[k + i]}
            onChange={(yes) => setDocs({ ...docs, [k + i]: yes })}
          >
            {line}
          </Checkbox>
        ))}
      </div>
    );
  }
  function copyBtn(value, label = "답변 복사") {
    return (
      <Button className="purple" leadingIcon={Copy} onClick={() => copy(value)}>
        {label}
      </Button>
    );
  }
  function faqDetail(i) {
    const k = i.topic,
      calc = calculatorFor(k);
    return (
      <>
        <div className="dialogTopic">
          <Tag cat={i.cat} />
          <span>2026년 귀속</span>
          {bookmark(i)}
        </div>
        <h2>{i.q}</h2>
        <section className="employee">
          <div className="answerHead">
            <h3>
              <MessagesSquare />
              임직원 안내
            </h3>
            {copyBtn(i.a)}
          </div>
          <p>{i.a}</p>
        </section>
        <section className="staff">
          <h3>
            <BookOpen />
            인턴 참고 <small>복사 제외</small>
          </h3>
          <h4>추가 확인 질문</h4>
          <ul>
            {[i.ask, ...followups(i)].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h4>판단할 때 주의할 점</h4>
          <p>{i.note}</p>
          {i.criteria && (
            <details className="criteria">
              <summary>
                세부 기준 보기 <ChevronDown size={15} />
              </summary>
              <p>{i.criteria}</p>
            </details>
          )}
        </section>
        <div className="detaildocs">
          <h3>
            <FileCheck2 />
            관련 서류
          </h3>
          {docList(k)}
        </div>
        <div className="refs">
          <Link id={i.source} />
          {i.source !== "main" && <Link id="main" />}
        </div>
        <div className="actions">
          {relatedTool[k] && (
            <Button variant="secondary" onClick={() => go(8, relatedTool[k])}>
              {tools[relatedTool[k]]}
            </Button>
          )}
          {topics[k][2] && (
            <Button variant="secondary" onClick={() => go(4, k)}>
              요건 확인
            </Button>
          )}
          {calculators[calc] && (
            <Button variant="secondary" onClick={() => go(2, calc)}>
              계산하기
            </Button>
          )}
          {!calculators[calc] && (
            <Button variant="secondary" onClick={() => go(3)}>
              예상 환급액
            </Button>
          )}
        </div>
      </>
    );
  }
  const desk = values.desk || emptyDesk();
  const linked = Object.keys(desk.linked).filter((k) => desk.linked[k]);
  const autoKids = desk.linked.family && desk.syncKids;
  const calcInputs = autoKids ? { ...values, ...childCounts(desk) } : values;
  function input(key) {
    const controlled = {
      ...(autoKids
        ? { kids: "family", cardKids: "family", laterBorn: "family" }
        : {}),
      people: "family",
      additional: "extra",
      selfAdditional: "extra",
      donationCredit: "giving",
    }[key];
    if (desk.linked[controlled])
      return (
        <button
          key={key}
          className="deskLinked"
          onClick={() => go(8, controlled)}
        >
          {labels[key]}
          {autoKids &&
          ["kids", "cardKids", "laterBorn"].includes(key) &&
          !blocker
            ? " " + amounts[key] + "명"
            : ""}{" "}
          · {tools[controlled]} 연동 중 ↗
        </button>
      );
    const label =
      labels[key] ||
      labels[key.replace(/\d+$/, "")].replace(
        "1인",
        key.match(/\d+$/)[0] + "번째",
      );
    const count = names.includes(key),
      val = values[key];
    return (
      <Money
        key={key}
        label={label}
        value={val}
        unit={count ? "명" : "원"}
        max={count ? 2 : 12}
        placeholder={
          ["paid", "localPaid", "spouse"].includes(key)
            ? "필수 입력"
            : undefined
        }
        onChange={(n) => setValues({ ...values, [key]: n })}
      />
    );
  }
  const {
    sums,
    refund,
    blocker,
    entries,
    waiting,
    signature,
    checkDuplicate,
    amounts,
  } = evaluate(values, answers);
  function notices(key, standard = false) {
    const items = entries.filter((e) => !key || topicKeys(key).includes(e.k));
    if (!items.length) return null;
    return (
      <div className="audit">
        {items.map(({ k, state }) => {
          const excluded = failed(state);
          const omitted =
            standard &&
            ["rent", "medical", "insurance", "school", "loan"].includes(k);
          return (
            <button
              key={k}
              onClick={() => go(4, k)}
              className={excluded ? "excluded" : ""}
            >
              <span>{topics[k][0]}</span>
              <b>
                {excluded
                  ? state + " · 제외"
                  : omitted
                    ? "표준공제 선택 · 제외"
                    : state === "미확인"
                      ? "요건 미확인 · 가정"
                      : "요건 확인됨"}{" "}
                <ChevronRight size={14} />
              </b>
            </button>
          );
        })}
      </div>
    );
  }
  function rentOptions() {
    const role = values.rentRole || "single";
    return (
      <div className="rentOptions">
        <div className="filters">
          {[
            ["single", "단독 신청"],
            ["head", "부부 신청 · 세대주"],
            ["partner", "부부 신청 · 배우자"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={id === role}
              onClick={() =>
                setValues({
                  ...values,
                  rentRole: id,
                  spouse: id === "single" ? undefined : values.spouse,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
        {role !== "single" && (
          <>
            <p className="note">
              본인과 상대방이 실제 낸 연간 월세를 각각 입력하세요. 합산 1,000만
              원 중 세대주 월세를 먼저 배정합니다.
            </p>
            {input("spouse")}
          </>
        )}
      </div>
    );
  }
  const moveCulture =
    values.salary > 70e6 && (!!values.culture || values.culture === null);
  const quick = calcKeys.slice(0, 3).includes(tab) ? tab : "rent";
  const quickLabels = { rent: "월세", medical: "의료비", card: "신용카드" };
  function result(key, mini = false) {
    const { amount, detail } = sums[key],
      name = calculators[key][0],
      type = deduction(key);
    const title = "예상 " + type + "액";
    const missing =
      pending(key, calcInputs) ||
      (desk.linked.family && ["kid", "card"].includes(key) && blocker);
    if (missing)
      return (
        <div className="sum">
          <div>
            <span>{title}</span>
            <strong>—</strong>
          </div>
          <p>{missing}</p>
          {notices(key)}
        </div>
      );
    const exclusions = entries
      .filter((e) => topicKeys(key).includes(e.k) && failed(e.state))
      .map((e) => topics[e.k][0]);
    const summary =
      name +
      " " +
      title +
      "은 " +
      won(amount) +
      "입니다. " +
      detail +
      ". " +
      (exclusions.length ? exclusions.join(", ") + " 제외. " : "") +
      "미확인 요건을 충족한다고 가정한 추정치로 실제 환급액과 다를 수 있습니다.";
    return (
      <div className={"sum " + (mini ? "mini" : "")}>
        <div>
          <span>{title}</span>
          <strong>{won(amount)}</strong>
        </div>
        <p>{detail}</p>
        {notices(key)}
        {!mini && (
          <Button
            variant="secondary"
            leadingIcon={Copy}

            onClick={() => copy(summary)}
          >
            결과 복사
          </Button>
        )}
      </div>
    );
  }
  function quickPanel() {
    const selected = calculators[quick];
    const extra = selected[1].slice(quick === "rent" ? 2 : 3);
    return (
      <section className="panel quick">
        <div className="heading">
          <h2>
            <Calculator />
            빠른 계산기
          </h2>
          <button
            className="icon"
            aria-label="총급여와 현재 계산 초기화"
            title="총급여와 현재 계산 초기화"
            onClick={() => {
              setValues({
                ...values,
                ...Object.fromEntries(selected[1].map((k) => [k, undefined])),
                ...(quick === "rent" ? { rentRole: "single" } : {}),
              });
              notify("공통 총급여와 현재 항목을 초기화했습니다.");
            }}
          >
            <RotateCcw />
          </button>
        </div>
        <SegmentedControl
          aria-label="빠른 계산 항목"
          className="segments"
          selectedKeys={new Set([quick])}
          onSelectionChange={(s) => setTab([...s][0])}
        >
          {Object.entries(quickLabels).map(([k, v]) => (
            <SegmentedControlItem key={k} id={k}>
              {v}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <div className="inputs">
          {selected[1].slice(0, quick === "rent" ? 2 : 3).map(input)}
        </div>
        {quick !== "rent" && (
          <details key={quick}>
            <summary>
              추가 항목 입력 <ChevronDown size={15} />
            </summary>
            <div className="inputs">
              {extra
                .filter(
                  (k) =>
                    k !== "culture" || !(values.salary > 70e6) || moveCulture,
                )
                .map(input)}
            </div>
          </details>
        )}
        {quick === "rent" && (
          <details
            key="rent"
            open={values.rentRole === "head" || values.rentRole === "partner"}
          >
            <summary>
              부부 월세 합산 <ChevronDown size={15} />
            </summary>
            {rentOptions()}
          </details>
        )}
        {result(quick, true)}
        <button className="full" onClick={() => go(2, quick)}>
          상세 계산기 열기 <ArrowRight size={16} />
        </button>
      </section>
    );
  }
  function fields(k) {
    const [name, keys, note] = calculators[k];
    return (
      <>
        <div className="inputs gridfields">
          {keys
            .filter(
              (id) =>
                id !== "salary" &&
                id !== "spouse" &&
                (id !== "culture" || !(values.salary > 70e6) || moveCulture),
            )
            .flatMap((id) => [
              id,
              ...Object.keys(values).filter(
                (x) => x.startsWith(id) && /^\d+$/.test(x.slice(id.length)),
              ),
            ])
            .map(input)}
        </div>
        {k === "rent" && rentOptions()}
        {k === "school" && (
          <div className="actions">
            {["school", "college"].map((id) => (
              <Button
                key={id}
                size="small"
                variant="secondary"
                leadingIcon={Plus}
                onClick={() => {
                  let n = 2;
                  while (Object.hasOwn(values, id + n)) n++;
                  setValues({ ...values, [id + n]: 0 });
                }}
              >
                {id === "school" ? "취학 전·초중고생" : "대학생"} 추가
              </Button>
            ))}
          </div>
        )}
        {k === "kid" && (
          <div className="doclist birth">
            {["firstBorn", "secondBorn"].map((id, i) => (
              <Checkbox
                key={id}
                isDisabled={!!autoKids}
                isSelected={!!(autoKids ? amounts[id] : values[id])}
                onChange={(yes) => setValues({ ...values, [id]: yes })}
              >
                올해{" "}
                {i ? "둘째 출산·입양 (50만 원)" : "첫째 출산·입양 (30만 원)"}
              </Checkbox>
            ))}
            {input("laterBorn")}
          </div>
        )}
        <p className="note">
          {name} · {note}
        </p>
      </>
    );
  }
  function openDesk(k) {
    return (
      <Button key={k} variant="secondary" size="small" onClick={() => go(8, k)}>
        {tools[k]}
        {desk.linked[k] ? " · 연동 중" : ""}
      </Button>
    );
  }
  function calculator() {
    return (
      <div className="two">
        <section className="panel pad">
          <div className="choices">
            {calcKeys.map((k) => (
              <button
                key={k}
                aria-pressed={k === tab}
                onClick={() => setTab(k)}
              >
                {calculators[k][0]}
              </button>
            ))}
          </div>
          <h2>
            {calculators[tab][0]} {deduction(tab)}
          </h2>
          {calculators[tab][1].includes("salary") && input("salary")}
          {fields(tab)}
          {tab === "house" && openDesk("mortgage")}
          {tab === "kid" && openDesk("compare")}
          <div className="actions">
            {topicKeys(tab).map((k) => (
              <div
                key={k}
                className="reviewLinks"
                role="group"
                aria-label={topics[k][0]}
              >
                {topicKeys(tab).length > 1 && <b>{topics[k][0]}</b>}
                <Button variant="secondary" onClick={() => go(4, k)}>
                  공제 요건 확인
                </Button>
                <Button variant="secondary" onClick={() => go(5, k)}>
                  제출 서류
                </Button>
              </div>
            ))}
          </div>
        </section>
        <section className="panel pad sticky">
          <h2>
            <Calculator />
            계산 결과
          </h2>
          {result(tab)}
          {!pending(tab, calcInputs) &&
            !(
              desk.linked.family &&
              ["kid", "card"].includes(tab) &&
              blocker
            ) && <Calculation id={tab} {...{ sums, amounts, entries, Link }} />}
          <p className="note">
            근로소득만 있는 거주자 기준입니다. 미충족 항목은 계산에서 제외하고
            미확인 요건은 충족한다고 가정합니다. 입력 내용은 예상 환급액에
            이어집니다.
          </p>
          <Button
            className="purple"
            trailingIcon={ArrowRight}
            onClick={() => go(3)}
          >
            예상 환급액 보기
          </Button>
        </section>
      </div>
    );
  }
  function total() {
    const r = refund;
    const title = !values.salary
      ? "예상 정산액"
      : r.delta > 0
        ? "예상 추가 납부액"
        : r.delta < 0
          ? "예상 환급액"
          : "추가 납부·환급 없음";
    const ready = !waiting;
    const excluded = entries
      .filter((e) => failed(e.state))
      .map((e) => topics[e.k][0]);
    return (
      <div className="two">
        <div className="panel form">
          <section>
            <h2>급여와 기납부세액</h2>
            {input("salary")}
            <div className="inputs gridfields">
              {["paid", "localPaid"].map(input)}
            </div>
            <p className="note">
              비과세를 뺀 연간 총급여와 실제 원천징수한 세금을 입력하세요.
              이직한 경우 전 직장 급여와 결정세액도 합산하세요. 실제 납부한
              세금이 없으면 0을 입력하세요. 공제 항목은 해당하는 것만
              입력하세요.
            </p>
          </section>
          <section>
            <h2>인적공제와 사회보험</h2>
            <div className="deskLinks">{["family", "extra"].map(openDesk)}</div>
            <div className="inputs gridfields">
              {[
                "people",
                "selfAdditional",
                "additional",
                "publicPension",
                "social",
              ].map(input)}
            </div>
            <p className="note">
              본인 150만 원은 자동 적용됩니다. 기본공제 가족 수에 자녀도
              포함하세요.
            </p>
            <Checkbox
              isSelected={!!values.married}
              onChange={(yes) => setValues({ ...values, married: yes })}
            >
              혼인세액공제 대상 (50만 원)
            </Checkbox>
          </section>
          <section>
            <h2>실무 계산기 연결</h2>
            <div className="deskLinks">
              {["sme", "mortgage", "giving", "work", "compare"].map(openDesk)}
            </div>
            <p className="note">
              연동 중인 금액은 기타 공제에 다시 입력하지 마세요. 실무 계산기에서
              연결을 해제하면 수동 입력값으로 돌아옵니다.
            </p>
          </section>
          {calcKeys.map((k) => (
            <details key={k}>
              <summary>
                {calculators[k][0]} {deduction(k)}
                <span>
                  {pending(k, calcInputs) ||
                  (["kid", "card"].includes(k) && blocker)
                    ? "—"
                    : won(sums[k].amount)}{" "}
                  <ChevronDown size={16} />
                </span>
              </summary>
              {fields(k)}
            </details>
          ))}
          <details>
            <summary>
              그 외 공제액 입력 <ChevronDown size={16} />
            </summary>
            <div className="inputs gridfields">
              {[
                "otherIncome",
                "otherSpecial",
                "donationCredit",
                "otherTax",
              ].map(input)}
            </div>
            <p className="note">
              다른 항목과 겹치지 않는 한도 적용 후 공제액만 입력하세요.
              출산·입양은 자녀 항목에만 입력하세요. 기타 세액공제액에는
              표준세액공제와 함께 받을 수 있는 나머지 공제만 넣으세요.
            </p>
            {checkDuplicate && (
              <Checkbox
                isSelected={values.confirmOther === signature}
                onChange={(yes) =>
                  setValues({
                    ...values,
                    confirmOther: yes ? signature : undefined,
                  })
                }
              >
                기타 세액공제액에 출산·입양 공제가 포함되지 않았음을
                확인했습니다.
              </Checkbox>
            )}
          </details>
        </div>
        <section className="panel pad sticky">
          <h2>
            <Wallet />
            정산 결과
          </h2>
          <div className="sum">
            <div>
              <span>{ready ? title : "계산 대기"}</span>
              <strong>{ready ? won(Math.abs(r.delta)) : "—"}</strong>
            </div>
            <p>
              {waiting ||
                (r.standard ? "표준세액공제 13만 원 적용" : "개별 공제 적용")}
            </p>
          </div>
          {(blocker || reviewWarnings(values, answers).length > 0) && (
            <div role="status" className="checkPanel">
              <strong>공제 충돌 검사</strong>
              {blocker && <p>계산 보류 · {blocker}</p>}
              {reviewWarnings(values, answers).map((w) => (
                <p key={w}>확인 · {w}</p>
              ))}
            </div>
          )}
          {notices(null, ready && r.standard)}
          {linked.length > 0 && (
            <div className="audit">
              {linked.map((k) => (
                <button key={k} onClick={() => go(8, k)}>
                  {tools[k]}
                  <b>
                    {!ready
                      ? "연동 중"
                      : k === "family"
                        ? (amounts.people || 0) + "명"
                        : won(
                            {
                              extra: amounts.additional || 0,
                              sme: r.relief,
                              mortgage: r.interest,
                              giving: r.donation,
                            }[k],
                          )}{" "}
                    <ChevronRight size={14} />
                  </b>
                </button>
              ))}
            </div>
          )}
          {ready ? (
            <>
              <dl>
                {[
                  ["근로소득공제", r.earned],
                  ["근로소득금액", r.income],
                  ["소득공제 합계", r.deductions],
                  ["과세표준", r.base],
                  ["산출세액 (" + r.rate + "% 구간)", r.tax],
                  ...(desk.linked.sme ? [["중소기업 감면", r.relief]] : []),
                  ["근로소득 세액공제", r.wage],
                  ["적용 세액공제 합계", r.appliedCredits],
                  ["결정 소득세", r.due],
                  ["결정 지방소득세", r.local],
                  ["기납부 합계", (values.paid || 0) + (values.localPaid || 0)],
                ].map(([n, a]) => (
                  <div key={n}>
                    <dt>{n}</dt>
                    <dd>{won(a)}</dd>
                  </div>
                ))}
              </dl>
              <Ledger {...{ r, amounts, sums }} linked={desk.linked} />
              {copyBtn(
                "2026년 귀속 " +
                  title +
                  "은 " +
                  won(Math.abs(r.delta)) +
                  "입니다. " +
                  (excluded.length ? excluded.join(", ") + " 제외. " : "") +
                  "확인하지 않은 공제 요건은 충족한다고 가정했습니다. 지방소득세 포함 추정치로 회사 정산과 다를 수 있습니다.",
                "결과 복사",
              )}
            </>
          ) : null}
          <p className="note">
            근로소득만 있는 일반 거주자 기준입니다. 표준·개별 공제 중 유리한
            쪽을 적용하며 지방소득세는 소득세의 10%로 추정합니다. 감면, 이월,
            농특세, 종합한도 및 원 단위 처리에 따라 회사 결과와 다를 수
            있습니다.
          </p>
        </section>
      </div>
    );
  }
  function review() {
    const checking = page === 4;
    const [name, doc, checks] = topics[topic],
      steps = checks?.split("|") || [];
    const status = steps.map((_, i) => answers[topic + i]);
    const state = eligibility(topic, answers, values);
    const done =
      state === "급여 상한 초과"
        ? "입력한 총급여가 이 항목의 상한을 넘습니다"
        : failed(state)
          ? "미충족 요건이 있습니다"
          : state === "확인 완료"
            ? "기본 요건을 충족합니다"
            : "추가 확인이 필요합니다";
    const key = calculatorFor(topic);
    const related = faq.filter((i) => i.topic === topic);
    return (
      <div className="two">
        <section className="panel pad">
          <div className="choices">
            {Object.entries(topics)
              .filter(([, v]) => !checking || v[2])
              .map(([k, v]) => (
                <button
                  key={k}
                  aria-pressed={topic === k}
                  onClick={() => setTopic(k)}
                >
                  {v[0]}
                </button>
              ))}
          </div>
          <h2>{name}</h2>
          {relatedTool[topic] && openDesk(relatedTool[topic])}
          {checking ? (
            <>
              {steps.map((s, i) => (
                <div key={s} className="step">
                  <p>
                    {i + 1}. {s}
                  </p>
                  <div className="filters">
                    {["예", "아니요", "모름"].map((a) => (
                      <button
                        key={a}
                        aria-pressed={status[i] === a}
                        onClick={() =>
                          setAnswers({ ...answers, [topic + i]: a })
                        }
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="sum" role="status">
                <h3>{done}</h3>
                <p>
                  {failed(state)
                    ? "이 항목의 입력액은 계산에서 제외합니다. 같은 항목에 여러 가족의 금액을 합산했다면 적격자만 다시 입력하고 요건을 다시 확인하세요."
                    : "미확인 요건은 충족한다고 가정합니다. 예외 사항과 증빙은 별도로 검토하세요."}
                </p>
              </div>
            </>
          ) : (
            <>
              {docList(topic)}
              <p className="note">
                간소화 자료에 포함된 항목과 사내 제출 안내를 먼저 확인하세요.
                체크한 항목은 새 상담을 시작하면 초기화됩니다.
              </p>
            </>
          )}
          <div className="actions">
            {checking && (
              <Button
                variant="secondary"
                onClick={() =>
                  setAnswers(
                    Object.fromEntries(
                      Object.entries(answers).filter(
                        ([k]) => !k.startsWith(topic),
                      ),
                    ),
                  )
                }
              >
                다시 확인
              </Button>
            )}
            {checking ? (
              <Button variant="secondary" onClick={() => go(5, topic)}>
                제출 서류 확인
              </Button>
            ) : (
              copyBtn(
                name + " 제출 서류\n- " + doc.split("|").join("\n- "),
                "서류 목록 복사",
              )
            )}
            {calculators[key] && (
              <Button variant="secondary" onClick={() => go(2, key)}>
                계산하기
              </Button>
            )}
          </div>
        </section>
        <section className="panel pad sticky">
          <h2>
            <HelpCircle />
            관련 질문
          </h2>
          <div className="relatedList">
            {related.map((i) => (
              <button
                className="related"
                key={i.id}
                onClick={() => setModal(i)}
              >
                {i.q}
                <ChevronRight />
              </button>
            ))}
          </div>
          <div className="refs">
            <Link id="main" />
          </div>
        </section>
      </div>
    );
  }
  function references() {
    return (
      <section className="panel pad refsPage">
        <h2>2026년 귀속 기준 자료</h2>
        <p className="note">
          2026년 12월 30일 기준입니다. 국세청 종합 안내에서 개정세법 요약과
          신고안내 책자를 확인할 수 있습니다. 외부 자료를 열 때는 인터넷 연결이
          필요합니다.
        </p>
        {Object.keys(sources).map((k) => (
          <Link key={k} id={k} />
        ))}
        <p className="note">
          국세상담센터 126 · 복잡한 사례는 회사 담당자 또는 국세청에 확인하세요.
        </p>
        <details>
          <summary>
            Pretendard 글꼴 라이선스
            <ChevronDown size={16} />
          </summary>
          <pre>{fontLicense}</pre>
        </details>
      </section>
    );
  }
  return (
    <div
      className={"shell " + (menu ? "open " : "") + (small ? "collapsed" : "")}
    >
      {menu && (
        <button
          aria-label="메뉴 닫기"
          className="veil"
          onClick={() => setMenu(false)}
        />
      )}
      <aside>
        <button
          className="logo"
          aria-label="정산메이트 홈"
          onClick={() => go(0)}
        >
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="11" fill="#6951ee" />
            <path
              d="M9 10Q9 8 11 8H22L27 13V26Q27 28 25 28H11Q9 28 9 26Z"
              fill="white"
            />
            <path d="M21 8V14H27" fill="#c3b8ff" />
            <path
              d="M13 19L16.6 22.5L23 16"
              stroke="#6951ee"
              strokeWidth="2.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <b>정산메이트</b>
        </button>
        <nav>
          {[0, 1, 2, 8, 3, 4, 5, 6, 7].map((i) => {
            const [name, Icon] = pages[i];
            return (
              <div key={name}>
                {i === 0 && <small>업무 메뉴</small>}
                {i === 6 && (
                  <>
                    <hr />
                    <small>보관함</small>
                  </>
                )}
                <button
                  aria-current={page === i ? "page" : undefined}
                  title={name}
                  onClick={() =>
                    go(i, i === 4 && !topics[topic][2] ? "family" : null)
                  }
                >
                  <Icon />
                  <span>{name}</span>
                  {i === 6 && saved.length > 0 && <em>{saved.length}</em>}
                </button>
              </div>
            );
          })}
        </nav>
        <div className="bottom">
          <small>바로가기</small>
          <Link id="main">국세청 연말정산</Link>
          <Link id="home" />
          <Link id="tax">한국납세자연맹</Link>
        </div>
        <div className="privacy">
          <ShieldCheck />
          <div>
            브라우저에서 계산<p>상담 내용은 저장되지 않아요</p>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="icon desk"
            onClick={() => setSmall(!small)}
            aria-label="사이드바 접기 또는 펼치기"
          >
            <PanelLeft />
          </button>
          <button
            className="icon mobile"
            onClick={() => setMenu(!menu)}
            aria-label="메뉴 열기"
          >
            <Menu />
          </button>
          <i />
          {pages[page][0]}
          <div className="spacer" />
          <span className="year">
            <CalendarDays size={16} />
            2026년 귀속
          </span>
          <Button
            className="purple"
            leadingIcon={Plus}
            onClick={() =>
              Object.keys(values).length ||
              Object.keys(docs).length ||
              Object.keys(answers).length
                ? setModal("reset")
                : reset()
            }
          >
            새 상담
          </Button>
        </header>
        <div className="content">
          {home ? (
            <>
              <section className="hero">
                <Artwork />
                <div className="heroText">
                  <h1>어떤 문의를 받으셨나요?</h1>
                  {searchField()}
                  <div className="keywords">
                    <span>빠른 검색</span>
                    {["부양가족", "월세", "의료비", "중도입사자"].map((k) => (
                      <button
                        key={k}
                        onClick={() => {
                          setCursor(-1);
                          setQuery(k);
                          setCat("전체");
                        }}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
              <div className="two home">
                {questions()}
                {quickPanel()}
              </div>
              <section className="panel changes">
                <h2>
                  <Megaphone />
                  2026년 주요 변경사항
                </h2>
                <div>
                  {[
                    ["자녀별 카드 공제 한도 확대", 22],
                    ["주말부부 월세 공제 확대", 11],
                    ["교육비 소득 요건 폐지", 20],
                  ].map(([title, id]) => (
                    <button key={id} onClick={() => setModal(faq[id])}>
                      {title}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <>
              <h1>{pages[page][0]}</h1>
              {[1, 6].includes(page) && (
                <>
                  {searchField()}
                  {questions()}
                </>
              )}
              {page === 2 && calculator()}
              {page === 3 && total()}
              {[4, 5].includes(page) && review()}
              {page === 7 && references()}
              {page === 8 && (
                <Desk
                  {...{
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
                  }}
                  update={(next) => setValues({ ...values, desk: next })}
                />
              )}
            </>
          )}
          <footer>
            <Info size={14} />
            2026년 귀속 · 상담 참고용으로, 최종 공제 여부는 증빙과 국세청 안내를
            확인하세요.
          </footer>
        </div>
      </main>
      {modal && (
        <Dialog close={() => setModal(null)}>
          {modal === "reset" ? (
            <>
              <h2>새 상담을 시작할까요?</h2>
              <p>
                현재 상담의 입력 금액과 체크 내용을 모두 지웁니다. 북마크는
                유지됩니다.
              </p>
              <div className="actions">
                <Button variant="secondary" onClick={() => setModal(null)}>
                  취소
                </Button>
                <Button className="purple" onClick={reset}>
                  초기화하고 시작
                </Button>
              </div>
            </>
          ) : (
            faqDetail(modal)
          )}
          {toast && (
            <div role="status" className="toast">
              <Check />
              {toast}
            </div>
          )}
        </Dialog>
      )}
      {!modal && toast && (
        <div role="status" className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
