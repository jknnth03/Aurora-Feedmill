import { useState, useEffect } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import CloseIcon from "@mui/icons-material/Close";
import GppMaybeIcon from "@mui/icons-material/GppMaybe";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import ImageIcon from "@mui/icons-material/Image";
import DrawIcon from "@mui/icons-material/Draw";
import ChecklistIcon from "@mui/icons-material/Checklist";
import COBSApprovalImagePreviewDialog from "./COBSApprovalImagePreviewDialog";
import ConfirmDialog from "../../../reusable-components/comfirm-dialog/ConfirmDialog";
import COBSStartCheckingDialog from "../../cobs/COBSStartCheckingDialog";
import {
  useApproveCobApprovalMutation,
  useRejectCobApprovalMutation,
} from "../../../features/api/approval/cobsApproval";
import "./COBSApprovalModal.scss";

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatTime = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d)) return "—";
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getMonthYearFromEntry = (entry) => {
  const raw = entry?.start_at;
  if (!raw) return { month: undefined, year: undefined };
  const d = new Date(raw);
  if (isNaN(d)) return { month: undefined, year: undefined };
  return { month: d.getMonth() + 1, year: d.getFullYear() };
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

const COBSApprovalModal = ({
  open,
  onClose,
  batchEntry = null,
  onApprove,
  onReject,
}) => {
  const [previewState, setPreviewState] = useState({
    open: false,
    images: [],
    index: 0,
  });
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [signaturePreview, setSignaturePreview] = useState(null);
  const [viewChecklistOpen, setViewChecklistOpen] = useState(false);
  const [isAcknowledging, setIsAcknowledging] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [isRejectingFlow, setIsRejectingFlow] = useState(false);

  const [approveCobApproval, { isLoading: isApproving }] =
    useApproveCobApprovalMutation();
  const [rejectCobApproval, { isLoading: isRejecting }] =
    useRejectCobApprovalMutation();

  useEffect(() => {
    if (!open) {
      setIsAcknowledging(false);
      setIsRejectingFlow(false);
      setRejectDialogOpen(false);
    }
  }, [open]);

  if (!batchEntry) return null;

  const isBusy =
    isApproving || isAcknowledging || isRejecting || isRejectingFlow;

  const steps = batchEntry.steps ?? [];
  const evaluateStep = steps.find((s) => s.type === "evaluate");
  const approveSteps = steps
    .filter((s) => s.type === "approve")
    .sort((a, b) => a.order - b.order);

  const evaluator = getStepAssignee(evaluateStep);
  const approver1 = getStepAssignee(approveSteps[0]);
  const approver2 = getStepAssignee(approveSteps[1]);

  const signatureDataUrl = evaluator?.signature_image ?? null;
  const signatoryName = evaluator?.name ?? null;

  const submitterName = batchEntry.user ?? null;
  const submitterSignature = batchEntry.user_signatory ?? null;

  const signatory2 =
    approver1 && hasApproved(approver1)
      ? { name: approver1.name, approve_image: approver1.signature_image }
      : null;
  const signatory3 =
    approver2 && hasApproved(approver2)
      ? { name: approver2.name, assess_image: approver2.signature_image }
      : null;

  const allImages = batchEntry.responses
    ? batchEntry.responses
        .filter((r) => r.response !== null && r.response !== undefined)
        .flatMap((r) => r.images || [])
    : [];

  const totalAllocation = batchEntry.score_breakdown
    ? batchEntry.score_breakdown.reduce(
        (sum, s) => sum + (s.allocation ?? 0),
        0,
      )
    : 100;

  const scorePercent =
    totalAllocation > 0
      ? ((batchEntry.score / totalAllocation) * 100).toFixed(2)
      : "0.00";

  const openPreview = (imgs, idx) =>
    setPreviewState({ open: true, images: imgs, index: idx });
  const closePreview = () => setPreviewState((p) => ({ ...p, open: false }));

  const handleAcknowledge = () => {
    if (!batchEntry) return;
    setIsAcknowledging(true);
    setConfirmDialogOpen(false);

    const loggedInUser = getLoggedInUser();
    console.log("loggedInUser:", loggedInUser);
    console.log("signature present:", Boolean(loggedInUser?.signature));
    const approverId = batchEntry.approver_id ?? loggedInUser?.id ?? 1;
    const approverName =
      batchEntry.approver ??
      `${loggedInUser?.first_name ?? ""} ${loggedInUser?.last_name ?? ""}`.trim();
    const signatureFile = dataUrlToFile(
      loggedInUser?.signature,
      `signature-${approverId}`,
    );
    console.log("signatureFile:", signatureFile);

    approveCobApproval({
      batch_no: batchEntry.batch_no,
      approver_name: approverName,
      signatureFile,
    })
      .unwrap()
      .then(() => {
        onApprove?.(batchEntry);
      })
      .catch((err) => {
        console.error("Acknowledge failed:", err);
        setIsAcknowledging(false);
      });
  };

  const handleOpenReject = () => {
    setRejectDialogOpen(true);
  };

  const handleCloseReject = () => {
    if (isBusy) return;
    setRejectDialogOpen(false);
  };

  const handleReject = (remarks) => {
    if (!batchEntry) return;
    const trimmedRemarks = (remarks ?? "").trim();
    if (!trimmedRemarks) return;

    setIsRejectingFlow(true);
    setRejectDialogOpen(false);

    const loggedInUser = getLoggedInUser();
    const approverId = batchEntry.approver_id ?? loggedInUser?.id ?? 1;

    rejectCobApproval({
      batch_no: batchEntry.batch_no,
      approver_id: approverId,
      remarks: trimmedRemarks,
    })
      .unwrap()
      .then(() => {
        onReject?.(batchEntry);
      })
      .catch((err) => {
        console.error("Reject failed:", err);
        setIsRejectingFlow(false);
      });
  };

  const handleImageClick = (index) => {
    openPreview(allImages, index);
  };

  const handleClose = () => {
    if (isBusy) return;
    onClose();
  };

  const hasSignature = !!signatureDataUrl;
  const hasSubmitter = !!submitterName || !!submitterSignature;
  const hasSignatories =
    signatory2 || signatory3 || hasSignature || hasSubmitter;

  const { month: checklistMonth, year: checklistYear } =
    getMonthYearFromEntry(batchEntry);

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === "backdropClick") return;
          handleClose();
        }}
        disableEscapeKeyDown
        maxWidth="md"
        fullWidth
        PaperProps={{ className: "cobsam__paper" }}>
        <div className="cobsam__header">
          <div className="cobsam__header-title">
            <GppMaybeIcon className="cobsam__header-icon" />
            <span>Acknowledgement Details</span>
          </div>
          <span className="cobsam__batch-label">
            Batch #{batchEntry.batch_no} — {batchEntry.unit ?? "—"}
          </span>
          <IconButton
            size="small"
            className="cobsam__close"
            onClick={handleClose}
            disabled={isBusy}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>

        <DialogContent className="cobsam__content">
          {isAcknowledging || isRejectingFlow ? (
            <div className="cobsam__skeleton-wrap">
              <div className="cobsam__skeleton-block cobsam__skeleton-block--details" />
              <div className="cobsam__skeleton-block cobsam__skeleton-block--sm" />
              <div className="cobsam__skeleton-block cobsam__skeleton-block--sm" />
              <div className="cobsam__skeleton-block cobsam__skeleton-block--sm" />
              <div className="cobsam__skeleton-row-group">
                <div className="cobsam__skeleton-block cobsam__skeleton-block--half" />
                <div className="cobsam__skeleton-block cobsam__skeleton-block--half" />
              </div>
              <div className="cobsam__skeleton-block cobsam__skeleton-block--signature" />
            </div>
          ) : (
            <>
              <div className="cobsam__body">
                <div className="cobsam__details-card">
                  <p className="cobsam__details-title">Details</p>
                  <div className="cobsam__details-grid">
                    <div className="cobsam__details-col">
                      <div className="cobsam__detail-row">
                        <span className="cobsam__detail-label">Date:</span>
                        <span className="cobsam__detail-value cobsam__detail-value--accent">
                          {formatDate(batchEntry.start_at)}
                        </span>
                      </div>
                      <div className="cobsam__detail-row">
                        <span className="cobsam__detail-label">Time in:</span>
                        <span className="cobsam__detail-value cobsam__detail-value--accent">
                          {formatTime(batchEntry.start_at)}
                        </span>
                      </div>
                    </div>
                    <div className="cobsam__details-col">
                      <div className="cobsam__detail-row">
                        <span className="cobsam__detail-label">Time out:</span>
                        <span className="cobsam__detail-value cobsam__detail-value--accent">
                          {formatTime(batchEntry.end_at)}
                        </span>
                      </div>
                      <div className="cobsam__detail-row">
                        <span className="cobsam__detail-label">Unit:</span>
                        <span className="cobsam__detail-value cobsam__detail-value--accent">
                          {batchEntry.unit || "—"}
                        </span>
                      </div>
                    </div>
                    <div className="cobsam__details-col">
                      <div className="cobsam__detail-row">
                        <span className="cobsam__detail-label">QA Name:</span>
                        <span className="cobsam__detail-value cobsam__detail-value--accent">
                          {batchEntry.user || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="cobsam__section-card">
                  <p className="cobsam__section-label">Good Points</p>
                  <div className="cobsam__section-body">
                    {batchEntry.good_points ? (
                      <p className="cobsam__section-text">
                        {batchEntry.good_points}
                      </p>
                    ) : (
                      <span className="cobsam__empty">—</span>
                    )}
                  </div>
                </div>

                <div className="cobsam__section-card">
                  <p className="cobsam__section-label">Remarks</p>
                  <div className="cobsam__section-body">
                    {batchEntry.remarks ? (
                      <p className="cobsam__section-text">
                        {batchEntry.remarks}
                      </p>
                    ) : (
                      <span className="cobsam__empty">—</span>
                    )}
                  </div>
                </div>

                <div className="cobsam__section-card">
                  <p className="cobsam__section-label">Temporal Audit</p>
                  <div className="cobsam__section-body">
                    <p className="cobsam__section-text">
                      {batchEntry.temporal_audit || "—"}
                    </p>
                  </div>
                </div>

                <div className="cobsam__bottom-row">
                  <div className="cobsam__section-card cobsam__score-card">
                    <p className="cobsam__section-label">Score Summary</p>
                    <div className="cobsam__section-body">
                      {batchEntry.score_breakdown &&
                        batchEntry.score_breakdown.map((s, i) => (
                          <div key={i} className="cobsam__score-row">
                            <span className="cobsam__score-category">
                              {s.category}
                            </span>
                            <span className="cobsam__score-value">
                              {s.score.toFixed(2)} / {s.allocation.toFixed(2)}{" "}
                              <span className="cobsam__score-pct">
                                ({s.percentage.toFixed(2)}%)
                              </span>
                            </span>
                          </div>
                        ))}
                      <div className="cobsam__score-divider" />
                      <div className="cobsam__score-total-row">
                        <span className="cobsam__score-total-label">
                          Total —
                        </span>
                        <span className="cobsam__score-total-value">
                          {batchEntry.score}
                        </span>
                        <span className="cobsam__score-total-pct">
                          {scorePercent}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="cobsam__section-card cobsam__attach-card">
                    <p className="cobsam__section-label">Attachment</p>
                    <div className="cobsam__attach-body">
                      {allImages.length === 0 ? (
                        <div className="cobsam__attach-empty">
                          <ImageIcon className="cobsam__attach-icon" />
                          <span>No Photo Attachments</span>
                        </div>
                      ) : (
                        <div className="cobsam__attach-grid">
                          {allImages.map((url, i) => (
                            <Tooltip key={i} title="View image" placement="top">
                              <img
                                src={url}
                                alt={`attachment-${i}`}
                                className="cobsam__attach-thumb"
                                onClick={() => handleImageClick(i)}
                              />
                            </Tooltip>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {hasSignatories && (
                <div className="cobsam__signatories-row">
                  {hasSubmitter && (
                    <div className="cobsam__signatory-item">
                      <span className="cobsam__signatory-label">
                        Submitted by:
                      </span>
                      {submitterSignature ? (
                        <Tooltip title="View signature" placement="top">
                          <div
                            className="cobsam__signatory-img-box cobsam__signatory-img-box--clickable"
                            onClick={() =>
                              setSignaturePreview({
                                src: submitterSignature,
                                name: submitterName,
                                role: "Submitted by",
                              })
                            }>
                            <img
                              src={submitterSignature}
                              alt="submitted-by"
                              className="cobsam__signatory-img"
                            />
                          </div>
                        </Tooltip>
                      ) : (
                        <div className="cobsam__signatory-img-box cobsam__signatory-img-box--empty" />
                      )}
                      {submitterName && (
                        <span className="cobsam__signatory-name">
                          {submitterName}
                        </span>
                      )}
                    </div>
                  )}
                  {hasSignature && (
                    <div className="cobsam__signatory-item">
                      <span className="cobsam__signatory-label">
                        Acknowledged by:
                      </span>
                      <Tooltip title="View signature" placement="top">
                        <div
                          className="cobsam__signatory-img-box cobsam__signatory-img-box--clickable"
                          onClick={() =>
                            setSignaturePreview({
                              src: signatureDataUrl,
                              name: signatoryName,
                              role: "Acknowledged by",
                            })
                          }>
                          <img
                            src={signatureDataUrl}
                            alt="acknowledged-by"
                            className="cobsam__signatory-img"
                          />
                        </div>
                      </Tooltip>
                      {signatoryName && (
                        <span className="cobsam__signatory-name">
                          {signatoryName}
                        </span>
                      )}
                    </div>
                  )}
                  {signatory2 && (
                    <div className="cobsam__signatory-item">
                      <span className="cobsam__signatory-label">
                        Reviewed by:
                      </span>
                      {signatory2.approve_image ? (
                        <div className="cobsam__signatory-img-box">
                          <img
                            src={signatory2.approve_image}
                            alt="reviewed-by"
                            className="cobsam__signatory-img"
                          />
                        </div>
                      ) : (
                        <div className="cobsam__signatory-img-box cobsam__signatory-img-box--empty" />
                      )}
                      {signatory2.name && (
                        <span className="cobsam__signatory-name">
                          {signatory2.name}
                        </span>
                      )}
                    </div>
                  )}
                  {signatory3 && (
                    <div className="cobsam__signatory-item">
                      <span className="cobsam__signatory-label">Noted by:</span>
                      {signatory3.assess_image ? (
                        <div className="cobsam__signatory-img-box">
                          <img
                            src={signatory3.assess_image}
                            alt="noted-by"
                            className="cobsam__signatory-img"
                          />
                        </div>
                      ) : (
                        <div className="cobsam__signatory-img-box cobsam__signatory-img-box--empty" />
                      )}
                      {signatory3.name && (
                        <span className="cobsam__signatory-name">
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

        <DialogActions className="cobsam__footer">
          <Button
            variant="text"
            onClick={handleClose}
            disabled={isBusy}
            className="cobsam__btn-close">
            CLOSE
          </Button>
          <div className="cobsam__footer-right">
            <Button
              variant="outlined"
              startIcon={<ChecklistIcon sx={{ fontSize: 16 }} />}
              onClick={() => setViewChecklistOpen(true)}
              disabled={isBusy}
              className="cobsam__btn-view-checklist">
              VIEW CHECKLIST
            </Button>
            {/* REJECT button temporarily hidden — not needed yet.
                Uncomment this block to bring it back. The handlers,
                mutation, and reject ConfirmDialog below are still intact.
            <Button
              variant="outlined"
              startIcon={<CancelIcon sx={{ fontSize: 16 }} />}
              onClick={handleOpenReject}
              disabled={isBusy}
              className="cobsam__btn-reject">
              REJECT
            </Button>
            */}
            <Button
              variant="contained"
              startIcon={<CheckCircleIcon sx={{ fontSize: 16 }} />}
              onClick={() => setConfirmDialogOpen(true)}
              disabled={isBusy}
              className="cobsam__btn-approve">
              {isBusy ? "SUBMITTING…" : "ACKNOWLEDGE"}
            </Button>
          </div>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleAcknowledge}
        title="Acknowledge this batch?"
        message={`You are about to acknowledge Batch #${batchEntry.batch_no} — ${batchEntry.unit ?? "—"}. This action cannot be undone.`}
        confirmLabel="ACKNOWLEDGE"
        cancelLabel="Cancel"
        isLoading={isBusy}
        confirmVariant="primary"
      />

      <ConfirmDialog
        open={rejectDialogOpen}
        onClose={handleCloseReject}
        onConfirm={handleReject}
        title="Reject this batch?"
        message={`You are about to reject Batch #${batchEntry.batch_no} — ${batchEntry.unit ?? "—"}. Please provide a reason. This action cannot be undone.`}
        confirmLabel="REJECT"
        cancelLabel="Cancel"
        isLoading={isBusy}
        confirmVariant="danger"
        showRemarksField
        remarksLabel="Remarks"
        remarksPlaceholder="Enter the reason for rejection"
        remarksRequired
      />

      <COBSStartCheckingDialog
        open={viewChecklistOpen}
        onClose={() => setViewChecklistOpen(false)}
        viewMode
        batchEntry={batchEntry}
        unitName={batchEntry?.unit}
        week={batchEntry?.week}
        month={checklistMonth}
        year={checklistYear}
        checklistId={batchEntry?.checklist_id ?? 1}
      />

      <COBSApprovalImagePreviewDialog
        open={previewState.open}
        onClose={closePreview}
        images={previewState.images}
        initialIndex={previewState.index}
      />

      <Dialog
        open={Boolean(signaturePreview)}
        onClose={() => setSignaturePreview(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ className: "cobsam__sig-preview-paper" }}>
        <div className="cobsam__sig-preview-header">
          <div className="cobsam__sig-preview-header-left">
            <DrawIcon className="cobsam__sig-preview-header-icon" />
            <span className="cobsam__sig-preview-title">Signature</span>
          </div>
          <IconButton
            size="small"
            className="cobsam__sig-preview-close"
            onClick={() => setSignaturePreview(null)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>
        <div className="cobsam__sig-preview-body">
          <div className="cobsam__sig-preview-frame">
            {signaturePreview?.src && (
              <img
                src={signaturePreview.src}
                alt="signature-preview"
                className="cobsam__sig-preview-img"
              />
            )}
          </div>
          {signaturePreview?.name && (
            <div className="cobsam__sig-preview-footer">
              <span className="cobsam__sig-preview-name">
                {signaturePreview.name}
              </span>
              <span className="cobsam__sig-preview-role">
                {signaturePreview.role}
              </span>
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
};

export default COBSApprovalModal;
