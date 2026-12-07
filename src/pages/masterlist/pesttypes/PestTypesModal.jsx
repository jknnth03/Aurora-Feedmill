import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import BugReportIcon from "@mui/icons-material/BugReport";
import EditIcon from "@mui/icons-material/Edit";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import {
  SaveButton,
  EditButton,
  BackModalButton,
} from "../../../reusable-components/universalbuttons/UniversalButtons";
import {
  useGetPestTypeByIdQuery,
  useCreatePestTypeMutation,
  useUpdatePestTypeMutation,
} from "../../../features/api/masterlist/pestTypesApi";
import "./PestTypesModal.scss";
import AppModal from "../../../reusable-components/app-modal/AppModal";

const schema = yup.object({
  name: yup.string().required("Pest name is required"),
});

const SkeletonLoader = () => (
  <div className="ptm__skeleton-wrap">
    <div className="ptm__skeleton-group">
      <span className="ut__skeleton ptm__skeleton-label" />
      <span className="ut__skeleton ptm__skeleton-field" />
    </div>
    <div className="ptm__skeleton-footer">
      <span className="ut__skeleton ptm__skeleton-btn" />
    </div>
  </div>
);

const PestTypesModal = ({ open, onClose, selectedId = null }) => {
  const [mode, setMode] = useState("add");
  const [selectedRow, setSelectedRow] = useState(null);

  const [createPestType, { isLoading: isCreating }] =
    useCreatePestTypeMutation();
  const [updatePestType, { isLoading: isUpdating }] =
    useUpdatePestTypeMutation();
  const isLoading = isCreating || isUpdating;

  const { data: pestData, isFetching: pestLoading } = useGetPestTypeByIdQuery(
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
    defaultValues: { name: "" },
  });

  useEffect(() => {
    if (open) {
      setMode(selectedId ? "view" : "add");
      if (!selectedId) {
        setSelectedRow(null);
        reset({ name: "" });
      }
    }
  }, [open, selectedId, reset]);

  useEffect(() => {
    if (pestData) {
      const data = pestData?.data ?? null;
      setSelectedRow(data);
      reset({ name: data?.name ?? "" });
    }
  }, [pestData, reset]);

  const onSubmit = async (form) => {
    try {
      if (mode === "edit") {
        await updatePestType({ id: selectedId, ...form }).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Pest type updated successfully.",
          {
            variant: "success",
          },
        );
      } else {
        await createPestType(form).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Pest type created successfully.",
          {
            variant: "success",
          },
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
    add: <BugReportIcon className="app-modal__header-icon" />,
    view: <RemoveRedEyeIcon className="app-modal__header-icon" />,
    edit: <EditIcon className="app-modal__header-icon" />,
  };

  const headerTitle = {
    add: "Add Pest Type",
    view: "View Pest Type",
    edit: "Edit Pest Type",
  };

  const isView = mode === "view";

  return (
    <AppModal
      open={open}
      onClose={onClose}
      icon={headerIcon[mode]}
      title={headerTitle[mode]}>
        {pestLoading ? (
          <SkeletonLoader />
        ) : isView ? (
          <>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Pest Type Details</p>
              <div className="app-modal__field">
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
            </div>
            <div className="app-modal__footer">
              <EditButton onClick={() => setMode("edit")} />
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Pest Type Details</p>
              <div className="app-modal__field">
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
                      : "Add Pest Type"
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

export default PestTypesModal;
