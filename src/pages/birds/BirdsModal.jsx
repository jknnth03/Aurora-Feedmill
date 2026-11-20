import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import VisibilityIcon from "@mui/icons-material/Visibility";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import EditIcon from "@mui/icons-material/Edit";
import AssessmentIcon from "@mui/icons-material/Assessment";
import TimelineIcon from "@mui/icons-material/Timeline";
import {
  getChipBg,
  getChipTextColor,
  useChipColors,
} from "../../components/accountmenu/Chipcolorpickerutils";
import BirdsStartCheckingDialog from "./BirdsStartCheckingDialog";
import BirdsShowReportDialog from "./BirdsShowReportDialog";
import BirdsAcknowledgementTimelineDialog from "./BirdsAcknowledgementTimelineDialog";
import {
  getMonthPeriodLabels,
  getWeekStatus,
  getLatestEntry,
  isWeekDone,
} from "./birdsPeriodUtils";
import "./BirdsModal.scss";

const SECTION = "birds";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// "For Approval" intentionally reuses the same chip id as "For
// Acknowledgement" — visually they're treated the same in this table.
const STATUS_CHIP_MAP = {
  done: "chip-done",
  "for acknowledgement": "chip-for-approval",
  "for acknowledge": "chip-for-approval",
  "for approval": "chip-for-approval",
  "on going": "chip-on-going",
  pending: "chip-pending",
  rejected: "chip-rejected",
  "on progress": "chip-draft",
  "saved as draft": "chip-draft",
};

// Display-only label overrides (logic still uses the raw status)
const STATUS_LABEL_MAP = {
  "for approval": "For Acknowledge",
  "for acknowledgement": "For Acknowledge",
};

const getStatusLabel = (status) =>
  STATUS_LABEL_MAP[status?.toLowerCase()] ?? status;

const isDraftEntry = (entry) => {
  if (!entry) return false;
  return entry.is_completed === 0 || entry.is_completed === false;
};

// A batch listed in /returned only counts as rejected while it is still
// waiting for the fix. It is NOT rejected anymore when:
//  - it is already done/approved/completed,
//  - a newer batch (higher batch_no) exists in the same period, or
//  - its latest event is "resubmitted".
// `periodEntries` = all batches of the period this batch belongs to.
// Same helper is used in Birds.jsx.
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

// Looks for an active rejected batch among the entries of a period in the
// returned list from GET /api/responses/returned.
// Key format: `${checklist_id}-${batch_no}` (same as buildReturnedMap in
// Birds.jsx). The latest entry is checked first. Rejections that were
// superseded by a newer batch, resubmitted or done are skipped
// (see isActiveRejection).
// Returns { rejection, entry } (entry = the matching batch) or null.
const getRejectionMatch = (entries, returnedMap, checklistId) => {
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const latest = getLatestEntry(entries);
  const ordered = latest
    ? [latest, ...entries.filter((e) => e !== latest)]
    : entries;

  for (const entry of ordered) {
    const key = `${entry?.checklist_id ?? checklistId}-${entry?.batch_no}`;
    const rejection = returnedMap?.[key];
    if (rejection && isActiveRejection(entry, entries))
      return { rejection, entry };
  }
  return null;
};

const getDisplayStatus = (entries, rejection) => {
  if (rejection) return rejection.status ?? "Rejected";
  return getWeekStatus(entries, SECTION);
};

const hasAcknowledgeableTimeline = (entries) => {
  const hasEntries = Array.isArray(entries) && entries.length > 0;
  if (!hasEntries) return false;
  const statusLower = getWeekStatus(entries, SECTION)?.toLowerCase();
  return statusLower !== "pending" && statusLower !== "saved as draft";
};

