// 2026년 귀속, 원 단위. 근로소득만 있는 거주자의 일반적인 적용 사례.
const { min, max, floor } = Math;
const pct = (a, p) => floor((a * p) / 100);
export function pensionDeduction(p) {
  if (p <= 3500000) return p;
  if (p <= 7e6) return 3500000 + pct(p - 3500000, 40);
  if (p <= 14e6) return 4900000 + pct(p - 7e6, 20);
  return min(9e6, 6300000 + pct(p - 14e6, 10));
}
export function housingInterest(m, used = 0) {
  const term = m.years || 0;
  const options = Number(!!m.fixed) + Number(!!m.direct);
  const limit =
    term >= 15 ? [8e6, 18e6, 20e6][options] : term >= 10 && options ? 6e6 : 0;
  const remaining = max(0, limit - used);
  return { limit, remaining, amount: min(m.interest || 0, remaining) };
}
export function reduction(tax, wage, salary, sme) {
  if (!sme || !salary || !tax) return { relief: 0, wage };
  const rate = sme.kind === "young" ? 90 : 70;
  const eligible = sme.full ? salary : min(salary, sme.target || 0);
  const relief = min(
    2e6,
    Number(
      (BigInt(tax) * BigInt(eligible) * BigInt(rate)) / (BigInt(salary) * 100n),
    ),
  );
  return { relief, wage: floor((wage * (tax - relief)) / tax) };
}
export function giving(d, income) {
  const political = min(income, d.political || 0);
  const home = min(20e6, income - political, d.home || 0);
  const special = min(income - political - home, d.special || 0);
  const base = income - political - home - special;
  const other = d.other || 0,
    religion = d.religion || 0;
  const generalCap = religion
    ? pct(base, 10) + min(pct(base, 20), other)
    : pct(base, 30);
  const general = min(other + religion, generalCap);
  const eligible = general + special;
  const regular = pct(min(eligible, 1e7), 15) + pct(max(0, eligible - 1e7), 30);
  const first = (n) => floor((min(n, 1e5) * 100) / 110);
  const politicalCredit =
    first(political) +
    pct(max(0, min(political, 3e7) - 1e5), 15) +
    pct(max(0, political - 3e7), 25);
  const homeCredit =
    first(home) +
    pct(max(0, min(home, 2e5) - 1e5), 40) +
    pct(max(0, home - 2e5), d.disaster ? 30 : 15);
  return {
    politicalCredit,
    homeCredit,
    special,
    generalCap,
    general,
    regular,
    total: regular + homeCredit + politicalCredit,
  };
}
