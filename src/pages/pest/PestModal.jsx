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
import AssessmentIcon from "@mui/icons-material/Assessment";
import VisibilityIcon from "@mui/icons-material/Visibility";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import EditIcon from "@mui/icons-material/Edit";
import TimelineIcon from "@mui/icons-material/Timeline";
import {
  getChipBg,
  getChipTextColor,
  useChipColors,
} from "../../components/accountmenu/Chipcolorpickerutils";
import PestStartCheckingDialog from "./PestStartCheckingDialog";
import PestShowReportDialog from "./PestShowReportDialog";
import PestAcknowledgementTimelineDialog from "./PestAcknowledgementTimelineDialog";
import "./PestModal.scss";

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

const STATUS_CHIP_MAP = {
  done: "chip-done",
  "for acknowledgement": "chip-for-approval",
  "on going": "chip-on-going",
  pending: "chip-pending",
  rejected: "chip-rejected",
  "on progress": "chip-draft",
  "saved as draft": "chip-draft",
};

const getWeekStatus = (entries) => {
  if (!Array.isArray(entries) || entries.length === 0) return "Pending";
  const latest = entries.reduce((a, b) => (b.batch_no > a.batch_no ? b : a));
  const raw = latest.status?.toLowerCase() ?? "pending";
  if (raw === "approved" || raw === "done" || raw === "completed")
    return "Done";
  if (raw === "rejected") return "Rejected";
  if (raw === "on going") return "On Going";
  if (latest.is_completed === 1 || latest.is_completed === true) {
    if (!latest.is_approved) return "For Acknowledgement";
    return "Done";
  }
  if (latest.is_completed === 0 || latest.is_completed === false)
    return "Saved as Draft";
  return "Pending";
};

const isWeekDone = (entries) => {
  const status = getWeekStatus(entries)?.toLowerCase();
  return status === "done";
};

const getLatestEntry = (entries) => {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  return entries.reduce((a, b) => (b.batch_no > a.batch_no ? b : a));
};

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
// Same helper is used in Pest.jsx.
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
// Pest.jsx). The latest entry is checked first. Rejections that were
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
  return getWeekStatus(entries);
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

const hasAcknowledgeableTimeline = (entries) => {
  const hasEntries = Array.isArray(entries) && entries.length > 0;
  if (!hasEntries) return false;
  const statusLower = getWeekStatus(entries)?.toLowerCase();
  return statusLower !== "pending" && statusLower !== "saved as draft";
};

const StatusChip = ({ status }) => {
  useChipColors();
  const chipId = STATUS_CHIP_MAP[status?.toLowerCase()] ?? null;
  if (!chipId) return <span className="pest-cm__dash">{status ?? "—"}</span>;
  return (
    <span
      className="pest-cm__chip"
      style={{
        background: getChipBg(chipId),
        color: getChipTextColor(chipId),
      }}>
      {status}
    </span>
  );
};

// Rejected periods show the rejection reason from the returned endpoint
const RemarksCell = ({ rejection }) => {
  const reason = rejection?.rejection?.reason;
  const text = reason && String(reason).trim() ? reason : "—";

  if (text === "—") return <span className="pest-cm__dash">—</span>;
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

  if (!canOpen) return <span className="pest-cm__dash">—</span>;

  return (
    <Tooltip title="View acknowledgement timeline" placement="top">
      <IconButton
        size="small"
        className="pest-cm__icon-btn"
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
  onShowReport,
  onShowChecklist,
  onEditChecklist,
}) => {
  const [anchor, setAnchor] = useState(null);
  const latest = getLatestEntry(entries);
  const status = getWeekStatus(entries);
  const statusLower = status?.toLowerCase();
  const isForAcknowledgement =
    statusLower === "for acknowledgement" || statusLower === "done";
  const isDraft = latest ? isDraftEntry(latest) : false;

  // Rejected periods get the same menu as "For Acknowledgement" (plus Edit),
  // instead of falling through to "Start Checking"
  const isRejected = Boolean(rejection) || statusLower === "rejected";

  const canEdit = statusLower !== "done";

  const hasEntries = Array.isArray(entries) && entries.length > 0;
  const canAct = hasEntries || isPreviousPeriodDone;

  if (!canAct) return <span className="pest-cm__dash">—</span>;

  const close = () => setAnchor(null);
  const resolvedUnitId = latest?.unit_id ?? unitDataId;
  const resolvedEvaluatorId = latest?.evaluator_id ?? fallbackEvaluatorId;
  const resolvedApproverId = latest?.approver_id ?? fallbackApproverId;
  const resolvedChecklistId = latest?.checklist_id ?? checklistId;

  return (
    <div className="pest-cm__actions-cell">
      <IconButton
        size="small"
        className="pest-cm__icon-btn"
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
        slotProps={{ paper: { className: "pest-cm__menu-paper" } }}>
        {isForAcknowledgement || isRejected
          ? [
              canEdit && (
                <MenuItem
                  key="edit"
                  className="pest-cm__menu-item"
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
                  <EditIcon className="pest-cm__menu-icon" />
                  Edit
                </MenuItem>
              ),
              <MenuItem
                key="report"
                className="pest-cm__menu-item"
                onClick={() => {
                  close();
                  onShowReport?.({
                    period,
                    unitName,
                    unitId: resolvedUnitId,
                    checklistId: resolvedChecklistId,
                    batchEntry: latest,
                  });
                }}>
                <AssessmentIcon className="pest-cm__menu-icon" />
                Show Report
              </MenuItem>,
              <MenuItem
                key="checklist"
                className="pest-cm__menu-item"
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
                <VisibilityIcon className="pest-cm__menu-icon" />
                Show Checklist
              </MenuItem>,
            ]
          : isDraft
            ? [
                <MenuItem
                  key="continue"
                  className="pest-cm__menu-item"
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
                  <EditIcon className="pest-cm__menu-icon" />
                  Continue Checking
                </MenuItem>,
              ]
            : [
                <MenuItem
                  key="start"
                  className="pest-cm__menu-item"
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
                  <PlayArrowIcon className="pest-cm__menu-icon" />
                  Start Checking
                </MenuItem>,
              ]}
      </Menu>
    </div>
  );
};

