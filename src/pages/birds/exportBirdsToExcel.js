import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import dayjs from "dayjs";

const HEADER_ROW = 3;
const YELLOW = "FFFFFF00";

const COLUMNS = [
  { header: "Date monitor", key: "date_monitor", width: 20.2, center: true },
  { header: "Month", key: "month", width: 11, center: true, wrapHeader: true },
  { header: "Year", key: "year", width: 10.2, center: true, wrapHeader: true },
  { header: "MoYr", key: "moyr", width: 9.6, center: true, wrapHeader: true },
  { header: "Unit", key: "unit", width: 10.8, center: true, wrapHeader: true },
  {
    header: "Time Started",
    key: "time_started",
    width: 12.4,
    center: true,
    wrapHeader: true,
    yellowWhenEmpty: true,
  },
  {
    header: "Time Finished",
    key: "time_finished",
    width: 11,
    center: true,
    wrapHeader: true,
    yellowWhenEmpty: true,
  },
  {
    header: "Inspected by",
    key: "inspected_by",
    width: 17.8,
    center: true,
    wrapHeader: true,
    yellowWhenEmpty: true,
  },
  { header: "Lot", key: "lot", width: 29.6, wrap: true },
  { header: "Infestation Level", key: "infestation_level", width: 16.8 },
  {
    header: "Treatment/Action Done",
    key: "treatment",
    width: 12.8,
    wrapHeader: true,
  },
  {
    header: "Presence of Feed/RM wastage",
    key: "wastage",
    width: 33.2,
    wrapHeader: true,
  },
  {
    header: "Identify entry points/Saan sila pumapasok o dumadaan",
    key: "entry_points",
    width: 83,
    wrapHeader: true,
  },
];

const LAST_COL = COLUMNS.length;

const toExcelDate = (d) => new Date(Date.UTC(d.year(), d.month(), d.date()));

