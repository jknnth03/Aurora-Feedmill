import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import TuneIcon from "@mui/icons-material/Tune";
import EditIcon from "@mui/icons-material/Edit";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import {
  SaveButton,
  EditButton,
  BackModalButton,
} from "../../../reusable-components/universalbuttons/UniversalButtons";
import {
  useGetInfestationLevelByIdQuery,
  useCreateInfestationLevelMutation,
  useUpdateInfestationLevelMutation,
} from "../../../features/api/masterlist/infestationLevelApi";
import "./InfestationLevelModal.scss";
import AppModal from "../../../reusable-components/app-modal/AppModal";

const TYPE_OPTIONS = ["radio button", "checkbox", "dropdown"];

const schema = yup.object({
  name: yup.string().required("Name is required"),
  type: yup
    .string()
    .oneOf(TYPE_OPTIONS, "Please select a valid type")
    .required("Type is required"),
});

const SkeletonLoader = () => (
  <div className="ilm__skeleton-wrap">
    <div className="ilm__skeleton-group">
      <span className="ut__skeleton ilm__skeleton-label" />
      <span className="ut__skeleton ilm__skeleton-field" />
    </div>
    <div className="ilm__skeleton-group">
      <span className="ut__skeleton ilm__skeleton-label" />
      <span className="ut__skeleton ilm__skeleton-field" />
    </div>
    <div className="ilm__skeleton-footer">
      <span className="ut__skeleton ilm__skeleton-btn" />
    </div>
  </div>
);

const InfestationLevelModal = ({ open, onClose, selectedId = null }) => {
  const [mode, setMode] = useState("add");
  const [selectedRow, setSelectedRow] = useState(null);
  const [typeOpen, setTypeOpen] = useState(false);

  const [createInfestationLevel, { isLoading: isCreating }] =
    useCreateInfestationLevelMutation();
  const [updateInfestationLevel, { isLoading: isUpdating }] =
    useUpdateInfestationLevelMutation();
  const isLoading = isCreating || isUpdating;

  const { data: levelData, isFetching: levelLoading } =
    useGetInfestationLevelByIdQuery(selectedId, {
      skip: !selectedId || !open,
    });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { name: "", type: "" },
  });

  const selectedType = watch("type");

  useEffect(() => {
    if (open) {
      setMode(selectedId ? "view" : "add");
      setTypeOpen(false);
      if (!selectedId) {
        setSelectedRow(null);
        reset({ name: "", type: "" });
      }
    }
  }, [open, selectedId, reset]);

  useEffect(() => {
    if (levelData) {
      const data = levelData?.data ?? null;
      setSelectedRow(data);
      reset({
        name: data?.name ?? "",
        type: data?.type ?? "",
      });
    }
  }, [levelData, reset]);

  const onSubmit = async (form) => {
    try {
      if (mode === "edit") {
        await updateInfestationLevel({ id: selectedId, ...form }).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Infestation level updated successfully.",
          { variant: "success" },
        );
      } else {
        await createInfestationLevel(form).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Infestation level created successfully.",
          { variant: "success" },
        );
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
    add: "Add Infestation Level",
    view: "View Infestation Level",
    edit: "Edit Infestation Level",
  };

  const isView = mode === "view";

  return (
    <AppModal
      open={open}
      onClose={onClose}
      icon={headerIcon[mode]}
      title={headerTitle[mode]}>
        {levelLoading ? (
          <SkeletonLoader />
        ) : isView ? (
          <>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Infestation Level Details</p>
              <div className="app-modal__field" style={{ marginBottom: 14 }}>
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Name</label>
                  <input
                    type="text"
                    value={selectedRow?.name ?? ""}
                    disabled
                    readOnly
                  />
                </div>
              </div>
              <div className="app-modal__field">
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Type</label>
                  <input
                    type="text"
                    value={selectedRow?.type ?? "—"}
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
              <p className="app-modal__group-label">Infestation Level Details</p>

              <div className="app-modal__field" style={{ marginBottom: 14 }}>
                <div
                  className={`app-modal__input-wrap${errors.name ? " app-modal__input-wrap--error" : ""}`}>
                  <label className="app-modal__label">
                    Name
                    <span className="app-modal__required">*</span>
                  </label>
                  <input type="text" {...register("name")} autoComplete="off" />
                </div>
                {errors.name && (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.name?.message}
                  </p>
                )}
              </div>

              <div className="app-modal__field">
                <div
                  className={`ilm__select-wrap${errors.type ? " ilm__select-wrap--error" : ""}`}
                  onClick={() => setTypeOpen((p) => !p)}>
                  <label className="app-modal__label">
                    Type
                    <span className="app-modal__required">*</span>
                  </label>
                  <div className="ilm__select-box">
                    <span
                      className={
                        selectedType
                          ? "ilm__select-value"
                          : "ilm__select-placeholder"
                      }>
                      {selectedType || "Select type..."}
                    </span>
                    <ArrowDropDownIcon
                      className={`ilm__select-arrow${typeOpen ? " ilm__select-arrow--open" : ""}`}
                    />
                  </div>
                  {typeOpen && (
                    <div className="ilm__select-dropdown">
                      {TYPE_OPTIONS.map((opt) => (
                        <div
                          key={opt}
                          className={`ilm__select-option${selectedType === opt ? " ilm__select-option--selected" : ""}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setValue("type", opt, { shouldValidate: true });
                            setTypeOpen(false);
                          }}>
                          {opt}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {errors.type && (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.type?.message}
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
                      : "Add Infestation Level"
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

export default InfestationLevelModal;