const PestModal = ({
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
  const [showReportData, setShowReportData] = useState(null);
  const [showChecklistData, setShowChecklistData] = useState(null);
  const [editChecklistData, setEditChecklistData] = useState(null);
  const [timelineData, setTimelineData] = useState(null);

  const monthLabel = MONTHS[(month ?? 1) - 1];
  const periodMap = unitData?.periods ?? {};
  const checklistId = unitData?.id ?? null;
  const unitDataId = null;

  const allBatches = Object.values(periodMap).flat();
  const fallbackEvaluatorId =
    allBatches.find((b) => b?.evaluator_id != null)?.evaluator_id ?? null;
  const fallbackApproverId =
    allBatches.find((b) => b?.approver_id != null)?.approver_id ?? null;

  const rows = Object.keys(periodMap).map((label) => ({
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
        className="pest-cm"
        slotProps={{
          paper: { className: "pest-cm__paper", sx: { maxWidth: 850 } },
        }}>
        <DialogTitle className="pest-cm__title">
          Checklist for the Month of {monthLabel} {year}
        </DialogTitle>

        <DialogContent className="pest-cm__content">
          <table className="pest-cm__table">
            <thead>
              <tr className="pest-cm__thead-row">
                <th className="pest-cm__th pest-cm__th--unit">Checklist</th>
                <th className="pest-cm__th pest-cm__th--week">Period</th>
                <th className="pest-cm__th pest-cm__th--doneon">Done On</th>
                <th className="pest-cm__th pest-cm__th--timeline">Timeline</th>
                <th className="pest-cm__th pest-cm__th--status">Status</th>
                <th className="pest-cm__th pest-cm__th--remarks">Remarks</th>
                <th className="pest-cm__th pest-cm__th--actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isFetching
                ? Array.from({ length: 2 }).map((_, idx) => (
                    <tr key={idx} className="pest-cm__tr">
                      {Array.from({ length: 7 }).map((_, i) => (
                        <td key={i} className="pest-cm__td">
                          <Skeleton variant="text" width="70%" height={20} />
                        </td>
                      ))}
                    </tr>
                  ))
                : rows.map(({ period, entries }, index) => {
                    const previousEntries =
                      index === 0 ? null : rows[index - 1].entries;
                    const isPreviousPeriodDone =
                      index === 0 || isWeekDone(previousEntries);
                    const rejectionMatch = getRejectionMatch(
                      entries,
                      returnedMap,
                      checklistId,
                    );
                    const rejection = rejectionMatch?.rejection ?? null;
                    const rejectedEntry = rejectionMatch?.entry ?? null;
                    return (
                      <tr key={period} className="pest-cm__tr">
                        <td className="pest-cm__td">{unitName}</td>
                        <td className="pest-cm__td">{period}</td>
                        <td className="pest-cm__td pest-cm__td--doneon">
                          {getDoneOn(entries)}
                        </td>
                        <td className="pest-cm__td pest-cm__td--timeline">
                          <TimelineCell
                            entries={entries}
                            period={period}
                            onOpenTimeline={setTimelineData}
                          />
                        </td>
                        <td className="pest-cm__td">
                          <StatusChip
                            status={getDisplayStatus(entries, rejection)}
                          />
                        </td>
                        <td className="pest-cm__td pest-cm__td--remarks">
                          <RemarksCell rejection={rejection} />
                        </td>
                        <td className="pest-cm__td pest-cm__td--actions">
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
                            onShowReport={setShowReportData}
                            onShowChecklist={setShowChecklistData}
                            onEditChecklist={setEditChecklistData}
                          />
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </DialogContent>

        <DialogActions className="pest-cm__footer">
          <Button
            variant="outlined"
            onClick={onClose}
            className="pest-cm__btn-close">
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <PestStartCheckingDialog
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

      <PestStartCheckingDialog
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

      {/* Edit a rejected checklist: same submit API, keeps/removes old photos */}
      <PestStartCheckingDialog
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

      <PestStartCheckingDialog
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

      <PestShowReportDialog
        open={Boolean(showReportData)}
        onClose={() => setShowReportData(null)}
        reportData={showReportData?.batchEntry}
        onRefetch={onRefetch}
      />

      <PestAcknowledgementTimelineDialog
        open={Boolean(timelineData)}
        onClose={() => setTimelineData(null)}
        batchEntry={timelineData?.batchEntry}
        period={timelineData?.period}
      />
    </>
  );
};

export default PestModal;
