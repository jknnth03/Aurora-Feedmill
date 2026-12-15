import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import dayjs from "dayjs";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const HEADER_ROW = 3;
const FONT = { name: "Yu Gothic", size: 12 };
const DERIVED_FILL = "FFC55A11";
const INPUT_FILL = "FFFFC000";

const COLUMNS = [
  { header: "Audit Date", width: 16.4 },
  {
    header: "Audit Count/ per unit/mo",
    width: 13.3,
    fill: DERIVED_FILL,
    wrapHeader: true,
  },
  { header: "Month", width: 10, fill: DERIVED_FILL },
  { header: "Month-Year", width: 13, fill: DERIVED_FILL },
  {
    header: "Month per week",
    width: 12.7,
    fill: DERIVED_FILL,
    wrapHeader: true,
  },
  {
    header: "Yrly Ref Count2",
    width: 10.4,
    fill: DERIVED_FILL,
    wrapHeader: true,
    center: true,
  },
  { header: "Year", width: 7.9, fill: DERIVED_FILL },
  { header: "Qua", width: 7.6, fill: DERIVED_FILL, center: true },
  { header: "Department", width: 33, fill: INPUT_FILL },
  { header: "Unit", width: 27.7, fill: INPUT_FILL },
  { header: "Categ", width: 25.6, fill: INPUT_FILL },
  { header: "P#", width: 13.2, fill: INPUT_FILL, center: true },
  { header: "Parameter", width: 157.3, fill: INPUT_FILL, wrap: true },
  { header: "Score", width: 10.2, center: true, wrap: true },
  { header: "Rating", width: 10, fill: DERIVED_FILL, center: true, wrap: true },
  { header: "Remarks", width: 23.3 },
  { header: "Supervisor", width: 23.6, fill: INPUT_FILL },
];

const ALIASES = {
  date: ["auditdate", "date", "startat", "createdat", "auditedat"],
  department: ["department", "departmentname", "dept"],
  unit: ["unit", "unitname"],
  categ: ["categ", "category", "categoryname", "section", "group"],
  pno: [
    "p",
    "pno",
    "parameterno",
    "parameternumber",
    "number",
    "no",
    "order",
    "sequence",
    "qno",
    "questionno",
  ],
  parameter: [
    "parameter",
    "question",
    "questiontext",
    "title",
    "text",
    "description",
    "label",
    "name",
  ],
  score: ["score", "answer", "value", "rating"],
  remarks: ["remarks", "remark", "comment", "comments", "notes", "note"],
  supervisor: ["supervisor", "supervisorname"],
};

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const normalize = (key) =>
  String(key ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const pick = (item, aliases) => {
  const sources = [
    item,
    item?.response,
    item?.question,
    item?.parameter,
    item?.checklist,
  ].filter(isObject);

  for (const source of sources) {
    const lookup = {};
    Object.keys(source).forEach((key) => {
      lookup[normalize(key)] = source[key];
    });
    for (const alias of aliases) {
      const value = lookup[alias];
      if (value !== undefined && value !== null && typeof value !== "object") {
        return value;
      }
    }
  }
  return "";
};

const toScore = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  return Number.isFinite(number) ? number : "";
};

const toDateParts = (value) => {
  const parsed = value ? dayjs(value) : null;
  if (!parsed?.isValid()) return null;
  return new Date(Date.UTC(parsed.year(), parsed.month(), parsed.date()));
};

const getWeekNumber = (date) => {
  const jan1 = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - jan1) / 86400000);
  const jan1Day = new Date(jan1).getUTCDay();
  return Math.floor((dayOfYear + jan1Day) / 7) + 1;
};

const getRating = (score) => {
  if (score === 1) return 50;
  if (score === 2) return 75;
  if (score === 3) return 100;
  return "";
};

const buildRecord = (fields) => ({
  date: toDateParts(fields.date),
  department: fields.department ?? "",
  unit: fields.unit ?? "",
  categ: fields.categ ?? "",
  pno: fields.pno ?? "",
  parameter: fields.parameter ?? "",
  score: toScore(fields.score),
  remarks: fields.remarks ?? "",
  supervisor: fields.supervisor ?? "",
});

const parseNested = (apiData) => {
  const records = [];

  Object.entries(apiData ?? {}).forEach(([unitKey, unitData]) => {
    if (!isObject(unitData)) return;
    const unitName = unitKey.replace(/^Unit:\s*/i, "").trim();
    const checklist = unitData?.checklists?.[0];

    Object.values(unitData?.weeks ?? {}).forEach((batches) => {
      if (!Array.isArray(batches) || batches.length === 0) return;

      const latest = batches.reduce((a, b) =>
        b.batch_no > a.batch_no ? b : a,
      );

      const department =
        pick(latest, ALIASES.department) ||
        pick(unitData, ALIASES.department) ||
        pick(checklist, ALIASES.department);
      const supervisor =
        pick(latest, ALIASES.supervisor) ||
        pick(unitData, ALIASES.supervisor) ||
        pick(checklist, ALIASES.supervisor);

      (latest?.responses ?? []).forEach((item) => {
        records.push(
          buildRecord({
            date: latest?.start_at,
            department: pick(item, ALIASES.department) || department,
            unit: unitName,
            categ: pick(item, ALIASES.categ),
            pno: pick(item, ALIASES.pno),
            parameter: pick(item, ALIASES.parameter),
            score: pick(item, ALIASES.score),
            remarks: pick(item, ALIASES.remarks),
            supervisor: pick(item, ALIASES.supervisor) || supervisor,
          }),
        );
      });
    });
  });

  return records;
};

