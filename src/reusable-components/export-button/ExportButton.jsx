import Button from "@mui/material/Button";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import "./ExportButton.scss";

const ExportButton = ({ onClick, isExporting = false, disabled = false }) => (
  <Button
    className="export-button"
    size="small"
    disableElevation
    disabled={isExporting || disabled}
    startIcon={<FileDownloadOutlinedIcon />}
    onClick={onClick}>
    {isExporting ? "Exporting..." : "Export"}
  </Button>
);

export default ExportButton;
