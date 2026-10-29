export const getMonthWeeks = (month, year) => {
  let y = parseInt(year, 10);
  let m = parseInt(month, 10) - 1;

  if (!Number.isFinite(y) || !Number.isFinite(m)) {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth();
  }

  const lastDay = new Date(y, m + 1, 0).getDate();

  const weeks = [];
  let start = 1;
  let weekNum = 1;

  while (start <= lastDay) {
    const end = Math.min(start + 6, lastDay);
    weeks.push({ label: `Week ${weekNum}`, start, end });
    start = end + 1;
    weekNum += 1;
  }

  return weeks;
};

export const getMonthWeekLabels = (month, year) =>
  getMonthWeeks(month, year).map((w) => w.label);

export const getWeekDateRange = (week, month, year) => {
  let y = parseInt(year, 10);
  let m = parseInt(month, 10) - 1;

  if (!Number.isFinite(y) || !Number.isFinite(m)) {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth();
  }

  const weeks = getMonthWeeks(month, year);
  const match = weeks.find((w) => w.label === week) ?? weeks[0];

  const pad = (n) => String(n).padStart(2, "0");
  const monthStr = pad(m + 1);

  return {
    min: `${y}-${monthStr}-${pad(match.start)}`,
    max: `${y}-${monthStr}-${pad(match.end)}`,
  };
};

export const getLatestEntry = (entries) => {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  return entries.reduce((a, b) => (b.batch_no > a.batch_no ? b : a));
};

const isFullyApproved = (entry) => {
  const raw = entry.status?.toLowerCase() ?? "";
  if (raw === "done") return true;

  const steps = Array.isArray(entry.steps) ? entry.steps : [];
  if (steps.length > 0) {
    return steps.every((s) => s.status?.toLowerCase() === "done");
  }

  return Boolean(entry.is_approved) && Boolean(entry.is_assessed);
};

export const getWeekStatus = (entries) => {
  const latest = getLatestEntry(entries);
  if (!latest) return "Pending";
  const raw = latest.status?.toLowerCase() ?? "";

  if (raw === "on going") return "On Going";

  if (latest.is_completed === 1 || latest.is_completed === true) {
    if (!isFullyApproved(latest)) return "For Acknowledgement";
    if (latest.score == null) return "Merged";
    return "Done";
  }

  if (latest.is_completed === 0 || latest.is_completed === false)
    return "Saved as Draft";

  return "Pending";
};

export const isWeekDone = (entries) => {
  const status = getWeekStatus(entries)?.toLowerCase();
  return status === "done" || status === "merged";
};
