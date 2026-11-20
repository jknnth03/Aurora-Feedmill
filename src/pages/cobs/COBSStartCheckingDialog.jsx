import { Fragment, useState, useRef, useEffect } from "react";
import { useDispatch } from "react-redux";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Skeleton from "@mui/material/Skeleton";
import CloseIcon from "@mui/icons-material/Close";
import ChecklistIcon from "@mui/icons-material/Checklist";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import CameraAltIcon from "@mui/icons-material/CameraAlt";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import TimelineIcon from "@mui/icons-material/Timeline";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import DrawIcon from "@mui/icons-material/Draw";
import {
  cobsApi,
  useGetQuestionnaireQuery,
  useStoreCobBatchMutation,
  useAddAdditionalAttachmentMutation,
  useEvaluateResponseMutation,
} from "../../features/api/cobs/cobsApi";
import COBSImagePreviewDialog from "./COBSImagePreviewDialog";
import COBSAcknowledgementTimelineDialog from "./COBSAcknowledgementTimelineDialog";
import COBSSignatureDialog from "./COBSSignatureDialog";
import ConfirmDialog from "../../reusable-components/comfirm-dialog/ConfirmDialog";
import { getWeekDateRange } from "./cobsWeekUtils";

import "./COBSStartCheckingDialog.scss";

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

const MAX_IMAGE_EDGE = 1600;
const IMAGE_QUALITY = 0.8;

const getKey = (categoryName, itemName, itemIndex, subItemIndex) =>
  `${categoryName}__${itemName}__${itemIndex}__${subItemIndex}`;

const getViewKey = (categoryName, itemName, subItemName) =>
  `${categoryName}__${itemName}__${subItemName}`;

const getCategoryKeys = (category) => {
  const keys = [];
  category.items?.forEach((item, itemIdx) => {
    item.sub_items?.forEach((_subItem, subIdx) => {
      keys.push(getKey(category.name, item.name, itemIdx, subIdx));
    });
  });

  return keys;
};

const getNow = () => {
  const now = new Date();
  return now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
};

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

