import { apiSlice } from "../../../app/apiSlice";

const birdsApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getBirds: builder.query({
      query: ({ month, year, search = "" } = {}) => ({
        url: "/api/responses",
        params: { month, year, section: "birds", search },
      }),
      providesTags: ["Birds"],
    }),

    getReturnedBirds: builder.query({
      query: (params = {}) => ({
        url: "/api/responses/returned",
        params,
      }),
      providesTags: ["Birds"],
    }),

    getBirdsSummaryReport: builder.query({
      query: (params = {}) => ({
        url: "/api/responses/summary",
        params: { section: "birds", ...params },
      }),
      providesTags: ["Birds"],
    }),

    getBirdsReport: builder.query({
      query: (params = {}) => ({
        url: "/api/reports/birds",
        params,
      }),
      providesTags: ["Birds"],
    }),

    exportBirdsReport: builder.query({
      query: (params = {}) => ({
        url: "/api/reports/birds/export",
        params,
        responseHandler: (response) => response.blob(),
      }),
      keepUnusedDataFor: 0,
    }),

    createBird: builder.mutation({
      query: (body) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Birds", "ReturnedCount"],
    }),

    getBirdsQuestionnaireTemplate: builder.query({
      query: (id) => ({
        url: `/api/questionnaires/${id}`,
      }),
      providesTags: (result, error, id) => [{ type: "Birds", id }],
    }),

    evaluateBirdResponse: builder.mutation({
      query: (formData) => ({
        url: "/api/responses/evaluate",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: [],
    }),
  }),
});

export const {
  useGetBirdsQuery,
  useGetReturnedBirdsQuery,
  useGetBirdsSummaryReportQuery,
  useGetBirdsReportQuery,
  useLazyGetBirdsReportQuery,
  useLazyExportBirdsReportQuery,
  useCreateBirdMutation,
  useGetBirdsQuestionnaireTemplateQuery,
  useEvaluateBirdResponseMutation,
} = birdsApi;
