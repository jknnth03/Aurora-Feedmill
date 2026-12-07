import { useState } from "react";
import useListPage from "../../../hooks/useListPage";
import useArchiveRestore from "../../../hooks/useArchiveRestore";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import AddIcon from "@mui/icons-material/Add";
import PageContainer from "../../../reusable-components/page-container/PageContainer";
import UniversalTable from "../../../reusable-components/universal-table/UniversalTable";
import TablePagination from "../../../reusable-components/table-pagination/TablePagination";
import UniversalButton from "../../../reusable-components/universalbuttons/UniversalButtons";
import {
  TableSearchField,
  ArchivedButton,
} from "../../../reusable-components/table-search/TableSearch";
import {
  useGetUsersQuery,
  useArchiveUserMutation,
  useResetPasswordMutation,
} from "../../../features/api/usermanagement/userApi";
import ConfirmDialog from "../../../reusable-components/comfirm-dialog/ConfirmDialog";
import RowMenu from "../../../reusable-components/row-menu/RowMenu";
import UsersModal from "./UsersModal";
import "./Users.scss";

const COLUMNS = [
  { key: "employee_id", label: "Employee ID", sortable: true },
  {
    key: "full_name",
    label: "Full Name",
    sortable: true,
    render: (_, row) =>
      `${row.first_name} ${row.middle_name ? row.middle_name[0] + ". " : ""}${row.last_name}${row.suffix ? " " + row.suffix : ""}`,
  },
  { key: "username", label: "Username", sortable: true },
  { key: "position", label: "Position", sortable: false },
  {
    key: "role",
    label: "Role",
    sortable: false,
    render: (val) => val?.name ?? "—",
  },
];

const Users = () => {
  const {
    page,
    setPage,
    rowsPerPage,
    sortBy,
    sortOrder,
    showArchived,
    search,
    debouncedSearch,
    currentStatus,
    resetAfterArchive,
    resetAfterRestore,
    handleSort,
    handleRowsPerPage,
    handleSearch,
    toggleArchived,
    modalOpen,
    selectedId,
    handleAdd,
    handleRowClick,
    handleClose,
  } = useListPage();
  const [resetPasswordConfirmOpen, setResetPasswordConfirmOpen] =
    useState(false);
  const [toResetPassword, setToResetPassword] = useState(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const { data, isFetching, error } = useGetUsersQuery({
    status: currentStatus,
    search: debouncedSearch,
    page,
    per_page: rowsPerPage,
  });
  const [archiveUser, { isLoading: isArchiving }] = useArchiveUserMutation();

  const {
    toArchive,
    confirmOpen,
    handleArchiveClick,
    closeArchive,
    handleConfirmArchive,
    toRestore,
    restoreConfirmOpen,
    handleRestoreClick,
    closeRestore,
    handleConfirmRestore,
  } = useArchiveRestore(archiveUser, "User", {
    onArchived: resetAfterArchive,
    onRestored: resetAfterRestore,
  });
  const [resetPassword] = useResetPasswordMutation();

  const is404 = error?.status === 404;
  const tableData = data?.data ?? [];
  const total = data?.total ?? 0;

  const handleResetPasswordClick = (row) => {
    setToResetPassword(row);
    setResetPasswordConfirmOpen(true);
  };
  const handleConfirmResetPassword = async () => {
    setIsResettingPassword(true);
    try {
      await resetPassword(toResetPassword.id).unwrap();
      window.__snackbar__?.enqueueSnackbar("Password reset successfully.", {
        variant: "success",
      });
      setResetPasswordConfirmOpen(false);
      setToResetPassword(null);
    } catch (err) {
      console.error("Reset password failed:", err);
    } finally {
      setIsResettingPassword(false);
    }
  };

  return (
    <>
      <PageContainer
        title="Users"
        titleIcon={<PersonAddIcon />}
        isEmpty={!isFetching && (tableData.length === 0 || is404)}
        titleAction={
          <UniversalButton
            label="Add User"
            tooltip="Click this button to add a new user"
            icon={<AddIcon />}
            onClick={handleAdd}
          />
        }
        actions={
          <>
            <ArchivedButton
              active={showArchived}
              onClick={toggleArchived}
            />
            <TableSearchField
              value={search}
              onChange={handleSearch}
              placeholder="Search users..."
            />
          </>
        }
        pagination={
          <TablePagination
            total={total}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={handleRowsPerPage}
          />
        }>
        <UniversalTable
          columns={COLUMNS}
          data={tableData}
          isLoading={isFetching}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          onRowClick={handleRowClick}
          actions={(row) => (
            <RowMenu
              isArchived={showArchived}
              onArchive={() => handleArchiveClick(row)}
              onRestore={() => handleRestoreClick(row)}
              onResetPassword={() => handleResetPasswordClick(row)}
            />
          )}
        />
      </PageContainer>

      <UsersModal
        open={modalOpen}
        onClose={handleClose}
        selectedId={selectedId}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={closeArchive}
        onConfirm={handleConfirmArchive}
        isLoading={isArchiving}
        title="Archive User"
        message={`Are you sure you want to archive "${toArchive?.first_name} ${toArchive?.last_name}"? This action will set the user as inactive.`}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={closeRestore}
        onConfirm={handleConfirmRestore}
        isLoading={isArchiving}
        title="Restore User"
        message={`Are you sure you want to restore "${toRestore?.first_name} ${toRestore?.last_name}"? This will set it back to active.`}
      />

      <ConfirmDialog
        open={resetPasswordConfirmOpen}
        onClose={() => {
          setResetPasswordConfirmOpen(false);
          setToResetPassword(null);
        }}
        onConfirm={handleConfirmResetPassword}
        isLoading={isResettingPassword}
        title="Reset Password"
        message={`Are you sure you want to reset the password of "${toResetPassword?.first_name} ${toResetPassword?.last_name}"? A new password will be generated for this user.`}
        confirmLabel="Reset Password"
      />
    </>
  );
};

export default Users;
