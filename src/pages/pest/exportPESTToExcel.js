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
const HEADER_ROW = 2;
const FIRST_DATA_ROW = 3;
const FONT = { name: "Yu Gothic", size: 11 };
const GRAY = "FFD9D9D9";
const DATE_FORMAT = "[$-409]d\\-mmm\\-yy;@";

const PESTS = [
  {
    header: "Mosquitoes",
    il: "Mosq IL",
    test: /mosq/,
    aliases: ["mosquitoes", "mosquito"],
    width: 12.6,
    ilWidth: 11.7,
  },
  {
    header: "Roaches",
    il: "Roaches IL",
    test: /roach/,
    aliases: ["roaches", "roach"],
    width: 9.4,
    ilWidth: 8.3,
  },
  {
    header: "Flies",
    il: "Flies IL",
    test: /^fl(y|ies)/,
    aliases: ["flies", "fly"],
    width: 5.6,
    ilWidth: 11,
  },
  {
    header: "SP Pests",
    il: "SP Pest IL",
    test: /^sp/,
    aliases: ["sppests", "sppest", "specialpests"],
    width: 8.6,
    ilWidth: 17.4,
  },
  {
    header: "Rodents Manure",
    il: "Rodents Manure IL",
    test: /rodent|manure/,
    aliases: ["rodentsmanure", "rodentmanure", "rodents"],
    width: 17.4,
    ilWidth: 17.4,
  },
];

const HEADERS = [
  "Date",
  "Month",
  "Year",
  "Inspected by:",
  "Inspection Areas",
  ...PESTS.map((p) => p.header),
  ...PESTS.map((p) => p.il),
  "Inspection services",
];

const WIDTHS = [
  12.6,
  8.6,
  8.7,
  14.4,
  32,
  ...PESTS.map((p) => p.width),
  ...PESTS.map((p) => p.ilWidth),
  27.3,
];

const normalize = (key) =>
  String(key ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const toScore = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  return Number.isFinite(number) ? number : "";
};

const toExcelDate = (value) => {
  const parsed = value ? dayjs(value) : null;
  if (!parsed?.isValid()) return "";
  return new Date(Date.UTC(parsed.year(), parsed.month(), parsed.date()));
};

const getLevel = (score) => {
  if (score === "") return "";
  if (score < 4) return "Low";
  if (score > 6) return "Critical";
  return "Moderate";
};

const lookupKey = (object, matcher) => {
  const key = Object.keys(object ?? {}).find((k) => matcher(normalize(k)));
  return key === undefined ? "" : object[key];
};

const buildRecord = ({ date, user, area, pests, observations, flat }) => {
  const scores = PESTS.map((pest) => {
    const found = (Array.isArray(pests) ? pests : []).find((p) =>
      pest.test.test(normalize(p?.name)),
    );
    if (found) return toScore(found.score);

    const fromObservations = lookupKey(observations, (k) => pest.test.test(k));
    if (fromObservations !== "") return toScore(fromObservations);

    if (flat) return toScore(lookupKey(flat, (k) => pest.aliases.includes(k)));
    return "";
  });

  const fromObservations = lookupKey(observations, (k) =>
    k.includes("service"),
  );
  const fromFlat = flat
    ? lookupKey(flat, (k) =>
        [
          "inspectionservices",
          "inspectionservice",
          "services",
          "service",
        ].includes(k),
      )
    : "";

  return {
    date: toExcelDate(date),
    inspectedBy: user ?? "",
    area: area ?? "",
    scores,
    service: fromObservations !== "" ? fromObservations : fromFlat,
  };
};

const parseNested = (data) => {
  const records = [];

  Object.values(data ?? {}).forEach((checklist) => {
    if (!checklist?.id) return;
    Object.values(checklist.periods ?? {}).forEach((batches) => {
      (batches ?? []).forEach((batch) => {
        (batch?.responses ?? []).forEach((item) => {
          const response = item?.response;
          if (!response) return;
          records.push(
            buildRecord({
              date: batch.start_at,
              user: batch.user,
              area: response.inspection_area,
              pests: response.pests,
              observations: response.other_observations,
            }),
          );
        });
      });
    });
  });

  return records;
};

const parseFlat = (list) =>
  list.map((item) => {
    const get = (aliases) => lookupKey(item, (k) => aliases.includes(k));
    return buildRecord({
      date: get(["date", "datemonitor", "startat", "createdat"]),
      user: get(["inspectedby", "auditedby", "user", "inspector", "username"]),
      area: get(["inspectionareas", "inspectionarea", "area"]),
      pests: item?.pests,
      observations: item?.other_observations,
      flat: item,
    });
  });

const parseRecords = (apiData) => {
  const source = apiData?.data ?? apiData;
  if (Array.isArray(source)) return parseFlat(source);
  if (source && typeof source === "object") return parseNested(source);
  return [];
};

const thinBorder = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

export const exportPestToExcel = async (
  apiData,
  startDate,
  endDate,
  fallbackData,
) => {
  const parsed = parseRecords(apiData);
  const records = parsed.length ? parsed : parseRecords(fallbackData);

  if (records.length === 0) return 0;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Pest Monitoring System";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("DE");

  WIDTHS.forEach((width, i) => {
    sheet.getColumn(i + 1).width = width;
  });

  const indexRow = sheet.getRow(1);
  HEADERS.forEach((_, i) => {
    const cell = indexRow.getCell(i + 1);
    cell.value = i + 1;
    cell.font = FONT;
  });

  const headerRow = sheet.getRow(HEADER_ROW);
  HEADERS.forEach((header, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = header;
    cell.font = { ...FONT, bold: true };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: GRAY },
    };
    cell.alignment = i < 3 ? { horizontal: "center", vertical: "middle" } : {};
    cell.border = thinBorder;
  });

  const pestStart = 6;
  const levelStart = pestStart + PESTS.length;
  const columnLetter = (index) => sheet.getColumn(index).letter;

  records.forEach((record, idx) => {
    const rowNumber = FIRST_DATA_ROW + idx;
    const row = sheet.getRow(rowNumber);
    const hasDate = record.date instanceof Date;
    const dateRef = `A${rowNumber}`;

    row.getCell(1).value = record.date;
    row.getCell(1).numFmt = DATE_FORMAT;

    row.getCell(2).value = hasDate
      ? {
          formula: `TEXT(${dateRef},"MMM")`,
          result: MONTHS[record.date.getUTCMonth()],
        }
      : "";
    row.getCell(3).value = hasDate
      ? { formula: `YEAR(${dateRef})`, result: record.date.getUTCFullYear() }
      : "";
    row.getCell(4).value = record.inspectedBy;
    row.getCell(5).value = record.area;

    record.scores.forEach((score, i) => {
      row.getCell(pestStart + i).value = score;
      const scoreRef = `${columnLetter(pestStart + i)}${rowNumber}`;
      row.getCell(levelStart + i).value = {
        formula: `IF(${scoreRef}="","",(IF(${scoreRef}<4,"Low",(IF(${scoreRef}>6,"Critical","Moderate")))))`,
        result: getLevel(score),
      };
    });

    row.getCell(levelStart + PESTS.length).value = record.service;

    HEADERS.forEach((_, i) => {
      const cell = row.getCell(i + 1);
      cell.font = FONT;
      cell.border = thinBorder;
    });
  });

  sheet.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: FIRST_DATA_ROW + records.length - 1, column: HEADERS.length },
  };
  sheet.views = [{ state: "frozen", ySplit: HEADER_ROW, zoomScale: 85 }];

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `Pest_Monitoring_${startDate}_to_${endDate}.xlsx`,
  );

  return records.length;
};
