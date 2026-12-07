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
  useGetWastageByIdQuery,
  useCreateWastageMutation,
  useUpdateWastageMutation,
} from "../../../features/api/masterlist/wastagesApi";
import "./WastagesModal.scss";
import AppModal from "../../../reusable-components/app-modal/AppModal";

const schema = yup.object({
  name: yup.string().required("Name is required"),
});

const SkeletonLoader = () => (
  <div className="wm__skeleton-wrap">
    <div className="wm__skeleton-group">
      <span className="ut__skeleton wm__skeleton-label" />
      <span className="ut__skeleton wm__skeleton-field" />
    </div>
    <div className="wm__skeleton-footer">
      <span className="ut__skeleton wm__skeleton-btn" />
    </div>
  </div>
);

const WastagesModal = ({ open, onClose, selectedId = null }) => {
  const [mode, setMode] = useState("add");
  const [selectedRow, setSelectedRow] = useState(null);

  const [createWastage, { isLoading: isCreating }] = useCreateWastageMutation();
  const [updateWastage, { isLoading: isUpdating }] = useUpdateWastageMutation();
  const isLoading = isCreating || isUpdating;

  const { data: wastageData, isFetching: wastageLoading } =
    useGetWastageByIdQuery(selectedId, {
      skip: !selectedId || !open,
    });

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
    if (wastageData) {
      const data = wastageData?.data ?? null;
      setSelectedRow(data);
      reset({ name: data?.name ?? "" });
    }
  }, [wastageData, reset]);

  const onSubmit = async (form) => {
    try {
      if (mode === "edit") {
        await updateWastage({ id: selectedId, ...form }).unwrap();
        window.__snackbar__?.enqueueSnackbar("Wastage updated successfully.", {
          variant: "success",
        });
      } else {
        await createWastage(form).unwrap();
        window.__snackbar__?.enqueueSnackbar("Wastage created successfully.", {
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
    add: "Add Wastage",
    view: "View Wastage",
    edit: "Edit Wastage",
  };

  const isView = mode === "view";

  return (
    <AppModal
      open={open}
      onClose={onClose}
      icon={headerIcon[mode]}
      title={headerTitle[mode]}>
        {wastageLoading ? (
          <SkeletonLoader />
        ) : isView ? (
          <>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Wastage Details</p>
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
              <p className="app-modal__group-label">Wastage Details</p>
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
                      : "Add Wastage"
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

export default WastagesModal;
