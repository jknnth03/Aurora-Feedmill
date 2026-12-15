import { useState } from "react";
import dayjs from "dayjs";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useRememberQueryParams } from "../../hooks/useRememberQueryParams";
import useDebounce from "../../hooks/useDebounce";
import PageContainer from "../../reusable-components/page-container/PageContainer";
import UniversalTable from "../../reusable-components/universal-table/UniversalTable";
import TablePagination from "../../reusable-components/table-pagination/TablePagination";
import {
  useGetCobsQuery,
  useGetReturnedCobsQuery,
  useLazyGetCobsReportQuery,
} from "../../features/api/cobs/cobsApi";
import { getWeekStatus, isWeekDone } from "./cobsWeekUtils";
import {
  getChipBg,
  getChipTextColor,
  useChipColors,
} from "../../components/accountmenu/Chipcolorpickerutils";
import COBSModal from "./COBSModal";
import "./COBS.scss";

const COLUMNS = [
  { key: "unit", label: "Unit", sortable: false },
  { key: "checklist_name", label: "Checklist Name", sortable: false },
  { key: "week", label: "Week", sortable: false },
  { key: "status", label: "Status", sortable: false },
  { key: "remarks", label: "Rejection Remarks", sortable: false },
];

const STATUS_CHIP_MAP = {
  completed: "chip-completed",
  done: "chip-completed",
  approved: "chip-completed",
  "for acknowledgement": "chip-for-approval",
  "for approval": "chip-for-approval",
  "on going": "chip-processing",
  pending: "chip-pending",
  rejected: "chip-rejected",
  returned: "chip-rejected",
  "checklist not yet created": "chip-pending",
};

const getCompletedWeeksCount = (weekMap) => {
  let count = 0;
  Object.values(weekMap).forEach((entries) => {
    if (isWeekDone(entries)) count += 1;
  });
  return count;
};

const hasAnyInProgressWeek = (weekMap) => {
  return Object.values(weekMap).some((entries) => {
    const status = getWeekStatus(entries)?.toLowerCase();
    return (
      status === "for acknowledgement" ||
      status === "for signature" ||
      status === "on going"
    );
  });
};

const getDerivedTableStatus = (weekMap, totalWeeks) => {
  const completedWeeks = getCompletedWeeksCount(weekMap);
  if (completedWeeks === 0 && !hasAnyInProgressWeek(weekMap)) return "Pending";
  if (completedWeeks === totalWeeks && !hasAnyInProgressWeek(weekMap))
    return "Completed";
  return "On Going";
};

const isChecklistNotYetCreated = (checklists, currentMonth) => {
  if (!checklists || checklists.length === 0) return false;
  const createdAt = checklists[0]?.created_at;
  if (!createdAt) return false;
  const createdMonth = dayjs(createdAt);
  if (!createdMonth.isValid()) return false;
  return createdMonth.startOf("month").isAfter(currentMonth.startOf("month"));
};

const buildReturnedMap = (rawReturned) => {
  const list = Array.isArray(rawReturned)
    ? rawReturned
    : Array.isArray(rawReturned?.data)
      ? rawReturned.data
      : [];

  const map = {};
  list.forEach((item) => {
    map[`${item?.unit_id}-${item?.batch_no}`] = item;
  });
  return map;
};

const flattenCobsData = (rawData, currentMonth, returnedMap = {}) => {
  if (!rawData) return [];

  const rows = [];

  Object.entries(rawData).forEach(([unitKey, unitData]) => {
    const checklists = unitData?.checklists ?? [];
    if (checklists.length === 0) return;

    const unitName = unitKey.replace(/^Unit:\s*/i, "").trim();
    const weekMap = unitData?.weeks ?? {};
    const totalWeeks = Object.keys(weekMap).length;

    const completedWeeks = getCompletedWeeksCount(weekMap);
    const checklistName = checklists[0]?.checklist_name ?? "—";

    const allBatches = Object.values(weekMap).flat();
    const latestBatch =
      allBatches.length > 0
        ? allBatches.reduce((a, b) => (b.batch_no > a.batch_no ? b : a))
        : null;

    const notYetCreated = isChecklistNotYetCreated(checklists, currentMonth);

    let derivedStatus = getDerivedTableStatus(weekMap, totalWeeks);
    let remarks = "—";
    let isLocked = false;

    if (notYetCreated) {
      derivedStatus = "Checklist Not Yet Created";
      isLocked = true;
    } else {
      const rejectedBatch =
        allBatches
          .map(
            (b) =>
              returnedMap[`${b?.unit_id ?? unitData?.unit_id}-${b?.batch_no}`],
          )
          .find(Boolean) ?? null;

      if (rejectedBatch) {
        derivedStatus = rejectedBatch.status ?? "Rejected";
        const reason = rejectedBatch.rejection?.reason;
        remarks = reason && String(reason).trim() ? reason : "—";
      }
    }

    rows.push({
      unit: unitName,
      checklist_name: checklistName,
      week: `${completedWeeks}/${totalWeeks}`,
      status: derivedStatus,
      remarks,
      _raw: latestBatch,
      _unitKey: unitKey,
      _unitData: unitData,
      _isLocked: isLocked,
    });
  });

  return rows;
};

const StatusChip = ({ value }) => {
  useChipColors();

  if (!value || value === "—") return <span className="cobs__dash">—</span>;

  const chipId = STATUS_CHIP_MAP[value.toLowerCase()] ?? null;
  if (!chipId) return <span className="cobs__dash">{value}</span>;

  return (
    <span
      className="cobs__chip"
      style={{
        background: getChipBg(chipId),
        color: getChipTextColor(chipId),
      }}>
      {value}
    </span>
  );
};

