export const salesTimeZone = "America/Argentina/Buenos_Aires";
const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: salesTimeZone });

// Once converted to a Buenos Aires calendar date, do day arithmetic in UTC.
function addDays(day, count) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function salesRange(campaign, days, updatedAt, period) {
  const today = localDay.format(updatedAt);
  if (period === "7" || period === "30") {
    return { from: addDays(today, 1 - Number(period)), to: today };
  }

  // Include late payments even when the campaign dates have been edited.
  const start = campaign.from_date && localDay.format(new Date(campaign.from_date));
  const end = campaign.to_date && localDay.format(new Date(campaign.to_date));
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  const cutoff = end && end < today ? end : today;
  const to = last && last > cutoff ? last : cutoff;
  const from = start && start < (first || to) ? start : first || to;
  return { from, to };
}

export function dailySeries(days, { from, to }) {
  if (!from || !to || from > to) return [];
  const byDate = new Map(days.map(day => [day.date, day]));
  const series = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    series.push(byDate.get(date) ?? { date, ticketsSold: 0, amountTotal: 0, paidOrders: 0 });
  }
  return series;
}
