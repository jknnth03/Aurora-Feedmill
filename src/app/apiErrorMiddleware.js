import { isRejectedWithValue } from "@reduxjs/toolkit";
import { setLoggingOut } from "./authSlice";

// Requests where a 401 does not mean "session expired".
const AUTH_ENDPOINTS = ["login", "logout", "changePassword"];

export const apiErrorMiddleware = (api) => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const { enqueueSnackbar } = window.__snackbar__ || {};
    const status = action.payload?.status;
    const endpointName = action.meta?.arg?.endpointName;

    // The user is leaving anyway, so a failed logout call needs no message.
    if (endpointName === "logout") return next(action);

    // Session expired / token rejected: run the normal logout flow once
    // (LogoutHandler clears the token and sends the user to /login).
    if (status === 401 && !AUTH_ENDPOINTS.includes(endpointName)) {
      const { token, isLoggingOut } = api.getState().auth;
      if (token && !isLoggingOut) {
        enqueueSnackbar?.("Your session has expired. Please log in again.", {
          variant: "warning",
        });
        api.dispatch(setLoggingOut(true));
      }
      return next(action);
    }

    if (!enqueueSnackbar) return next(action);

    const errors = action.payload?.data?.errors;

    const message =
      errors?.[0]?.title ||
      errors?.[0]?.detail ||
      action.payload?.data?.message ||
      "Something went wrong.";

    const variant =
      status >= 500 ? "error" : status >= 400 ? "warning" : "error";

    enqueueSnackbar(message, { variant });
  }

  return next(action);
};
