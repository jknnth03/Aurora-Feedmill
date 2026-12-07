import useListPage from "../../../hooks/useListPage";
import useArchiveRestore from "../../../hooks/useArchiveRestore";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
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
  useGetWastagesQuery,
  useArchiveWastageMutation,
} from "../../../features/api/masterlist/wastagesApi";
import ConfirmDialog from "../../../reusable-components/comfirm-dialog/ConfirmDialog";
import RowMenu from "../../../reusable-components/row-menu/RowMenu";
import WastagesModal from "./WastagesModal";
import "./Wastages.scss";

const COLUMNS = [
  { key: "id", label: "ID", sortable: true },
  { key: "name", label: "Name", sortable: true },
];

const Wastages = () => {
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

  const { data, isFetching, error } = useGetWastagesQuery({
    status: currentStatus,
    search: debouncedSearch,
    page,
    per_page: rowsPerPage,
  });
  const [archiveWastage, { isLoading: isArchiving }] =
    useArchiveWastageMutation();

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
  } = useArchiveRestore(archiveWastage, "Wastage", {
    onArchived: resetAfterArchive,
    onRestored: resetAfterRestore,
  });

  const is404 = error?.status === 404;
  const tableData = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <>
      <PageContainer
        title="Checklist Type"
        titleIcon={<DeleteSweepIcon />}
        isEmpty={!isFetching && (tableData.length === 0 || is404)}
        titleAction={
          <UniversalButton
            label="Add Wastage"
            tooltip="Click this button to add a new wastage"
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
              placeholder="Search wastages..."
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
            />
          )}
        />
      </PageContainer>

      <WastagesModal
        open={modalOpen}
        onClose={handleClose}
        selectedId={selectedId}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={closeArchive}
        onConfirm={handleConfirmArchive}
        isLoading={isArchiving}
        title="Archive Wastage"
        message={`Are you sure you want to archive "${toArchive?.name}"? This action will set the wastage as inactive.`}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={closeRestore}
        onConfirm={handleConfirmRestore}
        isLoading={isArchiving}
        title="Restore Wastage"
        message={`Are you sure you want to restore "${toRestore?.name}"? This will set it back to active.`}
      />
    </>
  );
};

export default Wastages;
