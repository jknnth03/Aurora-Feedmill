import { Fragment, useState } from "react";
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
import TimelineIcon from "@mui/icons-material/Timeline";
import { useGetQuestionnaireQuery } from "../../../features/api/cobs/cobsApi";
import COBSImagePreviewDialog from "../../cobs/COBSImagePreviewDialog";
import COBSAcknowledgementTimelineDialog from "../../cobs/COBSAcknowledgementTimelineDialog";
import "../../cobs/COBSStartCheckingDialog.scss";

const SCORE_OPTIONS = [
  { value: 0, label: "N/A" },
  { value: 50, label: "50" },
  { value: 75, label: "75" },
  { value: 100, label: "100" },
];

const TEMPORAL_AUDIT_OPTIONS = [
  "Spot/Ongoing",
  "Pre-operation",
  "Post-operation",
];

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

const formatDateDisplay = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-PH", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const getAttachmentFilename = (url, i) => {
  if (!url) return `photo-${i + 1}`;
  return (
    decodeURIComponent(url.split("/").pop().split("?")[0]) || `photo-${i + 1}`
  );
};

const getStepAssignee = (entry, type, index = 0) => {
  const steps = (entry?.steps ?? []).filter((s) => s.type === type);
  return steps[index]?.assignees?.[0] ?? null;
};

const getEvaluateeName = (entry) =>
  entry?.evaluator ??
  getStepAssignee(entry, "evaluate")?.name ??
  entry?.evaluatee ??
  "";

const buildResponseMap = (responses = []) => {
  const map = {};
  responses.forEach(({ response, images }) => {
    if (!response) return;
    const subKey = response.sub_item ?? response.sub_name ?? "";
    const key = `${response.checklist}__${response.item}__${subKey}`;
    map[key] = { ...response, images: images ?? [] };
  });
  return map;
};

