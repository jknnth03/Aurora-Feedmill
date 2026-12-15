import { lazy } from "react";
import { MODULES } from "./modules.jsx";
import PrivateRoutes from "./index.jsx";
import PublicRoute from "./PublicRoute.jsx";
import Login from "../pages/login/Login.jsx";
import { ErrorPage, NotFoundPage } from "../pages/status/StatusPage.jsx";

// Each page is its own file, downloaded the first time it is opened
const Dashboard = lazy(() => import("../pages/dashboard/Dashboard.jsx"));
const Users = lazy(() => import("../pages/user-management/user/Users.jsx"));
const Roles = lazy(() => import("../pages/user-management/roles/Roles.jsx"));
const Permissions = lazy(() => import("../pages/user-management/permissions/Permissions.jsx"));
const Sections = lazy(() => import("../pages/masterlist/sections/Sections.jsx"));
const InspectionAreas = lazy(() => import("../pages/masterlist/inspection-areas/InspectionAreas.jsx"));
const Pests = lazy(() => import("../pages/masterlist/pesttypes/PestTypes.jsx"));
const InfestationLevels = lazy(() => import("../pages/masterlist/infestation-levels/InfestationLevel.jsx"));
const Units = lazy(() => import("../pages/masterlist/units/Units.jsx"));
const Wastages = lazy(() => import("../pages/masterlist/wastages/Wastages.jsx"));
const Scores = lazy(() => import("../pages/masterlist/scores/Scores.jsx"));
const AcknowledgementSettings = lazy(() => import("../pages/masterlist/acknowledgement-settings/AcknowledgementSettings.jsx"));
const COBS = lazy(() => import("../pages/checklist-form/COBS/COBSQuestionnaires.jsx"));
const PestSheet = lazy(() => import("../pages/checklist-form/PESTS/PestSheet.jsx"));
const Birds = lazy(() => import("../pages/checklist-form/BIRDS/BirdsQuestionnaires.jsx"));
const StandaloneBirds = lazy(() => import("../pages/birds/Birds.jsx"));
const StandaloneCOBS = lazy(() => import("../pages/cobs/COBS.jsx"));
const StandalonePest = lazy(() => import("../pages/pest/Pest.jsx"));
const COBSApproval = lazy(() => import("../pages/approval/COBS/COBSApproval.jsx"));
const BirdsApproval = lazy(() => import("../pages/approval/BIRDS/BirdsApproval.jsx"));
const PestsApproval = lazy(() => import("../pages/approval/PESTS/PestsApproval.jsx"));
const COBSMonitoring = lazy(() => import("../pages/monitoring/cobs/COBSMonitoring.jsx"));
const BIRDSMonitoring = lazy(() => import("../pages/monitoring/birds/BIRDSMonitoring.jsx"));
const PESTSMonitoring = lazy(() => import("../pages/monitoring/pests/PESTSMonitoring.jsx"));

