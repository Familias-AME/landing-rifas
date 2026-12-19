import { dailySeries, salesRange } from "../../src/utils/dailySales.js";

const updatedAt = new Date("2027-01-02T02:59:59Z");
const days = [
  { date: "2026-12-30", ticketsSold: 3, amountTotal: 12000, paidOrders: 1 },
  { date: "2027-01-01", ticketsSold: 1, amountTotal: 5000, paidOrders: 1 },
];

test("los últimos días incluyen el día argentino de la consulta", () => {
  for (const period of ["7", "30"]) {
    const range = salesRange({}, days, updatedAt, period);
    expect(range.to).toBe("2027-01-01");
    expect(dailySeries(days, range)).toHaveLength(Number(period));
  }
});

test("campaña completa incluye pagos fuera de fechas editadas y omite días futuros", () => {
  const campaign = { from_date: "2026-12-31T03:00:00Z", to_date: "2027-01-10T03:00:00Z" };
  const range = salesRange(campaign, days, updatedAt, "all");
  expect(dailySeries(days, range)).toEqual([
    days[0],
    { date: "2026-12-31", ticketsSold: 0, amountTotal: 0, paidOrders: 0 },
    days[1],
  ]);
  expect(salesRange({ ...campaign, to_date: "2027-01-01T01:00:00Z" }, days, updatedAt, "all"))
    .toEqual(range);
});

test("una campaña cerrada sin ventas muestra el intervalo configurado en hora local", () => {
  const campaign = { from_date: "2026-12-02T02:00:00Z", to_date: "2026-12-03T02:00:00Z" };
  const range = salesRange(campaign, [], updatedAt, "all");
  expect(range).toEqual({ from: "2026-12-01", to: "2026-12-02" });
  expect(dailySeries([], range).map(day => day.paidOrders)).toEqual([0, 0]);
});

test("un día es un intervalo válido y las fechas invertidas no generan puntos", () => {
  expect(dailySeries(days, { from: "2026-12-30", to: "2026-12-30" })).toEqual([days[0]]);
  expect(dailySeries(days, { from: "2027-01-01", to: "2026-12-30" })).toEqual([]);
});
