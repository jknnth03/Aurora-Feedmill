import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import TuneIcon from "@mui/icons-material/Tune";
import EditIcon from "@mui/icons-material/Edit";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import {
  SaveButton,
  EditButton,
  BackModalButton,
} from "../../../reusable-components/universalbuttons/UniversalButtons";
import {
  useGetScoreByIdQuery,
  useCreateScoreMutation,
  useUpdateScoreMutation,
} from "../../../features/api/masterlist/scoresApi";
import "./ScoresModal.scss";
import AppModal from "../../../reusable-components/app-modal/AppModal";

const schema = yup.object({
  score: yup
    .number()
    .typeError("Score must be a number")
    .required("Score is required"),
  rating: yup
    .number()
    .typeError("Rating must be a number")
    .required("Rating is required"),
});

const SkeletonLoader = () => (
  <div className="sm__skeleton-wrap">
    <div className="sm__skeleton-group">
      <span className="ut__skeleton sm__skeleton-label" />
      <span className="ut__skeleton sm__skeleton-field" />
    </div>
    <div className="sm__skeleton-group">
      <span className="ut__skeleton sm__skeleton-label" />
      <span className="ut__skeleton sm__skeleton-field" />
    </div>
    <div className="sm__skeleton-footer">
      <span className="ut__skeleton sm__skeleton-btn" />
    </div>
  </div>
);

const ScoresModal = ({ open, onClose, selectedId = null }) => {
  const [mode, setMode] = useState("add");
  const [selectedRow, setSelectedRow] = useState(null);

  const [createScore, { isLoading: isCreating }] = useCreateScoreMutation();
  const [updateScore, { isLoading: isUpdating }] = useUpdateScoreMutation();
  const isLoading = isCreating || isUpdating;

  const { data: scoreData, isFetching: scoreLoading } = useGetScoreByIdQuery(
    selectedId,
    { skip: !selectedId || !open },
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { score: "", rating: "" },
  });

  useEffect(() => {
    if (open) {
      setMode(selectedId ? "view" : "add");
      if (!selectedId) {
        setSelectedRow(null);
        reset({ score: "", rating: "" });
      }
    }
  }, [open, selectedId, reset]);

  useEffect(() => {
    if (scoreData) {
      const data = scoreData?.data ?? null;
      setSelectedRow(data);
      reset({
        score: data?.score ?? "",
        rating: data?.rating ?? "",
      });
    }
  }, [scoreData, reset]);

  const onSubmit = async (form) => {
    try {
      if (mode === "edit") {
        await updateScore({ id: selectedId, ...form }).unwrap();
        window.__snackbar__?.enqueueSnackbar("Score updated successfully.", {
          variant: "success",
        });
      } else {
        await createScore(form).unwrap();
        window.__snackbar__?.enqueueSnackbar("Score created successfully.", {
          variant: "success",
        });
      }
      onClose();
    } catch (err) {
      console.error("Save failed:", err);
      window.__snackbar__?.enqueueSnackbar(
        "Something went wrong. Please try again.",
        { variant: "error" },
      );
    }
  };

  const headerIcon = {
    add: <TuneIcon className="app-modal__header-icon" />,
    view: <RemoveRedEyeIcon className="app-modal__header-icon" />,
    edit: <EditIcon className="app-modal__header-icon" />,
  };

  const headerTitle = {
    add: "Add Score",
    view: "View Score",
    edit: "Edit Score",
  };

  const isView = mode === "view";

  return (
    <AppModal
      open={open}
      onClose={onClose}
      icon={headerIcon[mode]}
      title={headerTitle[mode]}>
        {scoreLoading ? (
          <SkeletonLoader />
        ) : isView ? (
          <>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Score Details</p>
              <div className="app-modal__field" style={{ marginBottom: 14 }}>
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Score</label>
                  <input
                    type="text"
                    value={selectedRow?.score ?? ""}
                    disabled
                    readOnly
                  />
                </div>
              </div>
              <div className="app-modal__field">
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Rating</label>
                  <input
                    type="text"
                    value={selectedRow?.rating ?? ""}
                    disabled
                    readOnly
                  />
                </div>
              </div>
            </div>
            <div className="app-modal__footer">
              <EditButton onClick={() => setMode("edit")} />
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Score Details</p>

              <div className="app-modal__field" style={{ marginBottom: 14 }}>
                <div
                  className={`app-modal__input-wrap${errors.score ? " app-modal__input-wrap--error" : ""}`}>
                  <label className="app-modal__label">
                    Score
                    <span className="app-modal__required">*</span>
                  </label>
                  <input
                    type="number"
                    {...register("score")}
                    autoComplete="off"
                  />
                </div>
                {errors.score && (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.score?.message}
                  </p>
                )}
              </div>

              <div className="app-modal__field">
                <div
                  className={`app-modal__input-wrap${errors.rating ? " app-modal__input-wrap--error" : ""}`}>
                  <label className="app-modal__label">
                    Rating
                    <span className="app-modal__required">*</span>
                  </label>
                  <input
                    type="number"
                    {...register("rating")}
                    autoComplete="off"
                  />
                </div>
                {errors.rating && (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.rating?.message}
                  </p>
                )}
              </div>
            </div>

            <div className="app-modal__footer">
              {selectedId && (
                <BackModalButton onClick={() => setMode("view")} />
              )}
              <SaveButton
                label={
                  isLoading
                    ? "Saving..."
                    : mode === "edit"
                      ? "Save Changes"
                      : "Add Score"
                }
                onClick={handleSubmit(onSubmit)}
                disabled={isLoading}
              />
            </div>
          </form>
        )}
      </AppModal>
  );
};

export default ScoresModal;
