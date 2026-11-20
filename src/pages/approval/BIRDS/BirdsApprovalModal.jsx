import { useState, useEffect } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import CloseIcon from "@mui/icons-material/Close";
import GppMaybeIcon from "@mui/icons-material/GppMaybe";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import VisibilityIcon from "@mui/icons-material/Visibility";
import Tooltip from "@mui/material/Tooltip";
import {
  useApproveBirdsApprovalMutation,
  useRejectBirdsApprovalMutation,
} from "../../../features/api/approval/birdsApproval";
import ConfirmDialog from "../../../reusable-components/comfirm-dialog/ConfirmDialog";
// NOTE: adjust this path depending on where COBSImagePreviewDialog lives
import COBSImagePreviewDialog from "../../cobs/COBSImagePreviewDialog";
import "./BirdsApprovalModal.scss";

const INFESTATION_LEVELS = ["Low", "Average", "Moderate"];

const getResponseValue = (responses, areaName, field) => {
  if (!responses) return null;
  for (const r of responses) {
    const raw = r?.response ?? r;
    if (raw?.inspection_area === areaName) return raw?.[field] ?? null;
  }
  return null;
};

const getWastage = (responses, areaName) => {
  if (!responses) return "—";
  for (const r of responses) {
    const raw = r?.response ?? r;
    if (raw?.inspection_area === areaName) {
      const wastage = raw?.wastage ?? [];
      if (wastage.length === 0) return "—";
      const first = wastage[0];
      return typeof first === "string" ? first : (first?.name ?? "—");
    }
  }
  return "—";
};

const getResponseImages = (responses, areaName) => {
  if (!responses) return [];
  for (const r of responses) {
    const raw = r?.response ?? r;
    if (raw?.inspection_area === areaName) {
      return r?.images ?? raw?.images ?? [];
    }
  }
  return [];
};

const getAttachmentFilename = (url, i) => {
  if (!url) return `photo-${i + 1}`;
  return (
    decodeURIComponent(url.split("/").pop().split("?")[0]) || `photo-${i + 1}`
  );
};

const dataUrlToFile = (dataUrl, filename) => {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:(.+?);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1];
  const base64Data = match[2];
  const byteString = atob(base64Data);
  const byteArray = new Uint8Array(byteString.length);
  for (let i = 0; i < byteString.length; i++) {
    byteArray[i] = byteString.charCodeAt(i);
  }
  const extension = mimeType === "image/jpeg" ? "jpg" : "png";
  return new File([byteArray], `${filename}.${extension}`, {
    type: mimeType,
  });
};

