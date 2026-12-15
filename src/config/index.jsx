import { Suspense } from "react";
import Layout from "../components/layout/Layout.jsx";
import { Outlet, Navigate, useLocation, useMatches } from "react-router";
import { useSelector } from "react-redux";
import CircularProgress from "@mui/material/CircularProgress";
import { selectCurrentToken, selectCurrentUser } from "../app/authSlice.js";
import { NoAccessPage } from "../pages/status/StatusPage.jsx";
import { canAccessPermissionId, getPermissionNames } from "./permissions.js";

const PageLoader = () => (
  <div style={{ display: "flex", justifyContent: "center", padding: "20vh 0" }}>
    <CircularProgress sx={{ color: "var(--palette-primary, #f37925)" }} />
  </div>
);

const PrivateRoutes = () => {
  const token = useSelector(selectCurrentToken);
  const user = useSelector(selectCurrentUser);
  const location = useLocation();
  const matches = useMatches();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const permission = matches.at(-1)?.handle?.permission;
  const allowed =
    !permission || canAccessPermissionId(permission, getPermissionNames(user));

  return (
    <Layout>
      {allowed ? (
        <Suspense key={location.pathname} fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      ) : (
        <NoAccessPage />
      )}
    </Layout>
  );
};

export default PrivateRoutes;
