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
  useGetBirdsQuery,
  useGetReturnedBirdsQuery,
  useLazyGetBirdsReportQuery,
} from "../../features/api/birds/birdsApi";
import {
  getMonthPeriodLabels,
  getWeekStatus,
  isWeekDone,
} from "./birdsPeriodUtils";
import {
  getChipBg,
  getChipTextColor,
  useChipColors,
} from "../../components/accountmenu/Chipcolorpickerutils";
import BirdsModal from "./BirdsModal";
import "./Birds.scss";

const SECTION = "birds";

const COLUMNS = [
  { key: "checklist_name", label: "Checklist Name", sortable: false },
  { key: "week", label: "Completed", sortable: false },
  { key: "status", label: "Status", sortable: false },
  { key: "remarks", label: "Remarks", sortable: false },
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
  "checklist not yet created": "chip-pending",
};

const getCompletedPeriodsCount = (periodMap) => {
  let count = 0;
  Object.values(periodMap).forEach((entries) => {
    if (isWeekDone(entries, SECTION)) count += 1;
  });
  return count;
};

const hasAnyInProgressPeriod = (periodMap) => {
  return Object.values(periodMap).some((entries) => {
    const status = getWeekStatus(entries, SECTION)?.toLowerCase();
    return (
      status === "for acknowledgement" ||
      status === "for approval" ||
      status === "on going"
    );
  });
};

const getDerivedBirdsTableStatus = (periodMap, totalPeriods) => {
  const completedPeriods = getCompletedPeriodsCount(periodMap);
  if (completedPeriods === 0 && !hasAnyInProgressPeriod(periodMap))
    return "Pending";
  if (completedPeriods === totalPeriods && !hasAnyInProgressPeriod(periodMap))
    return "Completed";
  return "On Going";
};

const isChecklistNotYetCreated = (checklistData, currentMonth) => {
  const createdAt = checklistData?.created_at;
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
    map[`${item?.checklist_id}-${item?.batch_no}`] = item;
  });
  return map;
};

const isActiveRejection = (batch, periodEntries = []) => {
  const status = batch?.status?.toLowerCase() ?? "";
  if (status === "done" || status === "approved" || status === "completed")
    return false;

  const hasNewerBatch = periodEntries.some(
    (e) => Number(e?.batch_no) > Number(batch?.batch_no),
  );
  if (hasNewerBatch) return false;

  const events = Array.isArray(batch?.events) ? [...batch.events] : [];
  if (events.length > 0) {
    events.sort((a, b) => new Date(a?.at ?? 0) - new Date(b?.at ?? 0));
    if (events[events.length - 1]?.type === "resubmitted") return false;
  }
  return true;
};

const flattenBirdsData = (rawData, currentMonth, returnedMap = {}) => {
  if (!rawData) return [];
  const rows = [];
  const periodLabels = getMonthPeriodLabels(
    currentMonth.format("MM"),
    currentMonth.format("YYYY"),
  );
  const totalPeriods = periodLabels.length;

  Object.entries(rawData).forEach(([checklistKey, checklistData]) => {
    const periodMap = checklistData?.periods ?? {};
    const completedPeriods = getCompletedPeriodsCount(periodMap);
    const allBatches = Object.values(periodMap).flat();
    const latestBatch =
      allBatches.length > 0
        ? allBatches.reduce((a, b) => (b.batch_no > a.batch_no ? b : a))
        : null;

    const notYetCreated = isChecklistNotYetCreated(checklistData, currentMonth);

    let derivedStatus = getDerivedBirdsTableStatus(periodMap, totalPeriods);
    let remarks = "—";
    let isLocked = false;

    if (notYetCreated) {
      derivedStatus = "Checklist Not Yet Created";
      isLocked = true;
    } else {
      let rejectedBatch = null;
      Object.values(periodMap).forEach((entries) => {
        if (rejectedBatch || !Array.isArray(entries)) return;
        for (const b of entries) {
          const item =
            returnedMap[
              `${b?.checklist_id ?? checklistData?.id}-${b?.batch_no}`
            ];
          if (item && isActiveRejection(b, entries)) {
            rejectedBatch = item;
            break;
          }
        }
      });

      if (rejectedBatch) {
        derivedStatus = rejectedBatch.status ?? "Rejected";
        const reason = rejectedBatch.rejection?.reason;
        remarks = reason && String(reason).trim() ? reason : "—";
      }
    }

    rows.push({
      checklist_name: checklistData?.checklist_name ?? "—",
      week: `${completedPeriods}/${totalPeriods}`,
      status: derivedStatus,
      remarks,
      _raw: latestBatch,
      _unitKey: checklistKey,
      _unitData: checklistData,
      _isLocked: isLocked,
    });
  });
  return rows;
};

const StatusChip = ({ value }) => {
  useChipColors();
  if (!value || value === "—") return <span className="birds__dash">—</span>;
  const chipId = STATUS_CHIP_MAP[value.toLowerCase()] ?? null;
  if (!chipId) return <span className="birds__dash">{value}</span>;
  return (
    <span
      className="birds__chip"
      style={{
        background: getChipBg(chipId),
        color: getChipTextColor(chipId),
      }}>
      {value}
    </span>
  );
};

const RemarksCell = ({ value }) => {
  if (!value || value === "—") return <span className="birds__dash">—</span>;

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

const BirdsPage = () => {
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

  const { data, isFetching, error, refetch } = useGetBirdsQuery(
    {
      month: currentMonth.format("MM"),
      year: currentMonth.format("YYYY"),
      search: debouncedSearch,
      section: "birds",
    },
    { refetchOnMountOrArgChange: true },
  );

  const {
    data: returnedData,
    isFetching: isFetchingReturned,
    refetch: refetchReturned,
  } = useGetReturnedBirdsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  const [triggerReport] = useLazyGetBirdsReportQuery();

  const is404 = error?.status === 404;
  const returnedMap = buildReturnedMap(returnedData);
  const tableData = flattenBirdsData(data, currentMonth, returnedMap);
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
    refetchReturned();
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
        console.error("[Birds] report fetch ERROR", reportErr);
      }
      const { exportBirdsToExcel } = await import(
        "./exportBirdsToExcel"
      );
      await exportBirdsToExcel(
        report,
        currentMonth.startOf("month").format("YYYY-MM-DD"),
        currentMonth.endOf("month").format("YYYY-MM-DD"),
        data,
      );
    } catch (err) {
      console.error("[Birds] export ERROR", err);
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
          <div className="birds__actions">
            <div className="birds__filters">
              <div className="birds__filters-left" />
              <div className="birds__month-nav">
                <IconButton
                  className="birds__month-arrow"
                  size="small"
                  onClick={handlePrevMonth}>
                  <ChevronLeftIcon />
                </IconButton>
                <span className="birds__month-label">
                  BIRDS Dashboard: {currentMonth.format("MMMM YYYY")}
                </span>
                <IconButton
                  className="birds__month-arrow"
                  size="small"
                  onClick={handleNextMonth}>
                  <ChevronRightIcon />
                </IconButton>
              </div>
              <div className="birds__filters-right">
                <button
                  className="birds__export-btn"
                  onClick={handleExport}
                  disabled={isExporting || !data}>
                  <FileDownloadIcon className="birds__export-btn-icon" />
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

      <BirdsModal
        open={Boolean(selectedRow)}
        unitName={selectedRow?.checklist_name}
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

export default BirdsPage;