export const ROUTES = [
  {
    id: "LOGIN",
    path: MODULES.LOGIN.path,
    element: (
      <PublicRoute>
        <Login />
      </PublicRoute>
    ),
    errorElement: <ErrorPage />,
  },

  {
    element: <PrivateRoutes />,
    errorElement: <ErrorPage />,
    children: [
      {
        // Keeps the sidebar visible when a page fails
        errorElement: <ErrorPage />,
        children: [
          {
            id: "DASHBOARD",
            path: MODULES.DASHBOARD.path,
            element: <Dashboard />,
            handle: { permission: MODULES.DASHBOARD.permissionId },
          },

          {
            id: "USERMANAGEMENT.USERS",
            path: `${MODULES.USERMANAGEMENT.path}/${MODULES.USERMANAGEMENT.children.USERS.path}`,
            element: <Users />,
            handle: {
              permission: MODULES.USERMANAGEMENT.children.USERS.permissionId,
            },
          },
          {
            id: "USERMANAGEMENT.ROLES",
            path: `${MODULES.USERMANAGEMENT.path}/${MODULES.USERMANAGEMENT.children.ROLES.path}`,
            element: <Roles />,
            handle: {
              permission: MODULES.USERMANAGEMENT.children.ROLES.permissionId,
            },
          },
          {
            id: "USERMANAGEMENT.PERMISSIONS",
            path: `${MODULES.USERMANAGEMENT.path}/${MODULES.USERMANAGEMENT.children.PERMISSIONS.path}`,
            element: <Permissions />,
            handle: {
              permission: MODULES.USERMANAGEMENT.children.PERMISSIONS.permissionId,
            },
          },

          {
            id: "MASTERLIST.SECTIONS",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.SECTIONS.path}`,
            element: <Sections />,
            handle: {
              permission: MODULES.MASTERLIST.children.SECTIONS.permissionId,
            },
          },
          {
            id: "MASTERLIST.INSPECTION_AREAS",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.INSPECTION_AREAS.path}`,
            element: <InspectionAreas />,
            handle: {
              permission: MODULES.MASTERLIST.children.INSPECTION_AREAS.permissionId,
            },
          },
          {
            id: "MASTERLIST.PESTS",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.PESTS.path}`,
            element: <Pests />,
            handle: {
              permission: MODULES.MASTERLIST.children.PESTS.permissionId,
            },
          },
          {
            id: "MASTERLIST.INFESTATION_LEVELS",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.INFESTATION_LEVELS.path}`,
            element: <InfestationLevels />,
            handle: {
              permission:
                MODULES.MASTERLIST.children.INFESTATION_LEVELS.permissionId,
            },
          },
          {
            id: "MASTERLIST.UNITS",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.UNITS.path}`,
            element: <Units />,
            handle: {
              permission: MODULES.MASTERLIST.children.UNITS.permissionId,
            },
          },
          {
            id: "MASTERLIST.WASTAGES",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.WASTAGES.path}`,
            element: <Wastages />,
            handle: {
              permission: MODULES.MASTERLIST.children.WASTAGES.permissionId,
            },
          },
          {
            id: "MASTERLIST.SCORES",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.SCORES.path}`,
            element: <Scores />,
            handle: {
              permission: MODULES.MASTERLIST.children.SCORES.permissionId,
            },
          },
          {
            id: "MASTERLIST.ACKNOWLEDGEMENT_SETTINGS",
            path: `${MODULES.MASTERLIST.path}/${MODULES.MASTERLIST.children.ACKNOWLEDGEMENT_SETTINGS.path}`,
            element: <AcknowledgementSettings />,
            handle: {
              permission:
                MODULES.MASTERLIST.children.ACKNOWLEDGEMENT_SETTINGS.permissionId,
            },
          },

          {
            id: "QUESTIONNAIRES.COBS",
            path: `${MODULES.CHECKLISTFORM.path}/${MODULES.CHECKLISTFORM.children.COBS.path}`,
            element: <COBS />,
            handle: {
              permission: MODULES.CHECKLISTFORM.children.COBS.permissionId,
            },
          },
          {
            id: "QUESTIONNAIRES.PEST_SHEETS",
            path: `${MODULES.CHECKLISTFORM.path}/${MODULES.CHECKLISTFORM.children.PEST_SHEETS.path}`,
            element: <PestSheet />,
            handle: {
              permission: MODULES.CHECKLISTFORM.children.PEST_SHEETS.permissionId,
            },
          },
          {
            id: "QUESTIONNAIRES.BIRDS",
            path: `${MODULES.CHECKLISTFORM.path}/${MODULES.CHECKLISTFORM.children.BIRDS.path}`,
            element: <Birds />,
            handle: {
              permission: MODULES.CHECKLISTFORM.children.BIRDS.permissionId,
            },
          },

          {
            id: "BIRDS",
            path: MODULES.BIRDS.path,
            element: <StandaloneBirds />,
            handle: { permission: MODULES.BIRDS.permissionId },
          },
          {
            id: "COBS",
            path: MODULES.COBS.path,
            element: <StandaloneCOBS />,
            handle: { permission: MODULES.COBS.permissionId },
          },
          {
            id: "PEST",
            path: MODULES.PEST.path,
            element: <StandalonePest />,
            handle: { permission: MODULES.PEST.permissionId },
          },

          {
            id: "APPROVAL.COBS",
            path: `${MODULES.APPROVAL.path}/${MODULES.APPROVAL.children.COBS.path}`,
            element: <COBSApproval />,
            handle: { permission: MODULES.APPROVAL.children.COBS.permissionId },
          },
          {
            id: "APPROVAL.BIRDS",
            path: `${MODULES.APPROVAL.path}/${MODULES.APPROVAL.children.BIRDS.path}`,
            element: <BirdsApproval />,
            handle: { permission: MODULES.APPROVAL.children.BIRDS.permissionId },
          },
          {
            id: "APPROVAL.PESTS",
            path: `${MODULES.APPROVAL.path}/${MODULES.APPROVAL.children.PESTS.path}`,
            element: <PestsApproval />,
            handle: { permission: MODULES.APPROVAL.children.PESTS.permissionId },
          },

          {
            id: "MONITORING.COBS",
            path: `${MODULES.MONITORING.path}/${MODULES.MONITORING.children.COBS.path}`,
            element: <COBSMonitoring />,
            handle: { permission: MODULES.MONITORING.children.COBS.permissionId },
          },
          {
            id: "MONITORING.BIRDS",
            path: `${MODULES.MONITORING.path}/${MODULES.MONITORING.children.BIRDS.path}`,
            element: <BIRDSMonitoring />,
            handle: { permission: MODULES.MONITORING.children.BIRDS.permissionId },
          },
          {
            id: "MONITORING.PESTS",
            path: `${MODULES.MONITORING.path}/${MODULES.MONITORING.children.PESTS.path}`,
            element: <PESTSMonitoring />,
            handle: { permission: MODULES.MONITORING.children.PESTS.permissionId },
          },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
