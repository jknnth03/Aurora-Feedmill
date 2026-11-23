import { apiSlice } from "../../../app/apiSlice";

export const cobsApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getCobs: builder.query({
      query: ({ month, year, search = "" } = {}) => ({
        url: "/api/responses",
        params: { month, year, search },
      }),
      providesTags: ["Cobs"],
    }),

    getReturnedCobs: builder.query({
      query: (params = {}) => ({
        url: "/api/responses/returned",
        params,
      }),
      providesTags: ["Cobs"],
    }),

    getReturnedCount: builder.query({
      query: ({ batch_no } = {}) => ({
        url: "/api/responses/returned/count",
        params: { batch_no },
      }),
      providesTags: ["Cobs"],
    }),

    getSummaryReport: builder.query({
      query: (params = {}) => ({
        url: "/api/responses/summary",
        params,
      }),
      providesTags: ["Cobs"],
    }),

    getCobsReport: builder.query({
      query: (params = {}) => ({
        url: "/api/reports/cobs",
        params,
      }),
      providesTags: ["Cobs"],
    }),

    exportCobsReport: builder.query({
      query: (params = {}) => ({
        url: "/api/reports/cobs/export",
        params,
        responseHandler: (response) => response.blob(),
      }),
      keepUnusedDataFor: 0,
    }),

    createCob: builder.mutation({
      query: (body) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Cobs"],
    }),

    storeCobBatch: builder.mutation({
      query: (body) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
    }),

    updateCobBatch: builder.mutation({
      query: ({ body }) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
    }),

    uploadResponseImages: builder.mutation({
      query: ({ responseId, body }) => ({
        url: `/api/responses/${responseId}/images`,
        method: "POST",
        body,
      }),
    }),

    submitCob: builder.mutation({
      query: ({ body }) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
    }),

    getQuestionnaire: builder.query({
      query: (id = 1) => ({
        url: `/api/questionnaires/${id}`,
      }),
      providesTags: (result, error, id) => [{ type: "Cobs", id }],
    }),

    evaluateResponse: builder.mutation({
      query: (formData) => ({
        url: "/api/responses/evaluate",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: [],
    }),

    mergeCobs: builder.mutation({
      query: ({ batch_no, duplicate_reason }) => ({
        url: "/api/responses/merge",
        method: "POST",
        body: { batch_no, duplicate_reason },
      }),
      invalidatesTags: ["Cobs"],
    }),

    addAdditionalAttachment: builder.mutation({
      query: (formData) => ({
        url: "/api/responses/additional-attachment",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Cobs"],
    }),
  }),
});

export const {
  useGetCobsQuery,
  useGetReturnedCobsQuery,
  useGetReturnedCountQuery,
  useGetSummaryReportQuery,
  useGetCobsReportQuery,
  useLazyGetCobsReportQuery,
  useLazyExportCobsReportQuery,
  useCreateCobMutation,
  useStoreCobBatchMutation,
  useUpdateCobBatchMutation,
  useUploadResponseImagesMutation,
  useSubmitCobMutation,
  useGetQuestionnaireQuery,
  useEvaluateResponseMutation,
  useMergeCobsMutation,
  useAddAdditionalAttachmentMutation,
} = cobsApi;
