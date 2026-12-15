import { useEffect } from "react";
import { useNavigate, useRouteError } from "react-router";
import "./StatusPage.scss";

const StatusPage = ({ title, message, buttonLabel, onClick }) => (
  <div className="status-page" role="alert">
    <h2 className="status-page__title">{title}</h2>
    <p className="status-page__message">{message}</p>
    <button type="button" className="status-page__button" onClick={onClick}>
      {buttonLabel}
    </button>
  </div>
);

export const NotFoundPage = () => {
  const navigate = useNavigate();
  return (
    <StatusPage
      title="Page not found"
      message="The page you are looking for does not exist or was moved."
      buttonLabel="Go to Dashboard"
      onClick={() => navigate("/")}
    />
  );
};

export const NoAccessPage = () => {
  const navigate = useNavigate();
  return (
    <StatusPage
      title="No access"
      message="Your role does not have permission to open this page. Please contact your administrator if you need access."
      buttonLabel="Go to Dashboard"
      onClick={() => navigate("/")}
    />
  );
};

// Also shown when a page file fails to download (lost connection, new deploy)
export const ErrorPage = () => {
  const error = useRouteError();

  useEffect(() => {
    console.error("Page error:", error);
  }, [error]);

  return (
    <StatusPage
      title="Something went wrong"
      message="This page could not be loaded. Check your connection, then try again."
      buttonLabel="Reload page"
      onClick={() => window.location.reload()}
    />
  );
};