const toExcelTime = (value) => {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") return value;
  const text = String(value).trim();
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (match) {
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const meridiem = match[3]?.toLowerCase();
    if (meridiem === "pm" && hours < 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
    return (hours * 60 + minutes) / 1440;
  }
  const d = dayjs(text);
  if (!d.isValid()) return "";
  return (d.hour() * 60 + d.minute()) / 1440;
};

const normalizeKey = (key) =>
  String(key)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const pick = (item, aliases) => {
  const lookup = {};
  Object.keys(item ?? {}).forEach((k) => {
    lookup[normalizeKey(k)] = item[k];
  });
  for (const alias of aliases) {
    const value = lookup[alias];
    if (value !== undefined && value !== null) return value;
  }
  return "";
};

const buildFlatRow = (item) => {
  const rawDate = pick(item, ["datemonitor", "date", "startat", "createdat"]);
  const d = rawDate ? dayjs(rawDate) : null;
  const valid = Boolean(d?.isValid());
  const wastage = pick(item, [
    "presenceoffeedrmwastage",
    "feedrmwastage",
    "wastage",
  ]);

  return {
    date_monitor: valid ? toExcelDate(d) : "",
    month: valid ? d.format("MMM") : "",
    year: valid ? d.year() : "",
    moyr: valid ? `${d.format("MMM")}${d.format("YY")}` : "",
    unit: pick(item, ["unit", "unitname"]),
    time_started: toExcelTime(
      pick(item, ["timestarted", "starttime", "startat"]),
    ),
    time_finished: toExcelTime(
      pick(item, ["timefinished", "endtime", "endat"]),
    ),
    inspected_by: pick(item, ["inspectedby", "user", "username", "inspector"]),
    lot: pick(item, ["lot", "inspectionarea", "area"]),
    infestation_level: pick(item, ["infestationlevel", "infestation"]),
    treatment: pick(item, [
      "treatmentactiondone",
      "treatmentdose",
      "treatment",
      "action",
    ]),
    wastage: Array.isArray(wastage) ? wastage.join(", ") : wastage,
    entry_points: pick(item, [
      "identifyentrypointssaansilapumapasokodumadaan",
      "entrypoints",
    ]),
  };
};

const parseNested = (apiData) => {
  const rows = [];

  Object.values(apiData ?? {}).forEach((checklistData) => {
    const periods = checklistData?.periods ?? {};

    Object.values(periods).forEach((batches) => {
      if (!Array.isArray(batches) || batches.length === 0) return;

      const latest = batches.reduce((a, b) =>
        b.batch_no > a.batch_no ? b : a,
      );

      const responses = latest?.responses ?? [];
      const startAt = latest?.start_at ?? null;
      const endAt = latest?.end_at ?? null;
      const dateMonitor = startAt ? dayjs(startAt) : null;
      const valid = Boolean(dateMonitor?.isValid());

      const base = {
        date_monitor: valid ? toExcelDate(dateMonitor) : "",
        month: valid ? dateMonitor.format("MMM") : "",
        year: valid ? dateMonitor.year() : "",
        moyr: valid
          ? `${dateMonitor.format("MMM")}${dateMonitor.format("YY")}`
          : "",
        unit: latest?.unit ?? "",
        time_started: toExcelTime(startAt),
        time_finished: toExcelTime(endAt),
        inspected_by: latest?.user ?? "",
      };

      if (responses.length === 0) {
        rows.push({
          ...base,
          lot: "",
          infestation_level: "",
          treatment: latest?.treatment_dose ?? "",
          wastage: "",
          entry_points: "",
        });
        return;
      }

      responses.forEach((res) => {
        const r = res?.response ?? {};
        rows.push({
          ...base,
          lot: r.inspection_area ?? "",
          infestation_level: r.infestation_level ?? "",
          treatment: r.treatment_dose ?? "",
          wastage: Array.isArray(r.wastage)
            ? r.wastage.join(", ")
            : (r.wastage ?? ""),
          entry_points: r.entry_points ?? "",
        });
      });
    });
  });

  return rows;
};

const parseRows = (apiData) => {
  const source = apiData?.data ?? apiData;
  if (Array.isArray(source)) return source.map(buildFlatRow);
  if (source && typeof source === "object") return parseNested(source);
  return [];
};

const side = (style) => ({ style, color: { argb: "FF000000" } });

export const exportBirdsToExcel = async (
  apiData,
  startDate,
  endDate,
  fallbackData,
) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Birds Monitoring System";
  wb.created = new Date();

  const ws = wb.addWorksheet("BM DB");
  const parsed = parseRows(apiData);
  const rows = parsed.length ? parsed : parseRows(fallbackData);

  COLUMNS.forEach((col, i) => {
    ws.getColumn(i + 1).width = col.width;
  });

  ws.mergeCells(1, 1, 2, LAST_COL);
  for (let r = 1; r <= 2; r += 1) {
    for (let c = 1; c <= LAST_COL; c += 1) {
      const cell = ws.getCell(r, c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: YELLOW },
      };
      cell.border = {
        top: r === 1 ? side("medium") : undefined,
        bottom: r === 2 ? side("medium") : undefined,
        left: c === 1 ? side("medium") : undefined,
        right: c === LAST_COL ? side("medium") : undefined,
      };
    }
  }
  const titleCell = ws.getCell("A1");
  titleCell.value = "Birds Monitoring Form";
  titleCell.font = { name: "Calibri", size: 20, bold: true };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 15;

  const headerRow = ws.getRow(HEADER_ROW);
  headerRow.height = 31.5;
  COLUMNS.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = {
      name: "Calibri",
      size: col.key === "infestation_level" ? 9 : 12,
      bold: true,
    };
    cell.alignment = {
      horizontal: i === 0 ? "center" : undefined,
      vertical: "middle",
      wrapText: Boolean(col.wrapHeader),
    };
    cell.border = {
      top: side("medium"),
      left: i === 0 ? side("medium") : side("thin"),
      right: i === LAST_COL - 1 ? side("medium") : side("thin"),
    };
  });

  rows.forEach((rowData, idx) => {
    const row = ws.getRow(HEADER_ROW + 1 + idx);

    COLUMNS.forEach((col, i) => {
      const cell = row.getCell(i + 1);
      const value = rowData[col.key];
      cell.value = value === undefined ? "" : value;

      cell.font = { name: "Calibri", size: 11 };
      cell.alignment = {
        horizontal: col.center ? "center" : undefined,
        vertical: "middle",
        wrapText: Boolean(col.wrap),
      };
      cell.border = {
        top: side("thin"),
        left: side("thin"),
        bottom: side("thin"),
        right: side("thin"),
      };

      if (col.key === "date_monitor" && value instanceof Date) {
        cell.numFmt = "mm-dd-yy";
      }
      if (
        (col.key === "time_started" || col.key === "time_finished") &&
        typeof value === "number"
      ) {
        cell.numFmt = "h:mm AM/PM";
      }
      if (col.yellowWhenEmpty && (value === "" || value === undefined)) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: YELLOW },
        };
      }
    });
  });

  ws.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: {
      row: Math.max(HEADER_ROW + rows.length, HEADER_ROW + 1),
      column: LAST_COL,
    },
  };
  ws.views = [{ state: "frozen", ySplit: HEADER_ROW, zoomScale: 90 }];

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const from = dayjs(startDate).format("MMDDYYYY");
  const to = dayjs(endDate).format("MMDDYYYY");
  saveAs(blob, `birds_monitoring_${from}_${to}.xlsx`);
};