const getDoneOn = (entries) => {
  if (!Array.isArray(entries) || entries.length === 0) return "—";
  const latest = getLatestEntry(entries);
  if (!latest?.end_at) return "—";
  const date = new Date(latest.end_at);
  if (isNaN(date)) return "—";
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const StatusChip = ({ status }) => {
  useChipColors();
  const chipId = STATUS_CHIP_MAP[status?.toLowerCase()] ?? null;
  const label = getStatusLabel(status);
  if (!chipId) return <span className="birds-cm__dash">{label ?? "—"}</span>;
  return (
    <span
      className="birds-cm__chip"
      style={{
        background: getChipBg(chipId),
        color: getChipTextColor(chipId),
      }}>
      {label}
    </span>
  );
};

// Rejected periods show the rejection reason from the returned endpoint
const RemarksCell = ({ rejection }) => {
  const reason = rejection?.rejection?.reason;
  const text = reason && String(reason).trim() ? reason : "—";

  if (text === "—") return <span className="birds-cm__dash">—</span>;
  return (
    <Tooltip title={text} placement="top">
      <span
        style={{
          display: "inline-block",
          maxWidth: 160,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          verticalAlign: "bottom",
        }}>
        {text}
      </span>
    </Tooltip>
  );
};

const TimelineCell = ({ entries, period, onOpenTimeline }) => {
  const latest = getLatestEntry(entries);
  const canOpen = hasAcknowledgeableTimeline(entries);

  if (!canOpen) return <span className="birds-cm__dash">—</span>;

  return (
    <Tooltip title="View acknowledgement timeline" placement="top">
      <IconButton
        size="small"
        className="birds-cm__icon-btn birds-cm__icon-btn--timeline"
        onClick={(e) => {
          e.stopPropagation();
          onOpenTimeline?.({ period, batchEntry: latest });
        }}>
        <TimelineIcon sx={{ fontSize: 18 }} />
      </IconButton>
    </Tooltip>
  );
};

const RowActionMenu = ({
  period,
  unitName,
  entries,
  checklistId,
  unitDataId,
  fallbackEvaluatorId,
  fallbackApproverId,
  isPreviousPeriodDone,
  rejection,
  rejectedEntry,
  onStartChecking,
  onContinueChecking,
  onShowChecklist,
  onShowReport,
  onEditChecklist,
}) => {
  const [anchor, setAnchor] = useState(null);
  const latest = getLatestEntry(entries);
  const status = getWeekStatus(entries, SECTION);
  const statusLower = status?.toLowerCase();
  const isForAcknowledgement =
    statusLower === "for acknowledgement" ||
    statusLower === "for acknowledge" ||
    statusLower === "for approval" ||
    statusLower === "done";
  const isDraft = latest ? isDraftEntry(latest) : false;

  const canEdit = statusLower !== "done";

  const hasEntries = Array.isArray(entries) && entries.length > 0;
  const canAct = hasEntries || isPreviousPeriodDone;

  if (!canAct) return <span className="birds-cm__dash">—</span>;

  const close = () => setAnchor(null);
  const resolvedUnitId = latest?.unit_id ?? unitDataId;
  const resolvedEvaluatorId = latest?.evaluator_id ?? fallbackEvaluatorId;
  const resolvedApproverId = latest?.approver_id ?? fallbackApproverId;
  const resolvedChecklistId = latest?.checklist_id ?? checklistId;

  return (
    <div className="birds-cm__actions-cell">
      <IconButton
        size="small"
        className="birds-cm__icon-btn"
        onClick={(e) => {
          e.stopPropagation();
          setAnchor(e.currentTarget);
        }}>
        <MoreHorizIcon sx={{ fontSize: 18 }} />
      </IconButton>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{ className: "birds-cm__menu-paper" }}>
        {isForAcknowledgement
          ? [
              canEdit && (
                <MenuItem
                  key="edit"
                  className="birds-cm__menu-item"
                  onClick={() => {
                    close();
                    onEditChecklist?.({
                      period,
                      unitName,
                      unitId: resolvedUnitId,
                      evaluatorId: resolvedEvaluatorId,
                      approverId: resolvedApproverId,
                      checklistId: resolvedChecklistId,
                      // The rejected batch itself (falls back to the latest)
                      batchEntry: rejectedEntry ?? latest,
                      rejection,
                    });
                  }}>
                  <EditIcon className="birds-cm__menu-icon" />
                  Edit
                </MenuItem>
              ),
              <MenuItem
                key="checklist"
                className="birds-cm__menu-item"
                onClick={() => {
                  close();
                  onShowChecklist?.({
                    period,
                    unitName,
                    unitId: resolvedUnitId,
                    checklistId: resolvedChecklistId,
                    batchEntry: latest,
                  });
                }}>
                <VisibilityIcon className="birds-cm__menu-icon" />
                Show Checklist
              </MenuItem>,
              <MenuItem
                key="report"
                className="birds-cm__menu-item"
                onClick={() => {
                  close();
                  onShowReport?.(latest);
                }}>
                <AssessmentIcon className="birds-cm__menu-icon" />
                Show Report
              </MenuItem>,
            ]
          : isDraft
            ? [
                <MenuItem
                  key="continue"
                  className="birds-cm__menu-item"
                  onClick={() => {
                    close();
                    onContinueChecking?.({
                      period,
                      unitName,
                      unitId: resolvedUnitId,
                      evaluatorId: resolvedEvaluatorId,
                      approverId: resolvedApproverId,
                      checklistId: resolvedChecklistId,
                      batchEntry: latest,
                    });
                  }}>
                  <EditIcon className="birds-cm__menu-icon" />
                  Continue Checking
                </MenuItem>,
              ]
            : [
                <MenuItem
                  key="start"
                  className="birds-cm__menu-item"
                  onClick={() => {
                    close();
                    onStartChecking?.({
                      period,
                      unitName,
                      unitId: resolvedUnitId,
                      evaluatorId: resolvedEvaluatorId,
                      approverId: resolvedApproverId,
                      checklistId: resolvedChecklistId,
                    });
                  }}>
                  <PlayArrowIcon className="birds-cm__menu-icon" />
                  Start Checking
                </MenuItem>,
              ]}
      </Menu>
    </div>
  );
};

