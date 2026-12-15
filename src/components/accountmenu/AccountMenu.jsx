import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import Switch from "@mui/material/Switch";
import LogoutIcon from "@mui/icons-material/Logout";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import PaletteIcon from "@mui/icons-material/Palette";
import TextFormatIcon from "@mui/icons-material/TextFormat";
import StyleIcon from "@mui/icons-material/Style";
import LockResetIcon from "@mui/icons-material/LockReset";
import FormatSizeIcon from "@mui/icons-material/FormatSize";
import "./AccountMenu.scss";
import { useTheme } from "../../styles/Themecontext";
import { setLoggingOut } from "../../app/authSlice";
import { useLogoutMutation } from "../../features/api/login/loginApiSlice";
import PalettePickerDialog, {
  applyPalette,
  initPalette,
} from "./PalettePickerDialog";
import TextColorPickerDialog from "./TextColorPickerDialog";
import ChipColorPickerDialog from "./ChipColorPickerDialog";
import UpdatePasswordDialog from "./UpdatePasswordDialog";
import DisplaySizeDialog from "./DisplaySizeDialog";

const AccountMenu = ({ user, initials, sidebarOpen = true }) => {
  const dispatch = useDispatch();
  const { isDark, toggleTheme } = useTheme();
  const [logout] = useLogoutMutation();
  const [anchorEl, setAnchorEl] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [textColorOpen, setTextColorOpen] = useState(false);
  const [chipColorOpen, setChipColorOpen] = useState(false);
  const [updatePasswordOpen, setUpdatePasswordOpen] = useState(false);
  const [displaySizeOpen, setDisplaySizeOpen] = useState(false);
  const [selectedPalette, setSelectedPalette] = useState("default-orange");
  const open = Boolean(anchorEl);

  useEffect(() => {
    const saved = initPalette();
    setSelectedPalette(saved);
  }, []);

  const handleOpen = (e) => setAnchorEl(e.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const handleLogout = () => {
    handleClose();
    logout(); // cancels the token on the server; leaving does not wait for it
    dispatch(setLoggingOut(true));
  };

  const handlePalettePicker = () => {
    handleClose();
    setPaletteOpen(true);
  };

  const handleTextColorPicker = () => {
    handleClose();
    setTextColorOpen(true);
  };

  const handleChipColorPicker = () => {
    handleClose();
    setChipColorOpen(true);
  };

  const handleDisplaySize = () => {
    handleClose();
    setDisplaySizeOpen(true);
  };

  const handleUpdatePassword = () => {
    handleClose();
    setUpdatePasswordOpen(true);
  };

  const handlePaletteSelect = (id) => {
    applyPalette(id);
    setSelectedPalette(id);
  };

  return (
    <>
      <button className="account-trigger" onClick={handleOpen}>
        <div className="account-trigger__avatar">{initials}</div>
        {sidebarOpen && (
          <div className="account-trigger__info">
            <span className="account-trigger__name">
              {user?.fullName || "User"}
            </span>
            <span className="account-trigger__role">
              {user?.roleName || "—"}
            </span>
          </div>
        )}
      </button>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        transformOrigin={{ horizontal: "left", vertical: "bottom" }}
        anchorOrigin={{ horizontal: "left", vertical: "top" }}
        slotProps={{
          paper: { className: "account-menu__paper", elevation: 4 },
        }}>
        <MenuItem
          className="account-menu__item account-menu__item--toggle"
          disableRipple>
          <ListItemIcon>
            {isDark ? (
              <LightModeIcon fontSize="small" />
            ) : (
              <DarkModeIcon fontSize="small" />
            )}
          </ListItemIcon>
          {isDark ? "Light Mode" : "Dark Mode"}
          <Switch
            checked={isDark}
            onChange={toggleTheme}
            size="small"
            className="account-menu__switch"
            sx={{
              marginLeft: "auto",
              "& .MuiSwitch-switchBase.Mui-checked": {
                color: "var(--palette-primary, #f37925)",
              },
              "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                backgroundColor: "var(--palette-primary, #f37925)",
              },
            }}
          />
        </MenuItem>

        <MenuItem className="account-menu__item" onClick={handlePalettePicker}>
          <ListItemIcon>
            <PaletteIcon fontSize="small" />
          </ListItemIcon>
          Palette Picker
        </MenuItem>

        <MenuItem
          className="account-menu__item"
          onClick={handleTextColorPicker}>
          <ListItemIcon>
            <TextFormatIcon fontSize="small" />
          </ListItemIcon>
          Text Colors
        </MenuItem>

        <MenuItem
          className="account-menu__item"
          onClick={handleChipColorPicker}>
          <ListItemIcon>
            <StyleIcon fontSize="small" />
          </ListItemIcon>
          Chip Colors
        </MenuItem>

        <MenuItem className="account-menu__item" onClick={handleDisplaySize}>
          <ListItemIcon>
            <FormatSizeIcon fontSize="small" />
          </ListItemIcon>
          Text & Icon Size
        </MenuItem>

        <MenuItem className="account-menu__item" onClick={handleUpdatePassword}>
          <ListItemIcon>
            <LockResetIcon fontSize="small" />
          </ListItemIcon>
          Update Password
        </MenuItem>

        <MenuItem
          className="account-menu__item account-menu__item--logout"
          onClick={handleLogout}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" className="logout-icon" />
          </ListItemIcon>
          Logout
        </MenuItem>
      </Menu>

      <PalettePickerDialog
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        selectedPalette={selectedPalette}
        onSelect={handlePaletteSelect}
      />

      <TextColorPickerDialog
        open={textColorOpen}
        onClose={() => setTextColorOpen(false)}
      />

      <ChipColorPickerDialog
        open={chipColorOpen}
        onClose={() => setChipColorOpen(false)}
      />

      <UpdatePasswordDialog
        open={updatePasswordOpen}
        onClose={() => setUpdatePasswordOpen(false)}
      />

      <DisplaySizeDialog
        open={displaySizeOpen}
        onClose={() => setDisplaySizeOpen(false)}
      />
    </>
  );
};

export default AccountMenu;
