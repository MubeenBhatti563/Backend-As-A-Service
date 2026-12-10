"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Box, ButtonBase, Menu, MenuItem } from "@mui/material";
import { ChevronDown } from "lucide-react";

interface FilterDropdownProps {
  ariaLabel: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  /** Muted prefix, e.g. "Category:". */
  label?: string;
  icon?: ReactNode;
  showChevron?: boolean;
}

/** 33px trigger from the Figma filter bar, with a plain menu of options. */
export function FilterDropdown({
  ariaLabel,
  value,
  options,
  onChange,
  label,
  icon,
  showChevron = true,
}: FilterDropdownProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);

  return (
    <>
      <ButtonBase
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-start",
          gap: 2,
          height: 33,
          px: 3,
          boxSizing: "border-box",
          flexShrink: 0,
          bgcolor: "background.input",
          border: 1,
          borderColor: "border.default",
          borderRadius: "6px",
          fontSize: 13,
          lineHeight: "17px",
          whiteSpace: "nowrap",
          "&:hover": { borderColor: "border.strong" },
          "&.Mui-focusVisible": { borderColor: "primary.main" },
        }}
      >
        {icon && (
          <Box
            component="span"
            aria-hidden
            sx={{ display: "inline-flex", color: "text.secondary" }}
          >
            {icon}
          </Box>
        )}
        {label && (
          <Box component="span" sx={{ color: "text.secondary" }}>
            {label}
          </Box>
        )}
        <Box
          component="span"
          sx={{ color: "text.primary", fontWeight: label ? 600 : 400 }}
        >
          {value}
        </Box>
        {showChevron && (
          <Box
            component="span"
            aria-hidden
            sx={{ display: "inline-flex", color: "text.secondary" }}
          >
            <ChevronDown size={12} strokeWidth={2} />
          </Box>
        )}
      </ButtonBase>

      <Menu anchorEl={anchor} open={open} onClose={() => setAnchor(null)}>
        {options.map((option) => (
          <MenuItem
            key={option}
            selected={option === value}
            onClick={() => {
              onChange(option);
              setAnchor(null);
            }}
            sx={{ fontSize: 13 }}
          >
            {option}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
