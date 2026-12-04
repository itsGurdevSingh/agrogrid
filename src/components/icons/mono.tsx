import type { ReactElement, SVGProps } from "react";

/**
 * AgroGrid Mono icon set. Paths are copied from the Figma file (page
 * "agrogrid"); strokes use currentColor so one icon serves both themes.
 */
export interface MonoIconProps extends Omit<SVGProps<SVGSVGElement>, "viewBox" | "children"> {
  /** Rendered width and height in px. Defaults to the size drawn in Figma. */
  size?: number;
}

interface IconDef {
  viewBox: number;
  strokeWidth: number;
  d: string;
}

function makeIcon(def: IconDef) {
  return function MonoIcon({ size = def.viewBox, ...rest }: MonoIconProps): ReactElement {
    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${def.viewBox} ${def.viewBox}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={def.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...rest}
      >
        <path d={def.d} />
      </svg>
    );
  };
}

export const BoltIcon = makeIcon({
  viewBox: 17,
  strokeWidth: 1.275,
  d: "M9.20833 1.41667L2.83333 9.91667H7.79167L7.08333 15.5833L14.1667 7.08333H9.20833L9.91667 1.41667H9.20833Z",
});

export const HomeIcon = makeIcon({
  viewBox: 19,
  strokeWidth: 1.425,
  d: "M2.375 7.91667L9.5 2.375L16.625 7.91667V15.8333H11.875V10.2917H7.125V15.8333H2.375V7.91667Z",
});

export const GridIcon = makeIcon({
  viewBox: 19,
  strokeWidth: 1.425,
  d: "M3.16667 3.16667H7.91667V7.91667H3.16667V3.16667ZM11.0833 3.16667H15.8333V7.91667H11.0833V3.16667ZM3.16667 11.0833H7.91667V15.8333H3.16667V11.0833ZM11.0833 11.0833H15.8333V15.8333H11.0833V11.0833Z",
});

export const FaultIcon = makeIcon({
  viewBox: 19,
  strokeWidth: 1.425,
  d: "M9.5 7.125V11.0833M9.5 13.4583H9.50792M9.5 2.375L1.58333 15.8333H17.4167L9.5 2.375Z",
});

export const SettingsIcon = makeIcon({
  viewBox: 19,
  strokeWidth: 1.425,
  d: "M3.16667 5.54167H15.8333M3.16667 13.4583H15.8333M6.33333 3.16667V7.91667M12.6667 11.0833V15.8333",
});

export const HelpIcon = makeIcon({
  viewBox: 19,
  strokeWidth: 1.425,
  d: "M7.52083 7.125C7.52083 6.78764 7.60707 6.45588 7.77135 6.16122C7.93564 5.86656 8.17251 5.61878 8.45949 5.44142C8.74647 5.26406 9.07402 5.163 9.41104 5.14783C9.74806 5.13267 10.0834 5.20391 10.3851 5.35478C10.6869 5.50565 10.945 5.73115 11.1351 6.00987C11.3252 6.28858 11.4409 6.61126 11.4712 6.94726C11.5015 7.28326 11.4454 7.62142 11.3082 7.92965C11.1711 8.23787 10.9574 8.50592 10.6875 8.70833L9.5 9.5V11.0833M9.5 13.4583H9.50792M9.5 17.4167C11.5996 17.4167 13.6133 16.5826 15.0979 15.0979C16.5826 13.6133 17.4167 11.5996 17.4167 9.5C17.4167 7.40037 16.5826 5.38673 15.0979 3.90207C13.6133 2.41741 11.5996 1.58333 9.5 1.58333C7.40037 1.58333 5.38673 2.41741 3.90207 3.90207C2.41741 5.38673 1.58333 7.40037 1.58333 9.5C1.58333 11.5996 2.41741 13.6133 3.90207 15.0979C5.38673 16.5826 7.40037 17.4167 9.5 17.4167Z",
});

export const PinIcon = makeIcon({
  viewBox: 15,
  strokeWidth: 1.125,
  d: "M7.5 5.625H7.50625M11.875 5.625C11.875 8.75 7.5 12.5 7.5 12.5C7.5 12.5 3.125 8.75 3.125 5.625C3.125 5.05047 3.23816 4.48156 3.45803 3.95076C3.67789 3.41996 4.00015 2.93766 4.40641 2.53141C4.81266 2.12515 5.29496 1.80289 5.82576 1.58303C6.35656 1.36316 6.92547 1.25 7.5 1.25C8.07453 1.25 8.64344 1.36316 9.17424 1.58303C9.70504 1.80289 10.1873 2.12515 10.5936 2.53141C10.9998 2.93766 11.3221 3.41996 11.542 3.95076C11.7618 4.48156 11.875 5.05047 11.875 5.625Z",
});