const COBSMonitoringStartChecking = ({
  open,
  onClose,
  unitName,
  week,
  month,
  year,
  checklistId = 1,
  batchEntry = null,
}) => {
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [previewState, setPreviewState] = useState({
    open: false,
    images: [],
    index: 0,
  });

  const { data, isFetching } = useGetQuestionnaireQuery(checklistId, {
    skip: !open,
  });

  const questionnaireData = data?.data;
  const responseMap = buildResponseMap(batchEntry?.responses);

  const evaluateAssignee = getStepAssignee(batchEntry, "evaluate");
  const reviewerAssignee = getStepAssignee(batchEntry, "approve", 0);
  const noterAssignee = getStepAssignee(batchEntry, "approve", 1);
  const batchEvaluateeName = getEvaluateeName(batchEntry);

  const preparedName = batchEntry?.user ?? null;
  const preparedSignature = batchEntry?.user_signatory ?? null;
  const signatory1 =
    batchEntry?.signatory_1 ??
    (evaluateAssignee
      ? {
          name: evaluateAssignee.name,
          evaluate_image: evaluateAssignee.signature_image,
        }
      : null);

  const signatory2 =
    batchEntry?.signatory_2 ??
    (reviewerAssignee
      ? {
          name: reviewerAssignee.name,
          approve_image: reviewerAssignee.signature_image,
        }
      : null);
  const signatory3 =
    batchEntry?.signatory_3 ??
    (noterAssignee
      ? {
          name: noterAssignee.name,
          assess_image: noterAssignee.signature_image,
        }
      : null);

  const signatureRecordUrls = (batchEntry?.responses ?? [])
    .filter((r) => r.response === null || r.response === undefined)
    .flatMap((r) => r.images || []);

  const acknowledgedImage =
    signatory1?.evaluate_image ?? signatureRecordUrls[0] ?? null;
  const acknowledgedName = signatory1?.name ?? (batchEvaluateeName || null);
  const hasAcknowledged = Boolean(acknowledgedImage);

  const hasSignatories =
    preparedSignature ||
    signatory1 ||
    hasAcknowledged ||
    signatory2 ||
    signatory3;

  const openPreview = (imgs, idx) =>
    setPreviewState({ open: true, images: imgs, index: idx });
  const closePreview = () => setPreviewState((p) => ({ ...p, open: false }));

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{ className: "cobs-sc__paper" }}>
        <div className="cobs-sc__header">
          <div className="cobs-sc__header-title">
            <ChecklistIcon className="cobs-sc__header-icon" />
            <span>View Checklist</span>
          </div>
          <span className="cobs-sc__name-value">
            {unitName} — {week} ({month}/{year})
          </span>
          <div className="cobs-sc__header-actions">
            {batchEntry && (
              <Tooltip title="View acknowledge timeline" placement="top">
                <IconButton
                  size="small"
                  className="cobs-sc__history"
                  onClick={() => setTimelineOpen(true)}>
                  <TimelineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <IconButton
              size="small"
              className="cobs-sc__close"
              onClick={onClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </div>
        </div>

        {batchEntry && !isFetching && (
          <div className="cobs-sc__info-strip">
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Submitted by</span>
              <span className="cobs-sc__info-value">
                {batchEntry.user ?? "—"}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Approver</span>
              <span className="cobs-sc__info-value">
                {batchEntry.approver ?? "—"}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Start</span>
              <span className="cobs-sc__info-value">
                {formatDateTime(batchEntry.start_at)}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">End</span>
              <span className="cobs-sc__info-value">
                {formatDateTime(batchEntry.end_at)}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Progress</span>
              <span className="cobs-sc__info-value cobs-sc__info-value--accent">
                {batchEntry.progress ?? "—"}
              </span>
            </div>
          </div>
        )}

        <DialogContent className="cobs-sc__content">
          {isFetching ? (
            <div className="cobs-sc__skeleton-wrap">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton
                  key={i}
                  variant="rectangular"
                  height={48}
                  sx={{
                    mb: 1,
                    borderRadius: 1,
                    bgcolor: "rgba(230, 100, 20, 0.15)",
                    "&::after": {
                      background:
                        "linear-gradient(90deg, transparent, rgba(230, 100, 20, 0.25), transparent)",
                    },
                  }}
                />
              ))}
            </div>
          ) : (
            <>
              {questionnaireData?.items?.map((category) => (
                <div key={category.name} className="cobs-sc__section">
                  <div className="cobs-sc__section-header">{category.name}</div>
                  <div className="cobs-sc__table-scroll">
                    <table className="cobs-sc__table">
                      <thead>
                        <tr className="cobs-sc__thead-row">
                          <th className="cobs-sc__th cobs-sc__th--item">
                            Item
                          </th>
                          <th className="cobs-sc__th cobs-sc__th--compliance">
                            Compliance
                          </th>
                          <th className="cobs-sc__th cobs-sc__th--remarks">
                            Remarks
                          </th>
                          <th className="cobs-sc__th cobs-sc__th--attachment">
                            Photo
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {category.items?.map((item, itemIdx) => (
                          <Fragment
                            key={`${category.name}__${item.name}__${itemIdx}`}>
                            {item.name && (
                              <tr className="cobs-sc__tr cobs-sc__tr--group">
                                <td
                                  colSpan={4}
                                  className="cobs-sc__td cobs-sc__td--group">
                                  {item.name}
                                </td>
                              </tr>
                            )}
                            {item.sub_items?.map((subItem, subIdx) => {
                              const viewKey = `${category.name}__${item.name}__${subItem.name}`;
                              const resp = responseMap[viewKey];

                              return (
                                <tr
                                  key={`${viewKey}__${itemIdx}__${subIdx}`}
                                  className="cobs-sc__tr">
                                  <td className="cobs-sc__td cobs-sc__td--item">
                                    {subIdx + 1}. {subItem.name}
                                  </td>

                                  <td className="cobs-sc__td cobs-sc__td--compliance">
                                    <div className="cobs-sc__radio-box">
                                      {SCORE_OPTIONS.map(({ value, label }) => (
                                        <label
                                          key={value}
                                          className="cobs-sc__radio-item cobs-sc__radio-item--readonly">
                                          <input
                                            type="radio"
                                            name={`view-${viewKey}__${itemIdx}__${subIdx}`}
                                            value={value}
                                            checked={resp?.score === value}
                                            readOnly
                                            disabled
                                            className="cobs-sc__radio-input"
                                          />
                                          <span
                                            className={`cobs-sc__radio-circle cobs-sc__radio-circle--${value}`}
                                          />
                                          <span className="cobs-sc__radio-text">
                                            {label}
                                          </span>
                                        </label>
                                      ))}
                                    </div>
                                  </td>

                                  <td className="cobs-sc__td cobs-sc__td--remarks">
                                    <textarea
                                      placeholder="—"
                                      value={resp?.remarks ?? ""}
                                      readOnly
                                      rows={2}
                                      className="cobs-sc__textarea cobs-sc__textarea--readonly"
                                    />
                                  </td>

                                  <td className="cobs-sc__td cobs-sc__td--attachment">
                                    {resp?.images?.length > 0 ? (
                                      <div className="cobs-sc__attach-file-list">
                                        {resp.images.map((url, i) => (
                                          <div
                                            key={i}
                                            className="cobs-sc__attach-file-row">
                                            <Tooltip
                                              title={getAttachmentFilename(
                                                url,
                                                i,
                                              )}
                                              placement="top">
                                              <span className="cobs-sc__attach-file-name">
                                                {getAttachmentFilename(url, i)}
                                              </span>
                                            </Tooltip>
                                            <Tooltip
                                              title="View photo"
                                              placement="top">
                                              <IconButton
                                                size="small"
                                                className="cobs-sc__attach-eye"
                                                onClick={() =>
                                                  openPreview(resp.images, i)
                                                }>
                                                <VisibilityIcon
                                                  sx={{ fontSize: 13 }}
                                                />
                                              </IconButton>
                                            </Tooltip>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="cobs-sc__no-attach">
                                        —
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              <div className="cobs-sc__others">
                <div className="cobs-sc__others-header">Others</div>
                <div className="cobs-sc__others-body">
                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">Date</span>
                    <div className="cobs-sc__others-input-box">
                      <span className="cobs-sc__others-time">
                        {batchEntry?.start_at
                          ? formatDateDisplay(batchEntry.start_at.split(" ")[0])
                          : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">Time</span>
                    <div className="cobs-sc__time-row">
                      <div className="cobs-sc__time-block cobs-sc__time-block--disabled">
                        <span className="cobs-sc__time-block-label">Start</span>
                        <span className="cobs-sc__time-block-value">
                          {formatDateTime(batchEntry?.start_at)}
                        </span>
                      </div>
                      <div className="cobs-sc__time-divider">—</div>
                      <div className="cobs-sc__time-block cobs-sc__time-block--disabled">
                        <span className="cobs-sc__time-block-label">End</span>
                        <span className="cobs-sc__time-block-value">
                          {formatDateTime(batchEntry?.end_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">
                      Temporal Audit
                    </span>
                    <div className="cobs-sc__others-input-box">
                      <div className="cobs-sc__temporal-options">
                        {TEMPORAL_AUDIT_OPTIONS.map((opt) => (
                          <label
                            key={opt}
                            className="cobs-sc__temporal-item cobs-sc__temporal-item--readonly">
                            <input
                              type="radio"
                              name="view_temporal_audit"
                              value={opt}
                              checked={
                                (batchEntry?.temporal_audit ?? "") === opt
                              }
                              readOnly
                              disabled
                              className="cobs-sc__radio-input"
                            />
                            <span className="cobs-sc__temporal-circle" />
                            <span className="cobs-sc__temporal-text">
                              {opt}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">Good Points</span>
                    <textarea
                      className="cobs-sc__others-textarea cobs-sc__others-textarea--readonly"
                      placeholder="—"
                      value={batchEntry?.good_points ?? ""}
                      readOnly
                      rows={4}
                    />
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">Remarks</span>
                    <textarea
                      className="cobs-sc__others-textarea cobs-sc__others-textarea--readonly"
                      placeholder="—"
                      value={batchEntry?.remarks ?? ""}
                      readOnly
                      rows={4}
                    />
                  </div>

                  <div className="cobs-sc__others-row">
                    <div className="cobs-sc__others-field cobs-sc__others-field--grow">
                      <span className="cobs-sc__others-label">Evaluatee</span>
                      <input
                        type="text"
                        className="cobs-sc__others-input cobs-sc__others-input--readonly"
                        placeholder="—"
                        value={batchEvaluateeName}
                        readOnly
                      />
                    </div>
                  </div>
                </div>
              </div>

              {hasSignatories && (
                <div className="cobs-sc__signatories-row">
                  {preparedSignature && (
                    <div className="cobs-sc__signatory-item">
                      <span className="cobs-sc__signatory-label">
                        Audited by:
                      </span>
                      <div className="cobs-sc__signatory-img-box">
                        <img
                          src={preparedSignature}
                          alt="audited-by"
                          className="cobs-sc__signatory-img"
                        />
                      </div>
                      {preparedName && (
                        <span className="cobs-sc__signatory-name">
                          {preparedName}
                        </span>
                      )}
                    </div>
                  )}
                  {(signatory1 || hasAcknowledged) && (
                    <div className="cobs-sc__signatory-item">
                      <span className="cobs-sc__signatory-label">
                        Acknowledged by:
                      </span>
                      {acknowledgedImage ? (
                        <div className="cobs-sc__signatory-img-box">
                          <img
                            src={acknowledgedImage}
                            alt="acknowledged-by"
                            className="cobs-sc__signatory-img"
                          />
                        </div>
                      ) : (
                        <div className="cobs-sc__signatory-img-box cobs-sc__signatory-img-box--empty" />
                      )}
                      {acknowledgedName && (
                        <span className="cobs-sc__signatory-name">
                          {acknowledgedName}
                        </span>
                      )}
                    </div>
                  )}
                  {signatory2 && (
                    <div className="cobs-sc__signatory-item">
                      <span className="cobs-sc__signatory-label">
                        Reviewed by:
                      </span>
                      {signatory2.approve_image ? (
                        <div className="cobs-sc__signatory-img-box">
                          <img
                            src={signatory2.approve_image}
                            alt="reviewed-by"
                            className="cobs-sc__signatory-img"
                          />
                        </div>
                      ) : (
                        <div className="cobs-sc__signatory-img-box cobs-sc__signatory-img-box--empty" />
                      )}
                      {signatory2.name && (
                        <span className="cobs-sc__signatory-name">
                          {signatory2.name}
                        </span>
                      )}
                    </div>
                  )}
                  {signatory3 && (
                    <div className="cobs-sc__signatory-item">
                      <span className="cobs-sc__signatory-label">
                        Noted by:
                      </span>
                      {signatory3.assess_image ? (
                        <div className="cobs-sc__signatory-img-box">
                          <img
                            src={signatory3.assess_image}
                            alt="noted-by"
                            className="cobs-sc__signatory-img"
                          />
                        </div>
                      ) : (
                        <div className="cobs-sc__signatory-img-box cobs-sc__signatory-img-box--empty" />
                      )}
                      {signatory3.name && (
                        <span className="cobs-sc__signatory-name">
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

        <DialogActions className="cobs-sc__footer">
          <div className="cobs-sc__footer-left" />
          <div className="cobs-sc__footer-right">
            <Button
              variant="text"
              onClick={onClose}
              className="cobs-sc__btn-close">
              CLOSE
            </Button>
          </div>
        </DialogActions>
      </Dialog>

      <COBSImagePreviewDialog
        open={previewState.open}
        onClose={closePreview}
        images={previewState.images}
        initialIndex={previewState.index}
      />

      <COBSAcknowledgementTimelineDialog
        open={timelineOpen}
        onClose={() => setTimelineOpen(false)}
        batchEntry={batchEntry}
        week={week}
        isFetching={false}
      />
    </>
  );
};

export default COBSMonitoringStartChecking;
