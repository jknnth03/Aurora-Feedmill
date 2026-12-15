import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL,
    prepareHeaders: (headers, { getState }) => {
      const token = getState().auth.token;
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: [
    "AcknowledgementSettings",
    "Approvals",
    "ApprovalsStatusCount",
    "Birds",
    "BirdsApprovals",
    "BirdsChecklists",
    "Checklists",
    "Cobs",
    "CobsQuestionnaires",
    "InfestationLevels",
    "InspectionAreas",
    "Permissions",
    "Pest",
    "Pests",
    "PestsApprovals",
    "PestsSheets",
    "PestTypes",
    "ReturnedCount",
    "Roles",
    "Scores",
    "Sections",
    "Units",
    "Users",
    "Wastages",
  ],
  endpoints: () => ({}),
});
