import { apiSlice } from "../../../app/apiSlice";

const pestApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getPestResponses: builder.query({
      query: ({ month, year, search = "", section = "" } = {}) => ({
        url: "/api/responses",
        params: { month, year, search, section },
      }),
      providesTags: ["Pest"],
    }),

    getReturnedPests: builder.query({
      query: (params = {}) => ({
        url: "/api/responses/returned",
        params: { section: "pests", ...params },
      }),
      providesTags: ["Pest"],
    }),

    storePestResponse: builder.mutation({
      query: (body) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Pest", "ReturnedCount"],
    }),

    getPestQuestionnaire: builder.query({
      query: (id = 6) => ({
        url: `/api/questionnaires/${id}`,
      }),
      providesTags: (result, error, id) => [{ type: "Pest", id }],
    }),

    getPestSummaryReport: builder.query({
      query: ({ month, year } = {}) => ({
        url: "/api/responses/summary",
        params: { month, year },
      }),
      providesTags: ["Pest"],
    }),

    getPestsReport: builder.query({
      query: (params = {}) => ({
        url: "/api/reports/pests",
        params,
      }),
      providesTags: ["Pest"],
    }),

    exportPestsReport: builder.query({
      query: (params = {}) => ({
        url: "/api/reports/pests/export",
        params,
        responseHandler: (response) => response.blob(),
      }),
      keepUnusedDataFor: 0,
    }),

    mergePest: builder.mutation({
      query: ({ month, year }) => ({
        url: "/api/responses/merge",
        method: "POST",
        params: { month, year },
      }),
      invalidatesTags: ["Pest"],
    }),
  }),
});

export const {
  useGetPestResponsesQuery,
  useGetReturnedPestsQuery,
  useStorePestResponseMutation,
  useGetPestQuestionnaireQuery,
  useGetPestSummaryReportQuery,
  useGetPestsReportQuery,
  useLazyGetPestsReportQuery,
  useLazyExportPestsReportQuery,
  useMergePestMutation,
} = pestApi;
