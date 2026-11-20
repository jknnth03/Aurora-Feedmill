import { useState, useEffect, useRef } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Skeleton from "@mui/material/Skeleton";
import CloseIcon from "@mui/icons-material/Close";
import ChecklistIcon from "@mui/icons-material/Checklist";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CameraAltIcon from "@mui/icons-material/CameraAlt";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import {
  useGetPestQuestionnaireQuery,
  useStorePestResponseMutation,
} from "../../features/api/pests/pestApi";
import { validateForm } from "./PestStartCheckingDialogValidation";
import ConfirmDialog from "../../reusable-components/comfirm-dialog/ConfirmDialog";
import COBSImagePreviewDialog from "../cobs/COBSImagePreviewDialog";
import "./PestStartCheckingDialog.scss";

const PEST_CHECKLIST_ID = 6;
const CRITICAL_THRESHOLD = 7;
const MAX_IMAGE_EDGE = 1600;
const IMAGE_QUALITY = 0.8;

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

const formatSlashDate = (raw) => {
  if (!raw) return null;
  const match = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[2]}/${match[3]}/${match[1]}`;
  const date = new Date(raw);
  if (isNaN(date)) return null;
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${m}/${d}/${date.getFullYear()}`;
};

const getTodayString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getPeriodStartDate = (period, month, year) => {
  if (!month || !year) return getTodayString();
  const mm = String(month).padStart(2, "0");
  const periodNum = parseInt(String(period).match(/\d+/)?.[0] ?? "1", 10);
  const day = periodNum === 1 ? "01" : "16";
  return `${year}-${mm}-${day}`;
};

const getGrade = (total) => {
  if (total <= 3) return { label: "Low", color: "#7bc67e" };
  if (total <= 6) return { label: "Moderate", color: "#4db6ac" };
  return { label: "Critical", color: "#1a237e" };
};

const getBarWidthPercent = (total) =>
  Math.min(Math.round((total / CRITICAL_THRESHOLD) * 100), 100);

const getAttachmentFilename = (url, i) => {
  if (!url) return `photo-${i + 1}`;
  return (
    decodeURIComponent(url.split("/").pop().split("?")[0]) || `photo-${i + 1}`
  );
};

