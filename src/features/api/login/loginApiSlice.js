import { apiSlice } from "../../../app/apiSlice";

const extendedApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation({
      query: (body) => ({
        url: "/api/login",
        method: "POST",
        body,
      }),
    }),
    logout: builder.mutation({
      query: () => ({
        url: "/api/logout",
        method: "POST",
      }),
    }),
    getApprovalsStatusCount: builder.query({
      query: () => ({
        url: "/api/approvals/status-count",
        method: "GET",
      }),
      providesTags: ["ApprovalsStatusCount"],
    }),
    getReturnedCount: builder.query({
      query: () => ({
        url: "/api/responses/returned/count",
        method: "GET",
      }),
      providesTags: ["ReturnedCount", "Cobs"],
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutMutation,
  useGetApprovalsStatusCountQuery,
  useGetReturnedCountQuery,
} = extendedApi;