const parseFlat = (list) =>
  list.map((item) =>
    buildRecord({
      date: pick(item, ALIASES.date),
      department: pick(item, ALIASES.department),
      unit: pick(item, ALIASES.unit),
      categ: pick(item, ALIASES.categ),
      pno: pick(item, ALIASES.pno),
      parameter: pick(item, ALIASES.parameter),
      score: pick(item, ALIASES.score),
      remarks: pick(item, ALIASES.remarks),
      supervisor: pick(item, ALIASES.supervisor),
    }),
  );

const parseRecords = (apiData) => {
  const source = apiData?.data ?? apiData;
  if (Array.isArray(source)) return parseFlat(source);
  if (isObject(source)) return parseNested(source);
  return [];
};

const side = { style: "thin" };

export const exportCobsToExcel = async (
  apiData,
  startDate,
  endDate,
  fallbackData,
) => {
  const parsed = parseRecords(apiData);
  const records = parsed.length ? parsed : parseRecords(fallbackData);

  if (records.length === 0) return 0;

  const wb = new ExcelJS.Workbook();
  wb.creator = "COBS Monitoring System";
  wb.created = new Date();

  const ws = wb.addWorksheet(`DB ${dayjs(endDate).format("YYYY")}`);

  COLUMNS.forEach((col, i) => {
    ws.getColumn(i + 1).width = col.width;
  });

  const white = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFFFFF" },
  };
  ws.getCell("A1").value = "COBS DATABASE - ILQA";
  ["A1", "B1", "A2", "B2"].forEach((ref) => {
    ws.getCell(ref).fill = white;
    ws.getCell(ref).font = { ...FONT, bold: ref === "A1" };
  });
  ws.getRow(2).height = 1.5;

  ws.addTable({
    name: "COBS",
    ref: `A${HEADER_ROW}`,
    headerRow: true,
    totalsRow: false,
    style: { theme: "TableStyleMedium6", showRowStripes: true },
    columns: COLUMNS.map((col) => ({ name: col.header, filterButton: true })),
    rows: records.map(() => COLUMNS.map(() => "")),
  });

  const headerRow = ws.getRow(HEADER_ROW);
  headerRow.height = 59.4;
  COLUMNS.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.font = { ...FONT, bold: true, color: { argb: "FF000000" } };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: Boolean(col.wrapHeader),
    };
    cell.border = {
      top: side,
      left: side,
      right: side,
    };
    if (col.fill) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: col.fill },
      };
    }
  });

  records.forEach((record, idx) => {
    const r = HEADER_ROW + 1 + idx;
    const row = ws.getRow(r);
    row.height = 19.8;
    const date = record.date;
    const hasDate = date instanceof Date;

    const values = [
      hasDate ? date : "",
      hasDate ? { formula: `WEEKNUM(A${r})`, result: getWeekNumber(date) } : "",
      hasDate
        ? {
            formula: `TEXT(A${r},"MMM")`,
            result: MONTHS[date.getUTCMonth()],
          }
        : "",
      hasDate
        ? {
            formula: `CONCATENATE(YEAR(A${r}),"-",(MONTH(A${r})))`,
            result: `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`,
          }
        : "",
      hasDate
        ? {
            formula: `CONCATENATE(C${r},"wk",B${r})`,
            result: `${MONTHS[date.getUTCMonth()]}wk${getWeekNumber(date)}`,
          }
        : "",
      hasDate ? { formula: `B${r}`, result: getWeekNumber(date) } : "",
      hasDate ? { formula: `YEAR(A${r})`, result: date.getUTCFullYear() } : "",
      hasDate
        ? {
            formula: `ROUNDUP(MONTH(A${r})/3,0)`,
            result: Math.ceil((date.getUTCMonth() + 1) / 3),
          }
        : "",
      record.department,
      record.unit,
      record.categ,
      record.pno,
      record.parameter,
      record.score,
      {
        formula: `IF(N${r}=1,50,IF(N${r}=2,75,IF(N${r}=3,100,"")))`,
        result: getRating(record.score),
      },
      record.remarks,
      record.supervisor,
    ];

    COLUMNS.forEach((col, i) => {
      const cell = row.getCell(i + 1);
      cell.value = values[i];
      cell.font = FONT;
      cell.alignment = {
        horizontal: col.center ? "center" : undefined,
        vertical: "middle",
        wrapText: Boolean(col.wrap),
      };
      if (i === 0 && hasDate) cell.numFmt = "mm-dd-yy";
    });
  });

  ws.views = [{ state: "frozen", ySplit: HEADER_ROW, zoomScale: 70 }];

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const from = dayjs(startDate).format("MMDDYYYY");
  const to = dayjs(endDate).format("MMDDYYYY");
  saveAs(blob, `cobs_monitoring_${from}_${to}.xlsx`);

  return records.length;
};