const RemarksCell = ({ value }) => {
  if (!value || value === "—") return <span className="cobs__dash">—</span>;

  return (
    <Tooltip title={value} placement="top">
      <span
        style={{
          display: "inline-block",
          maxWidth: 220,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          verticalAlign: "bottom",
        }}>
        {value}
      </span>
    </Tooltip>
  );
};

const COBS = () => {
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState(null);
  const [sortOrder, setSortOrder] = useState("asc");
  const [currentMonth, setCurrentMonth] = useState(dayjs());
  const [selectedUnitKey, setSelectedUnitKey] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [queryParams] = useRememberQueryParams();
  const search = queryParams.search ?? "";
  const debouncedSearch = useDebounce(search, 500);

  const { data, isFetching, error, refetch } = useGetCobsQuery(
    {
      month: currentMonth.format("MM"),
      year: currentMonth.format("YYYY"),
      search: debouncedSearch,
    },
    {
      refetchOnMountOrArgChange: true,
    },
  );

  const {
    data: returnedData,
    isFetching: isFetchingReturned,
    refetch: refetchReturned,
  } = useGetReturnedCobsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  const [triggerReport] = useLazyGetCobsReportQuery();

  const is404 = error?.status === 404;
  const returnedMap = buildReturnedMap(returnedData);
  const tableData = flattenCobsData(data, currentMonth, returnedMap);
  const total = tableData.length;
  const isLoading = isFetching || isFetchingReturned;

  const paginatedData = tableData.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage,
  );

  const selectedRow = selectedUnitKey
    ? (tableData.find((r) => r._unitKey === selectedUnitKey) ?? null)
    : null;

  const handleSort = (key, order) => {
    setSortBy(key);
    setSortOrder(order);
    setPage(1);
  };

  const handleRowsPerPage = (val) => {
    setRowsPerPage(val);
    setPage(1);
  };

  const handlePrevMonth = () => setCurrentMonth((m) => m.subtract(1, "month"));
  const handleNextMonth = () => setCurrentMonth((m) => m.add(1, "month"));

  const handleRefetchAll = () => {
    refetch();
    refetchReturned();
  };

  const handleRowClick = (row) => {
    if (row._isLocked) return;
    setSelectedUnitKey(row._unitKey);
    handleRefetchAll();
  };

  const handleExport = async () => {
    if (isExporting || !data) return;
    setIsExporting(true);
    try {
      let report = null;
      try {
        report = await triggerReport({
          month: currentMonth.format("MM"),
          year: currentMonth.format("YYYY"),
        }).unwrap();
      } catch (reportErr) {
        console.error("[COBS] report fetch ERROR", reportErr);
      }
      const { exportCobsToExcel } = await import(
        "./exportCobsToExcel"
      );
      const exported = await exportCobsToExcel(
        report,
        currentMonth.startOf("month").format("YYYY-MM-DD"),
        currentMonth.endOf("month").format("YYYY-MM-DD"),
        data,
      );
      if (!exported) {
        window.__snackbar__?.enqueueSnackbar(
          "No audit records to export for this month.",
          { variant: "warning" },
        );
      }
    } catch (err) {
      console.error("[COBS] export ERROR", err);
      window.__snackbar__?.enqueueSnackbar("Export failed. Please try again.", {
        variant: "error",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const columnsWithRender = COLUMNS.map((col) => {
    if (col.key === "status") {
      return { ...col, render: (val) => <StatusChip value={val} /> };
    }
    if (col.key === "remarks") {
      return { ...col, render: (val) => <RemarksCell value={val} /> };
    }
    return col;
  });

  return (
    <>
      <PageContainer
        isEmpty={!isLoading && (tableData.length === 0 || is404)}
        actions={
          <div className="cobs__actions">
            <div className="cobs__filters">
              <div className="cobs__filters-left" />
              <div className="cobs__month-nav">
                <IconButton
                  className="cobs__month-arrow"
                  size="small"
                  onClick={handlePrevMonth}>
                  <ChevronLeftIcon />
                </IconButton>
                <span className="cobs__month-label">
                  COBS Dashboard: {currentMonth.format("MMMM YYYY")}
                </span>
                <IconButton
                  className="cobs__month-arrow"
                  size="small"
                  onClick={handleNextMonth}>
                  <ChevronRightIcon />
                </IconButton>
              </div>
              <div className="cobs__filters-right">
                <button
                  className="cobs__export-btn"
                  onClick={handleExport}
                  disabled={isExporting || !data}>
                  <FileDownloadIcon className="cobs__export-btn-icon" />
                  {isExporting ? "Exporting..." : "Export"}
                </button>
              </div>
            </div>
          </div>
        }
        pagination={
          <TablePagination
            total={total}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={handleRowsPerPage}
          />
        }>
        <UniversalTable
          columns={columnsWithRender}
          data={paginatedData}
          isLoading={isLoading}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          onRowClick={handleRowClick}
        />
      </PageContainer>

      <COBSModal
        open={Boolean(selectedRow)}
        unitName={selectedRow?.unit}
        unitData={selectedRow?._unitData}
        month={Number(currentMonth.format("MM"))}
        year={Number(currentMonth.format("YYYY"))}
        onClose={() => setSelectedUnitKey(null)}
        isFetching={isFetching}
        onRefetch={handleRefetchAll}
        returnedMap={returnedMap}
      />
    </>
  );
};

export default COBS;