const dataUrlToBlob = async (dataUrl) => {
  const res = await fetch(dataUrl);
  return res.blob();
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

const normalizeExistingImages = (images = [], imageIds = []) =>
  (images ?? []).map((img, i) =>
    typeof img === "string"
      ? { id: imageIds?.[i] ?? null, url: img }
      : {
          id: img?.id ?? img?.image_id ?? null,
          url: img?.url ?? img?.path ?? img?.image_url ?? "",
        },
  );

const buildDraftAnswers = (questionnaireData, responses = []) => {
  const answers = {};
  const remarks = {};
  const existingImages = {};

  const responseByKey = {};
  responses.forEach(({ response, images, image_items, image_ids }) => {
    if (!response) return;
    const subKey = response.sub_item ?? response.sub_name ?? "";
    const key = `${response.checklist}__${response.item}__${subKey}`;
    responseByKey[key] = {
      score: response.score,
      remarks: response.remarks ?? "",
      images: normalizeExistingImages(image_items ?? images, image_ids),
    };
  });

  if (!questionnaireData?.items) return { answers, remarks, existingImages };

  questionnaireData.items.forEach((category) => {
    category.items?.forEach((item, itemIdx) => {
      item.sub_items?.forEach((subItem, subIdx) => {
        const editKey = `${category.name}__${item.name}__${itemIdx}__${subIdx}`;
        const lookupKey = `${category.name}__${item.name}__${subItem.name}`;
        const found = responseByKey[lookupKey];
        if (found) {
          answers[editKey] = found.score;
          remarks[editKey] = found.remarks;
          if (found.images && found.images.length > 0) {
            existingImages[editKey] = found.images;
          }
        }
      });
    });
  });

  return { answers, remarks, existingImages };
};

const buildResponseIdMap = (questionnaireData, responses = []) => {
  const map = {};
  const responseIdByKey = {};

  responses.forEach(({ id, response }) => {
    if (!response) return;
    const subKey = response.sub_item ?? response.sub_name ?? "";
    const key = `${response.checklist}__${response.item}__${subKey}`;
    responseIdByKey[key] = id;
  });

  if (!questionnaireData?.items) return map;

  questionnaireData.items.forEach((category) => {
    category.items?.forEach((item, itemIdx) => {
      item.sub_items?.forEach((subItem, subIdx) => {
        const editKey = getKey(category.name, item.name, itemIdx, subIdx);
        const lookupKey = `${category.name}__${item.name}__${subItem.name}`;
        if (responseIdByKey[lookupKey] !== undefined) {
          map[editKey] = responseIdByKey[lookupKey];
        }
      });
    });
  });

  return map;
};

const validateForm = async (isCompleted, formState) => {
  const {
    answers,
    remarks,
    startAt,
    temporalAudit,
    goodPoints,
    othersRemarks,
    evaluatee,
    evaluateeSignature,
    requireEvaluateeSignature,
    questionnaireData,
  } = formState;

  const errors = {};

  if (isCompleted) {
    questionnaireData?.items?.forEach((category) => {
      category.items?.forEach((item, itemIdx) => {
        item.sub_items?.forEach((_subItem, subIdx) => {
          const key = `${category.name}__${item.name}__${itemIdx}__${subIdx}`;
          const score = answers[key];
          const remark = (remarks[key] ?? "").trim();

          if (score === undefined || score === null) {
            errors[`score__${key}`] = "Please select a score.";
          }

          if (score !== 100 && !remark) {
            errors[`remarks__${key}`] = "Remarks is required.";
          }
        });
      });
    });

    if (!startAt) errors.start_at = "Date is required.";
    if (!temporalAudit)
      errors.temporal_audit = "Please select a temporal audit type.";
    if (!goodPoints?.trim()) errors.good_points = "Good points is required.";
    if (!evaluatee?.trim()) errors.evaluatee = "Evaluatee is required.";
    if (requireEvaluateeSignature && !evaluateeSignature)
      errors.evaluatee_signature = "Evaluatee signature is required.";
  } else {
    if (!startAt) errors.start_at = "Date is required.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
};

const RequiredStar = () => <span className="cobs-sc__required">*</span>;

const COBSStartCheckingDialog = ({
  open,
  onClose,
  onSuccess,
  onRefetch,
  unitName,
  week,
  month,
  year,
  checklistId = 1,
  unitId,
  approverId,
  viewMode = false,

  continueMode = false,
  updateMode = false,
  editMode = false,
  rejection = null,
  batchEntry = null,
}) => {
  const [answers, setAnswers] = useState({});
  const [remarks, setRemarks] = useState({});
  const [images, setImages] = useState({});
  const [existingImages, setExistingImages] = useState({});
  const [quicksetSelections, setQuicksetSelections] = useState({});
  const [temporalAudit, setTemporalAudit] = useState("");
  const [goodPoints, setGoodPoints] = useState("");
  const [othersRemarks, setOthersRemarks] = useState("");
  const [evaluatee, setEvaluatee] = useState("");
  const [evaluateeSignature, setEvaluateeSignature] = useState("");
  const [startAt, setStartAt] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [errors, setErrors] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [signaturePreview, setSignaturePreview] = useState(null);
  const [localSignatureUrl, setLocalSignatureUrl] = useState(null);
  const [localSignatoryName, setLocalSignatoryName] = useState(null);
  const [previewState, setPreviewState] = useState({
    open: false,
    images: [],
    index: 0,
  });

  const cameraInputRefs = useRef({});
  const galleryInputRefs = useRef({});
  const intervalRef = useRef(null);
  const firstErrorRef = useRef(null);
  const savedBatchNoRef = useRef(null);

  const dispatch = useDispatch();

  const isReadOnlyFields = viewMode || updateMode;
  const isEvaluateeLocked = isReadOnlyFields || editMode;

  const isContinueLike = continueMode || editMode;

  const { data, isFetching } = useGetQuestionnaireQuery(checklistId, {
    skip: !open,
  });
  const [storeCobBatch, { isLoading: isStoring }] = useStoreCobBatchMutation();
  const [addAdditionalAttachment, { isLoading: isUpdating }] =
    useAddAdditionalAttachmentMutation();
  const [evaluateResponse, { isLoading: isSigning }] =
    useEvaluateResponseMutation();
  const isLoading = isStoring;

  const questionnaireData = data?.data;
  const responseMap = isReadOnlyFields
    ? buildResponseMap(batchEntry?.responses)
    : {};
  const responseIdMap = updateMode
    ? buildResponseIdMap(questionnaireData, batchEntry?.responses)
    : {};
  const errorCount = Object.keys(errors).length;
  const { min: dateMin, max: dateMax } = getWeekDateRange(week, month, year);

  const evaluateAssignee = getStepAssignee(batchEntry, "evaluate");
  const reviewerAssignee = getStepAssignee(batchEntry, "approve", 0);
  const noterAssignee = getStepAssignee(batchEntry, "approve", 1);
  const batchEvaluateeName = getEvaluateeName(batchEntry);

  const existingEvaluateeSignature =
    batchEntry?.evaluator_signature ??
    evaluateAssignee?.signature_image ??
    null;
  const showSignatureDisplayOnly =
    editMode && Boolean(existingEvaluateeSignature);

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
    localSignatureUrl ??
    signatory1?.evaluate_image ??
    signatureRecordUrls[0] ??
    null;
  const acknowledgedName =
    localSignatoryName ?? signatory1?.name ?? (batchEvaluateeName || null);
  const hasAcknowledged = Boolean(acknowledgedImage);

  const hasSignatories =
    preparedSignature ||
    signatory1 ||
    hasAcknowledged ||
    signatory2 ||
    signatory3;

  const signaturePreviewName = (
    showSignatureDisplayOnly ? batchEvaluateeName : evaluatee
  )?.trim();

  const getBusyLabel = (idleLabel, busyLabel) => {
    return isLoading || isSubmitting ? busyLabel : idleLabel;
  };

  useEffect(() => {
    if (!open) {
      setLocalSignatureUrl(null);
      setLocalSignatoryName(null);
      setSignatureOpen(false);
      setSignaturePreview(null);
    }
  }, [open]);

  useEffect(() => {
    if (viewMode || updateMode) return;
    if (!open) {
      clearInterval(intervalRef.current);
      return;
    }

    savedBatchNoRef.current = null;

    setStartTime(getNow());
    setEndTime(getNow());
    intervalRef.current = setInterval(() => setEndTime(getNow()), 1000);

    if (isContinueLike && batchEntry) {
      const rawDate = batchEntry.start_at
        ? batchEntry.start_at.split(" ")[0]
        : "";
      setStartAt(rawDate);
      setTemporalAudit(batchEntry.temporal_audit ?? "");

      setGoodPoints(batchEntry.good_points ?? "");
      setOthersRemarks(batchEntry.remarks ?? "");
      setEvaluatee(getEvaluateeName(batchEntry));
      setEvaluateeSignature("");
    } else {
      setStartAt(dateMin);
      setTemporalAudit("");
      setGoodPoints("");
      setOthersRemarks("");
      setEvaluatee("");
      setEvaluateeSignature("");
    }

    setErrors({});
    setSubmitAttempted(false);
    return () => clearInterval(intervalRef.current);
  }, [open, viewMode, updateMode, continueMode, editMode, batchEntry]);

  useEffect(() => {
    if (!open) return;

    if (updateMode) {
      setImages({});
      setErrors({});
      return;
    }

    if (viewMode) return;

    if (isContinueLike && batchEntry && questionnaireData) {
      const {
        answers: draftAnswers,
        remarks: draftRemarks,
        existingImages: draftImages,
      } = buildDraftAnswers(questionnaireData, batchEntry.responses ?? []);
      setAnswers(draftAnswers);

      setRemarks(draftRemarks);
      setExistingImages(draftImages);
      setImages({});
      setQuicksetSelections({});
    } else if (!isContinueLike) {
      setAnswers({});
      setRemarks({});
      setImages({});
      setExistingImages({});
      setQuicksetSelections({});
    }
  }, [
    open,
    continueMode,
    editMode,
    batchEntry,
    questionnaireData,
    viewMode,
    updateMode,
  ]);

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

  const handleScore = (key, score) => {
    setAnswers((prev) => ({ ...prev, [key]: score }));
    clearFieldError(`score__${key}`);
    if (score === 100) {
      clearFieldError(`remarks__${key}`);
    }
  };

  const handleSetCategoryScores = (category, value) => {
    const keys = getCategoryKeys(category);
    const updates = {};
    keys.forEach((key) => {
      updates[key] = value;
    });
    setAnswers((prev) => ({ ...prev, ...updates }));
    setQuicksetSelections((prev) => ({ ...prev, [category.name]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      keys.forEach((key) => {
        delete next[`score__${key}`];
        if (value === 100) delete next[`remarks__${key}`];
      });
      return next;
    });
  };

  const handleRemarks = (key, value) => {
    setRemarks((prev) => ({ ...prev, [key]: value }));
    if (value.trim()) clearFieldError(`remarks__${key}`);
  };

  const handleCameraCapture = (key, files) => {
    if (!files || files.length === 0) return;

    setImages((prev) => ({
      ...prev,
      [key]: [...(prev[key] ?? []), ...Array.from(files)],
    }));
    if (updateMode) clearFieldError("_submit");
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

  const buildStoreFormData = async (isCompleted, existingBatchNo) => {
    const formData = new FormData();

    if (existingBatchNo) {
      formData.append("batch_no", String(existingBatchNo));
    }
    formData.append("checklist_id", String(checklistId));
    formData.append("unit_id", String(unitId ?? ""));
    formData.append("start_at", startAt);
    if (approverId) {
      formData.append("approver_id", String(approverId));
    }
    formData.append("good_points", goodPoints);
    formData.append("temporal_audit", temporalAudit);
    formData.append("remarks", othersRemarks);
    formData.append("is_completed", isCompleted ? "1" : "0");
    if (!editMode) {
      formData.append("evaluator_name", evaluatee.trim());
    }
    if (evaluateeSignature) {
      const signatureBlob = await dataUrlToBlob(evaluateeSignature);
      formData.append("evaluator_signature", signatureBlob, "signature.png");
    }

    let rowIndex = 0;
    for (const category of questionnaireData?.items ?? []) {
      for (const [itemIdx, item] of (category.items ?? []).entries()) {
        for (const [subIdx, subItem] of (item.sub_items ?? []).entries()) {
          const key = getKey(category.name, item.name, itemIdx, subIdx);

          formData.append(
            `response[${rowIndex}]`,
            JSON.stringify({
              checklist: category.name,
              item: item.name,
              sub_item: subItem.name,
              score: answers[key] ?? 0,
              remarks: remarks[key] ?? "",
            }),
          );

          if (editMode) {
            (existingImages[key] ?? []).forEach((img, keepIdx) => {
              if (img?.id !== null && img?.id !== undefined) {
                formData.append(
                  `keep_image[${rowIndex}][${keepIdx}]`,
                  String(img.id),
                );
              }
            });
          }

          const files = images[key] ?? [];
          for (let fileIdx = 0; fileIdx < files.length; fileIdx++) {
            const compressed = await compressImage(files[fileIdx]);
            formData.append(`image[${rowIndex}][${fileIdx}]`, compressed);
          }

          rowIndex += 1;
        }
      }
    }

    return formData;
  };

  const buildUpdateFormData = (responseId, files) => {
    const formData = new FormData();
    formData.append("response_id", responseId);
    files.forEach((file, fileIdx) => {
      formData.append(`image[${fileIdx}]`, file);
    });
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
    setErrors({});
    try {
      const existingBatchNo =
        savedBatchNoRef.current ??
        (isContinueLike ? (batchEntry?.batch_no ?? null) : null);

      const formData = await buildStoreFormData(isCompleted, existingBatchNo);
      const saved = await storeCobBatch(formData).unwrap();

      savedBatchNoRef.current = saved?.data?.batch_no ?? existingBatchNo;

      dispatch(cobsApi.util.invalidateTags(["Cobs"]));
      onSuccess?.(saved);
      setConfirmOpen(false);
      window.__snackbar__?.enqueueSnackbar(
        isCompleted
          ? "You successfully submitted the checklist!"
          : "You successfully saved your draft!",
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
        answers,
        remarks,
        startAt,
        temporalAudit,

        goodPoints,
        othersRemarks,
        evaluatee,
        evaluateeSignature,
        requireEvaluateeSignature: !showSignatureDisplayOnly,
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

  const handleUpdateSubmit = async () => {
    const entries = Object.entries(images).filter(
      ([, fileArr]) => Array.isArray(fileArr) && fileArr.length > 0,
    );

    if (entries.length === 0) {
      setErrors({ _submit: "Please add at least one photo to update." });
      return;
    }

    const missingResponseEntry = entries.find(
      ([key]) => responseIdMap[key] === undefined,
    );

    if (missingResponseEntry) {
      setErrors({
        _submit: "Unable to find a matching response for one or more items.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let result;
      for (const [key, fileArr] of entries) {
        result = await addAdditionalAttachment(
          buildUpdateFormData(responseIdMap[key], fileArr),
        ).unwrap();
      }
      onSuccess?.(result);
      window.__snackbar__?.enqueueSnackbar(
        "You successfully updated the checklist attachments!",
        { variant: "success" },
      );
      handleClose();
    } catch {
      setErrors({ _submit: "Something went wrong. Please try again." });
      window.__snackbar__?.enqueueSnackbar(
        "Something went wrong. Please try again.",
        { variant: "error" },
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignatureSubmit = async ({ dataUrl, blob }) => {
    if (!viewMode) {
      setEvaluateeSignature(dataUrl);
      clearFieldError("evaluatee_signature");
      setSignatureOpen(false);
      return;
    }

    setLocalSignatureUrl(dataUrl);
    setLocalSignatoryName(batchEvaluateeName);

    const formData = new FormData();
    formData.append("batch_no", batchEntry?.batch_no ?? "");
    formData.append(
      "evaluate[0]",
      JSON.stringify({
        id: "",
        name: batchEvaluateeName,
      }),
    );
    formData.append("evaluate_image[0]", blob, "signature.png");

    try {
      const result = await evaluateResponse(formData).unwrap();
      const returnedUrl =
        result?.signature_url ??
        result?.evaluate_image?.[0] ??
        result?.image_url ??
        null;
      if (returnedUrl) {
        setLocalSignatureUrl(returnedUrl);
      }
      window.__snackbar__?.enqueueSnackbar(
        "You successfully submitted your signature!",
        { variant: "success" },
      );
      onRefetch?.();
    } catch (err) {
      console.error("[COBSStartCheckingDialog] evaluateResponse ERROR", err);
      setLocalSignatureUrl(null);
      setLocalSignatoryName(null);
      window.__snackbar__?.enqueueSnackbar(
        "Something went wrong. Please try again.",
        { variant: "error" },
      );
    } finally {
      setSignatureOpen(false);
    }
  };

  const handleClose = () => {
    savedBatchNoRef.current = null;
    if (!viewMode) {
      setAnswers({});
      setRemarks({});
      setImages({});
      setExistingImages({});
      setQuicksetSelections({});
      setTemporalAudit("");
      setGoodPoints("");
      setOthersRemarks("");
      setEvaluatee("");
      setEvaluateeSignature("");
      setStartAt("");
      setErrors({});
      setSubmitAttempted(false);
      setStartTime("");
      setEndTime("");
      clearInterval(intervalRef.current);
    }
    onClose();
  };

  const getDialogTitle = () => {
    if (updateMode) return "Add Photos";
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
        className="cobs-sc__attach-btn"
        onClick={() => triggerCamera(editKey)}>
        <CameraAltIcon sx={{ fontSize: iconSize }} />
        <span>Take photo</span>
      </button>
      <button
        type="button"
        className="cobs-sc__attach-btn"
        onClick={() => triggerGallery(editKey)}>
        <PhotoLibraryIcon sx={{ fontSize: iconSize }} />
        <span>Gallery</span>
      </button>
    </div>
  );

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (!viewMode && reason === "backdropClick") return;
          if (isSubmitting || isSigning) return;
          handleClose();
        }}
        disableEscapeKeyDown={!viewMode}
        maxWidth="md"
        fullWidth
        PaperProps={{ className: "cobs-sc__paper" }}>
        <div className="cobs-sc__header">
          <div className="cobs-sc__header-title">
            <ChecklistIcon className="cobs-sc__header-icon" />
            <span>{getDialogTitle()}</span>
          </div>
          <span className="cobs-sc__name-value">
            {unitName} — {week} ({month}/{year})
          </span>
          <div className="cobs-sc__header-actions">
            {(viewMode || continueMode || editMode || updateMode) &&
              batchEntry && (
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
              disabled={isSubmitting || isSigning}
              onClick={handleClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </div>
        </div>

        {(viewMode || updateMode) && batchEntry && !isFetching && (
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

        {continueMode && batchEntry && !isFetching && (
          <div className="cobs-sc__info-strip cobs-sc__info-strip--draft">
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Draft by</span>
              <span className="cobs-sc__info-value">
                {batchEntry.user ?? "—"}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Started</span>
              <span className="cobs-sc__info-value">
                {formatDateTime(batchEntry.start_at)}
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

        {editMode && batchEntry && !isFetching && (
          <div className="cobs-sc__info-strip cobs-sc__info-strip--draft">
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Rejected by</span>
              <span className="cobs-sc__info-value">
                {rejection?.rejection?.by ?? "—"}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Step</span>
              <span className="cobs-sc__info-value">
                {rejection?.rejection?.step ?? "—"}
              </span>
            </div>
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Reason</span>
              <span className="cobs-sc__info-value cobs-sc__info-value--accent">
                {rejection?.rejection?.reason ?? "—"}
              </span>
            </div>
          </div>
        )}

        {updateMode && (
          <div className="cobs-sc__info-strip cobs-sc__info-strip--draft">
            <div className="cobs-sc__info-item">
              <span className="cobs-sc__info-label">Mode</span>
              <span className="cobs-sc__info-value cobs-sc__info-value--accent">
                Add photos per item — other fields are locked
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
                        {!viewMode && !updateMode && (
                          <tr className="cobs-sc__tr cobs-sc__tr--bulk">
                            <td className="cobs-sc__td cobs-sc__td--item cobs-sc__bulk-label">
                              <DoneAllIcon className="cobs-sc__bulk-label-icon" />
                              Set all to
                            </td>
                            <td className="cobs-sc__td cobs-sc__td--compliance">
                              <div className="cobs-sc__quickset-box">
                                {SCORE_OPTIONS.map(({ value, label }) => {
                                  const isActive =
                                    quicksetSelections[category.name] === value;
                                  return (
                                    <button
                                      key={value}
                                      type="button"
                                      onClick={() =>
                                        handleSetCategoryScores(category, value)
                                      }
                                      disabled={isLoading || isSubmitting}
                                      className={`cobs-sc__quickset-btn${isActive ? " cobs-sc__quickset-btn--active" : ""}`}>
                                      <span
                                        className={`cobs-sc__quickset-dot cobs-sc__quickset-dot--${value}`}
                                      />
                                      <span className="cobs-sc__quickset-text">
                                        {label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="cobs-sc__td cobs-sc__td--remarks cobs-sc__bulk-note">
                              Applies to all items in this section
                            </td>
                            <td className="cobs-sc__td cobs-sc__td--attachment" />
                          </tr>
                        )}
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
                              const editKey = getKey(
                                category.name,
                                item.name,
                                itemIdx,
                                subIdx,
                              );
                              const viewKey = getViewKey(
                                category.name,
                                item.name,
                                subItem.name,
                              );
                              const resp = isReadOnlyFields
                                ? responseMap[viewKey]
                                : null;
                              const fileList = !viewMode
                                ? (images[editKey] ?? [])
                                : [];
                              const existingFileList = isContinueLike
                                ? (existingImages[editKey] ?? []).map(
                                    (img) => img.url,
                                  )
                                : [];
                              const existingUpdateImages = updateMode
                                ? (resp?.images ?? [])
                                : [];
                              const scoreError = errors[`score__${editKey}`];
                              const remarksError =
                                errors[`remarks__${editKey}`];
                              const rowHasError = !!(
                                scoreError || remarksError
                              );

                              const currentScore = answers[editKey];
                              const isScore100 = currentScore === 100;

                              return (
                                <tr
                                  key={editKey}
                                  ref={getFirstErrorRef(rowHasError)}
                                  className={`cobs-sc__tr${rowHasError ? " cobs-sc__tr--error" : ""}`}>
                                  <td className="cobs-sc__td cobs-sc__td--item">
                                    {subIdx + 1}. {subItem.name}
                                  </td>

                                  <td className="cobs-sc__td cobs-sc__td--compliance">
                                    <div
                                      className={`cobs-sc__radio-box${scoreError ? " cobs-sc__radio-box--error" : ""}`}>
                                      {SCORE_OPTIONS.map(({ value, label }) => (
                                        <label
                                          key={value}
                                          className={`cobs-sc__radio-item${isReadOnlyFields ? " cobs-sc__radio-item--readonly" : ""}`}>
                                          <input
                                            type="radio"
                                            name={
                                              isReadOnlyFields
                                                ? `view-${editKey}`
                                                : editKey
                                            }
                                            value={value}
                                            checked={
                                              isReadOnlyFields
                                                ? resp?.score === value
                                                : answers[editKey] === value
                                            }
                                            onChange={
                                              isReadOnlyFields
                                                ? undefined
                                                : () =>
                                                    handleScore(editKey, value)
                                            }
                                            readOnly={isReadOnlyFields}
                                            disabled={isReadOnlyFields}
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
                                    {scoreError && (
                                      <span className="cobs-sc__inline-error">
                                        <ErrorOutlineIcon
                                          sx={{ fontSize: 11 }}
                                        />
                                        {scoreError}
                                      </span>
                                    )}
                                  </td>

                                  <td className="cobs-sc__td cobs-sc__td--remarks">
                                    <textarea
                                      placeholder={
                                        isReadOnlyFields
                                          ? "—"
                                          : isScore100
                                            ? "Optional"
                                            : "(Required) Enter your response"
                                      }
                                      value={
                                        isReadOnlyFields
                                          ? (resp?.remarks ?? "")
                                          : (remarks[editKey] ?? "")
                                      }
                                      onChange={
                                        isReadOnlyFields
                                          ? undefined
                                          : (e) =>
                                              handleRemarks(
                                                editKey,
                                                e.target.value,
                                              )
                                      }
                                      readOnly={isReadOnlyFields}
                                      rows={2}
                                      className={[
                                        "cobs-sc__textarea",
                                        isReadOnlyFields
                                          ? "cobs-sc__textarea--readonly"
                                          : "",
                                        !isReadOnlyFields && isScore100
                                          ? "cobs-sc__textarea--optional"
                                          : "",
                                        remarksError
                                          ? "cobs-sc__textarea--error"
                                          : "",
                                      ]

                                        .filter(Boolean)
                                        .join(" ")}
                                    />

                                    {remarksError && (
                                      <span className="cobs-sc__inline-error">
                                        <ErrorOutlineIcon
                                          sx={{ fontSize: 11 }}
                                        />
                                        {remarksError}
                                      </span>
                                    )}
                                  </td>

                                  <td className="cobs-sc__td cobs-sc__td--attachment">
                                    {viewMode ? (
                                      resp?.images?.length > 0 ? (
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
                                                  {getAttachmentFilename(
                                                    url,
                                                    i,
                                                  )}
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
                                      )
                                    ) : (
                                      <>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          capture="environment"
                                          style={{ display: "none" }}
                                          ref={(el) =>
                                            (cameraInputRefs.current[editKey] =
                                              el)
                                          }
                                          onChange={(e) =>
                                            handleCameraCapture(
                                              editKey,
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
                                            (galleryInputRefs.current[editKey] =
                                              el)
                                          }
                                          onChange={(e) =>
                                            handleCameraCapture(
                                              editKey,
                                              e.target.files,
                                            )
                                          }
                                        />

                                        {existingFileList.length > 0 ||
                                        existingUpdateImages.length > 0 ||
                                        fileList.length > 0 ? (
                                          <div className="cobs-sc__attach-list">
                                            {existingFileList.map((url, i) => (
                                              <div
                                                key={`existing-${i}`}
                                                className="cobs-sc__attach-item">
                                                <Tooltip
                                                  title={getAttachmentFilename(
                                                    url,
                                                    i,
                                                  )}
                                                  placement="top">
                                                  <span className="cobs-sc__attach-name">
                                                    {getAttachmentFilename(
                                                      url,
                                                      i,
                                                    )}
                                                  </span>
                                                </Tooltip>
                                                <Tooltip
                                                  title="Preview"
                                                  placement="top">
                                                  <IconButton
                                                    size="small"
                                                    className="cobs-sc__attach-eye"
                                                    onClick={() =>
                                                      openPreview(
                                                        existingFileList,
                                                        i,
                                                      )
                                                    }>
                                                    <VisibilityIcon
                                                      sx={{ fontSize: 13 }}
                                                    />
                                                  </IconButton>
                                                </Tooltip>
                                                <IconButton
                                                  size="small"
                                                  className="cobs-sc__attach-remove"
                                                  onClick={() =>
                                                    handleRemoveExistingImage(
                                                      editKey,
                                                      i,
                                                    )
                                                  }>
                                                  <DeleteOutlineIcon
                                                    sx={{ fontSize: 13 }}
                                                  />
                                                </IconButton>
                                              </div>
                                            ))}

                                            {existingUpdateImages.map(
                                              (url, i) => (
                                                <div
                                                  key={`update-existing-${i}`}
                                                  className="cobs-sc__attach-item">
                                                  <Tooltip
                                                    title={getAttachmentFilename(
                                                      url,
                                                      i,
                                                    )}
                                                    placement="top">
                                                    <span className="cobs-sc__attach-name">
                                                      {getAttachmentFilename(
                                                        url,
                                                        i,
                                                      )}
                                                    </span>
                                                  </Tooltip>
                                                  <Tooltip
                                                    title="Preview"
                                                    placement="top">
                                                    <IconButton
                                                      size="small"
                                                      className="cobs-sc__attach-eye"
                                                      onClick={() =>
                                                        openPreview(
                                                          existingUpdateImages,
                                                          i,
                                                        )
                                                      }>
                                                      <VisibilityIcon
                                                        sx={{ fontSize: 13 }}
                                                      />
                                                    </IconButton>
                                                  </Tooltip>
                                                </div>
                                              ),
                                            )}

                                            {fileList.map((file, i) => (
                                              <div
                                                key={`new-${i}`}
                                                className="cobs-sc__attach-item">
                                                <Tooltip
                                                  title={file.name}
                                                  placement="top">
                                                  <span className="cobs-sc__attach-name">
                                                    {file.name}
                                                  </span>
                                                </Tooltip>
                                                <Tooltip
                                                  title="Preview"
                                                  placement="top">
                                                  <IconButton
                                                    size="small"
                                                    className="cobs-sc__attach-eye"
                                                    onClick={() => {
                                                      const urls = (
                                                        images[editKey] ?? []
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
                                                  className="cobs-sc__attach-remove"
                                                  onClick={() =>
                                                    handleRemoveImage(
                                                      editKey,
                                                      i,
                                                    )
                                                  }>
                                                  <DeleteOutlineIcon
                                                    sx={{ fontSize: 13 }}
                                                  />
                                                </IconButton>
                                              </div>
                                            ))}
                                            {renderPhotoButtons(editKey, 13)}
                                          </div>
                                        ) : (
                                          renderPhotoButtons(editKey, 14)
                                        )}
                                      </>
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
                    <span className="cobs-sc__others-label">
                      Date <RequiredStar />
                    </span>
                    {isReadOnlyFields ? (
                      <div className="cobs-sc__others-input-box">
                        <span className="cobs-sc__others-time">
                          {batchEntry?.start_at
                            ? formatDateDisplay(
                                batchEntry.start_at.split(" ")[0],
                              )
                            : "—"}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div
                          ref={errors.start_at ? getFirstErrorRef(true) : null}
                          className={`cobs-sc__date-picker-wrap${errors.start_at ? " cobs-sc__date-picker-wrap--error" : ""}`}>
                          <CalendarTodayIcon className="cobs-sc__date-icon" />
                          <input
                            type="date"
                            className="cobs-sc__date-input"
                            value={startAt}
                            min={dateMin}
                            max={dateMax}
                            onChange={(e) => {
                              setStartAt(e.target.value);
                              if (e.target.value) clearFieldError("start_at");
                            }}
                          />
                          <span className="cobs-sc__date-display">
                            {startAt ? formatDateDisplay(startAt) : ""}
                          </span>
                        </div>
                        {errors.start_at && (
                          <span className="cobs-sc__inline-error">
                            <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                            {errors.start_at}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">Time</span>
                    <div className="cobs-sc__time-row">
                      <div className="cobs-sc__time-block cobs-sc__time-block--disabled">
                        <span className="cobs-sc__time-block-label">Start</span>
                        <span className="cobs-sc__time-block-value">
                          {isReadOnlyFields
                            ? formatDateTime(batchEntry?.start_at)
                            : startTime || "—"}
                        </span>
                      </div>
                      <div className="cobs-sc__time-divider">—</div>
                      <div className="cobs-sc__time-block cobs-sc__time-block--disabled">
                        <span className="cobs-sc__time-block-label">End</span>
                        <span className="cobs-sc__time-block-value">
                          {isReadOnlyFields
                            ? formatDateTime(batchEntry?.end_at)
                            : endTime || "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">
                      Temporal Audit <RequiredStar />
                    </span>
                    <div
                      ref={
                        errors.temporal_audit ? getFirstErrorRef(true) : null
                      }
                      className={`cobs-sc__others-input-box${errors.temporal_audit ? " cobs-sc__others-input-box--error" : ""}`}>
                      <div className="cobs-sc__temporal-options">
                        {TEMPORAL_AUDIT_OPTIONS.map((opt) => (
                          <label
                            key={opt}
                            className={`cobs-sc__temporal-item${isReadOnlyFields ? " cobs-sc__temporal-item--readonly" : ""}`}>
                            <input
                              type="radio"
                              name={
                                isReadOnlyFields
                                  ? "view_temporal_audit"
                                  : "temporal_audit"
                              }
                              value={opt}
                              checked={
                                isReadOnlyFields
                                  ? (batchEntry?.temporal_audit ?? "") === opt
                                  : temporalAudit === opt
                              }
                              onChange={
                                isReadOnlyFields
                                  ? undefined
                                  : () => {
                                      setTemporalAudit(opt);
                                      clearFieldError("temporal_audit");
                                    }
                              }
                              readOnly={isReadOnlyFields}
                              disabled={isReadOnlyFields}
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
                    {errors.temporal_audit && (
                      <span className="cobs-sc__inline-error">
                        <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                        {errors.temporal_audit}
                      </span>
                    )}
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">
                      Good Points <RequiredStar />
                    </span>
                    <textarea
                      ref={errors.good_points ? getFirstErrorRef(true) : null}
                      className={`cobs-sc__others-textarea${isReadOnlyFields ? " cobs-sc__others-textarea--readonly" : ""}${errors.good_points ? " cobs-sc__others-textarea--error" : ""}`}
                      placeholder={
                        isReadOnlyFields ? "—" : "Enter good points observed"
                      }
                      value={
                        isReadOnlyFields
                          ? (batchEntry?.good_points ?? "")
                          : goodPoints
                      }
                      onChange={
                        isReadOnlyFields
                          ? undefined
                          : (e) => {
                              setGoodPoints(e.target.value);
                              if (e.target.value.trim())
                                clearFieldError("good_points");
                            }
                      }
                      readOnly={isReadOnlyFields}
                      rows={4}
                    />
                    {errors.good_points && (
                      <span className="cobs-sc__inline-error">
                        <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                        {errors.good_points}
                      </span>
                    )}
                  </div>

                  <div className="cobs-sc__others-field">
                    <span className="cobs-sc__others-label">Remarks</span>
                    <textarea
                      ref={errors.remarks ? getFirstErrorRef(true) : null}
                      className={`cobs-sc__others-textarea${isReadOnlyFields ? " cobs-sc__others-textarea--readonly" : ""}${errors.remarks ? " cobs-sc__others-textarea--error" : ""}`}
                      placeholder={isReadOnlyFields ? "—" : "Enter remarks"}
                      value={
                        isReadOnlyFields
                          ? (batchEntry?.remarks ?? "")
                          : othersRemarks
                      }
                      onChange={
                        isReadOnlyFields
                          ? undefined
                          : (e) => {
                              setOthersRemarks(e.target.value);
                              if (e.target.value.trim())
                                clearFieldError("remarks");
                            }
                      }
                      readOnly={isReadOnlyFields}
                      rows={4}
                    />
                    {errors.remarks && (
                      <span className="cobs-sc__inline-error">
                        <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                        {errors.remarks}
                      </span>
                    )}
                  </div>

                  <div className="cobs-sc__others-row">
                    <div className="cobs-sc__others-field cobs-sc__others-field--grow">
                      <span className="cobs-sc__others-label">
                        Evaluatee <RequiredStar />
                      </span>
                      <input
                        type="text"
                        ref={errors.evaluatee ? getFirstErrorRef(true) : null}
                        className={`cobs-sc__others-input${isEvaluateeLocked ? " cobs-sc__others-input--readonly" : ""}${errors.evaluatee ? " cobs-sc__others-input--error" : ""}`}
                        placeholder={
                          isEvaluateeLocked ? "—" : "Enter evaluatee name"
                        }
                        value={
                          isReadOnlyFields ? batchEvaluateeName : evaluatee
                        }
                        onChange={
                          isEvaluateeLocked
                            ? undefined
                            : (e) => {
                                setEvaluatee(e.target.value);
                                if (e.target.value.trim())
                                  clearFieldError("evaluatee");
                              }
                        }
                        readOnly={isEvaluateeLocked}
                        disabled={isSubmitting}
                      />
                      {errors.evaluatee && (
                        <span className="cobs-sc__inline-error">
                          <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                          {errors.evaluatee}
                        </span>
                      )}
                    </div>

                    {!isReadOnlyFields && (
                      <div className="cobs-sc__others-field cobs-sc__others-field--auto">
                        <span className="cobs-sc__others-label">
                          Evaluatee Signature{" "}
                          {!showSignatureDisplayOnly && <RequiredStar />}
                        </span>
                        {showSignatureDisplayOnly ? (
                          <div className="cobs-sc__signature-actions">
                            <img
                              src={existingEvaluateeSignature}
                              alt="evaluatee-signature"
                              className="cobs-sc__signature-thumb"
                            />
                            <Tooltip title="View signature" placement="top">
                              <IconButton
                                size="small"
                                className="cobs-sc__attach-eye"
                                onClick={() =>
                                  setSignaturePreview(
                                    existingEvaluateeSignature,
                                  )
                                }>
                                <VisibilityIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                          </div>
                        ) : (
                          <>
                            <div
                              ref={
                                errors.evaluatee_signature
                                  ? getFirstErrorRef(true)
                                  : null
                              }
                              className="cobs-sc__signature-actions">
                              {evaluateeSignature && (
                                <>
                                  <img
                                    src={evaluateeSignature}
                                    alt="evaluatee-signature"
                                    className="cobs-sc__signature-thumb"
                                  />
                                  <Tooltip
                                    title="View signature"
                                    placement="top">
                                    <IconButton
                                      size="small"
                                      className="cobs-sc__attach-eye"
                                      onClick={() =>
                                        setSignaturePreview(evaluateeSignature)
                                      }>
                                      <VisibilityIcon sx={{ fontSize: 16 }} />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                              <Button
                                variant="outlined"
                                startIcon={<DrawIcon sx={{ fontSize: 16 }} />}
                                onClick={() => setSignatureOpen(true)}
                                disabled={isSubmitting}
                                className={`cobs-sc__btn-draft cobs-sc__btn-signature${errors.evaluatee_signature ? " cobs-sc__btn-signature--error" : ""}`}>
                                {evaluateeSignature
                                  ? "Change Signature"
                                  : "Add Signature"}
                              </Button>
                              {evaluateeSignature && (
                                <Button
                                  variant="text"
                                  onClick={() => setEvaluateeSignature("")}
                                  disabled={isSubmitting}
                                  className="cobs-sc__btn-close cobs-sc__btn-signature">
                                  Remove
                                </Button>
                              )}
                            </div>
                            {errors.evaluatee_signature && (
                              <span className="cobs-sc__inline-error">
                                <ErrorOutlineIcon sx={{ fontSize: 11 }} />
                                {errors.evaluatee_signature}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {errors._submit && (
                    <span className="cobs-sc__inline-error cobs-sc__inline-error--block">
                      <ErrorOutlineIcon sx={{ fontSize: 13 }} />
                      {errors._submit}
                    </span>
                  )}
                </div>
              </div>

              {viewMode && hasSignatories && (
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
          {viewMode ? (
            <>
              <div className="cobs-sc__footer-left" />
              <div className="cobs-sc__footer-right">
                <Button
                  variant="text"
                  onClick={handleClose}
                  disabled={isSigning}
                  className="cobs-sc__btn-close">
                  CLOSE
                </Button>
              </div>
            </>
          ) : updateMode ? (
            <>
              <div className="cobs-sc__footer-left">
                {errors._submit && (
                  <span className="cobs-sc__error-summary">
                    <ErrorOutlineIcon sx={{ fontSize: 13 }} />
                    {errors._submit}
                  </span>
                )}
              </div>
              <div className="cobs-sc__footer-right">
                <Button
                  variant="text"
                  onClick={handleClose}
                  disabled={isSubmitting || isUpdating}
                  className="cobs-sc__btn-close">
                  CLOSE
                </Button>
                <Button
                  variant="contained"
                  onClick={handleUpdateSubmit}
                  disabled={isSubmitting || isUpdating}
                  className="cobs-sc__btn-submit">
                  {isSubmitting || isUpdating ? "Updating..." : "UPDATE"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="cobs-sc__footer-left">
                {errorCount > 0 && (
                  <span className="cobs-sc__error-summary">
                    <ErrorOutlineIcon sx={{ fontSize: 13 }} />
                    {errors._submit
                      ? errors._submit
                      : `${errorCount} field${errorCount > 1 ? "s" : ""} need${errorCount === 1 ? "s" : ""} attention`}
                  </span>
                )}
              </div>
              <div className="cobs-sc__footer-right">
                <Button
                  variant="text"
                  onClick={handleClose}
                  disabled={isLoading || isSubmitting}
                  className="cobs-sc__btn-close">
                  CLOSE
                </Button>
                {!editMode && (
                  <Button
                    variant="outlined"
                    onClick={() => handleSubmit(0)}
                    disabled={isLoading || isSubmitting}
                    className="cobs-sc__btn-draft">
                    {getBusyLabel("SAVE AS DRAFT", "Saving...")}
                  </Button>
                )}
                <Button
                  variant="contained"
                  onClick={() => handleSubmit(1)}
                  disabled={isLoading || isSubmitting}
                  className="cobs-sc__btn-submit">
                  {getBusyLabel("SUBMIT", "Submitting...")}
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

      <COBSSignatureDialog
        open={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onSubmit={handleSignatureSubmit}
        isSubmitting={isSigning}
      />

      <Dialog
        open={Boolean(signaturePreview)}
        onClose={() => setSignaturePreview(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ className: "cobs-sc__sig-preview-paper" }}>
        <div className="cobs-sc__sig-preview-header">
          <div className="cobs-sc__sig-preview-header-left">
            <DrawIcon className="cobs-sc__sig-preview-header-icon" />
            <span className="cobs-sc__sig-preview-title">Signature</span>
          </div>
          <IconButton
            size="small"
            className="cobs-sc__sig-preview-close"
            onClick={() => setSignaturePreview(null)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>
        <div className="cobs-sc__sig-preview-body">
          <div className="cobs-sc__sig-preview-frame">
            {signaturePreview && (
              <img
                src={signaturePreview}
                alt="signature-preview"
                className="cobs-sc__sig-preview-img"
              />
            )}
          </div>
          {signaturePreviewName && (
            <div className="cobs-sc__sig-preview-footer">
              <span className="cobs-sc__sig-preview-name">
                {signaturePreviewName}
              </span>
              <span className="cobs-sc__sig-preview-role">Evaluatee</span>
            </div>
          )}
        </div>
      </Dialog>

      <COBSAcknowledgementTimelineDialog
        open={timelineOpen}
        onClose={() => setTimelineOpen(false)}
        batchEntry={batchEntry}
        week={week}
        isFetching={false}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSubmit}
        title="Submit Checklist?"
        message="Once submitted, this checklist will be marked as completed and can no longer be edited."
        confirmLabel="Submit"
        cancelLabel="Cancel"
        isLoading={isSubmitting}
        confirmVariant="primary"
      />
    </>
  );
};

export default COBSStartCheckingDialog;