export const BellIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M8.33333 16.6667H11.6667M15 6.66667C15 5.34058 14.4732 4.06881 13.5355 3.13113C12.5979 2.19345 11.3261 1.66667 10 1.66667C8.67392 1.66667 7.40215 2.19345 6.46447 3.13113C5.52678 4.06881 5 5.34058 5 6.66667C5 11.6667 2.5 13.3333 2.5 13.3333H17.5C17.5 13.3333 15 11.6667 15 6.66667Z",
});

export const SearchIcon = makeIcon({
  viewBox: 17,
  strokeWidth: 1.275,
  d: "M14.875 14.875L11.3333 11.3333M12.75 7.4375C12.75 8.84646 12.1903 10.1977 11.194 11.194C10.1977 12.1903 8.84646 12.75 7.4375 12.75C6.02854 12.75 4.67728 12.1903 3.681 11.194C2.68471 10.1977 2.125 8.84646 2.125 7.4375C2.125 6.02854 2.68471 4.67728 3.681 3.681C4.67728 2.68471 6.02854 2.125 7.4375 2.125C8.84646 2.125 10.1977 2.68471 11.194 3.681C12.1903 4.67728 12.75 6.02854 12.75 7.4375Z",
});

export const ChevronDownIcon = makeIcon({
  viewBox: 16,
  strokeWidth: 1.5,
  d: "M4 6L8 10L12 6",
});

export const CalendarIcon = makeIcon({
  viewBox: 16,
  strokeWidth: 1.5,
  d: "M5 2V5.4M11 2V5.4M2 7H14M3 3.8H13C13.2652 3.8 13.5196 3.90536 13.7071 4.09289C13.8946 4.28043 14 4.53478 14 4.8V12.8C14 13.0652 13.8946 13.3196 13.7071 13.5071C13.5196 13.6946 13.2652 13.8 13 13.8H3C2.73478 13.8 2.48043 13.6946 2.29289 13.5071C2.10536 13.3196 2 13.0652 2 12.8V4.8C2 4.53478 2.10536 4.28043 2.29289 4.09289C2.48043 3.90536 2.73478 3.8 3 3.8Z",
});

export const ArrowRightIcon = makeIcon({
  viewBox: 16,
  strokeWidth: 1.5,
  d: "M3 8H12.5M9 11.5L12.5 8L9 4.5",
});

export const CloseSmallIcon = makeIcon({
  viewBox: 16,
  strokeWidth: 1.5,
  d: "M4 4L12 12M12 4L4 12",
});

export const CheckSmallIcon = makeIcon({
  viewBox: 16,
  strokeWidth: 1.5,
  d: "M3.5 8L6.5 11L12.5 5",
});

/** Staff toolbar icons (drawn for AgroGrid in the same stroke style). */
export const UndoIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M7.5 11.667L3.333 7.5L7.5 3.333M3.333 7.5H12.083C14.384 7.5 16.25 9.365 16.25 11.667C16.25 13.968 14.384 15.833 12.083 15.833H9.167",
});

export const RedoIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M12.5 11.667L16.667 7.5L12.5 3.333M16.667 7.5H7.917C5.616 7.5 3.75 9.365 3.75 11.667C3.75 13.968 5.616 15.833 7.917 15.833H10.833",
});

export const TrashIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M3.333 5.833H16.667M8.333 9.167V14.167M11.667 9.167V14.167M4.167 5.833L5 16.667H15L15.833 5.833M7.5 5.833V3.333H12.5V5.833",
});

export const SendIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M10 13.333V3.333M10 3.333L6.25 7.083M10 3.333L13.75 7.083M3.333 12.5V16.667H16.667V12.5",
});

export const ChevronLeftIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M12.5 15L7.5 10L12.5 5",
});

export const ChevronRightIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M7.5 15L12.5 10L7.5 5",
});

export const PhoneIcon = makeIcon({
  viewBox: 20,
  strokeWidth: 1.5,
  d: "M6.667 2.5H4.167C3.246 2.5 2.5 3.246 2.5 4.167C2.5 11.071 8.929 17.5 15.833 17.5C16.754 17.5 17.5 16.754 17.5 15.833V13.333L13.75 11.667L12.083 13.333C9.861 12.361 7.639 10.139 6.667 7.917L8.333 6.25L6.667 2.5Z",
});