const BirdsModal = ({
  open,
  unitName,
  unitData,
  month,
  year,
  onClose,
  isFetching,
  onRefetch,
  returnedMap = {},
}) => {
  const [startCheckingData, setStartCheckingData] = useState(null);
  const [continueCheckingData, setContinueCheckingData] = useState(null);
  const [showChecklistData, setShowChecklistData] = useState(null);
  const [showReportData, setShowReportData] = useState(null);
  const [editChecklistData, setEditChecklistData] = useState(null);
  const [timelineData, setTimelineData] = useState(null);

  const monthLabel = MONTHS[(month ?? 1) - 1];
  const periodMap = unitData?.periods ?? {};
  const checklistId = unitData?.id ?? null;
  const unitDataId = null;

  const periodLabels = getMonthPeriodLabels(month, year);

  const allBatches = Object.values(periodMap).flat();
  const fallbackEvaluatorId =
    allBatches.find((b) => b?.evaluator_id != null)?.evaluator_id ?? null;
  const fallbackApproverId =
    allBatches.find((b) => b?.approver_id != null)?.approver_id ?? null;

  const rows = periodLabels.map((label) => ({
    period: label,
    entries: periodMap[label] ?? [],
  }));

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="sm"
        fullWidth
        className="birds-cm"
        PaperProps={{ className: "birds-cm__paper", sx: { maxWidth: 850 } }}>
        <DialogTitle className="birds-cm__title">
          Checklist for the Month of {monthLabel} {year}
        </DialogTitle>

        <DialogContent className="birds-cm__content">
          <table className="birds-cm__table">
            <thead>
              <tr className="birds-cm__thead-row">
                <th className="birds-cm__th birds-cm__th--unit">Checklist</th>
                <th className="birds-cm__th birds-cm__th--week">Period</th>
                <th className="birds-cm__th birds-cm__th--doneon">Done On</th>
                <th className="birds-cm__th birds-cm__th--timeline">
                  Timeline
                </th>
                <th className="birds-cm__th birds-cm__th--status">Status</th>
                <th className="birds-cm__th birds-cm__th--remarks">Remarks</th>
                <th className="birds-cm__th birds-cm__th--actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isFetching
                ? periodLabels.map((lbl) => (
                    <tr key={lbl} className="birds-cm__tr">
                      {Array.from({ length: 7 }).map((_, i) => (
                        <td key={i} className="birds-cm__td">
                          <Skeleton variant="text" width="70%" height={20} />
                        </td>
                      ))}
                    </tr>
                  ))
                : rows.map(({ period, entries }, index) => {
                    const previousEntries =
                      index === 0 ? null : rows[index - 1].entries;
                    const isPreviousPeriodDone =
                      index === 0 || isWeekDone(previousEntries, SECTION);
                    const rejectionMatch = getRejectionMatch(
                      entries,
                      returnedMap,
                      checklistId,
                    );
                    const rejection = rejectionMatch?.rejection ?? null;
                    const rejectedEntry = rejectionMatch?.entry ?? null;
                    return (
                      <tr key={period} className="birds-cm__tr">
                        <td className="birds-cm__td">{unitName}</td>
                        <td className="birds-cm__td">{period}</td>
                        <td className="birds-cm__td birds-cm__td--doneon">
                          {getDoneOn(entries)}
                        </td>
                        <td className="birds-cm__td birds-cm__td--timeline">
                          <TimelineCell
                            entries={entries}
                            period={period}
                            onOpenTimeline={setTimelineData}
                          />
                        </td>
                        <td className="birds-cm__td">
                          <StatusChip
                            status={getDisplayStatus(entries, rejection)}
                          />
                        </td>
                        <td className="birds-cm__td birds-cm__td--remarks">
                          <RemarksCell rejection={rejection} />
                        </td>
                        <td className="birds-cm__td birds-cm__td--actions">
                          <RowActionMenu
                            period={period}
                            unitName={unitName}
                            entries={entries}
                            checklistId={checklistId}
                            unitDataId={unitDataId}
                            fallbackEvaluatorId={fallbackEvaluatorId}
                            fallbackApproverId={fallbackApproverId}
                            isPreviousPeriodDone={isPreviousPeriodDone}
                            rejection={rejection}
                            rejectedEntry={rejectedEntry}
                            onStartChecking={setStartCheckingData}
                            onContinueChecking={setContinueCheckingData}
                            onShowChecklist={setShowChecklistData}
                            onShowReport={setShowReportData}
                            onEditChecklist={setEditChecklistData}
                          />
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </DialogContent>

        <DialogActions className="birds-cm__footer">
          <Button
            variant="outlined"
            onClick={onClose}
            className="birds-cm__btn-close">
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <BirdsStartCheckingDialog
        open={Boolean(startCheckingData)}
        onClose={() => setStartCheckingData(null)}
        onSuccess={() => {
          setStartCheckingData(null);
          onRefetch?.();
        }}
        unitName={startCheckingData?.unitName}
        period={startCheckingData?.period}
        unitId={startCheckingData?.unitId}
        evaluatorId={startCheckingData?.evaluatorId}
        approverId={startCheckingData?.approverId}
        checklistId={startCheckingData?.checklistId}
        month={month}
        year={year}
      />

      <BirdsStartCheckingDialog
        open={Boolean(continueCheckingData)}
        onClose={() => setContinueCheckingData(null)}
        onSuccess={() => {
          setContinueCheckingData(null);
          onRefetch?.();
        }}
        unitName={continueCheckingData?.unitName}
        period={continueCheckingData?.period}
        unitId={continueCheckingData?.unitId}
        evaluatorId={continueCheckingData?.evaluatorId}
        approverId={continueCheckingData?.approverId}
        checklistId={continueCheckingData?.checklistId}
        month={month}
        year={year}
        continueMode
        batchEntry={continueCheckingData?.batchEntry}
      />

      {/* Edit a rejected checklist: same submit API, keeps/removes old photos.
          Needs editMode support in BirdsStartCheckingDialog. */}
      <BirdsStartCheckingDialog
        open={Boolean(editChecklistData)}
        onClose={() => setEditChecklistData(null)}
        onSuccess={() => {
          setEditChecklistData(null);
          onRefetch?.();
        }}
        unitName={editChecklistData?.unitName}
        period={editChecklistData?.period}
        unitId={editChecklistData?.unitId}
        evaluatorId={editChecklistData?.evaluatorId}
        approverId={editChecklistData?.approverId}
        checklistId={editChecklistData?.checklistId}
        month={month}
        year={year}
        editMode
        rejection={editChecklistData?.rejection}
        batchEntry={editChecklistData?.batchEntry}
      />

      <BirdsStartCheckingDialog
        open={Boolean(showChecklistData)}
        onClose={() => setShowChecklistData(null)}
        unitName={showChecklistData?.unitName}
        period={showChecklistData?.period}
        checklistId={showChecklistData?.checklistId}
        month={month}
        year={year}
        viewMode
        batchEntry={showChecklistData?.batchEntry}
      />

      <BirdsShowReportDialog
        open={Boolean(showReportData)}
        onClose={() => setShowReportData(null)}
        reportData={showReportData}
        onRefetch={onRefetch}
      />

      <BirdsAcknowledgementTimelineDialog
        open={Boolean(timelineData)}
        onClose={() => setTimelineData(null)}
        batchEntry={timelineData?.batchEntry}
        period={timelineData?.period}
      />
    </>
  );
};

export default BirdsModal;
