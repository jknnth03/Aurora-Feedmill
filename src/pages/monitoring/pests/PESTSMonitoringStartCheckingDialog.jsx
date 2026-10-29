import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Skeleton from "@mui/material/Skeleton";
import CloseIcon from "@mui/icons-material/Close";
import ChecklistIcon from "@mui/icons-material/Checklist";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useGetPestQuestionnaireQuery } from "../../../features/api/pests/pestApi";
// NOTE: adjust this path depending on where COBSImagePreviewDialog lives
import COBSImagePreviewDialog from "../../cobs/COBSImagePreviewDialog";
import "../../pest/PestStartCheckingDialog.scss";

const PEST_CHECKLIST_ID = 6;

const formatDateTime = (raw) => {
  if (!raw) return "—";
  const date = new Date(raw);
  if (isNaN(date)) return "—";
  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const formatDateOnly = (raw) => {
  if (!raw) return "—";
  const date = new Date(raw);
  if (isNaN(date)) return "—";
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getGrade = (percent) => {
  if (percent <= 30) return { label: "Low", color: "#7bc67e" };
  if (percent <= 60) return { label: "Moderate", color: "#4db6ac" };
  return { label: "Critical", color: "#1a237e" };
};

const getAttachmentFilename = (url, i) => {
  if (!url) return `photo-${i + 1}`;
  return (
    decodeURIComponent(url.split("/").pop().split("?")[0]) || `photo-${i + 1}`
  );
};

const skeletonSx = {
  bgcolor: "rgba(230, 100, 20, 0.10)",
  borderRadius: "6px",
  "&::after": {
    background:
      "linear-gradient(90deg, transparent, rgba(230, 100, 20, 0.07), transparent)",
  },
};

const PESTSMonitoringStartCheckingDialog = ({
  open,
  onClose,
  unitName,
  period,
  month,
  year,
  checklistId = PEST_CHECKLIST_ID,
  batchEntry = null,
}) => {
  const [previewState, setPreviewState] = useState({
    open: false,
    images: [],
    index: 0,
  });

  const { data, isFetching } = useGetPestQuestionnaireQuery(checklistId, {
    skip: !open,
  });

  const questionnaireData = data?.data;
  const inspectionAreas =
    questionnaireData?.items?.find((s) => s.name === "Inspection Areas")
      ?.items ?? [];
  const pests =
    questionnaireData?.items?.find((s) => s.name === "Pest")?.items ?? [];
  const otherObsItems =
    questionnaireData?.items?.find((s) => s.name === "Other Observation")
      ?.items ?? [];

  const preparedName = batchEntry?.user ?? null;
  const preparedSignature = batchEntry?.user_signatory ?? null;
  // Approvers now come from `steps` (type "approve"); signatory_2/3 are kept
  // only as a fallback for older payloads.
  const approveSteps = (batchEntry?.steps ?? [])
    .filter((s) => s.type === "approve")
    .sort((a, b) => a.order - b.order);
  const approver1 = approveSteps[0]?.assignees?.[0] ?? null;
  const approver2 = approveSteps[1]?.assignees?.[0] ?? null;
  const signatory2 =
    batchEntry?.signatory_2 ??
    (approver1
      ? { name: approver1.name, approve_image: approver1.signature_image }
      : null);
  const signatory3 =
    batchEntry?.signatory_3 ??
    (approver2
      ? { name: approver2.name, assess_image: approver2.signature_image }
      : null);
  const hasSignatories = preparedSignature || signatory2 || signatory3;

  const openPreview = (imgs, idx) =>
    setPreviewState({ open: true, images: imgs, index: idx });
  const closePreview = () => setPreviewState((p) => ({ ...p, open: false }));

  const getMaxPossibleScorePerPest = () => inspectionAreas.length * 10;

  const getBarPercent = (totalScore) => {
    const max = getMaxPossibleScorePerPest();
    if (max === 0) return 0;
    return Math.min(Math.round((totalScore / max) * 100), 100);
  };

  const getViewPestTotalScore = (pestName) => {
    if (!batchEntry?.responses) return 0;
    return batchEntry.responses.reduce((sum, r) => {
      const raw = r?.response ?? r;
      const pestList = raw?.pests ?? [];
      const found = pestList.find((p) =>
        typeof p === "string" ? p === pestName : p.name === pestName,
      );
      if (found && typeof found === "object") {
        return sum + Number(found.score ?? 0);
      }
      return sum;
    }, 0);
  };

  const getViewGridValue = (areaName, pestName) => {
    if (!batchEntry?.responses) return "";
    for (const r of batchEntry.responses) {
      const raw = r?.response ?? r;
      if (raw?.inspection_area === areaName) {
        const pestList = raw?.pests ?? [];
        const found = pestList.find((p) =>
          typeof p === "string" ? p === pestName : p.name === pestName,
        );
        if (found != null) {
          return typeof found === "object" ? String(found.score ?? "") : "";
        }
      }
    }
    return "";
  };

  const getViewObsValue = (areaName, itemName) => {
    if (!batchEntry?.responses) return null;
    for (const r of batchEntry.responses) {
      const raw = r?.response ?? r;
      if (raw?.inspection_area === areaName) {
        const obs = raw?.other_obervation ?? raw?.other_observations ?? {};
        if (Array.isArray(obs)) {
          const found = obs.find((o) => o.name === itemName);
          if (found) return found.score;
        } else {
          return obs[itemName] ?? null;
        }
      }
    }
    return null;
  };

  const getViewImages = (areaName) => {
    if (!batchEntry?.responses) return [];
    for (const r of batchEntry.responses) {
      const raw = r?.response ?? r;
      if (raw?.inspection_area === areaName) {
        return r?.images ?? raw?.images ?? [];
      }
    }
    return [];
  };

  const graphPests = pests.map((pest) => ({
    name: pest.name,
    total: getViewPestTotalScore(pest.name),
  }));

  const renderSkeleton = () => (
    <div className="pest-sc__skeleton-wrap">
      <div className="pest-sc__skeleton-section">
        <Skeleton
          variant="rectangular"
          height={34}
          width="40%"
          sx={skeletonSx}
        />
        <div className="pest-sc__skeleton-table">
          <div className="pest-sc__skeleton-header-row">
            <Skeleton
              variant="rectangular"
              height={28}
              sx={{ ...skeletonSx, flex: 2 }}
            />
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton
                key={i}
                variant="rectangular"
                height={28}
                sx={{ ...skeletonSx, flex: 1 }}
              />
            ))}
          </div>
          {Array.from({ length: 6 }).map((_, rowIdx) => (
            <div key={rowIdx} className="pest-sc__skeleton-row">
              <Skeleton
                variant="rectangular"
                height={36}
                sx={{ ...skeletonSx, flex: 2 }}
              />
              {Array.from({ length: 6 }).map((_, colIdx) => (
                <Skeleton
                  key={colIdx}
                  variant="rectangular"
                  height={36}
                  sx={{ ...skeletonSx, flex: 1 }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="pest-sc__skeleton-section">
        <Skeleton
          variant="rectangular"
          height={34}
          width="35%"
          sx={skeletonSx}
        />
        <div className="pest-sc__skeleton-graph">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="pest-sc__skeleton-graph-row">
              <Skeleton
                variant="rectangular"
                height={20}
                width={140}
                sx={skeletonSx}
              />
              <Skeleton
                variant="rectangular"
                height={20}
                sx={{ ...skeletonSx, flex: 1 }}
              />
              <Skeleton
                variant="rectangular"
                height={20}
                width={40}
                sx={skeletonSx}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="pest-sc__skeleton-section">
        <Skeleton
          variant="rectangular"
          height={34}
          width="20%"
          sx={skeletonSx}
        />
        <Skeleton variant="rectangular" height={90} sx={skeletonSx} />
        <Skeleton variant="rectangular" height={90} sx={skeletonSx} />
      </div>
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{ className: "pest-sc__paper" }}>
      <div className="pest-sc__header">
        <div className="pest-sc__header-title">
          <ChecklistIcon className="pest-sc__header-icon" />
          <span>View Checklist</span>
        </div>
        <span className="pest-sc__name-value">
          {unitName} — {period} ({month}/{year})
        </span>
        <IconButton size="small" className="pest-sc__close" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </div>

      {batchEntry && !isFetching && (
        <div className="pest-sc__info-strip">
          <div className="pest-sc__info-item">
            <span className="pest-sc__info-label">Date</span>
            <span className="pest-sc__info-value">
              {formatDateOnly(batchEntry.date)}
            </span>
          </div>
          <div className="pest-sc__info-item">
            <span className="pest-sc__info-label">Submitted by</span>
            <span className="pest-sc__info-value">
              {batchEntry.user ?? "—"}
            </span>
          </div>
          <div className="pest-sc__info-item">
            <span className="pest-sc__info-label">Approver</span>
            <span className="pest-sc__info-value">
              {batchEntry.approver ?? "—"}
            </span>
          </div>
          <div className="pest-sc__info-item">
            <span className="pest-sc__info-label">Start</span>
            <span className="pest-sc__info-value">
              {formatDateTime(batchEntry.start_at)}
            </span>
          </div>
          <div className="pest-sc__info-item">
            <span className="pest-sc__info-label">End</span>
            <span className="pest-sc__info-value">
              {formatDateTime(batchEntry.end_at)}
            </span>
          </div>
        </div>
      )}

      <DialogContent className="pest-sc__content">
        {isFetching ? (
          renderSkeleton()
        ) : (
          <>
            <div className="pest-sc__section">
              <div className="pest-sc__section-header">Pest Inspection</div>
              <div className="pest-sc__table-scroll">
                <table className="pest-sc__grid-table">
                  <thead>
                    <tr className="pest-sc__thead-row">
                      <th className="pest-sc__th pest-sc__th--area" rowSpan={2}>
                        Inspection Areas
                      </th>
                      <th
                        className="pest-sc__th pest-sc__th--group pest-sc__th--divider"
                        colSpan={pests.length}>
                        Pest
                      </th>
                      <th
                        className="pest-sc__th pest-sc__th--group pest-sc__th--divider"
                        colSpan={otherObsItems.reduce(
                          (acc, item) => acc + (item.sub_items?.length ?? 0),
                          0,
                        )}>
                        Other Observation
                      </th>
                      <th
                        className="pest-sc__th pest-sc__th--attachment"
                        rowSpan={2}>
                        Attachment
                      </th>
                    </tr>
                    <tr className="pest-sc__thead-row pest-sc__thead-row--sub">
                      {pests.map((pest, idx) => {
                        const isLastPest = idx === pests.length - 1;
                        return (
                          <th
                            key={pest.name}
                            className={`pest-sc__th pest-sc__th--col${isLastPest ? " pest-sc__th--divider" : ""}`}>
                            {pest.name}
                          </th>
                        );
                      })}
                      {otherObsItems.map((item) =>
                        item.sub_items?.map((sub, subIdx) => {
                          const isLastSub =
                            subIdx === item.sub_items.length - 1;
                          // Divider after every observation group (incl. the last one,
                          // since the Attachment column now follows it)
                          const addDivider = isLastSub;
                          return (
                            <th
                              key={`${item.name}__${sub.name}`}
                              className={`pest-sc__th pest-sc__th--col pest-sc__th--obs-sub${addDivider ? " pest-sc__th--divider" : ""}`}>
                              <div className="pest-sc__th-obs-group">
                                {item.name}
                              </div>
                              <div className="pest-sc__th-obs-sub">
                                {sub.name}
                              </div>
                            </th>
                          );
                        }),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {inspectionAreas.map((area) => {
                      const viewImages = getViewImages(area.name);

                      return (
                        <tr key={area.name} className="pest-sc__tr">
                          <td className="pest-sc__td pest-sc__td--area-name">
                            {area.name}
                          </td>
                          {pests.map((pest, idx) => {
                            const val = getViewGridValue(area.name, pest.name);
                            const isLastPest = idx === pests.length - 1;
                            return (
                              <td
                                key={pest.name}
                                className={`pest-sc__td pest-sc__td--input${isLastPest ? " pest-sc__td--divider" : ""}`}>
                                <span className="pest-sc__score-display">
                                  {val !== "" ? val : "—"}
                                </span>
                              </td>
                            );
                          })}
                          {otherObsItems.map((item) =>
                            item.sub_items?.map((sub, subIdx) => {
                              const currentVal = getViewObsValue(
                                area.name,
                                item.name,
                              );
                              const checked = currentVal === sub.name;
                              const isLastSub =
                                subIdx === item.sub_items.length - 1;
                              // Divider after every observation group (incl. the last one,
                              // since the Attachment column now follows it)
                              const addDivider = isLastSub;
                              return (
                                <td
                                  key={`${item.name}__${sub.name}`}
                                  className={`pest-sc__td pest-sc__td--checkbox${addDivider ? " pest-sc__td--divider" : ""}`}>
                                  <label className="pest-sc__checkbox-label pest-sc__checkbox-label--readonly">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      readOnly
                                      disabled
                                      className="pest-sc__checkbox-input"
                                    />
                                    <span className="pest-sc__checkbox-box" />
                                  </label>
                                </td>
                              );
                            }),
                          )}
                          <td className="pest-sc__td pest-sc__td--attachment">
                            {viewImages.length > 0 ? (
                              <div className="pest-sc__attach-file-list">
                                {viewImages.map((url, i) => (
                                  <div
                                    key={i}
                                    className="pest-sc__attach-file-row">
                                    <Tooltip
                                      title={getAttachmentFilename(url, i)}
                                      placement="top">
                                      <span className="pest-sc__attach-file-name">
                                        {getAttachmentFilename(url, i)}
                                      </span>
                                    </Tooltip>
                                    <Tooltip title="View photo" placement="top">
                                      <IconButton
                                        size="small"
                                        className="pest-sc__attach-eye"
                                        onClick={() =>
                                          openPreview(viewImages, i)
                                        }>
                                        <VisibilityIcon sx={{ fontSize: 13 }} />
                                      </IconButton>
                                    </Tooltip>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="pest-sc__no-attach">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pest-sc__section">
              <div className="pest-sc__section-header">Grading Summary</div>
              <div className="pest-sc__graph-body">
                {graphPests.map(({ name, total }) => {
                  const percent = getBarPercent(total);
                  const grade = getGrade(percent);
                  return (
                    <div key={name} className="pest-sc__graph-row">
                      <span className="pest-sc__graph-label">{name}</span>
                      <div className="pest-sc__graph-bar-track">
                        <div
                          className="pest-sc__graph-bar-fill"
                          style={{
                            width: `${percent}%`,
                            background: grade.color,
                          }}
                        />
                      </div>
                      <span className="pest-sc__graph-percent">{percent}%</span>
                    </div>
                  );
                })}
                <div className="pest-sc__graph-legend">
                  <span className="pest-sc__legend-item">
                    <span
                      className="pest-sc__legend-dot"
                      style={{ background: "#7bc67e" }}
                    />
                    Low (0–30%)
                  </span>
                  <span className="pest-sc__legend-item">
                    <span
                      className="pest-sc__legend-dot"
                      style={{ background: "#4db6ac" }}
                    />
                    Moderate (31–60%)
                  </span>
                  <span className="pest-sc__legend-item">
                    <span
                      className="pest-sc__legend-dot"
                      style={{ background: "#1a237e" }}
                    />
                    Critical (61%+)
                  </span>
                </div>
              </div>
            </div>

            <div className="pest-sc__section">
              <div className="pest-sc__section-header">Others</div>
              <div className="pest-sc__others-body">
                <div className="pest-sc__others-row">
                  <div className="pest-sc__others-field pest-sc__others-field--date">
                    <span className="pest-sc__others-label">Date</span>
                    <div className="pest-sc__date-display">
                      {formatDateOnly(batchEntry?.date)}
                    </div>
                  </div>
                </div>

                <div className="pest-sc__others-field">
                  <span className="pest-sc__others-label">
                    Remarks for Observation
                  </span>
                  <div className="pest-sc__others-textarea-wrap">
                    <textarea
                      className="pest-sc__others-textarea"
                      placeholder="—"
                      value={batchEntry?.remarks ?? ""}
                      readOnly
                      disabled
                      rows={4}
                    />
                  </div>
                </div>

                <div className="pest-sc__others-field">
                  <span className="pest-sc__others-label">Notes</span>
                  <div className="pest-sc__others-textarea-wrap">
                    <textarea
                      className="pest-sc__others-textarea"
                      placeholder="—"
                      value={batchEntry?.notes ?? ""}
                      readOnly
                      disabled
                      rows={4}
                    />
                  </div>
                </div>
              </div>
            </div>

            {hasSignatories && (
              <div className="pest-sc__signatories-row">
                {preparedSignature && (
                  <div className="pest-sc__signatory-item">
                    <span className="pest-sc__signatory-label">
                      Inspected by:
                    </span>
                    <div className="pest-sc__signatory-img-box">
                      <img
                        src={preparedSignature}
                        alt="inspected-by"
                        className="pest-sc__signatory-img"
                      />
                    </div>
                    {preparedName && (
                      <span className="pest-sc__signatory-name">
                        {preparedName}
                      </span>
                    )}
                  </div>
                )}
                {signatory2 && (
                  <div className="pest-sc__signatory-item">
                    <span className="pest-sc__signatory-label">
                      Noted & Checked by:
                    </span>
                    {signatory2.approve_image ? (
                      <div className="pest-sc__signatory-img-box">
                        <img
                          src={signatory2.approve_image}
                          alt="noted-and-checked-by"
                          className="pest-sc__signatory-img"
                        />
                      </div>
                    ) : (
                      <div className="pest-sc__signatory-img-box pest-sc__signatory-img-box--empty" />
                    )}
                    {signatory2.name && (
                      <span className="pest-sc__signatory-name">
                        {signatory2.name}
                      </span>
                    )}
                  </div>
                )}
                {signatory3 && (
                  <div className="pest-sc__signatory-item">
                    <span className="pest-sc__signatory-label">
                      Reviewed by:
                    </span>
                    {signatory3.assess_image ? (
                      <div className="pest-sc__signatory-img-box">
                        <img
                          src={signatory3.assess_image}
                          alt="reviewed-by"
                          className="pest-sc__signatory-img"
                        />
                      </div>
                    ) : (
                      <div className="pest-sc__signatory-img-box pest-sc__signatory-img-box--empty" />
                    )}
                    {signatory3.name && (
                      <span className="pest-sc__signatory-name">
                        {signatory3.name}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </DialogContent>

      <DialogActions className="pest-sc__footer">
        <Button variant="text" onClick={onClose} className="pest-sc__btn-close">
          CLOSE
        </Button>
      </DialogActions>

      <COBSImagePreviewDialog
        open={previewState.open}
        onClose={closePreview}
        images={previewState.images}
        initialIndex={previewState.index}
      />
    </Dialog>
  );
};

export default PESTSMonitoringStartCheckingDialog;
