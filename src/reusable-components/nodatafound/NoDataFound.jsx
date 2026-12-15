import { lazy, Suspense } from "react";
import "./NoDataFound.scss";

const NoDataAnimation = lazy(() => import("./NoDataAnimation.jsx"));

const NoDataFound = () => {
  return (
    <div className="no-data">
      <div className="no-data__animation">
        <Suspense fallback={null}>
          <NoDataAnimation />
        </Suspense>
      </div>
    </div>
  );
};

export default NoDataFound;