const getLoggedInUser = () => {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const getStepAssignee = (step) => step?.assignees?.[0] ?? null;

const hasApproved = (assignee) =>
  String(assignee?.decision ?? "").toLowerCase() === "approved";

const BirdsApprovalModal = ({
  open,
  onClose,
  batchEntry = null,
  onApprove,
  onReject,
  currentUser = null,
}) => {
  const [approveBirdsApproval, { isLoading: isApproving }] =
    useApproveBirdsApprovalMutation();
  const [rejectBirdsApproval, { isLoading: isRejecting }] =
    useRejectBirdsApprovalMutation();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [previewState, setPreviewState] = useState({
    open: false,
    images: [],
    index: 0,
  });

  useEffect(() => {
    if (!open) {
      setConfirmOpen(false);
      setRejectOpen(false);
      setPreviewState((p) => ({ ...p, open: false }));
    }
  }, [open]);

  if (!batchEntry) return null;

  const isBusy = isApproving || isRejecting;

  const responses = batchEntry.responses ?? [];

  const inspectionAreas = [
    ...new Set(
      responses
        .map((r) => r?.response?.inspection_area ?? null)
        .filter(Boolean),
    ),
  ];

  // Signatories (same idea as PestsApprovalModal): submitter, optional
  // evaluator, and the approvers that already approved
  const steps = batchEntry.steps ?? [];
  const evaluateStep = steps.find((s) => s.type === "evaluate");
  const approveSteps = steps
    .filter((s) => s.type === "approve")
    .sort((a, b) => a.order - b.order);

  const evaluator = getStepAssignee(evaluateStep);
  const approver1 = getStepAssignee(approveSteps[0]);
  const approver2 = getStepAssignee(approveSteps[1]);

  const submitterName = batchEntry.user ?? null;
  const submitterSignature = batchEntry.user_signatory ?? null;

  const evaluatorSignature = evaluator?.signature_image ?? null;
  const evaluatorName = evaluator?.name ?? null;

  const signatory2 =
    approver1 && hasApproved(approver1)
      ? { name: approver1.name, image: approver1.signature_image }
      : null;
  const signatory3 =
    approver2 && hasApproved(approver2)
      ? { name: approver2.name, image: approver2.signature_image }
      : null;

  const hasSubmitter = !!submitterName || !!submitterSignature;
  const hasEvaluator = !!evaluatorSignature;
  const hasSignatories =
    hasSubmitter || hasEvaluator || !!signatory2 || !!signatory3;

  const openPreview = (imgs, idx) =>
    setPreviewState({ open: true, images: imgs, index: idx });
  const closePreview = () => setPreviewState((p) => ({ ...p, open: false }));

  const handleAcknowledgeClick = () => {
    setConfirmOpen(true);
  };

  const handleConfirmAcknowledge = () => {
    if (!batchEntry) return;

    const loggedInUser = getLoggedInUser();
    const approverId =
      batchEntry.approver_id ?? loggedInUser?.id ?? batchEntry.user_id;
    const approverName =
      batchEntry.approver ??
      (`${loggedInUser?.first_name ?? ""} ${loggedInUser?.last_name ?? ""}`.trim() ||
        batchEntry.user ||
        "");
    const signatureFile = dataUrlToFile(
      loggedInUser?.signature,
      `signature-${approverId}`,
    );

    approveBirdsApproval({
      batch_no: batchEntry.batch_no,
      approver_name: approverName,
      signatureFile,
    })
      .unwrap()
      .then(() => {
        setConfirmOpen(false);
        onApprove?.(batchEntry);
      })
      .catch((err) => {
        console.error("Acknowledge failed:", err);
      });
  };

  const handleOpenReject = () => {
    setRejectOpen(true);
  };

  const handleCloseReject = () => {
    if (isRejecting) return;
    setRejectOpen(false);
  };

  const handleConfirmReject = (remarks) => {
    if (!batchEntry) return;
    const trimmedRemarks = (remarks ?? "").trim();
    if (!trimmedRemarks) return;

    const loggedInUser = getLoggedInUser();
    const approverId =
      currentUser?.id ?? loggedInUser?.id ?? batchEntry.user_id;

    rejectBirdsApproval({
      batch_no: batchEntry.batch_no,
      assessor_id: approverId,
      remarks: trimmedRemarks,
    })
      .unwrap()
      .then(() => {
        setRejectOpen(false);
        onReject?.(batchEntry);
      })
      .catch((err) => console.error("Reject failed:", err));
  };

  return (
    <Dialog
      open={open}
      onClose={(_, reason) => {
        if (reason === "backdropClick") return;
        if (isBusy) return;
        onClose();
      }}
      disableEscapeKeyDown
      maxWidth="lg"
      fullWidth
      PaperProps={{ className: "birdsam__paper" }}>
      <div className="birdsam__header">
        <div className="birdsam__header-title">
          <GppMaybeIcon className="birdsam__header-icon" />
          <span>Acknowledgement Details</span>
        </div>
        <span className="birdsam__batch-label">
          {batchEntry.checklist_name ?? "—"} —{" "}
          {batchEntry.period_display ?? "—"} ({batchEntry.month_display ?? "—"}/
          {new Date(batchEntry.start_at).getFullYear()})
        </span>
        <IconButton
          size="small"
          className="birdsam__close"
          onClick={onClose}
          disabled={isBusy}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </div>

      <DialogContent className="birdsam__content">
        <div className="birdsam__section">
          <div className="birdsam__section-header">Bird Inspection</div>
          <div className="birdsam__table-scroll">
            <table className="birdsam__grid-table">
              <thead>
                <tr className="birdsam__thead-row">
                  <th className="birdsam__th birdsam__th--area">
                    Inspection Areas
                  </th>
                  <th
                    className="birdsam__th birdsam__th--group"
                    colSpan={INFESTATION_LEVELS.length}>
                    Infestation Level
                  </th>
                  <th className="birdsam__th birdsam__th--group">
                    Treatment / Action Dose
                  </th>
                  <th className="birdsam__th birdsam__th--group">
                    Presence of Feed/RM Wastage
                  </th>
                  <th className="birdsam__th birdsam__th--group">
                    Identify Entry Points
                  </th>
                  <th className="birdsam__th birdsam__th--group">Attachment</th>
                </tr>
                <tr className="birdsam__thead-row birdsam__thead-row--sub">
                  <th className="birdsam__th birdsam__th--area-placeholder" />
                  {INFESTATION_LEVELS.map((lvl) => (
                    <th key={lvl} className="birdsam__th birdsam__th--col">
                      {lvl}
                    </th>
                  ))}
                  <th className="birdsam__th birdsam__th--col birdsam__th--wide" />
                  <th className="birdsam__th birdsam__th--col birdsam__th--wide" />
                  <th className="birdsam__th birdsam__th--col birdsam__th--wide" />
                  <th className="birdsam__th birdsam__th--col birdsam__th--wide" />
                </tr>
              </thead>
              <tbody>
                {inspectionAreas.map((areaName) => {
                  const infestation = getResponseValue(
                    responses,
                    areaName,
                    "infestation_level",
                  );
                  const treatment = getResponseValue(
                    responses,
                    areaName,
                    "treatment_dose",
                  );
                  const entryPoints = getResponseValue(
                    responses,
                    areaName,
                    "entry_points",
                  );
                  const wastage = getWastage(responses, areaName);
                  const areaImages = getResponseImages(responses, areaName);

                  return (
                    <tr key={areaName} className="birdsam__tr">
                      <td className="birdsam__td birdsam__td--area-name">
                        {areaName}
                      </td>
                      {INFESTATION_LEVELS.map((lvl) => (
                        <td
                          key={lvl}
                          className="birdsam__td birdsam__td--radio">
                          <label className="birdsam__radio-label">
                            <input
                              type="radio"
                              checked={infestation === lvl}
                              readOnly
                              disabled
                              className="birdsam__radio-input"
                            />
                            <span className="birdsam__radio-box" />
                          </label>
                        </td>
                      ))}
                      <td className="birdsam__td birdsam__td--text">
                        <span className="birdsam__text-display">
                          {treatment || "—"}
                        </span>
                      </td>
                      <td className="birdsam__td birdsam__td--text">
                        <span className="birdsam__text-display">{wastage}</span>
                      </td>
                      <td className="birdsam__td birdsam__td--text">
                        <span className="birdsam__text-display">
                          {entryPoints || "—"}
                        </span>
                      </td>
                      <td className="birdsam__td birdsam__td--attachment">
                        {areaImages.length > 0 ? (
                          <div className="birdsam__attach-file-list">
                            {areaImages.map((url, i) => (
                              <div key={i} className="birdsam__attach-file-row">
                                <Tooltip
                                  title={getAttachmentFilename(url, i)}
                                  placement="top">
                                  <span className="birdsam__attach-file-name">
                                    {getAttachmentFilename(url, i)}
                                  </span>
                                </Tooltip>
                                <Tooltip title="View photo" placement="top">
                                  <IconButton
                                    size="small"
                                    className="birdsam__attach-eye"
                                    onClick={() => openPreview(areaImages, i)}>
                                    <VisibilityIcon sx={{ fontSize: 13 }} />
                                  </IconButton>
                                </Tooltip>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="birdsam__no-attach">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="birdsam__section birdsam__section--others">
          <div className="birdsam__section-header">Others</div>
          <div className="birdsam__others-body">
            <div className="birdsam__others-field">
              <span className="birdsam__others-label">Date</span>
              <span className="birdsam__text-display">
                {batchEntry.start_at
                  ? new Date(batchEntry.start_at).toLocaleDateString("en-PH", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "—"}
              </span>
            </div>
            <div className="birdsam__others-field">
              <span className="birdsam__others-label">Remarks</span>
              <span className="birdsam__text-display">
                {batchEntry.remarks || "—"}
              </span>
            </div>
          </div>
        </div>

        {hasSignatories && (
          <div className="birdsam__signatories-row">
            {hasSubmitter && (
              <div className="birdsam__signatory-item">
                <span className="birdsam__signatory-label">Submitted by:</span>
                {submitterSignature ? (
                  <div className="birdsam__signatory-img-box">
                    <img
                      src={submitterSignature}
                      alt="submitted-by"
                      className="birdsam__signatory-img"
                    />
                  </div>
                ) : (
                  <div className="birdsam__signatory-img-box birdsam__signatory-img-box--empty" />
                )}
                {submitterName && (
                  <span className="birdsam__signatory-name">
                    {submitterName}
                  </span>
                )}
              </div>
            )}
            {hasEvaluator && (
              <div className="birdsam__signatory-item">
                <span className="birdsam__signatory-label">
                  Acknowledged by:
                </span>
                <div className="birdsam__signatory-img-box">
                  <img
                    src={evaluatorSignature}
                    alt="acknowledged-by"
                    className="birdsam__signatory-img"
                  />
                </div>
                {evaluatorName && (
                  <span className="birdsam__signatory-name">
                    {evaluatorName}
                  </span>
                )}
              </div>
            )}
            {signatory2 && (
              <div className="birdsam__signatory-item">
                <span className="birdsam__signatory-label">Noted by:</span>
                {signatory2.image ? (
                  <div className="birdsam__signatory-img-box">
                    <img
                      src={signatory2.image}
                      alt="noted-by"
                      className="birdsam__signatory-img"
                    />
                  </div>
                ) : (
                  <div className="birdsam__signatory-img-box birdsam__signatory-img-box--empty" />
                )}
                {signatory2.name && (
                  <span className="birdsam__signatory-name">
                    {signatory2.name}
                  </span>
                )}
              </div>
            )}
            {signatory3 && (
              <div className="birdsam__signatory-item">
                <span className="birdsam__signatory-label">Reviewed by:</span>
                {signatory3.image ? (
                  <div className="birdsam__signatory-img-box">
                    <img
                      src={signatory3.image}
                      alt="reviewed-by"
                      className="birdsam__signatory-img"
                    />
                  </div>
                ) : (
                  <div className="birdsam__signatory-img-box birdsam__signatory-img-box--empty" />
                )}
                {signatory3.name && (
                  <span className="birdsam__signatory-name">
                    {signatory3.name}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>

      <DialogActions className="birdsam__footer">
        <Button
          variant="text"
          onClick={onClose}
          disabled={isBusy}
          className="birdsam__btn-close">
          CLOSE
        </Button>
        <Button
          variant="outlined"
          color="error"
          startIcon={<CancelIcon sx={{ fontSize: 16 }} />}
          onClick={handleOpenReject}
          disabled={isBusy}
          className="birdsam__btn-reject">
          REJECT
        </Button>
        <Button
          variant="contained"
          startIcon={<CheckCircleIcon sx={{ fontSize: 16 }} />}
          onClick={handleAcknowledgeClick}
          disabled={isBusy}
          className="birdsam__btn-approve">
          {isApproving ? "SUBMITTING…" : "ACKNOWLEDGE"}
        </Button>
      </DialogActions>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmAcknowledge}
        title="Acknowledge this report?"
        message="This action will mark the report as acknowledged and cannot be undone."
        confirmLabel="Acknowledge"
        cancelLabel="Cancel"
        isLoading={isApproving}
        confirmVariant="primary"
      />

      <COBSImagePreviewDialog
        open={previewState.open}
        onClose={closePreview}
        images={previewState.images}
        initialIndex={previewState.index}
      />

      <ConfirmDialog
        open={rejectOpen}
        onClose={handleCloseReject}
        onConfirm={handleConfirmReject}
        title="Reject this report?"
        message={`You are about to reject Batch #${batchEntry.batch_no} — ${batchEntry.checklist_name ?? "—"}. Please provide a reason. This action cannot be undone.`}
        confirmLabel="REJECT"
        cancelLabel="Cancel"
        isLoading={isRejecting}
        confirmVariant="danger"
        showRemarksField
        remarksLabel="Remarks"
        remarksPlaceholder="Enter the reason for rejection"
        remarksRequired
      />
    </Dialog>
  );
};

export default BirdsApprovalModal;
