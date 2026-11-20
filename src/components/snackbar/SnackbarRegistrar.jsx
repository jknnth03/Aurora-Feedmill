import { useEffect } from "react";
import { useSnackbar } from "notistack";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";

const SnackbarRegistrar = () => {
  const { enqueueSnackbar, closeSnackbar } = useSnackbar();

  useEffect(() => {
    window.__snackbar__ = {
      enqueueSnackbar: (message, options = {}) =>
        enqueueSnackbar(message, {
          action: (snackbarKey) => (
            <IconButton
              size="small"
              onClick={() => closeSnackbar(snackbarKey)}
              sx={{ color: "#fff" }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          ),
          ...options,
        }),
      closeSnackbar,
    };
  }, [enqueueSnackbar, closeSnackbar]);

  return null;
};

export default SnackbarRegistrar;
