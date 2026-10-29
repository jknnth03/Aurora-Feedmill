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

    createCob: builder.mutation({
      query: (body) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Cobs"],
    }),

    // Store / draft / submit: one multipart (FormData) request
    // body: batch_no (optional), checklist_id, start_at, unit_id, response[n], image[n][m]
    storeCobBatch: builder.mutation({
      query: (body) => ({
        url: "/api/responses",
        method: "POST",
        body,
      }),
    }),

    // Kept so other files that still import these hooks don't break.
    // Both now hit the same endpoint as storeCobBatch.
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