const compressImage = async (file) => {
  if (!file.type?.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", IMAGE_QUALITY),
    );
    if (!blob) return file;
    const uniqueName =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    return new File([blob], `${uniqueName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
};

const normalizeExistingImages = (images = [], imageIds = []) =>
  (images ?? []).map((img, i) =>
    typeof img === "string"
      ? { id: imageIds?.[i] ?? null, url: img }
      : {
          id: img?.id ?? img?.image_id ?? null,
          url: img?.url ?? img?.path ?? img?.image_url ?? "",
        },
  );

const buildDraftGrid = (questionnaireData, responses = []) => {
  const pestGrid = {};
  const otherObservations = {};
  const existingImages = {};

  const inspectionAreas =
    questionnaireData?.items?.find((s) => s.name === "Inspection Areas")
      ?.items ?? [];
  const pests =
    questionnaireData?.items?.find((s) => s.name === "Pest")?.items ?? [];

  responses.forEach((resp) => {
    const raw = resp?.response ?? resp;
    const areaName = raw?.inspection_area ?? "";
    const pestList = raw?.pests ?? [];
    pestList.forEach((p) => {
      const pestName = typeof p === "string" ? p : p.name;
      const key = `${areaName}__${pestName}`;
      pestGrid[key] =
        typeof p === "object" && p.score != null ? String(p.score) : "";
    });
    const obsItems = raw?.other_obervation ?? raw?.other_observations ?? [];
    if (Array.isArray(obsItems)) {
      obsItems.forEach(({ name, score }) => {
        otherObservations[`${areaName}__${name}`] = score ?? "";
      });
    } else {
      Object.entries(obsItems).forEach(([k, v]) => {
        otherObservations[`${areaName}__${k}`] = v ?? "";
      });
    }
    const imgs =
      resp?.image_items ??
      raw?.image_items ??
      resp?.images ??
      raw?.images ??
      [];
    const imgIds = resp?.image_ids ?? raw?.image_ids ?? [];
    if (Array.isArray(imgs) && imgs.length > 0) {
      existingImages[areaName] = normalizeExistingImages(imgs, imgIds);
    }
  });

  const initialGrid = {};
  inspectionAreas.forEach((area) => {
    pests.forEach((pest) => {
      const key = `${area.name}__${pest.name}`;
      initialGrid[key] = pestGrid[key] ?? "";
    });
  });

  return { pestGrid: initialGrid, otherObservations, existingImages };
};

const RequiredStar = () => <span className="pest-sc__required">*</span>;

const skeletonSx = {
  bgcolor: "rgba(230, 100, 20, 0.10)",
  borderRadius: "6px",
  "&::after": {
    background:
      "linear-gradient(90deg, transparent, rgba(230, 100, 20, 0.07), transparent)",
  },
};

const PestStartCheckingDialog = ({
  open,
  onClose,
  onSuccess,
  unitName,
  period,
  month,
  year,
  checklistId = PEST_CHECKLIST_ID,
  checklistCreatedAt,
  unitId,
  evaluatorId,
  approverId,
  viewMode = false,
  continueMode = false,
  editMode = false,
  rejection = null,
  batchEntry = null,
}) => {
  const [pestGrid, setPestGrid] = useState({});
  const [otherObservations, setOtherObservations] = useState({});
  const [images, setImages] = useState({});
  const [existingImages, setExistingImages] = useState({});
  const [remarks, setRemarks] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewState, setPreviewState] = useState({
    open: false,
    images: [],
    index: 0,
  });

  const firstErrorRef = useRef(null);
  const cameraInputRefs = useRef({});
  const galleryInputRefs = useRef({});

  const isContinueLike = continueMode || editMode;

  const { data, isFetching } = useGetPestQuestionnaireQuery(checklistId, {
    skip: !open,
  });
  const [storePestResponse, { isLoading }] = useStorePestResponseMutation();

  const questionnaireData = data?.data;
  const inspectionAreas =
    questionnaireData?.items?.find((s) => s.name === "Inspection Areas")
      ?.items ?? [];
  const pests =
    questionnaireData?.items?.find((s) => s.name === "Pest")?.items ?? [];
  const otherObsItems =
    questionnaireData?.items?.find((s) => s.name === "Other Observation")
      ?.items ?? [];

  const obsFieldErrors = Object.keys(errors).filter((key) =>
    key.startsWith("obs__"),
  );
  const otherFieldErrorCount = Object.keys(errors).filter(
    (key) => !key.startsWith("obs__") && key !== "_submit",
  ).length;
  const errorCount = obsFieldErrors.length + otherFieldErrorCount;

  const preparedName = batchEntry?.user ?? null;
  const preparedSignature = batchEntry?.user_signatory ?? null;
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

  const getDisplayDate = () =>
    batchEntry?.date ?? checklistCreatedAt ?? batchEntry?.start_at ?? null;

  const headerDate =
    (viewMode
      ? formatSlashDate(getDisplayDate())
      : formatSlashDate(getTodayString())) ?? `${month}/${year}`;

  const getPestTotalScore = (pestName) => {
    return inspectionAreas.reduce((sum, area) => {
      const val = pestGrid[`${area.name}__${pestName}`];
      return sum + (val !== "" && val != null ? Number(val) : 0);
    }, 0);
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

  useEffect(() => {
    if (viewMode) return;
    if (!open) return;
    setErrors({});
    setSubmitAttempted(false);
    setRemarks("");
    setNotes("");
  }, [open, viewMode]);

  useEffect(() => {
    if (!open || viewMode) return;
    if (isContinueLike && batchEntry && questionnaireData) {
      const {
        pestGrid: draftGrid,
        otherObservations: draftObs,
        existingImages: draftImages,
      } = buildDraftGrid(questionnaireData, batchEntry.responses ?? []);
      setPestGrid(draftGrid);
      setOtherObservations(draftObs);
      setExistingImages(draftImages);
      setImages({});
      setRemarks(batchEntry.remarks ?? "");
      setNotes(batchEntry.notes ?? "");
    } else if (!isContinueLike) {
      const initialGrid = {};
      inspectionAreas.forEach((area) => {
        pests.forEach((pest) => {
          initialGrid[`${area.name}__${pest.name}`] = "";
        });
      });
      setPestGrid(initialGrid);
      setOtherObservations({});
      setImages({});
      setExistingImages({});
      setRemarks("");
      setNotes("");
    }
  }, [open, continueMode, editMode, batchEntry, questionnaireData, viewMode]);

  useEffect(() => {
    if (submitAttempted && firstErrorRef.current) {
      firstErrorRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [errors, submitAttempted]);

  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handlePestScoreChange = (areaName, pestName, value) => {
    if (value !== "" && !/^\d*$/.test(value)) return;
    const key = `${areaName}__${pestName}`;
    setPestGrid((prev) => ({ ...prev, [key]: value }));
    clearFieldError(`grid__${key}`);
  };

  const handleObsToggle = (areaName, itemName, subName) => {
    const key = `${areaName}__${itemName}`;
    setOtherObservations((prev) => ({ ...prev, [key]: subName }));
    clearFieldError(`obs__${areaName}__${itemName}`);
  };

  const isSelectAllChecked = (itemName, subName) =>
    inspectionAreas.length > 0 &&
    inspectionAreas.every(
      (area) => otherObservations[`${area.name}__${itemName}`] === subName,
    );

  const handleSelectAllObs = (itemName, subName) => {
    setOtherObservations((prev) => {
      const next = { ...prev };
      inspectionAreas.forEach((area) => {
        next[`${area.name}__${itemName}`] = subName;
      });
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      inspectionAreas.forEach((area) => {
        delete next[`obs__${area.name}__${itemName}`];
      });
      return next;
    });
  };

  const handleCameraCapture = (key, files) => {
    if (!files || files.length === 0) return;

    setImages((prev) => ({
      ...prev,
      [key]: [...(prev[key] ?? []), ...Array.from(files)],
    }));
  };

  const triggerCamera = (key) => {
    if (cameraInputRefs.current[key]) {
      cameraInputRefs.current[key].value = "";
    }
    cameraInputRefs.current[key]?.click();
  };

  const triggerGallery = (key) => {
    if (galleryInputRefs.current[key]) {
      galleryInputRefs.current[key].value = "";
    }
    galleryInputRefs.current[key]?.click();
  };

  const handleRemoveImage = (key, idx) =>
    setImages((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== idx),
    }));

  const handleRemoveExistingImage = (key, idx) =>
    setExistingImages((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== idx),
    }));

  const openPreview = (imgs, idx) =>
    setPreviewState({ open: true, images: imgs, index: idx });
  const closePreview = () => setPreviewState((p) => ({ ...p, open: false }));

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

  const buildFormData = async (isCompleted) => {
    const formData = new FormData();
    formData.append("checklist_id", checklistId);
    formData.append("unit_id", unitId ?? "");
    formData.append("evaluator_id", evaluatorId ?? "");
    formData.append("approver_id", approverId ?? "");
    formData.append("is_completed", isCompleted);
    formData.append("start_at", getPeriodStartDate(period, month, year));
    formData.append(
      "batch_no",
      isContinueLike ? (batchEntry?.batch_no ?? "") : "",
    );
    formData.append("date", getTodayString());
    formData.append("remarks", remarks);
    formData.append("notes", notes);

    let responseIndex = 0;
    for (const area of inspectionAreas) {
      const pestList = pests
        .filter((pest) => {
          const val = pestGrid[`${area.name}__${pest.name}`];
          return val !== "" && val != null;
        })
        .map((pest) => ({
          name: pest.name,
          score: Number(pestGrid[`${area.name}__${pest.name}`]),
        }));
      const obsMap = {};
      otherObsItems.forEach((item) => {
        const val = otherObservations[`${area.name}__${item.name}`];
        if (val) obsMap[item.name] = val;
      });
      formData.append(
        `response[${responseIndex}]`,
        JSON.stringify({
          inspection_area: area.name,
          pests: pestList,
          other_observations: obsMap,
        }),
      );

      if (editMode) {
        (existingImages[area.name] ?? []).forEach((img, keepIdx) => {
          if (img?.id !== null && img?.id !== undefined) {
            formData.append(
              `keep_image[${responseIndex}][${keepIdx}]`,
              String(img.id),
            );
          }
        });
      }

      const files = images[area.name] ?? [];
      for (let fileIdx = 0; fileIdx < files.length; fileIdx++) {
        const compressed = await compressImage(files[fileIdx]);
        formData.append(`image[${responseIndex}][${fileIdx}]`, compressed);
      }

      responseIndex++;
    }

    return formData;
  };

  const performSubmit = async (isCompleted) => {
    if (editMode) {
      const hasMissingImageId = Object.values(existingImages)
        .flat()
        .some((img) => img?.id === null || img?.id === undefined);
      if (hasMissingImageId) {
        setConfirmOpen(false);
        setErrors({
          _submit:
            "Unable to find the ID of one or more existing photos. Please contact the developer.",
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const formData = await buildFormData(isCompleted);
      const result = await storePestResponse(formData).unwrap();
      onSuccess?.(result);
      setConfirmOpen(false);
      window.__snackbar__?.enqueueSnackbar(
        result?.message ??
          (isCompleted
            ? "You successfully submitted the checklist!"
            : "You successfully saved your draft!"),
        { variant: "success" },
      );
      handleClose();
    } catch (err) {
      const message =
        err?.data?.message ?? "Something went wrong. Please try again.";
      setErrors({ _submit: message });
      setConfirmOpen(false);
      window.__snackbar__?.enqueueSnackbar(message, { variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (isCompleted) => {
    setSubmitAttempted(true);
    const { valid, errors: validationErrors } = await validateForm(
      isCompleted,
      {
        date: getTodayString(),
        pestGrid,
        otherObservations,
        questionnaireData,
      },
    );

    if (!valid) {
      setErrors(validationErrors);
      return;
    }

    if (isCompleted) {
      setConfirmOpen(true);
      return;
    }

    await performSubmit(isCompleted);
  };

  const handleConfirmSubmit = () => {
    performSubmit(1);
  };

  const handleClose = () => {
    if (!viewMode) {
      setPestGrid({});
      setOtherObservations({});
      setImages({});
      setExistingImages({});
      setRemarks("");
      setNotes("");
      setErrors({});
      setSubmitAttempted(false);
    }
    onClose();
  };

  const getDialogTitle = () => {
    if (viewMode) return "View Checklist";
    if (editMode) return "Edit Checklist";
    if (continueMode) return "Continue Checking";
    return "Start Checking";
  };

  let firstErrorSet = false;
  const getFirstErrorRef = (hasError) => {
    if (hasError && !firstErrorSet) {
      firstErrorSet = true;
      return firstErrorRef;
    }
    return null;
  };

  const graphPests = viewMode
    ? pests.map((pest) => ({
        name: pest.name,
        total: getViewPestTotalScore(pest.name),
      }))
    : pests.map((pest) => ({
        name: pest.name,
        total: getPestTotalScore(pest.name),
      }));

  const renderPhotoButtons = (editKey, iconSize) => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
      }}>
      <button
        type="button"
        className="pest-sc__attach-btn"
        onClick={() => triggerCamera(editKey)}>
        <CameraAltIcon sx={{ fontSize: iconSize }} />
        <span>Take photo</span>
      </button>
      <button
        type="button"
        className="pest-sc__attach-btn"
        onClick={() => triggerGallery(editKey)}>
        <PhotoLibraryIcon sx={{ fontSize: iconSize }} />
        <span>Gallery</span>
      </button>
    </div>
  );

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
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (!viewMode && reason === "backdropClick") return;
          handleClose();
        }}
        disableEscapeKeyDown={!viewMode}
        maxWidth="lg"
        fullWidth
        PaperProps={{ className: "pest-sc__paper" }}>
        <div className="pest-sc__header">
          <div className="pest-sc__header-title">
            <ChecklistIcon className="pest-sc__header-icon" />
            <span>{getDialogTitle()}</span>
          </div>
          <span className="pest-sc__name-value">
            {unitName} — {period} ({headerDate})
          </span>
          <IconButton
            size="small"
            className="pest-sc__close"
            onClick={handleClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>

        {viewMode && batchEntry && !isFetching && (
          <div className="pest-sc__info-strip">
            <div className="pest-sc__info-item">
              <span className="pest-sc__info-label">Date</span>
              <span className="pest-sc__info-value">
                {formatDateOnly(getDisplayDate())}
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

        {continueMode && batchEntry && !isFetching && (
          <div className="pest-sc__info-strip pest-sc__info-strip--draft">
            <div className="pest-sc__info-item">
              <span className="pest-sc__info-label">Draft by</span>
              <span className="pest-sc__info-value">
                {batchEntry.user ?? "—"}
              </span>
            </div>
            <div className="pest-sc__info-item">
              <span className="pest-sc__info-label">Started</span>
              <span className="pest-sc__info-value">
                {formatDateTime(batchEntry.start_at)}
              </span>
            </div>
          </div>
        )}

        {editMode && batchEntry && !isFetching && (
          <div className="pest-sc__info-strip pest-sc__info-strip--draft">
            <div className="pest-sc__info-item">
              <span className="pest-sc__info-label">Rejected by</span>
              <span className="pest-sc__info-value">
                {rejection?.rejection?.by ?? "—"}
              </span>
            </div>
            <div className="pest-sc__info-item">
              <span className="pest-sc__info-label">Step</span>
              <span className="pest-sc__info-value">
                {rejection?.rejection?.step ?? "—"}
              </span>
            </div>
            <div className="pest-sc__info-item">
              <span className="pest-sc__info-label">Reason</span>
              <span className="pest-sc__info-value">
                {rejection?.rejection?.reason ?? "—"}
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
                        <th
                          className="pest-sc__th pest-sc__th--area"
                          rowSpan={2}>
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
                          Other Observation {!viewMode && <RequiredStar />}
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
                        {otherObsItems.map((item, itemIdx) =>
                          item.sub_items?.map((sub, subIdx) => {
                            const isLastSub =
                              subIdx === item.sub_items.length - 1;
                            const addDivider = isLastSub;
                            return (
                              <th
                                key={`${item.name}__${sub.name}`}
                                className={`pest-sc__th pest-sc__th--col pest-sc__th--obs-sub${addDivider ? " pest-sc__th--divider" : ""}`}>
                                <div className="pest-sc__th-obs-group">
                                  {item.name}
                                </div>
                                <div className="pest-sc__th-obs-sub-row">
                                  <span className="pest-sc__th-obs-sub">
                                    {sub.name}
                                  </span>
                                  {!viewMode && (
                                    <button
                                      type="button"
                                      aria-label={`Select all ${sub.name}`}
                                      className={`pest-sc__select-all-check${isSelectAllChecked(item.name, sub.name) ? " pest-sc__select-all-check--checked" : ""}`}
                                      onClick={() =>
                                        handleSelectAllObs(item.name, sub.name)
                                      }
                                    />
                                  )}
                                </div>
                              </th>
                            );
                          }),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {inspectionAreas.map((area) => {
                        const viewImages = viewMode
                          ? getViewImages(area.name)
                          : [];
                        const fileList = !viewMode
                          ? (images[area.name] ?? [])
                          : [];
                        const existingFileList =
                          !viewMode && isContinueLike
                            ? (existingImages[area.name] ?? []).map(
                                (img) => img.url,
                              )
                            : [];

                        return (
                          <tr key={area.name} className="pest-sc__tr">
                            <td className="pest-sc__td pest-sc__td--area-name">
                              {area.name}
                            </td>
                            {pests.map((pest, idx) => {
                              const key = `${area.name}__${pest.name}`;
                              const hasError = !!errors[`grid__${key}`];
                              const val = viewMode
                                ? getViewGridValue(area.name, pest.name)
                                : (pestGrid[key] ?? "");
                              const isLastPest = idx === pests.length - 1;
                              return (
                                <td
                                  key={pest.name}
                                  ref={getFirstErrorRef(hasError)}
                                  className={`pest-sc__td pest-sc__td--input${hasError ? " pest-sc__td--error" : ""}${isLastPest ? " pest-sc__td--divider" : ""}`}>
                                  {viewMode ? (
                                    <span className="pest-sc__score-display">
                                      {val !== "" ? val : "—"}
                                    </span>
                                  ) : (
                                    <input
                                      type="number"
                                      min={0}
                                      className={`pest-sc__score-input${hasError ? " pest-sc__score-input--error" : ""}`}
                                      value={val}
                                      onChange={(e) =>
                                        handlePestScoreChange(
                                          area.name,
                                          pest.name,
                                          e.target.value,
                                        )
                                      }
                                      placeholder="0"
                                    />
                                  )}
                                </td>
                              );
                            })}
                            {otherObsItems.map((item, itemIdx) =>
                              item.sub_items?.map((sub, subIdx) => {
                                const obsKey = `${area.name}__${item.name}`;
                                const errorKey = `obs__${area.name}__${item.name}`;
                                const hasError = !!errors[errorKey];
                                const currentVal = viewMode
                                  ? getViewObsValue(area.name, item.name)
                                  : (otherObservations[obsKey] ?? null);
                                const checked = currentVal === sub.name;
                                const isLastSub =
                                  subIdx === item.sub_items.length - 1;
                                const addDivider = isLastSub;
                                const isFirstSub = subIdx === 0;
                                return (
                                  <td
                                    key={`${item.name}__${sub.name}`}
                                    ref={getFirstErrorRef(
                                      hasError && sub === item.sub_items[0],
                                    )}
                                    className={`pest-sc__td pest-sc__td--checkbox${hasError ? " pest-sc__td--error" : ""}${addDivider ? " pest-sc__td--divider" : ""}`}>
                                    <label
                                      className={`pest-sc__checkbox-label${viewMode ? " pest-sc__checkbox-label--readonly" : ""}`}>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={
                                          viewMode
                                            ? undefined
                                            : () =>
                                                handleObsToggle(
                                                  area.name,
                                                  item.name,
                                                  sub.name,
                                                )
                                        }
                                        readOnly={viewMode}
                                        disabled={viewMode}
                                        className="pest-sc__checkbox-input"
                                      />
                                      <span className="pest-sc__checkbox-box" />
                                    </label>
                                    {hasError && isFirstSub && (
                                      <span className="pest-sc__inline-error pest-sc__inline-error--cell">
                                        <ErrorOutlineIcon
                                          sx={{ fontSize: 10 }}
                                        />
                                        {errors[errorKey]}
                                      </span>
                                    )}
                                  </td>
                                );
                              }),
                            )}

                            <td className="pest-sc__td pest-sc__td--attachment">
                              {viewMode ? (
                                viewImages.length > 0 ? (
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
                                        <Tooltip
                                          title="View photo"
                                          placement="top">
                                          <IconButton
                                            size="small"
                                            className="pest-sc__attach-eye"
                                            onClick={() =>
                                              openPreview(viewImages, i)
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
                                  <span className="pest-sc__no-attach">—</span>
                                )
                              ) : (
                                <>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    style={{ display: "none" }}
                                    ref={(el) =>
                                      (cameraInputRefs.current[area.name] = el)
                                    }
                                    onChange={(e) =>
                                      handleCameraCapture(
                                        area.name,
                                        e.target.files,
                                      )
                                    }
                                  />
                                  <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    style={{ display: "none" }}
                                    ref={(el) =>
                                      (galleryInputRefs.current[area.name] = el)
                                    }
                                    onChange={(e) =>
                                      handleCameraCapture(
                                        area.name,
                                        e.target.files,
                                      )
                                    }
                                  />

                                  {existingFileList.length > 0 ||
                                  fileList.length > 0 ? (
                                    <div className="pest-sc__attach-list">
                                      {existingFileList.map((url, i) => (
                                        <div
                                          key={`existing-${i}`}
                                          className="pest-sc__attach-item">
                                          <Tooltip
                                            title={getAttachmentFilename(
                                              url,
                                              i,
                                            )}
                                            placement="top">
                                            <span className="pest-sc__attach-name">
                                              {getAttachmentFilename(url, i)}
                                            </span>
                                          </Tooltip>
                                          <Tooltip
                                            title="Preview"
                                            placement="top">
                                            <IconButton
                                              size="small"
                                              className="pest-sc__attach-eye"
                                              onClick={() =>
                                                openPreview(existingFileList, i)
                                              }>
                                              <VisibilityIcon
                                                sx={{ fontSize: 13 }}
                                              />
                                            </IconButton>
                                          </Tooltip>
                                          <IconButton
                                            size="small"
                                            className="pest-sc__attach-remove"
                                            onClick={() =>
                                              handleRemoveExistingImage(
                                                area.name,
                                                i,
                                              )
                                            }>
                                            <DeleteOutlineIcon
                                              sx={{ fontSize: 13 }}
                                            />
                                          </IconButton>
                                        </div>
                                      ))}

                                      {fileList.map((file, i) => (
                                        <div
                                          key={`new-${i}`}
                                          className="pest-sc__attach-item">
                                          <Tooltip
                                            title={file.name}
                                            placement="top">
                                            <span className="pest-sc__attach-name">
                                              {file.name}
                                            </span>
                                          </Tooltip>
                                          <Tooltip
                                            title="Preview"
                                            placement="top">
                                            <IconButton
                                              size="small"
                                              className="pest-sc__attach-eye"
                                              onClick={() => {
                                                const urls = (
                                                  images[area.name] ?? []
                                                ).map((f) =>
                                                  URL.createObjectURL(f),
                                                );
                                                openPreview(urls, i);
                                              }}>
                                              <VisibilityIcon
                                                sx={{ fontSize: 13 }}
                                              />
                                            </IconButton>
                                          </Tooltip>
                                          <IconButton
                                            size="small"
                                            className="pest-sc__attach-remove"
                                            onClick={() =>
                                              handleRemoveImage(area.name, i)
                                            }>
                                            <DeleteOutlineIcon
                                              sx={{ fontSize: 13 }}
                                            />
                                          </IconButton>
                                        </div>
                                      ))}
                                      {renderPhotoButtons(area.name, 13)}
                                    </div>
                                  ) : (
                                    renderPhotoButtons(area.name, 14)
                                  )}
                                </>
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
                    const grade = getGrade(total);
                    return (
                      <div key={name} className="pest-sc__graph-row">
                        <span className="pest-sc__graph-label">{name}</span>
                        <div className="pest-sc__graph-bar-track">
                          <div
                            className="pest-sc__graph-bar-fill"
                            style={{
                              width: `${getBarWidthPercent(total)}%`,
                              background: grade.color,
                            }}
                          />
                        </div>
                        <span className="pest-sc__graph-percent">{total}</span>
                      </div>
                    );
                  })}
                  <div className="pest-sc__graph-legend">
                    <span className="pest-sc__legend-item">
                      <span
                        className="pest-sc__legend-dot"
                        style={{ background: "#7bc67e" }}
                      />
                      Low (0–3 live insect sightings)
                    </span>
                    <span className="pest-sc__legend-item">
                      <span
                        className="pest-sc__legend-dot"
                        style={{ background: "#4db6ac" }}
                      />
                      Moderate (4–6 live insect sightings)
                    </span>
                    <span className="pest-sc__legend-item">
                      <span
                        className="pest-sc__legend-dot"
                        style={{ background: "#1a237e" }}
                      />
                      Critical (7 or more live insect sightings)
                    </span>
                  </div>
                </div>
              </div>

              <div className="pest-sc__section">
                <div className="pest-sc__section-header">Others</div>
                <div className="pest-sc__others-body">
                  <div className="pest-sc__others-field">
                    <span className="pest-sc__others-label">
                      Remarks for Observation
                    </span>
                    <div className="pest-sc__others-textarea-wrap">
                      <textarea
                        className="pest-sc__others-textarea"
                        placeholder="Type here"
                        value={viewMode ? (batchEntry?.remarks ?? "") : remarks}
                        onChange={
                          viewMode
                            ? undefined
                            : (e) => {
                                setRemarks(e.target.value);
                                clearFieldError("remarks");
                              }
                        }
                        readOnly={viewMode}
                        disabled={viewMode}
                        rows={4}
                      />
                    </div>
                    {errors.remarks && (
                      <span className="pest-sc__inline-error">
                        <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                        {errors.remarks}
                      </span>
                    )}
                  </div>

                  <div className="pest-sc__others-field">
                    <span className="pest-sc__others-label">Notes</span>
                    <div className="pest-sc__others-textarea-wrap">
                      <textarea
                        className="pest-sc__others-textarea"
                        placeholder="Type here"
                        value={viewMode ? (batchEntry?.notes ?? "") : notes}
                        onChange={
                          viewMode ? undefined : (e) => setNotes(e.target.value)
                        }
                        readOnly={viewMode}
                        disabled={viewMode}
                        rows={4}
                      />
                    </div>
                  </div>

                  {errors._submit && (
                    <span className="pest-sc__inline-error pest-sc__inline-error--block">
                      <ErrorOutlineIcon sx={{ fontSize: 13 }} />
                      {errors._submit}
                    </span>
                  )}
                </div>
              </div>

              {viewMode && hasSignatories && (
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
          {viewMode ? (
            <Button
              variant="text"
              onClick={handleClose}
              className="pest-sc__btn-close">
              CLOSE
            </Button>
          ) : (
            <>
              <div className="pest-sc__footer-left">
                {errorCount > 0 && (
                  <span className="pest-sc__error-summary">
                    <ErrorOutlineIcon sx={{ fontSize: 13 }} />
                    {errorCount} field{errorCount > 1 ? "s" : ""} need
                    {errorCount === 1 ? "s" : ""} attention
                  </span>
                )}
              </div>
              <div className="pest-sc__footer-right">
                <Button
                  variant="text"
                  onClick={handleClose}
                  disabled={isLoading || isSubmitting}
                  className="pest-sc__btn-close">
                  CLOSE
                </Button>
                {!editMode && (
                  <Button
                    variant="outlined"
                    onClick={() => handleSubmit(0)}
                    disabled={isLoading || isSubmitting}
                    className="pest-sc__btn-draft">
                    {isLoading || isSubmitting ? "Saving..." : "SAVE AS DRAFT"}
                  </Button>
                )}
                <Button
                  variant="contained"
                  onClick={() => handleSubmit(1)}
                  disabled={isLoading || isSubmitting}
                  className="pest-sc__btn-submit">
                  {isLoading || isSubmitting
                    ? editMode
                      ? "Re-submitting..."
                      : "Submitting..."
                    : editMode
                      ? "RE-SUBMIT"
                      : "SUBMIT"}
                </Button>
              </div>
            </>
          )}
        </DialogActions>
      </Dialog>

      <COBSImagePreviewDialog
        open={previewState.open}
        onClose={closePreview}
        images={previewState.images}
        initialIndex={previewState.index}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSubmit}
        title={
          editMode ? "Re-submit Pest Inspection?" : "Submit Pest Inspection?"
        }
        message={
          editMode
            ? "This will re-submit the corrected pest inspection checklist for approval."
            : "Once submitted, this checklist will be marked as completed and can no longer be edited."
        }
        confirmLabel={editMode ? "Re-submit" : "Submit"}
        cancelLabel="Cancel"
        isLoading={isSubmitting}
        confirmVariant="primary"
      />
    </>
  );
};

export default PestStartCheckingDialog;
