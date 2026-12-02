# Requirements Document

## Introduction

AgroGrid is a rural agricultural power-feeder and tubewell shift tracker for village substations. Each substation has four 11kV agricultural feeders that share the day's power in three 8-hour blocks. Farmers use AgroGrid to see when their feeder has power, to run tubewells in their assigned window, and to learn what to do when an outage or fault interrupts supply. Substation operators use a PIN-protected panel to change feeder state, log faults, and rotate the shift sequence.

This MVP runs on pre-seeded demo data with no backend. Feeder state, operator actions, and farmer preferences live in the browser. The MVP covers: seeded substation data, an All Feeders live board, a My Feeders watchlist, bell-icon alert subscriptions with a notification center, fair rotation with automatic compensation and fault transparency, an operator panel, and a bilingual high-contrast UI.

This revision adds a global UI/UX overhaul (left navigation rail on large screens, bottom bar on mobile, a 12-column dashboard with summary tiles and compact Feeder cards, plain farmer-friendly wording, and custom SVG icons), a Settings page (time format, language, theme), a redesigned map (custom controls, compliant OpenStreetMap credit, search, Locate Me, Feeder zone interaction), progressive Lineman contact, and device-local Farmer field issue reports that the Operator_Panel can use to upgrade an Unknown_Fault to a Known_Fault. Where a new requirement conflicts with an earlier one, the earlier requirement has been amended in place.

This second revision locks in a strict monochrome design system, replaces the Navigation_Rail and Dashboard with a fixed 240px Sidebar plus Overview screen, consolidates the All Feeders board and My Feeders watchlist into Overview with a Feeder_Detail_Drawer, moves the map to its own route with CARTO basemap support and an API-key fallback, and restates the Operator_Panel and Settings_Page layouts. Requirements 16, 18, 19, 23, and 24 are amended in place to reflect this; their prior text is superseded by the amended text below. All functionality in Requirements 1-32 is retained: Seed_Data, the Schedule_Engine, the Watchlist and its three pinning methods, Alert_Subscriptions and the Notification_Center, the fairness schedule, auto-compensation, Fault transparency and Lineman contact, the Operator_Panel (PIN gate, power control, fault logging, shift rotation, Demo_Clock, action log, reset), bilingual support, and Farmer field issue reporting with device-local storage.

This third revision adds area selection and multiple substations. A first-run Setup_Flow lets a Farmer choose a language, find the village by PIN_Code, device location, or village name, choose the Substation that serves it, and optionally mark My feeders. Every screen then shows the Selected_Substation. The Overview becomes a Now_Summary above compact Feeder_Rows, and Lineman details move from the list into the Feeder_Detail_Drawer. Assumption A10 and Requirements 1, 9, 14, 19, 20, 27, 28, 29, and 30 are amended in place, and Requirements 40-52 are new. Wherever Requirements 1-39 refer to the substation, the four Feeders, or all Feeders, they mean those of the Selected_Substation. All other functionality is retained.

### Assumptions

The product steering leaves the allocation of four feeders to three blocks undefined. This document makes the following assumptions. They can be changed by editing this section and the requirements that reference it.

- **A1 (Allocation):** In each Rotation_Day, three feeders each hold exactly one Block (A, B, or C) and the fourth feeder holds no Block and is idle for that day. No two feeders share a Block under the normal schedule.
- **A2 (Rotation):** The four feeders form a cyclic Rotation_Sequence of four slots: Block A, Block B, Block C, Idle. At each Rotation_Day boundary (06:00 local time), every feeder advances by one slot, so each feeder holds each slot once every four days.
- **A3 (Queue order):** The Queue_Order sorts feeders by Projected_Start_Time, earliest first. The ACTIVE feeder is position 1. The idle feeder for the day is last, and its Projected_Start_Time is the start of its Block on the next Rotation_Day.
- **A4 (Clock):** All times use a single local time zone for the village substation. The MVP uses a Demo_Clock that can be set to the real device time or to a chosen time for demonstration.
- **A5 (Heavy feeders):** Every feeder is classed as heavy agricultural load for the overload warning. Two feeders ACTIVE at the same time triggers the warning.
- **A6 (Report storage):** Field_Reports are stored only in the IndexedDB of the browser on the device that submitted them. Field_Reports are not shared across devices, because the MVP has no backend or cloud storage. The Operator_Panel sees a Field_Report only when it runs in the same browser profile on the same device.
- **A7 (Geocoding):** Place search beyond the local data uses the public Nominatim service. Its usage policy limits the request rate and forbids autocomplete, so the MVP queries Nominatim only on explicit submit.
- **A8 (Demo_Clock scope):** The Demo_Clock is an operator and demonstration tool. It stays in the Operator_Panel and is not a Farmer preference.
- **A9 (Plain wording):** The Farmer_App uses the farmer-facing labels in Requirement 20. Internal terms in this document, such as Compensation_Window, do not appear on farmer-facing screens.
- **A10 (Selected substation):** AgroGrid serves several village substations per deployment. Each device has exactly one Selected_Substation at a time, chosen through the Setup_Flow or the Change link. The Sidebar header shows the Active_Substation name of the Selected_Substation, and every farmer-facing screen and the Operator_Panel are scoped to it.
- **A11 (CARTO key):** `NEXT_PUBLIC_CARTO_KEY` is an optional build-time environment variable. When present, the Live_Map requests CARTO raster tiles with that key. When absent, the Live_Map falls back to OpenStreetMap tiles with a grayscale CSS filter per the existing Requirement 16/24 behavior.
- **A12 (Demo data):** The Demo_Substations, their Feeders, Linemen, and served Villages are fictional demo data. Their PIN_Codes are demo values chosen to match the named towns, and are not an authoritative record of real supply areas.
- **A13 (PIN lookup):** The PIN_Lookup calls the public India Post API at https://api.postalpincode.in/pincode/{PIN_Code} directly from the browser. This third-party service can be slow, unavailable, or blocked by browser cross-origin rules, so every failure falls back to the Seed_Data. The PIN_Code is the only value sent to it.
- **A14 (Skipping setup):** Skipping the Setup_Flow selects the Default_Substation with no village and no PIN_Code, so that the app is usable without any input.
- **A15 (Location privacy):** A device position used in the Setup_Flow or on the Live_Map stays in memory only, consistent with Requirement 26 criterion 10.
- **A16 (Lineman access):** The Lineman name and phone number are not shown in lists. A Farmer reaches them from a Feeder_Row through the Feeder_Detail_Drawer and the Contact_Sheet, and every fault view in the drawer places the Lineman card next to the fault details, which keeps the product rule that every Fault shows the Lineman contact.
- **A17 (One area per device):** The MVP stores one Area_Selection per browser profile and has no accounts.

## Glossary

- **AgroGrid**: The web application defined by this document, comprising the Farmer_App and the Operator_Panel.
- **Farmer_App**: The farmer-facing screens of AgroGrid: All Feeders board, My Feeders dashboard, Fault and Lineman card, fairness schedule, and Notification_Center.
- **Operator_Panel**: The PIN-protected screen where a Substation_Operator controls feeders.
- **Substation_Operator**: A person who uses the Operator_Panel.
- **Farmer**: A person who uses the Farmer_App and may hold tubewell connections on more than one feeder.
- **Feeder**: One of the four village 11kV agricultural power lines.
- **Block**: An 8-hour supply period. Block A is 06:00-14:00, Block B is 14:00-22:00, and Block C is 22:00-06:00 and crosses midnight.
- **Rotation_Day**: A 24-hour period starting at 06:00 local time.
- **Rotation_Sequence**: The ordered cycle of four slots (Block A, Block B, Block C, Idle) that is assigned to the four feeders and advances per assumption A2.
- **Schedule_Engine**: The pure, deterministic module that computes block assignments, queue order, projected start times, fairness schedules, and compensation windows from explicit inputs.
- **Feeder_Status**: The current state of a Feeder, one of ACTIVE, QUEUED, FAULT, or COMPENSATION.
- **ACTIVE**: Feeder_Status of a Feeder that is supplying power now.
- **QUEUED**: Feeder_Status of a Feeder that is waiting for its Block.
- **FAULT**: Feeder_Status of a Feeder that is interrupted by a logged Fault.
- **COMPENSATION**: Feeder_Status of a Feeder that is supplying power in a Compensation_Window.
- **Queue_Position**: The 1-based position of a Feeder in the Queue_Order.
- **Queue_Order**: The ordered list of all four Feeders per assumption A3.
- **Projected_Start_Time**: The time a Feeder begins its next supply period if the schedule runs without interruption.
- **Outage**: An interval of lost power during a Feeder's assigned Block, defined by an outage start time and an outage end time.
- **Compensation_Window**: A make-up supply interval whose duration in minutes equals the lost power duration of an Outage.
- **Fault**: A logged record of a Feeder interruption with a category, reason, optional ETA, and lost minutes.
- **Known_Fault**: A Fault whose cause is identified.
- **Unknown_Fault**: A Fault whose cause is not yet identified.
- **Lineman**: The assigned technician for a Feeder, with a name and a phone number.
- **Landmark**: A named village place associated with a Feeder (for example a temple, school, or canal outlet).
- **Transformer_ID**: The identifier of a distribution transformer on a Feeder.
- **Seed_Data**: The pre-loaded dataset of Demo_Substations and Villages and, for each Demo_Substation, its Feeders, GeoJSON geometry, Landmarks, Transformer_IDs, Lineman records, statuses, and queue positions.
- **Watchlist**: The set of Feeders a Farmer has pinned, stored in browser localStorage across all Substations. The Farmer_App shows only the Feeders of the Selected_Substation, in the "My feeders" section.
- **Alert_Subscription**: A Farmer's choice, stored per Feeder in localStorage, to receive alerts for that Feeder.
- **Alert_Event**: A state change on a subscribed Feeder of one of four types: became ACTIVE, received COMPENSATION time, logged a FAULT, or had its schedule modified.
- **Toast_Banner**: A transient on-screen message shown when an Alert_Event occurs.
- **Notification_Center**: The header Notification Bell and its drawer listing logged alerts with timestamps.
- **Unread_Badge**: The count of unread alerts displayed on the Notification Bell.
- **Web_Notification**: A browser-level notification created through the Web Notifications API.
- **Operator_PIN**: The demo PIN value 1234 that unlocks the Operator_Panel.
- **Overload_Warning**: A warning shown when two Feeders would be ACTIVE at the same time.
- **Language_Toggle**: The control that switches the Farmer_App between English and Punjabi (ਪੰਜਾਬੀ).
- **Translation_Layer**: The single store of all user-visible strings in English and Punjabi.
- **Night_Theme**: The high-contrast dark theme with large text and large touch targets for outdoor night use.
- **Demo_Clock**: The time source the application passes into the Schedule_Engine, per assumption A4.
- **Navigation_Rail**: Superseded by Sidebar. Retained only as a historical term; no new requirement references it.
- **Bottom_Bar**: The main navigation bar fixed to the bottom of the viewport at widths below the Sidebar breakpoint, per the amended Requirement 18.
- **Dashboard**: Superseded by Overview. Retained only as a historical term; no new requirement references it.
- **Summary_Tile**: Superseded by the KPI_Strip tiles in the amended Requirement 19.
- **Feeder_Card**: Compatibility alias for Feeder_Row. Wherever a requirement says Feeder_Card, it means Feeder_Row as defined in Requirement 50.
- **Detail_Stage**: Superseded by the Feeder_Detail_Drawer in the amended Requirement 19 and new Requirement 34.
- **Make_Up_Power**: The farmer-facing label for a Compensation_Window.
- **Settings_Page**: The Farmer_App screen, reachable from the Sidebar and Bottom_Bar, where the Farmer sets Time_Format, Language, and Theme.
- **Preferences**: The three persisted Farmer settings: Time_Format, Language, and Theme.
- **Time_Format**: The Preferences choice of 12-hour AM/PM (default) or 24-hour display of times.
- **Format_Time_Helper**: The single pure function `formatTime` in the shared library that renders every displayed time from an instant, a Time_Format, and a language.
- **Theme**: The Preferences choice of Night Field Mode (dark, default) or Daylight Mode (light), persisted using the same two values as the monochrome Dark and Light palettes in the amended Requirement 23.
- **Map_Controls**: The custom floating zoom, Locate Me, and search controls drawn over the map in place of the default Leaflet controls.
- **Attribution_Credit**: The compact "© OpenStreetMap" credit linking to https://www.openstreetmap.org/copyright, shown when the Live_Map falls back to OpenStreetMap tiles.
- **Info_Button**: The (i) button into which the Attribution_Credit collapses and that re-reveals it.
- **Local_Search**: Matching of typed text against Feeder names, Landmark names, and Transformer_IDs held in the Seed_Data.
- **Place_Search**: A query to the Nominatim service at https://nominatim.openstreetmap.org/search, sent only on explicit submit.
- **Locate_Me**: The map button that obtains the device position from the browser.
- **You_Marker**: The pulsing marker labelled "You" showing the Farmer's position or simulated pin.
- **Simulated_Pin**: A You_Marker placed by tapping the map after the Farmer chooses Simulate field pin.
- **Feeder_Zone**: The boundary polygon of a Feeder drawn on the map.
- **Contact_Sheet**: The sheet or popover opened from a Contact Lineman button, showing the Lineman phone number, a Copy Number action, and a Call Lineman action.
- **Field_Report**: A Farmer-submitted record about a Feeder in FAULT, holding an Issue_Tag, notes, optional Media_Attachment, and a timestamp.
- **Issue_Tag**: One of Fallen Pole, Tree Touching Line, Sparking Transformer, Broken Wire/Jumper, or Other.
- **Media_Attachment**: An image or video file chosen by the Farmer for a Field_Report.
- **Report_Store**: The IndexedDB database holding Field_Report metadata and Media_Attachment Blobs on the device.
- **Report_Drawer**: The drawer in which a Farmer completes and submits a Field_Report.
- **Sidebar**: The fixed 240px-wide left navigation panel shown at viewport widths of 768 CSS pixels (`md:`) and above, replacing the Navigation_Rail, per the amended Requirement 18.
- **Active_Substation**: The name of the Selected_Substation, shown in the Sidebar header per assumption A10.
- **Overview**: The screen at route "/" containing the Overview header, the Now_Summary, the "My feeders" section, and the "All feeders" section, for the Selected_Substation, per the amended Requirement 19 and Requirement 49.
- **KPI_Strip**: Superseded by Now_Summary. Retained only as a historical term; no new requirement references it.
- **Feeder_Detail_Drawer**: The slide-over drawer, opened from a Feeder_Row, showing one Feeder's status, make-up power, fault details, Lineman card, actions, Transformer_IDs and Landmarks, 7-day fairness schedule, Report field issue button, and Field_Report feed, per Requirements 34 and 51.
- **Live_Map**: The screen at route "/map", replacing the map previously embedded in the All Feeders screen and the Dashboard, per new Requirement 35.
- **Monochrome_Tokens**: The CSS variable design tokens `--background`, `--surface`, `--surface-2`, `--border`, `--foreground`, `--muted`, `--subtle`, and the primary button colors defined in `.kiro/steering/tech.md`, applied via `data-theme` on `<html>`, per the amended Requirement 16.
- **Status_Pill**: A monochrome pill containing an 8px status dot and a text label that conveys Feeder_Status, per the amended Requirement 16.
- **Feeder_Strip**: The compact horizontal (mobile) or vertical (desktop) list of feeder-zone shortcuts overlaid on the Live_Map for jumping between zones, per new Requirement 35.
- **Substation**: A village electrical substation with its own location, served PIN_Codes, served Villages, four Feeders, and independent Rotation_Sequence state.
- **Demo_Substation**: A Substation defined in the Seed_Data.
- **Default_Substation**: The Demo_Substation derived from the earlier single-substation seed, used when the Farmer skips the Setup_Flow.
- **Selected_Substation**: The Substation named in the stored Area_Selection.
- **PIN_Code**: A six-digit Indian postal code that does not begin with 0. It is distinct from the Operator_PIN.
- **Village**: A named place with a PIN_Code. It is either a Seed_Data Village with an identifier and coordinate, or a post office name returned by the PIN_Lookup.
- **Area_Selection**: The record of the Selected_Substation identifier, the PIN_Code or none, and the village reference (a Seed_Data Village identifier or a post office name) or none.
- **Area_Store**: The localStorage record that holds the Area_Selection, separate from the Preferences.
- **Setup_Flow**: The guided route "/setup" with the steps Language, Find your area, Choose substation, and My feeders.
- **PIN_Lookup**: The query to the India Post API that returns the district, state, and post office names for a PIN_Code, with a Seed_Data fallback.
- **PIN_Lookup_Result**: The district, state, and unique post office names produced by a successful PIN_Lookup.
- **Reference_Position**: The device position returned by Use my location, or the coordinate of the seed Village the Farmer chose, or none.
- **Matching_Substations**: The Demo_Substations that serve the chosen seed Village, or, when no seed Village is chosen, the Demo_Substations whose served PIN_Codes include the chosen PIN_Code.
- **Now_Summary**: The single bordered summary at the top of the Overview showing Power now, Next, and Faults for the Selected_Substation.
- **Feeder_Row**: The compact list item that shows one Feeder's status, name, shift window, queue turn, time chip, and Bell toggle, per Requirement 50.
- **Time_Chip**: The part of a Feeder_Row that shows remaining supply time, time until start, or the Fault category.

## Requirements

### Requirement 1: Pre-Seeded Village Substation Data

**User Story:** As a Farmer, I want the village feeders to be pre-loaded with their geography, people, and status, so that I can use AgroGrid immediately without setup.

#### Acceptance Criteria

1. THE AgroGrid SHALL provide Seed_Data containing at least three Demo_Substations per Requirement 40, each with exactly four Feeders.
2. THE Seed_Data SHALL define for each Feeder a feeder identifier, a display name in English and Punjabi, a GeoJSON boundary polygon, and a GeoJSON line geometry.
3. THE Seed_Data SHALL define for each Feeder at least two Landmarks, each with a name in English and Punjabi and a coordinate.
4. THE Seed_Data SHALL define for each Feeder at least two Transformer_IDs, each with a coordinate.
5. THE Seed_Data SHALL define for each Feeder exactly one Lineman with a name and a phone number.
6. THE Seed_Data SHALL define an initial Feeder_Status and an initial Queue_Position for each Feeder.
7. THE Seed_Data SHALL define the three Blocks as A 06:00-14:00, B 14:00-22:00, and C 22:00-06:00.
8. THE Seed_Data SHALL assign each Feeder an initial slot in the Rotation_Sequence of its Demo_Substation such that each of the four slots is held by exactly one Feeder of that Demo_Substation.
9. FOR ALL Feeders in the Seed_Data, serializing the Feeder to JSON then parsing the JSON SHALL produce a Feeder equal to the original (round-trip property).
10. IF the Seed_Data fails validation at load time, THEN THE AgroGrid SHALL display an error message naming the invalid field, the affected Demo_Substation, and the affected Feeder.

### Requirement 2: Schedule Engine

**User Story:** As a Farmer, I want the schedule to be calculated exactly and consistently, so that I can trust the times shown.

#### Acceptance Criteria

1. THE Schedule_Engine SHALL compute every result from its input arguments, including the current time, without reading the system clock, generating random values, performing I/O, or modifying its inputs.
2. THE Schedule_Engine SHALL reside in a module with no React or browser dependencies.
3. WHEN the Schedule_Engine receives a time and a Rotation_Sequence state, THE Schedule_Engine SHALL return the Block that contains that time, treating 22:00-06:00 as one Block that crosses midnight.
4. WHEN the Schedule_Engine receives a time between 00:00 and 05:59, THE Schedule_Engine SHALL assign that time to Block C of the previous Rotation_Day.
5. FOR ALL Rotation_Days, THE Schedule_Engine SHALL assign exactly three Feeders to Blocks A, B, and C respectively and exactly one Feeder to Idle, with no Feeder holding more than one Block.
6. WHEN the Schedule_Engine advances a Rotation_Sequence by four Rotation_Days, THE Schedule_Engine SHALL return the original assignment (periodicity property).
7. WHEN the Schedule_Engine computes the Queue_Order, THE Schedule_Engine SHALL return all four Feeders exactly once, sorted by Projected_Start_Time per assumption A3.
8. FOR ALL valid inputs, THE Schedule_Engine SHALL return identical outputs when called twice with identical arguments (determinism property).

### Requirement 3: Full Substation Live Board (All Feeders)

**User Story:** As a Farmer, I want to see every feeder on the substation in one view, so that I know which feeder is running, who is next, and when my turn starts.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide an All Feeders screen listing all four Feeders from the substation.
2. THE All Feeders screen SHALL display for each Feeder its name, Feeder_Status, Queue_Position, assigned Block, and Projected_Start_Time.
3. THE All Feeders screen SHALL visually distinguish the ACTIVE Feeder from all other Feeders.
4. THE All Feeders screen SHALL list Feeders in Queue_Order.
5. WHILE a Feeder is ACTIVE or in COMPENSATION, THE All Feeders screen SHALL display the remaining supply time for that Feeder in hours and minutes, updated once per minute.
6. WHILE the Feeder_Status of a Feeder is QUEUED, THE All Feeders screen SHALL display the time remaining until the Projected_Start_Time of that Feeder.
7. WHEN the Feeder_Status or Queue_Order changes, THE All Feeders screen SHALL update within 1 second without a page reload.
8. THE All Feeders screen SHALL display a map showing all four Feeder lines and boundaries from the Seed_Data on OpenStreetMap tiles, with the Map_Controls and Attribution_Credit defined in Requirements 24 to 27.
9. WHEN a Farmer taps a Feeder on the map, THE Farmer_App SHALL show a popup with the Feeder name, Feeder_Status, Queue_Position, Projected_Start_Time, the Bell toggle, and the Pin to My Feeders action for that Feeder.
10. THE Farmer_App SHALL render the Projected_Start_Time of every Feeder assuming no interruption occurs after the current moment.

### Requirement 4: Multi-Feeder Farmer Watchlist (My Feeders)

**User Story:** As a Farmer with tubewells on several sides of the village, I want to save multiple feeders and compare them, so that I can plan my irrigation across all my connections.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide a My Feeders screen showing the Feeders in the Watchlist.
2. WHEN a Farmer taps a Feeder on the Leaflet map and confirms the pin action, THE Farmer_App SHALL add that Feeder to the Watchlist.
3. WHEN a Farmer activates Locate_Me or places a Simulated_Pin, THE Farmer_App SHALL identify the Feeder whose boundary contains the coordinate and offer to add that Feeder to the Watchlist.
4. IF the coordinate lies outside every Feeder boundary, THEN THE Farmer_App SHALL display a message stating that no Feeder matches the location and SHALL offer the nearest Feeder by distance to its line.
5. IF the browser denies location permission or location is unavailable, THEN THE Farmer_App SHALL display a message stating that location is unavailable, SHALL offer Simulate field pin per Requirement 26, and SHALL keep the map tap and search methods available.
6. WHEN a Farmer enters search text, THE Farmer_App SHALL list Feeders matching the text against Feeder names, Landmark names, and Transformer_IDs in both English and Punjabi, ignoring letter case.
7. WHEN a Farmer selects a search result, THE Farmer_App SHALL add the matching Feeder to the Watchlist.
8. WHEN a Farmer adds or removes a Feeder, THE Farmer_App SHALL write the updated Watchlist to localStorage within 1 second.
9. WHEN the Farmer_App starts, THE Farmer_App SHALL restore the Watchlist from localStorage.
10. IF the stored Watchlist data is missing, malformed, or references an unknown Feeder, THEN THE Farmer_App SHALL start with an empty Watchlist and discard only the invalid entries.
11. THE My Feeders screen SHALL display for each saved Feeder its live timer, its Queue_Position, its next-turn Projected_Start_Time, and its Compensation_Window if one exists.
12. THE My Feeders screen SHALL present all saved Feeders side by side or stacked on one screen so that the Farmer can compare timers, queue positions, and Compensation_Windows without navigating away.
13. WHEN a Farmer adds a Feeder that is already in the Watchlist, THE Farmer_App SHALL leave the Watchlist unchanged and SHALL inform the Farmer that the Feeder is already saved (idempotence property).
14. FOR ALL Watchlists, saving to localStorage then loading SHALL produce an equal Watchlist (round-trip property).
15. WHILE the Watchlist is empty, THE My Feeders screen SHALL display instructions for the three pinning methods.

### Requirement 5: Bell Icon Alert Subscriptions

**User Story:** As a Farmer, I want to subscribe to alerts for specific feeders, so that I am told when a feeder I depend on changes.

#### Acceptance Criteria

1. THE Farmer_App SHALL display a Bell toggle button on every Feeder card and every Feeder map popup.
2. WHEN a Farmer taps the Bell toggle of a Feeder that is not subscribed, THE Farmer_App SHALL create an Alert_Subscription for that Feeder and show the Bell in the subscribed state.
3. WHEN a Farmer taps the Bell toggle of a subscribed Feeder, THE Farmer_App SHALL remove the Alert_Subscription for that Feeder and show the Bell in the unsubscribed state.
4. WHEN an Alert_Subscription changes, THE Farmer_App SHALL write all Alert_Subscriptions to localStorage within 1 second.
5. WHEN the Farmer_App starts, THE Farmer_App SHALL restore Alert_Subscriptions from localStorage.
6. THE Farmer_App SHALL keep the subscription state independent of Watchlist membership.
7. FOR ALL Alert_Subscription sets, saving to localStorage then loading SHALL produce an equal set (round-trip property).
8. THE Bell toggle SHALL have a touch target of at least 48 by 48 CSS pixels and an accessible label that states the Feeder name and the subscription state.

### Requirement 6: Live Notification Center

**User Story:** As a Farmer, I want instant and recorded alerts when a subscribed feeder changes, so that I do not miss a power window even if I look away.

#### Acceptance Criteria

1. WHEN a subscribed Feeder changes to ACTIVE, THE Farmer_App SHALL raise an Alert_Event of type ACTIVE for that Feeder.
2. WHEN a subscribed Feeder receives a Compensation_Window, THE Farmer_App SHALL raise an Alert_Event of type COMPENSATION for that Feeder.
3. WHEN a Fault is logged on a subscribed Feeder, THE Farmer_App SHALL raise an Alert_Event of type FAULT for that Feeder.
4. WHEN the schedule of a subscribed Feeder is modified, THE Farmer_App SHALL raise an Alert_Event of type SCHEDULE_CHANGE for that Feeder.
5. WHEN an Alert_Event is raised, THE Farmer_App SHALL display a Toast_Banner naming the Feeder and the event type within 1 second.
6. WHEN an Alert_Event is raised, THE Notification_Center SHALL add an entry containing the Feeder name, the event type, and the timestamp of the event.
7. THE Farmer_App SHALL display the Notification Bell in the header of every farmer-facing screen with an Unread_Badge showing the number of unread alerts.
8. WHILE the number of unread alerts is zero, THE Farmer_App SHALL hide the Unread_Badge.
9. WHEN a Farmer opens the Notification_Center drawer, THE Farmer_App SHALL list alerts in reverse chronological order and SHALL mark all listed alerts as read.
10. WHEN a Farmer taps clear in the Notification_Center, THE Farmer_App SHALL remove all alerts from the drawer.
11. WHERE the browser has granted notification permission, THE Farmer_App SHALL also fire a Web_Notification for each Alert_Event.
12. WHERE the browser has not yet decided notification permission, THE Farmer_App SHALL offer a control to request notification permission when a Farmer subscribes to a first Feeder.
13. IF the browser denies notification permission or does not support the Web Notifications API, THEN THE Farmer_App SHALL continue to deliver Toast_Banners and Notification_Center entries.
14. WHEN a Feeder changes state and the Feeder has no Alert_Subscription, THE Farmer_App SHALL raise no Alert_Event, Toast_Banner, notification entry, or Web_Notification for that change.
15. THE Notification_Center SHALL persist alerts in localStorage and SHALL retain at most the 100 most recent alerts.
16. THE Toast_Banner, Notification_Center entries, and Web_Notification text SHALL be displayed in the language currently selected on the Language_Toggle.

### Requirement 7: Fair Rotation Schedule

**User Story:** As a Farmer, I want to see how day and night supply is shared over the coming week, so that I can see the rotation is fair and plan ahead.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide a fairness schedule showing the Block assignment of each Feeder for seven consecutive Rotation_Days starting from the current Rotation_Day.
2. THE fairness schedule SHALL mark each Block as day supply (Blocks A and B) or night supply (Block C), and SHALL mark idle days.
3. THE Schedule_Engine SHALL generate the fairness schedule from the Rotation_Sequence per assumptions A1 and A2.
4. FOR ALL four consecutive Rotation_Days, THE Schedule_Engine SHALL assign each Feeder to each of Block A, Block B, Block C, and Idle exactly once (fairness invariant).
5. WHEN the Substation_Operator rotates the shift sequence, THE Farmer_App SHALL regenerate the fairness schedule from the new Rotation_Sequence.
6. THE Farmer_App SHALL highlight the Feeders in the Watchlist within the fairness schedule.

### Requirement 8: Auto-Compensation

**User Story:** As a Farmer, I want an exact make-up window when an outage cuts my feeder's supply, so that I can still irrigate for my full assigned time.

#### Acceptance Criteria

1. WHEN an Outage occurs during the assigned Block of a Feeder, THE Schedule_Engine SHALL compute a Compensation_Window whose duration in minutes equals the number of minutes between the outage start time and the outage end time that fall inside the assigned Block.
2. THE Schedule_Engine SHALL compute Compensation_Window durations and times to the minute.
3. WHEN an Outage spans the 00:00 boundary within Block C, THE Schedule_Engine SHALL compute the lost duration across midnight correctly.
4. IF an Outage lies partly outside the assigned Block of the Feeder, THEN THE Schedule_Engine SHALL count only the minutes inside the assigned Block as lost.
5. IF an Outage lies entirely outside the assigned Block of the Feeder, THEN THE Schedule_Engine SHALL compute a Compensation_Window of zero minutes.
6. IF the outage end time is earlier than the outage start time and the interval does not cross midnight within the assigned Block, THEN THE Schedule_Engine SHALL reject the input with a validation error.
7. WHEN the Schedule_Engine computes a Compensation_Window, THE Schedule_Engine SHALL place the Compensation_Window start at the end of the Block that contains the Outage, or at the next available interval in which no other Feeder is ACTIVE, so that no two Feeders are ACTIVE simultaneously.
8. FOR ALL Outages, the sum of lost minutes inside the assigned Block SHALL equal the Compensation_Window duration (invariant property).
9. FOR ALL Outages split into two consecutive parts, the Compensation_Window duration for the whole Outage SHALL equal the sum of the Compensation_Window durations of the two parts (metamorphic property).
10. WHEN a Compensation_Window is created, THE Farmer_App SHALL show its start time, end time, and duration in minutes on the Feeder card and on the My Feeders screen if the Feeder is in the Watchlist.
11. WHILE the current time lies inside a Compensation_Window of a Feeder, THE Feeder_Status of that Feeder SHALL be COMPENSATION.

### Requirement 9: Fault Transparency and Lineman Contact

**User Story:** As a Farmer, I want to know what kind of fault has hit my feeder, why, and when it will be fixed, and to call the lineman directly, so that I can decide what to do.

#### Acceptance Criteria

1. THE Farmer_App SHALL display a Fault and Lineman card inside the Feeder_Detail_Drawer of every Feeder with a logged Fault.
2. THE Fault and Lineman card SHALL show the Fault category as Known or Unknown.
3. WHERE the Fault is a Known_Fault, THE Fault and Lineman card SHALL show the reason and an ETA for restoration.
4. WHERE the Fault is an Unknown_Fault, THE Fault and Lineman card SHALL show a label stating that the cause is under investigation.
5. THE Fault and Lineman card SHALL show the Lineman name for the Feeder and SHALL show the Lineman phone number only inside the Contact_Sheet per Requirement 28.
6. THE Call Lineman button inside the Contact_Sheet SHALL open a tel: link with the Lineman phone number.
7. THE Call Lineman button and the Contact Lineman button SHALL have a touch target of at least 48 by 48 CSS pixels.
8. THE Fault and Lineman card SHALL show the Make_Up_Power computed for the lost minutes of the Fault.
9. THE Farmer_App SHALL display the Lineman name and a Contact Lineman button in the Feeder_Detail_Drawer of every Feeder, whether or not a Fault is logged, and SHALL NOT display the Lineman name, the Lineman phone number, or a Contact Lineman button on any Feeder_Row.
10. WHEN a Fault is resolved, THE Farmer_App SHALL remove the Fault and Lineman fault details for that Feeder and SHALL set the Feeder_Status per the Schedule_Engine.

### Requirement 10: Substation Operator Access

**User Story:** As a Substation_Operator, I want the operator controls protected by a PIN, so that farmers cannot change feeder state by accident.

#### Acceptance Criteria

1. THE AgroGrid SHALL provide an Operator_Panel on a route separate from the Farmer_App screens.
2. WHEN a user opens the Operator_Panel, THE AgroGrid SHALL request the Operator_PIN before showing any operator control.
3. WHEN the user enters the Operator_PIN 1234, THE AgroGrid SHALL unlock the Operator_Panel for the current browser session.
4. IF the user enters an incorrect PIN, THEN THE AgroGrid SHALL keep the Operator_Panel locked and SHALL display an error message.
5. IF the user enters three consecutive incorrect PINs, THEN THE AgroGrid SHALL block further PIN entry for 30 seconds and SHALL display the remaining wait time.
6. THE Operator_Panel SHALL display a notice that the PIN is a demo credential and provides no real security.
7. WHEN the browser session ends, THE AgroGrid SHALL lock the Operator_Panel again.

### Requirement 11: Operator Feeder Power Control

**User Story:** As a Substation_Operator, I want to switch feeder power on and off and be warned about overload, so that I can run the substation safely.

#### Acceptance Criteria

1. WHILE the Operator_Panel is unlocked, THE Operator_Panel SHALL display a power toggle for each Feeder showing its current Feeder_Status.
2. WHEN the Substation_Operator switches a Feeder on, THE AgroGrid SHALL set the Feeder_Status of that Feeder to ACTIVE and update the Queue_Order.
3. WHEN the Substation_Operator switches a Feeder off, THE AgroGrid SHALL set the Feeder_Status of that Feeder to QUEUED and update the Queue_Order.
4. IF the Substation_Operator switches a Feeder on while another Feeder is ACTIVE, THEN THE Operator_Panel SHALL display an Overload_Warning naming both Feeders and SHALL require explicit confirmation before applying the change.
5. IF the Substation_Operator declines the Overload_Warning, THEN THE AgroGrid SHALL leave all Feeder_Status values unchanged.
6. WHEN the Substation_Operator confirms the Overload_Warning, THE AgroGrid SHALL apply the change and SHALL record the overload override in an operator action log with a timestamp.
7. WHEN any Feeder_Status changes by operator action, THE Farmer_App SHALL reflect the new state on all farmer-facing screens within 1 second.
8. THE Operator_Panel SHALL maintain an operator action log showing each action with a timestamp, the Feeder, and the action type.
9. WHEN the Substation_Operator makes a change, THE AgroGrid SHALL raise Alert_Events per Requirement 6 for every subscribed Feeder affected by the change.

### Requirement 12: Operator Fault Logging

**User Story:** As a Substation_Operator, I want to log a fault with its type and lost minutes, so that farmers see the fault and receive correct make-up time automatically.

#### Acceptance Criteria

1. WHILE the Operator_Panel is unlocked, THE Operator_Panel SHALL provide a form to log a Fault with a Feeder, a category of Known or Unknown, lost minutes, and an outage start time.
2. WHERE the category is Known, THE Operator_Panel SHALL require a reason and an ETA before accepting the Fault.
3. IF the lost minutes value is not a whole number of at least 1, THEN THE Operator_Panel SHALL reject the Fault and display a validation message.
4. IF the lost minutes value exceeds the minutes remaining in the Block of the affected Feeder, THEN THE Operator_Panel SHALL reject the Fault and display the maximum allowed value.
5. WHEN the Substation_Operator submits a valid Fault, THE AgroGrid SHALL set the Feeder_Status of the affected Feeder to FAULT.
6. WHEN the Substation_Operator submits a valid Fault, THE Schedule_Engine SHALL recalculate the Compensation_Window of the affected Feeder from the lost minutes and update the schedules of all other Feeders so that no two Feeders are ACTIVE simultaneously.
7. WHEN the Substation_Operator submits a valid Fault, THE AgroGrid SHALL raise Alert_Events per Requirement 6 for subscribed Feeders, including type FAULT for the affected Feeder and type SCHEDULE_CHANGE for each Feeder whose Projected_Start_Time changed.
8. WHEN the Substation_Operator marks a Fault as resolved, THE AgroGrid SHALL begin the Compensation_Window at its computed start and SHALL set the Feeder_Status to COMPENSATION while the Compensation_Window is running.
9. WHEN a Compensation_Window ends, THE AgroGrid SHALL set the Feeder_Status of the Feeder per the Schedule_Engine.
10. WHEN the Substation_Operator logs a second Fault on a Feeder that already has an unresolved Fault, THE AgroGrid SHALL add the lost minutes of the second Fault to the existing Compensation_Window.

### Requirement 13: Operator Shift Rotation

**User Story:** As a Substation_Operator, I want to rotate the shift sequence, so that every feeder gets day and night supply fairly over time.

#### Acceptance Criteria

1. WHILE the Operator_Panel is unlocked, THE Operator_Panel SHALL provide a Rotate Shift control.
2. WHEN the Substation_Operator activates the Rotate Shift control, THE Operator_Panel SHALL show a preview of the new Rotation_Sequence and require confirmation.
3. WHEN the Substation_Operator confirms the rotation, THE Schedule_Engine SHALL advance every Feeder by one slot of the Rotation_Sequence per assumption A2.
4. WHEN the Substation_Operator confirms the rotation, THE AgroGrid SHALL recompute Queue_Order, Queue_Position, and Projected_Start_Time for all Feeders.
5. WHEN the Substation_Operator confirms the rotation, THE AgroGrid SHALL raise a SCHEDULE_CHANGE Alert_Event for each subscribed Feeder whose Block or Projected_Start_Time changed.
6. FOR ALL Rotation_Sequences, applying four consecutive rotations SHALL produce the original Rotation_Sequence (periodicity property).
7. IF a Feeder has an unresolved Fault when rotation is requested, THEN THE Operator_Panel SHALL warn that the unresolved Fault will keep the Feeder in FAULT status and SHALL require confirmation.

### Requirement 14: Real-Time State Sharing

**User Story:** As a Substation_Operator demonstrating the system, I want farmer screens to react to my actions immediately, so that alerts can be shown live.

#### Acceptance Criteria

1. THE AgroGrid SHALL keep Feeder state, Faults, Compensation_Windows, and the Rotation_Sequence in a shared state store that holds one independent state record for each Substation.
2. WHEN the shared state changes in one browser tab, THE AgroGrid SHALL propagate the change to other open tabs of the same browser within 1 second.
3. WHEN the shared state changes, THE AgroGrid SHALL persist the state to localStorage.
4. WHEN the AgroGrid starts, THE AgroGrid SHALL restore the shared state from localStorage, or SHALL load the Seed_Data if no stored state exists.
5. IF the stored shared state is malformed, THEN THE AgroGrid SHALL load the Seed_Data and SHALL display a notice that stored state was reset.
6. WHEN the Substation_Operator activates a reset control, THE AgroGrid SHALL restore the Seed_Data state of the Selected_Substation and the initial Demo_Clock after confirmation.
7. THE Demo_Clock SHALL allow the Substation_Operator to switch between device time and a chosen fixed time with a speed multiplier.

### Requirement 15: Bilingual Interface

**User Story:** As a Punjabi-speaking Farmer, I want to switch the whole app between English and Punjabi instantly, so that I can read every screen in my own language.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide the Language_Toggle on the Settings_Page and SHALL NOT display the Language_Toggle in the header.
2. WHEN the Farmer activates the Language_Toggle, THE Farmer_App SHALL switch every user-visible string on every farmer-facing screen between English and Punjabi (ਪੰਜਾਬੀ) without a page reload within 200 ms.
3. THE Farmer_App SHALL obtain every user-visible string from the Translation_Layer.
4. FOR ALL string keys in the Translation_Layer, THE Translation_Layer SHALL provide both an English value and a Punjabi value that are non-empty.
5. WHEN the Farmer selects a language, THE Farmer_App SHALL store the selection in localStorage and SHALL restore it at the next start.
6. IF no language selection is stored, THEN THE Farmer_App SHALL default to English.
7. THE Farmer_App SHALL render Punjabi text in a font that supports the Gurmukhi script.
8. THE Farmer_App SHALL format times per the Time_Format preference in Requirement 22, and SHALL display Gurmukhi numerals when Punjabi is selected and Western numerals when English is selected.
9. THE Farmer_App SHALL localize Feeder names, Landmark names, Fault categories, Feeder_Status labels, and Block names through data in the Seed_Data or the Translation_Layer.
10. THE Operator_Panel SHALL display its text in English only for the MVP, and SHALL display times per the Time_Format preference.

### Requirement 16: High-Contrast Night Theme and Accessibility

**User Story:** As a Farmer working outdoors at night, I want a high-contrast, strictly monochrome screen with large text and large buttons, so that I can read and use the app easily in the field.

#### Acceptance Criteria

1. THE Farmer_App SHALL apply the Monochrome_Tokens defined in `.kiro/steering/tech.md` to every farmer-facing screen through CSS variables switched by `data-theme` on `<html>`, using the Dark palette WHILE the Theme preference is Night Field Mode and the Light palette WHILE the Theme preference is Daylight Mode.
2. THE Farmer_App SHALL NOT render a colored card background, banner, gradient, or heavy drop shadow on any surface; every card SHALL use a `--surface` background with a 1px solid `--border` hairline border.
3. THE Dark palette and the Light palette SHALL each use a text-to-background contrast ratio of at least 7:1 for primary text (`--foreground`) and at least 4.5:1 for secondary text (`--muted`), large text, icons, and interface component boundaries.
4. THE Farmer_App SHALL use `--subtle` only for text of 18 CSS pixels or larger, for icons, and for decorative elements, and SHALL use `--muted` for every small text label, because `--subtle` measures about 4:1 on the Dark canvas.
5. THE Dark palette and the Light palette SHALL each use a base body font size of at least 18 CSS pixels and a size of at least 32 CSS pixels for the live timer of a Feeder.
6. THE Farmer_App SHALL provide every interactive control with a touch target of at least 48 by 48 CSS pixels.
7. THE Farmer_App SHALL convey Feeder_Status only as a Status_Pill: an 8px status dot inside a monochrome pill with a text label, never by color alone and never as a colored card or banner.
8. THE Farmer_App SHALL use the dot color `#22C55E` for ACTIVE, `#EF4444` for FAULT, `#F59E0B` for COMPENSATION, and `#71717A` for QUEUED, and SHALL use a distinct icon for each of the four Feeder_Status values in addition to the dot.
9. THE Farmer_App SHALL render every clock, shift window, queue number, and countdown with the CSS property `font-variant-numeric: tabular-nums` so that numeric columns align.
10. THE Farmer_App SHALL render all farmer-facing screens without horizontal scrolling at a viewport width of 360 CSS pixels and at a viewport width of 390 CSS pixels.
11. THE Farmer_App SHALL load Leaflet map components on the client only.
12. THE Farmer_App SHALL render the Leaflet map with a presentation matching the selected Theme that keeps Feeder lines and markers distinguishable from the tiles.
13. IF map tiles fail to load, THEN THE Farmer_App SHALL continue to display Feeder lines, markers, and a list view of all Feeders.

### Requirement 17: Quality and Test Coverage of Core Logic

**User Story:** As a developer, I want the schedule and compensation logic covered by unit and property-based tests, so that errors in power-window math are caught before farmers rely on them.

#### Acceptance Criteria

1. THE Schedule_Engine SHALL have unit tests covering each Block boundary at 06:00, 14:00, 22:00, and the midnight crossing within Block C.
2. THE Schedule_Engine SHALL have property-based tests for the properties stated in Requirements 2, 7, 8, and 13.
3. THE Schedule_Engine SHALL have unit tests for Outages that start before, end after, or span the 00:00 boundary of Block C.
4. THE Seed_Data parser and Watchlist, Alert_Subscription, and shared-state serializers SHALL have round-trip property-based tests.
5. THE project SHALL provide a single command that runs all unit and property-based tests once and exits.
6. THE Format_Time_Helper SHALL have unit tests for midnight (00:00), noon (12:00), 12:59, 13:00, and 23:59 in each Time_Format and each language, and a property-based test that the 12-hour and 24-hour outputs of the same instant denote the same minute of the day.
7. THE Preferences serializer, the Field_Report metadata serializer, and the Place_Search cache key function SHALL have round-trip or idempotence property-based tests.
8. THE pure functions for Feeder zone matching, nearest-Feeder lookup, Local_Search, Place_Search rate limiting, media size validation, and Unknown_Fault to Known_Fault upgrade validation SHALL reside in the shared library with no React or browser dependencies and SHALL have unit tests.

### Requirement 18: Responsive Navigation Shell

**User Story:** As a Farmer, I want navigation that suits my phone or my computer, so that I can reach every screen with one tap.

#### Acceptance Criteria

1. WHILE the viewport width is 768 CSS pixels (`md:`) or more, THE Farmer_App SHALL display the fixed 240px-wide Sidebar on the left edge of every farmer-facing screen, with an Active_Substation header above the navigation entries.
2. WHILE the viewport width is below 768 CSS pixels, THE Farmer_App SHALL display a 56px top bar containing the current page title and the Notification Bell with its Unread_Badge, and SHALL display the 64px Bottom_Bar fixed to the bottom of every farmer-facing screen.
3. THE Sidebar and the Bottom_Bar SHALL each provide exactly four entries: Overview at route "/", Live Map at route "/map", Operator at the Operator_Panel entry point, and Settings_Page at route "/settings".
4. THE Sidebar and the Bottom_Bar SHALL each mark the entry of the current screen with a label and a visual highlight that does not rely on color alone.
5. THE Sidebar and the Bottom_Bar SHALL each give every entry a touch target of at least 48 by 48 CSS pixels and a text label.
6. THE Farmer_App SHALL keep the Notification Bell visible in the Sidebar header on desktop and in the 56px top bar on mobile, per Requirement 6.
7. THE Operator entry in the Sidebar and the Bottom_Bar SHALL navigate to the Operator_Panel, which SHALL keep its PIN gate per Requirement 10.
8. THE Bottom_Bar SHALL NOT cover the last row of screen content, so that all content remains reachable by scrolling.
9. THE Farmer_App SHALL redirect the routes "/feeders", "/my-feeders", and "/fairness" to "/", because their content is consolidated into Overview and the Feeder_Detail_Drawer per the amended Requirement 19 and new Requirement 34.
10. THE Farmer_App SHALL apply `max-w-6xl mx-auto px-6 py-6` to the content workspace beside the Sidebar on viewport widths of 768 CSS pixels or more.

### Requirement 19: Overview with Now Summary and Compact Feeder Rows

**User Story:** As a Farmer, I want to see the state of my substation at a glance in a short list, so that I can decide within seconds whether to run my tubewell.

#### Note (amended)

Requirement 19 is amended in place. The KPI_Strip and the three-row Feeder_Card grid are replaced by the Now_Summary and single-column lists of Feeder_Rows. The layout is specified in Requirement 49 and the Feeder_Row anatomy in Requirement 50. Lineman details, the Pin to My Feeders control, the Details button, and the Transformer_ID move out of the list into the Feeder_Detail_Drawer per Requirement 51.

#### Acceptance Criteria

1. THE Overview screen at route "/" SHALL display, in order from top to bottom, the Overview header, the Now_Summary, the "My feeders" section when the Watchlist holds at least one Feeder of the Selected_Substation, and the "All feeders" section.
2. THE Overview screen SHALL present the Now_Summary per Requirement 49 in place of the former KPI_Strip.
3. THE "My feeders" section and the "All feeders" section SHALL each present their Feeders as a single-column list of Feeder_Rows inside one bordered container, per Requirement 49.
4. THE "All feeders" section SHALL display one Feeder_Row for each of the four Feeders of the Selected_Substation in Queue_Order.
5. THE "My feeders" section SHALL display one Feeder_Row for each Watchlist Feeder of the Selected_Substation in Queue_Order.
6. EVERY Feeder_Row SHALL follow the anatomy defined in Requirement 50.
7. WHEN a Farmer activates a Feeder_Row, THE Overview screen SHALL open the Feeder_Detail_Drawer for that Feeder per Requirements 34 and 51.
8. WHEN the shared state changes, THE Overview screen SHALL update the Now_Summary and all Feeder_Rows within 1 second without a page reload.

### Requirement 20: Plain Farmer-Friendly Language and Custom Icons

**User Story:** As a Farmer with little technical background, I want simple words and clear pictures, so that I understand every screen without help.

#### Acceptance Criteria

1. THE Farmer_App SHALL label a Compensation_Window as "Make-up power" in English and with an equivalent Punjabi label from the Translation_Layer.
2. THE Farmer_App SHALL NOT display raw Feeder identifiers, raw Transformer_IDs outside search results and the Feeder_Detail_Drawer, raw ISO date strings, or epoch values on any farmer-facing screen.
3. THE Farmer_App SHALL express durations as hours and minutes in words or with the labels "h" and "min" from the Translation_Layer.
4. THE Farmer_App SHALL express a Fault category as the labels "Cause known" and "Cause not known yet", with Punjabi equivalents, in place of the terms Known_Fault and Unknown_Fault.
5. THE Farmer_App SHALL draw every icon as an inline SVG authored in the project, with no external icon font or icon image request.
6. THE Farmer_App SHALL provide custom inline SVG icons for each of: Feeder, tubewell, transformer, power line, lineman, bell, make-up power, fault, map pin, location, settings, and each Feeder_Status.
7. THE Farmer_App SHALL give each informative icon an accessible text alternative and SHALL mark each decorative icon as hidden from assistive technology.
8. THE Farmer_App SHALL obtain every label named in this requirement from the Translation_Layer.

### Requirement 21: Settings Page and Persisted Preferences

#### Note (amended)

Requirement 21 criterion 1 is amended: the Settings_Page is reachable from the Sidebar and the Bottom_Bar at route "/settings" per the amended Requirement 18, rather than from a generic "main navigation." Criteria 2 through 14 are unchanged and are restated by new Requirement 38 using segmented controls centred in a `max-w-xl` container.

**User Story:** As a Farmer, I want one place to choose my time format, language, and screen theme, so that the app looks and reads the way I prefer.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide the Settings_Page as an entry in the main navigation.
2. THE Settings_Page SHALL provide a Time_Format control with the options 12-hour AM/PM and 24-hour.
3. THE Settings_Page SHALL provide a Language control with the options English and ਪੰਜਾਬੀ.
4. THE Settings_Page SHALL provide a Theme control with the options Night Field Mode and Daylight Mode.
5. THE Settings_Page SHALL NOT provide a Demo_Clock control.
6. IF no Time_Format is stored, THEN THE Farmer_App SHALL use 12-hour AM/PM.
7. IF no Theme is stored, THEN THE Farmer_App SHALL use Night Field Mode.
8. WHEN a Farmer changes a Preference, THE Farmer_App SHALL apply the change to every open farmer-facing screen within 200 ms without a page reload.
9. WHEN a Farmer changes a Preference, THE Farmer_App SHALL write all Preferences to localStorage within 1 second.
10. WHEN the Farmer_App starts, THE Farmer_App SHALL restore the Preferences from localStorage.
11. IF the stored Preferences are missing, malformed, or contain an unknown value, THEN THE Farmer_App SHALL use the default for each invalid or missing Preference and SHALL keep each valid stored Preference.
12. FOR ALL Preferences, saving to localStorage then loading SHALL produce equal Preferences (round-trip property).
13. WHEN a Preference changes in one browser tab, THE Farmer_App SHALL apply the change in other open tabs of the same browser within 1 second.
14. THE Settings_Page SHALL give every control a touch target of at least 48 by 48 CSS pixels and a text label from the Translation_Layer.

### Requirement 22: Shared Time Formatting

**User Story:** As a Farmer, I want every time on every screen to follow my chosen format, so that I never misread a shift time.

#### Acceptance Criteria

1. THE Format_Time_Helper SHALL be a pure function of an instant, a Time_Format, and a language, with no React or browser dependencies and no reading of the system clock.
2. THE Farmer_App SHALL render every displayed time through the Format_Time_Helper, including shift Block times, Projected_Start_Time, Compensation_Window start and end times, fault ETA, and Alert_Event timestamps.
3. THE Operator_Panel SHALL render every displayed time through the Format_Time_Helper.
4. WHILE the Time_Format is 12-hour AM/PM, THE Format_Time_Helper SHALL return hours 1 to 12 with a minute value of two digits and a localized AM or PM marker, so that 00:00 renders as 12:00 AM and 12:00 renders as 12:00 PM.
5. WHILE the Time_Format is 24-hour, THE Format_Time_Helper SHALL return hours 00 to 23 and a minute value of two digits.
6. WHILE the language is Punjabi, THE Format_Time_Helper SHALL render digits as Gurmukhi numerals and SHALL render the AM and PM markers using the Punjabi strings from the Translation_Layer.
7. WHILE the language is English, THE Format_Time_Helper SHALL render digits as Western numerals and SHALL render the markers as AM and PM.
8. WHEN the Time_Format preference changes, THE Farmer_App SHALL re-render all displayed times in the new format.
9. FOR ALL instants, THE Format_Time_Helper SHALL return identical output when called twice with identical arguments (determinism property).
10. FOR ALL instants, the 12-hour output and the 24-hour output SHALL denote the same minute of the day (metamorphic property).

### Requirement 23: Light and Night Themes

**User Story:** As a Farmer, I want a dark screen for the field at night and a light screen for bright daylight, so that I can read the app in any light.

#### Acceptance Criteria

1. WHILE the Theme is Night Field Mode, THE Farmer_App SHALL apply the Monochrome_Tokens Dark palette to every farmer-facing screen, the Map_Controls, the Contact_Sheet, the Feeder_Detail_Drawer, and the Report_Drawer.
2. WHILE the Theme is Daylight Mode, THE Farmer_App SHALL apply the Monochrome_Tokens Light palette to every farmer-facing screen, the Map_Controls, the Contact_Sheet, the Feeder_Detail_Drawer, and the Report_Drawer.
3. THE Farmer_App SHALL keep a contrast ratio of at least 7:1 between primary text (`--foreground`) and its background in both Themes, and at least 4.5:1 for secondary text (`--muted`).
4. THE Farmer_App SHALL keep a contrast ratio of at least 4.5:1 for large text, icons, and interface component boundaries in both Themes.
5. THE Farmer_App SHALL convey Feeder_Status only through the Status_Pill defined in the amended Requirement 16, never through a colored card or background, in both Themes.
6. WHEN the Theme changes, THE Farmer_App SHALL apply the new Theme by switching `data-theme` on `<html>` without a page reload and without a flash of the other Theme at the next start.
7. THE Farmer_App SHALL present map tiles, Feeder lines, Feeder_Zones, and markers so that they remain distinguishable in both Themes.
8. THE Settings_Page Theme control SHALL persist the Theme using the same two stored values, "Night Field Mode" (dark) and "Daylight Mode" (light), described by this requirement, so that no additional theme values are introduced.

### Requirement 24: Map Controls and OpenStreetMap Attribution

**User Story:** As a Farmer, I want clean, large map controls and a clear map credit, so that I can use the map with one hand and the map data is properly credited.

#### Acceptance Criteria

1. THE Farmer_App SHALL hide the default Leaflet zoom controls and the default Leaflet attribution control (`.leaflet-control-attribution`) on every map, including on the Live_Map.
2. THE Farmer_App SHALL provide Map_Controls floating over the map with zoom in, zoom out, and Locate_Me buttons, rendered with the monochrome tokens and no colored backgrounds.
3. THE Map_Controls SHALL each have a touch target of at least 48 by 48 CSS pixels and an accessible label from the Translation_Layer.
4. WHILE the Live_Map renders CARTO tiles per Requirement 35, THE Farmer_App SHALL display a small, unobtrusive monochrome credit reading "© OpenStreetMap © CARTO" linking to https://www.openstreetmap.org/copyright and https://carto.com/attributions, and SHALL keep this credit visible at all times without collapsing it.
5. WHILE the Live_Map renders the OpenStreetMap fallback tiles per Requirement 35, THE Farmer_App SHALL display the Attribution_Credit as the text "© OpenStreetMap" linking to https://www.openstreetmap.org/copyright when the map first appears, and SHALL collapse the Attribution_Credit into the Info_Button after 5 seconds or on the Farmer's first pan, zoom, or tap of the map.
6. WHEN the Farmer activates the Info_Button, THE Farmer_App SHALL display the Attribution_Credit again and SHALL collapse the Attribution_Credit again after 5 seconds or on the next map interaction.
7. THE Info_Button SHALL remain visible and operable by keyboard and touch at all times while the OpenStreetMap fallback is displayed.
8. THE Farmer_App SHALL open the OpenStreetMap and CARTO credit links in a new browsing context.
9. THE Farmer_App SHALL display every map credit in every Theme with a contrast ratio of at least 4.5:1 against the map behind it.
10. IF map tiles fail to load, THEN THE Farmer_App SHALL keep the applicable credit and the Info_Button, when present, available.

### Requirement 25: Map Search

**User Story:** As a Farmer, I want to type a feeder, landmark, transformer, or place name on the map and jump to it, so that I can find my field quickly.

#### Acceptance Criteria

1. THE Farmer_App SHALL display a search bar overlaid on the map.
2. WHEN the Farmer types text in the search bar, THE Farmer_App SHALL list Local_Search matches for Feeders, Landmarks, and Transformer_IDs within 200 ms of each keystroke, ignoring letter case, in English and Punjabi.
3. WHEN the Farmer selects a Local_Search match, THE Farmer_App SHALL fly the map to that item and SHALL highlight the related Feeder.
4. THE Farmer_App SHALL send a Place_Search request only when the Farmer submits the search explicitly by the Enter key or the search button.
5. THE Farmer_App SHALL NOT send any request to Nominatim while the Farmer is typing.
6. WHEN the Farmer submits a search, THE Farmer_App SHALL send one Place_Search request in the form https://nominatim.openstreetmap.org/search?format=json&q=<URL-encoded text> with a limit of at most 5 results.
7. THE Farmer_App SHALL send at most one Place_Search request per second.
8. IF the Farmer submits a search less than 1 second after the previous Place_Search request, THEN THE Farmer_App SHALL delay the request until 1 second has passed and SHALL show that the search is in progress.
9. WHEN the Farmer submits a search text that matches a previous Place_Search text after trimming whitespace and ignoring letter case, THE Farmer_App SHALL show the cached results and SHALL NOT send a new request (idempotence property).
10. WHEN a Place_Search returns results, THE Farmer_App SHALL list them and SHALL fly the map to the result the Farmer selects.
11. WHEN a Place_Search returns no results, THE Farmer_App SHALL display a message stating that no place was found.
12. IF a Place_Search request fails, times out after 10 seconds, or the device is offline, THEN THE Farmer_App SHALL display a message stating that place search is unavailable and SHALL keep Local_Search working.
13. THE Farmer_App SHALL keep an empty or whitespace-only submit from sending any request.

### Requirement 26: Locate Me and Simulate Field Pin

**User Story:** As a Farmer standing in my field, I want the map to find my position and tell me which feeder supplies it, so that I can see my turn for that field.

#### Acceptance Criteria

1. WHEN the Farmer activates Locate_Me, THE Farmer_App SHALL request the device position from the browser.
2. WHEN the browser returns a position, THE Farmer_App SHALL place a pulsing You_Marker labelled "You" at that position and SHALL fly the map to it.
3. WHEN a You_Marker is placed, THE Farmer_App SHALL highlight the Feeder_Zone that contains the position and SHALL show the Feeder name, Feeder_Status, and Queue_Position.
4. IF the position lies outside every Feeder_Zone, THEN THE Farmer_App SHALL highlight the Feeder whose line is nearest and SHALL state that this Feeder is the nearest.
5. IF the browser denies location permission or the position is unavailable, THEN THE Farmer_App SHALL display a message stating that location is unavailable and SHALL offer a Simulate field pin button.
6. WHEN the Farmer activates Simulate field pin, THE Farmer_App SHALL place a Simulated_Pin at the position of the next map tap and SHALL then identify the covering or nearest Feeder as for a device position.
7. THE Farmer_App SHALL make the You_Marker pulse animation respect the operating system reduced-motion setting by showing a static ring when reduced motion is requested.
8. THE Farmer_App SHALL offer Pin to My Feeders and the Bell toggle for the identified Feeder.
9. WHEN the Farmer activates Locate_Me again, THE Farmer_App SHALL replace the existing You_Marker.
10. THE Farmer_App SHALL keep the position only in memory and SHALL NOT write it to localStorage or IndexedDB or send it to any server.

### Requirement 27: Feeder Zone Interaction

**User Story:** As a Farmer, I want to see each feeder area clearly and act on it from the map, so that I can zoom in, save it, and subscribe in one tap.

#### Acceptance Criteria

1. THE Farmer_App SHALL display a text label with the Feeder name on each Feeder_Zone.
2. WHEN the pointer hovers over a Feeder_Zone or the Farmer presses a Feeder_Zone, THE Farmer_App SHALL highlight that Feeder_Zone.
3. THE Farmer_App SHALL provide a zoom-to-feeder button for each Feeder that fits the map bounds to that Feeder_Zone.
4. WHEN the Farmer activates a zoom-to-feeder button, THE Farmer_App SHALL fly the map to the bounds of that Feeder_Zone.
5. THE Farmer_App SHALL provide a one-tap Pin to My Feeders action and the Bell toggle for each Feeder on the Feeder_Zone popup, the Bell toggle on the Feeder_Row, and the Pin to My Feeders action in the Feeder_Detail_Drawer.
6. WHEN the Farmer activates Pin to My Feeders for a Feeder, THE Farmer_App SHALL add the Feeder to the Watchlist per Requirement 4 without a separate confirmation step.
7. WHILE a Feeder is already in the Watchlist, THE Farmer_App SHALL show the Pin to My Feeders action in a pinned state with a label and an icon.
8. THE Farmer_App SHALL give the zoom-to-feeder, Pin to My Feeders, and Bell controls a touch target of at least 48 by 48 CSS pixels.
9. THE Farmer_App SHALL show the Feeder_Status of each Feeder_Zone by label and icon on the map in addition to color.

### Requirement 28: Progressive Lineman Contact

**User Story:** As a Farmer, I want to see who the lineman is and reach him only when I need to, so that cards stay simple and the phone number is one tap away.

#### Acceptance Criteria

1. THE Feeder_Detail_Drawer SHALL show the Lineman name and a Contact Lineman button, and THE Feeder_Row SHALL show neither.
2. WHEN the Farmer activates the Contact Lineman button, THE Farmer_App SHALL open the Contact_Sheet for that Feeder.
3. THE Contact_Sheet SHALL show the Lineman name and the Lineman phone number.
4. THE Contact_Sheet SHALL provide a Copy Number button and a Call Lineman button.
5. WHEN the Farmer activates Copy Number and the clipboard is available, THE Farmer_App SHALL copy the Lineman phone number to the clipboard and SHALL display the text "Copied" for at least 2 seconds.
6. IF the clipboard is unavailable or the copy fails, THEN THE Farmer_App SHALL display the phone number as selectable text and SHALL display a message asking the Farmer to copy it manually.
7. THE Call Lineman button SHALL open a tel: link with the Lineman phone number.
8. WHEN the Farmer presses the Escape key, taps outside the Contact_Sheet, or activates a close button, THE Farmer_App SHALL close the Contact_Sheet and return focus to the Contact Lineman button.
9. WHILE the Contact_Sheet is open, THE Farmer_App SHALL keep keyboard focus inside the Contact_Sheet.
10. THE Contact Lineman button, Copy Number button, Call Lineman button, and close button SHALL each have a touch target of at least 48 by 48 CSS pixels.
11. THE Farmer_App SHALL take the Contact_Sheet text, including "Copied", from the Translation_Layer.

### Requirement 29: Farmer Field Issue Reporting

**User Story:** As a Farmer who sees a problem on the line, I want to report it with a photo or video, so that the operator can understand the fault and fix it faster.

#### Acceptance Criteria

1. WHILE the Feeder_Status of a Feeder is FAULT, whether the Fault is Known or Unknown, THE Farmer_App SHALL display a prominent Report field issue button in the Feeder_Detail_Drawer of that Feeder.
2. WHEN the Farmer activates Report field issue, THE Farmer_App SHALL open the Report_Drawer for that Feeder.
3. THE Report_Drawer SHALL provide a required choice of one Issue_Tag from Fallen Pole, Tree Touching Line, Sparking Transformer, Broken Wire/Jumper, and Other.
4. THE Report_Drawer SHALL provide a location details and notes field accepting at most 500 characters.
5. THE Report_Drawer SHALL provide a file input of type file with accept="image/*,video/*" for one Media_Attachment.
6. WHEN the Farmer chooses a Media_Attachment that is within the size limit, THE Report_Drawer SHALL show an instant local preview created with URL.createObjectURL, as an image for image files and as a video player for video files.
7. IF the Media_Attachment is larger than 25 MB, THEN THE Report_Drawer SHALL reject the file, SHALL display a message stating the 25 MB limit, and SHALL keep the form content already entered.
8. IF the Media_Attachment is neither an image nor a video, THEN THE Report_Drawer SHALL reject the file and SHALL display a message stating that only photos and videos are accepted.
9. THE Report_Drawer SHALL provide a Call Lineman button that opens the tel: link for the Lineman phone number of that Feeder.
10. WHEN the Farmer closes the Report_Drawer, replaces the Media_Attachment, or submits the report, THE Farmer_App SHALL revoke every object URL created for the preview with URL.revokeObjectURL.
11. IF the Farmer submits without an Issue_Tag, THEN THE Report_Drawer SHALL display a validation message and SHALL NOT save the Field_Report.
12. WHEN the Farmer submits a valid Field_Report, THE Farmer_App SHALL save it per Requirement 30, close the Report_Drawer, and display a confirmation message.
13. THE Report_Drawer SHALL state that reports are saved on this device only and are not shared with other devices.
14. IF the Feeder_Status of the Feeder changes from FAULT while the Report_Drawer is open, THEN THE Farmer_App SHALL keep the Report_Drawer open and SHALL allow the Farmer to submit the Field_Report.
15. THE Report_Drawer SHALL give every control a touch target of at least 48 by 48 CSS pixels and SHALL take all of its text from the Translation_Layer.

### Requirement 30: Device-Local Report Storage

**User Story:** As a Farmer, I want my report and its photo to be kept after I reload, so that I do not lose the evidence.

#### Acceptance Criteria

1. WHEN a valid Field_Report is submitted, THE Farmer_App SHALL store the Field_Report metadata and the Media_Attachment Blob in the Report_Store.
2. THE Field_Report metadata SHALL contain a report identifier, the Feeder identifier, the Issue_Tag, the notes, the submission timestamp, and the media type and size when a Media_Attachment exists.
3. THE Farmer_App SHALL NOT send any Field_Report or Media_Attachment to a cloud service or any server.
4. WHEN the Farmer_App starts, THE Farmer_App SHALL load the stored Field_Reports from the Report_Store.
5. WHEN a Field_Report is stored in one browser tab, THE Farmer_App and the Operator_Panel SHALL show it in other open tabs of the same browser profile within 2 seconds.
6. IF the Report_Store is unavailable or the write fails, THEN THE Farmer_App SHALL keep the Report_Drawer open with the entered data and SHALL display a message stating that the report could not be saved on this device.
7. IF the Report_Store reaches the browser storage quota, THEN THE Farmer_App SHALL display a message stating that device storage is full and SHALL keep the Report_Drawer open.
8. IF a stored Field_Report is malformed, THEN THE Farmer_App SHALL skip that Field_Report and SHALL display the valid Field_Reports.
9. FOR ALL valid Field_Report metadata, serializing then parsing SHALL produce equal metadata (round-trip property).
10. WHEN the Substation_Operator activates the reset control per Requirement 14, THE AgroGrid SHALL delete the Field_Reports of the Feeders of the Selected_Substation from the Report_Store after confirmation.
11. WHEN a displayed stored Media_Attachment is no longer shown, THE Farmer_App SHALL revoke the object URL created for it.

### Requirement 31: Field Reports in Detail View and Operator Panel

**User Story:** As a Farmer or Substation_Operator, I want to see submitted reports with their photos, so that I can judge what is wrong with the line.

#### Acceptance Criteria

1. THE Detail_Stage of a Feeder SHALL list the Field_Reports for that Feeder, newest first.
2. THE Field_Report entry SHALL show the Issue_Tag, the notes, the submission time formatted by the Format_Time_Helper with the date, and the Media_Attachment inline as an image or a video player.
3. WHILE a Feeder has no Field_Report, THE Detail_Stage SHALL display a message stating that no field reports exist for that Feeder.
4. WHILE the Operator_Panel is unlocked, THE Operator_Panel SHALL list the Field_Reports of every Feeder, newest first, with the Feeder name, Issue_Tag, notes, timestamp, and inline Media_Attachment.
5. THE Operator_Panel SHALL state that Field_Reports are visible only on the device that submitted them.
6. WHEN a Fault on a Feeder is resolved, THE AgroGrid SHALL keep the Field_Reports of that Feeder in the Report_Store and SHALL mark them as belonging to a resolved Fault.
7. IF a Media_Attachment cannot be decoded for display, THEN THE AgroGrid SHALL display the Field_Report without the media and SHALL display a message stating that the media cannot be shown.
8. THE Farmer_App SHALL give each inline image a text alternative that names the Issue_Tag and the Feeder.

### Requirement 32: Operator Upgrade of Unknown Fault to Known

**User Story:** As a Substation_Operator, I want to turn an unknown fault into a known one after reading a field report, so that farmers see the cause and the expected restore time.

#### Acceptance Criteria

1. WHILE the Operator_Panel is unlocked and a Feeder has an unresolved Unknown_Fault, THE Operator_Panel SHALL provide a Mark as Known action for that Fault, including on each Field_Report of that Feeder.
2. WHEN the Substation_Operator activates Mark as Known, THE Operator_Panel SHALL request a reason and an ETA.
3. IF the reason is empty or the ETA is missing, THEN THE Operator_Panel SHALL reject the upgrade and display a validation message, using the same validation as Known_Fault logging in Requirement 12.
4. WHEN the Substation_Operator submits a valid reason and ETA, THE AgroGrid SHALL change the Fault category from Unknown to Known in one action.
5. WHEN a Fault is upgraded to Known, THE AgroGrid SHALL keep the Fault lost minutes, Compensation_Window, and Feeder_Status unchanged.
6. WHEN a Fault is upgraded to Known, THE AgroGrid SHALL raise an Alert_Event of type FAULT for the affected Feeder if the Feeder has an Alert_Subscription.
7. WHEN a Fault is upgraded to Known and the ETA changes the Projected_Start_Time of another Feeder, THE AgroGrid SHALL raise an Alert_Event of type SCHEDULE_CHANGE for each subscribed Feeder whose Projected_Start_Time changed.
8. WHEN a Fault is upgraded to Known, THE Farmer_App SHALL show the reason and ETA on the Fault and Lineman card within 1 second.
9. WHEN the Substation_Operator upgrades a Fault, THE Operator_Panel SHALL record the upgrade in the operator action log with a timestamp, the Feeder, and the action type.
10. IF the Fault is already Known or resolved, THEN THE Operator_Panel SHALL NOT offer the Mark as Known action.
11. FOR ALL Faults, upgrading an Unknown_Fault to a Known_Fault twice with the same reason and ETA SHALL produce the same state as upgrading once (idempotence property).

### Requirement 33: Monochrome Design Token System

**User Story:** As a Farmer, I want every screen to use one consistent, high-contrast visual language, so that I can read status and numbers instantly without relying on color.

#### Acceptance Criteria

1. THE Farmer_App SHALL define the Monochrome_Tokens as CSS variables in `src/app/globals.css` and SHALL switch their values through a `data-theme` attribute on `<html>`, not through Tailwind `dark:` variants.
2. THE Farmer_App SHALL use the Dark values `--background #09090B`, `--surface #111113`, `--surface-2 #18181B`, `--border #27272A`, `--foreground #FAFAFA`, `--muted #A1A1AA`, `--subtle #71717A`, and primary button `#FFFFFF` background with `#09090B` text.
3. THE Farmer_App SHALL use the Light values `--background #FFFFFF`, `--surface #FAFAFA`, `--surface-2 #F4F4F5`, `--border #E4E4E7`, `--foreground #09090B`, `--muted #52525B`, `--subtle #71717A`, and primary button `#09090B` background with `#FFFFFF` text.
4. THE Farmer_App components SHALL NOT hardcode any color value outside the Monochrome_Tokens, except the four Feeder_Status dot colors defined in the amended Requirement 16 criterion 8.
5. THE Border token SHALL always render as a 1px solid line.
6. THE Operator_Panel SHALL also use the Monochrome_Tokens for all of its surfaces, tables, and controls.

### Requirement 34: Feeder Detail Drawer

**User Story:** As a Farmer, I want to open one feeder and see everything about it without leaving the page I was on, so that I can check faults, the week's fairness, and the lineman's number in one place.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide the Feeder_Detail_Drawer as a slide-over panel anchored to the right edge of the viewport on viewport widths of 768 CSS pixels or more, and as a full-screen sheet on viewport widths below 768 CSS pixels.
2. THE Feeder_Detail_Drawer SHALL open when a Farmer activates a Feeder_Card or its Details button, for the Feeder represented by that card, without changing the current URL.
3. THE Feeder_Detail_Drawer SHALL display the 7-day day/night fairness schedule for its Feeder, consistent with the fairness schedule in Requirement 7.
4. THE Feeder_Detail_Drawer SHALL display full fault diagnostics for its Feeder when a Fault is logged: the Known or Unknown category, the reason and ETA when Known, the label stating the cause is under investigation when Unknown, and the lost minutes and Make_Up_Power window.
5. THE Feeder_Detail_Drawer SHALL display a Lineman contact card with the Lineman name, a Copy Number action, and a Call Lineman action, consistent with Requirement 28.
6. THE Feeder_Detail_Drawer SHALL display a Report Field Issue button per Requirement 29 and the Field_Report feed for its Feeder per Requirement 31.
7. WHILE the Feeder_Detail_Drawer is open, THE Farmer_App SHALL trap keyboard focus inside the Feeder_Detail_Drawer.
8. WHEN a Farmer presses the Escape key, taps outside the Feeder_Detail_Drawer, or activates a close button, THE Farmer_App SHALL close the Feeder_Detail_Drawer and return focus to the control that opened it.
9. THE Feeder_Detail_Drawer SHALL render above the Sidebar, the Bottom_Bar, and page content, and below any Toast_Banner, in the z-index order defined in Requirement 35 criterion 2.
10. THE Feeder_Detail_Drawer SHALL apply the Monochrome_Tokens per Requirement 33 and SHALL render every time through the Format_Time_Helper.

### Requirement 35: Live Map Screen

**User Story:** As a Farmer, I want a dedicated full map screen with a clear basemap and quick ways to jump between feeder zones, so that I can see the whole substation and find my field.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide the Live_Map at route "/map", reachable from the Sidebar and the Bottom_Bar per the amended Requirement 18.
2. THE Live_Map SHALL render inside a contained viewport with the classes `h-[calc(100vh-7.5rem)] rounded-lg border overflow-hidden relative`, and SHALL stack its layers in the explicit order: map tiles below Map_Controls and the Feeder_Strip, below the Sidebar and top bar header, below the Feeder_Detail_Drawer and any modal, below any Toast_Banner.
3. THE Live_Map SHALL read `NEXT_PUBLIC_CARTO_KEY` at build time.
4. WHERE `NEXT_PUBLIC_CARTO_KEY` is set, THE Live_Map SHALL request CARTO raster tiles from `https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=<NEXT_PUBLIC_CARTO_KEY>` WHILE the Theme is Night Field Mode and from the equivalent `light_all` endpoint WHILE the Theme is Daylight Mode.
5. WHERE `NEXT_PUBLIC_CARTO_KEY` is not set, THE Live_Map SHALL request OpenStreetMap tiles and SHALL apply a grayscale CSS filter in Daylight Mode and a grayscale-and-inverted CSS filter in Night Field Mode.
6. THE Live_Map SHALL display the map credit required by the amended Requirement 24 for whichever tile source is active.
7. THE Live_Map SHALL provide a floating search overlay at the top-left combining Local_Search and Place_Search per Requirements 25, the Locate_Me and Simulate field pin controls per Requirement 26, and the zoom controls per the amended Requirement 24.
8. THE Live_Map SHALL provide the Feeder_Strip as a compact list of feeder-zone shortcuts, positioned along the bottom of the viewport on viewport widths below 768 CSS pixels and along a side of the viewport on viewport widths of 768 CSS pixels or more.
9. WHEN a Farmer activates an entry in the Feeder_Strip, THE Live_Map SHALL fly the map to the bounds of the corresponding Feeder_Zone per Requirement 27.
10. WHEN a Farmer taps a Feeder_Zone on the Live_Map, THE Live_Map SHALL offer the Pin to My Feeders action, the Bell toggle, and a Details action that opens the Feeder_Detail_Drawer for that Feeder.
11. THE Live_Map SHALL load all Leaflet-dependent components with `next/dynamic` and `{ ssr: false }`.
12. THE Farmer_App SHALL redirect the former in-page map views previously embedded in the All Feeders screen and the Dashboard to the Live_Map, consistent with the route redirects in the amended Requirement 18.

### Requirement 36: Operator Panel Monochrome Layout

**User Story:** As a Substation_Operator, I want the operator screen laid out as clear rows and tables, so that I can scan feeder state and act quickly without color cues.

#### Acceptance Criteria

1. THE Operator_Panel SHALL present the power toggle for each Feeder, per Requirement 11, as a row in a monochrome table with the Feeder name, its Status_Pill, and the toggle control.
2. THE Operator_Panel SHALL present the Overload_Warning confirmation per Requirement 11 criterion 4 using the Monochrome_Tokens, without a colored banner.
3. THE Operator_Panel SHALL present the fault-logging form per Requirement 12, including the Known or Unknown category and the lost-minutes field, inside a monochrome card consistent with Requirement 33.
4. THE Operator_Panel SHALL present the Rotate Shift control per Requirement 13, the Demo_Clock control per Requirement 14, the operator action log per Requirement 11 criterion 8, and the reset control per Requirement 14 criterion 6 as monochrome sections with hairline borders and no colored backgrounds.
5. THE Operator_Panel SHALL present the Field_Report review list per Requirement 31 criterion 4 and the Mark as Known action per Requirement 32 as rows in a monochrome table.
6. THE operator action log table SHALL render every timestamp through the Format_Time_Helper with `tabular-nums`.
7. THE Operator_Panel SHALL convey Feeder_Status in its table rows only through the Status_Pill defined in the amended Requirement 16.

### Requirement 37: App Shell Header and Workspace Layout

**User Story:** As a Farmer, I want the same predictable header and layout on every screen, so that I always know what substation I am looking at and where the navigation is.

#### Acceptance Criteria

1. THE Sidebar header SHALL display the Active_Substation name per assumption A10.
2. THE 56px mobile top bar SHALL display the title of the current screen and the Notification Bell with its Unread_Badge, and SHALL have a `border-b` per the existing visual convention in `tech.md`.
3. THE Farmer_App SHALL apply `max-w-6xl mx-auto px-6 py-6` to the workspace content area on every farmer-facing screen at viewport widths of 768 CSS pixels or more.
4. THE Farmer_App SHALL keep every touch target in the Sidebar, the top bar, and the Bottom_Bar at least 44 by 44 CSS pixels, and every touch target inside page content at least 48 by 48 CSS pixels per Requirement 16.

### Requirement 38: Settings Page Segmented Controls

**User Story:** As a Farmer, I want the settings screen to be simple and centered with clear choices, so that I can change my preferences in a few taps.

#### Acceptance Criteria

1. THE Settings_Page SHALL render its controls inside a container with the class `max-w-xl` centred horizontally on the viewport.
2. THE Settings_Page SHALL render the Time_Format control per Requirement 21 criterion 2 as a segmented control with "12-hour AM/PM" selected by default and "24-hour" as the other option.
3. THE Settings_Page SHALL render the Language control per Requirement 21 criterion 3 as a segmented control with "English" and "ਪੰਜਾਬੀ" options.
4. THE Settings_Page SHALL render the Theme control per Requirement 21 criterion 4 as a segmented control with "Dark" (Night Field Mode) and "Light" (Daylight Mode) options, persisting the same two Preference values described in the amended Requirement 23.
5. THE Settings_Page segmented controls SHALL each use the Monochrome_Tokens to indicate the selected option without relying on color alone.

### Requirement 39: Build and Layout Verification

**User Story:** As a developer, I want the application to type-check, build, and render without horizontal scrolling at the target widths, so that the redesign ships without regressions.

#### Acceptance Criteria

1. THE project SHALL pass a TypeScript compiler check (`tsc`) with zero errors before the redesign is considered complete.
2. THE project SHALL complete a production build (`next build`) with zero errors before the redesign is considered complete.
3. THE Farmer_App SHALL render every farmer-facing screen and the Operator_Panel without horizontal scrolling at a viewport width of 1280 CSS pixels.
4. THE Farmer_App SHALL render every farmer-facing screen and the Operator_Panel without horizontal scrolling at a viewport width of 390 CSS pixels.
5. THE redirected routes "/feeders", "/my-feeders", and "/fairness" SHALL be verified to reach "/" and to preserve access to their prior content through Overview and the Feeder_Detail_Drawer.

### Requirement 40: Demo Substations and Villages

**User Story:** As a Farmer, I want several demo substations covering different areas, so that I can find the substation that supplies my village.

#### Acceptance Criteria

1. THE Seed_Data SHALL define at least three Demo_Substations located in the Ludhiana, Jagraon, and Samrala areas of Punjab.
2. THE Seed_Data SHALL define for each Demo_Substation an identifier, a name in English and Punjabi, a district name in English and Punjabi, a coordinate, at least one served PIN_Code, and at least two served Villages.
3. THE Seed_Data SHALL define for each Village an identifier, a name in English and Punjabi, a coordinate, and a PIN_Code.
4. THE Seed_Data SHALL define exactly four Feeders for each Demo_Substation, each with the data required by Requirement 1.
5. THE Seed_Data SHALL give every Feeder, Landmark, and Transformer_ID an identifier that is unique across all Demo_Substations and that begins with the identifier of its Demo_Substation.
6. THE Seed_Data SHALL define for each Demo_Substation its own Rotation_Sequence state, initial Feeder_Status values, initial Queue_Positions, Block assignments, and Lineman records.
7. THE Seed_Data SHALL retain the substation of the earlier single-substation seed as the Default_Substation, with its Feeders, Landmarks, Transformer_IDs, and Lineman data unchanged apart from the identifier prefix.
8. WHEN the Farmer_App loads stored Watchlist, Alert_Subscription, shared-state, or Field_Report data that uses a Feeder identifier of the earlier single-substation seed, THE Farmer_App SHALL replace that identifier with the corresponding prefixed identifier of the Default_Substation.
9. THE Seed_Data SHALL include at least one PIN_Code served by two Demo_Substations and at least one PIN_Code served by exactly one Demo_Substation.
10. IF a Feeder identifier occurs more than once across the Demo_Substations, THEN THE AgroGrid SHALL display an error message naming the duplicated identifier and the affected Demo_Substations.
11. FOR ALL Demo_Substations, serializing the Demo_Substation to JSON then parsing the JSON SHALL produce a Demo_Substation equal to the original (round-trip property).

### Requirement 41: First-Run Setup Flow and Entry Points

**User Story:** As a new Farmer, I want to be guided to my own area the first time I open the app, so that I see the feeders that supply my village.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide the Setup_Flow at route "/setup" with the steps Language, Find your area, Choose substation, and My feeders in that order, followed by the Overview.
2. WHEN a user opens any farmer-facing route or the Operator_Panel route and no valid Area_Selection is stored, THE Farmer_App SHALL redirect to "/setup".
3. THE Setup_Flow SHALL display the number of the current step and the total number of steps.
4. THE Setup_Flow SHALL provide a Back control on every step after the first, and WHEN the Farmer activates Back, THE Setup_Flow SHALL return to the previous step with the values already entered kept.
5. WHEN the Farmer activates Skip on the Language step, the Find your area step, or the Choose substation step, THE Farmer_App SHALL store an Area_Selection naming the Default_Substation with no PIN_Code and no village, and SHALL open the Overview.
6. WHEN the Farmer activates Skip on the My feeders step, THE Farmer_App SHALL open the Overview with the Watchlist and Alert_Subscriptions unchanged.
7. THE Settings_Page SHALL provide a "My area" entry that shows the current village or PIN_Code and the Selected_Substation name and opens the Setup_Flow at the Find your area step with the current Area_Selection pre-filled.
8. THE Overview header SHALL provide a Change link that opens the Setup_Flow at the Find your area step with the current Area_Selection pre-filled.
9. WHILE the Setup_Flow is open with an existing Area_Selection, THE Setup_Flow SHALL provide a Cancel control and THE Farmer_App SHALL keep the existing Area_Selection unchanged until the Farmer chooses a Substation in the Choose substation step.
10. THE Setup_Flow SHALL render without the Sidebar and the Bottom_Bar.
11. WHEN the Setup_Flow moves to another step, THE Farmer_App SHALL move keyboard focus to the heading of that step.
12. THE Setup_Flow SHALL give every control a touch target of at least 48 by 48 CSS pixels, SHALL take all of its text from the Translation_Layer, SHALL apply the Monochrome_Tokens, and SHALL render without horizontal scrolling at a viewport width of 320 CSS pixels.

### Requirement 42: Language Step

**User Story:** As a Punjabi-speaking Farmer, I want to choose my language before reading anything else, so that the rest of the setup is in the language I understand.

#### Acceptance Criteria

1. THE Language step SHALL display two choices labelled "English" and "ਪੰਜਾਬੀ", each written in its own script, with a touch target of at least 48 by 48 CSS pixels.
2. THE Language step SHALL display its heading in both English and Punjabi, taken from the Translation_Layer.
3. WHEN the Farmer selects a language, THE Farmer_App SHALL apply the language to the Setup_Flow within 200 ms without a page reload and SHALL store the selection per Requirement 15.
4. WHERE a language selection is already stored, THE Language step SHALL show that language as selected.
5. WHEN the Farmer activates Next on the Language step, THE Setup_Flow SHALL open the Find your area step.

### Requirement 43: Find Your Area

**User Story:** As a Farmer, I want to find my area by PIN code, by my location, or by my village name, so that I can reach my substation in the way that is easiest for me.

#### Acceptance Criteria

1. THE Find your area step SHALL offer three methods on one screen: PIN_Code entry, Use my location, and village-name search.
2. THE PIN_Code input SHALL accept exactly six digits and SHALL request a numeric keypad on touch devices.
3. WHEN the Farmer enters Gurmukhi numerals or spaces in the PIN_Code input, THE Farmer_App SHALL convert the numerals to Western digits and remove the spaces.
4. IF the submitted PIN_Code does not consist of exactly six digits or begins with the digit 0, THEN THE Find your area step SHALL display a message stating that a PIN code has six digits and does not begin with zero, and THE Farmer_App SHALL send no PIN_Lookup request.
5. WHEN the Farmer submits a valid PIN_Code with the Find button or the Enter key, THE Farmer_App SHALL perform the PIN_Lookup per Requirement 44 and SHALL list the district, the state, and the Villages returned.
6. THE Farmer_App SHALL send no PIN_Lookup request while the Farmer is typing.
7. WHEN the Farmer selects a Village from the PIN_Lookup list, THE Setup_Flow SHALL record that Village and the PIN_Code and SHALL open the Choose substation step.
8. WHEN the Farmer types text in the village-name search, THE Farmer_App SHALL list the Seed_Data Villages that match the text within 200 ms of each keystroke, ignoring letter case, in English and Punjabi, each with its name, its PIN_Code, and the name of each Demo_Substation that serves it.
9. WHILE the village-name search text is empty, THE Find your area step SHALL list no village-name results.
10. IF the village-name search matches no Village, THEN THE Find your area step SHALL display a message stating that no village was found and suggesting PIN_Code entry.
11. WHEN the Farmer selects a Village from the village-name search, THE Setup_Flow SHALL record that Village and its PIN_Code and SHALL open the Choose substation step.
12. WHEN the Farmer activates Use my location, THE Farmer_App SHALL request the device position from the browser, and WHEN the browser returns a position, THE Setup_Flow SHALL record it as the Reference_Position and SHALL open the Choose substation step.
13. IF the browser denies location permission, the position is unavailable, or no position is returned within 10 seconds, THEN THE Find your area step SHALL display a message stating that location is unavailable and SHALL keep PIN_Code entry and village-name search available.

### Requirement 44: PIN Code Lookup

**User Story:** As a Farmer, I want the app to show the villages for my PIN code, so that I can pick my village without typing its name.

#### Acceptance Criteria

1. WHEN a valid PIN_Code is submitted and no cached PIN_Lookup_Result exists for it, THE PIN_Lookup SHALL send one GET request to https://api.postalpincode.in/pincode/{PIN_Code}.
2. IF the request receives no response within 8 seconds, THEN THE PIN_Lookup SHALL abort the request and SHALL handle the case per criterion 8.
3. WHEN the response reports success and lists at least one post office, THE PIN_Lookup SHALL produce a PIN_Lookup_Result containing the district, the state, and the list of unique post office names as Villages.
4. THE PIN_Lookup SHALL read from the response only the post office name, the district, and the state.
5. WHEN a PIN_Lookup_Result is produced, THE Farmer_App SHALL store it in localStorage keyed by the PIN_Code.
6. WHEN a valid PIN_Code is submitted and a cached PIN_Lookup_Result exists for it, THE Farmer_App SHALL show the cached result and SHALL send no request (idempotence property).
7. WHILE a PIN_Lookup request is in progress, THE Find your area step SHALL display a progress message, SHALL ignore a further submit of the PIN_Code, and SHALL keep location and village-name search available.
8. IF the request fails, is blocked by the browser, times out, the device is offline, the response reports an error, the response lists no post office, or the response is malformed, THEN THE PIN_Lookup SHALL use the Seed_Data, SHALL display a message stating that live lookup is unavailable, and SHALL NOT store a PIN_Lookup_Result.
9. WHERE at least one Demo_Substation serves the PIN_Code, THE PIN_Lookup SHALL list from the Seed_Data the district and the Villages of every Demo_Substation that serves the PIN_Code when the live lookup fails.
10. IF the live lookup fails and no Demo_Substation serves the PIN_Code, THEN THE Find your area step SHALL display a message stating that the PIN code was not found and SHALL keep location and village-name search available.
11. IF a cached PIN_Lookup_Result is malformed, THEN THE Farmer_App SHALL discard only that cache entry and SHALL perform the lookup as if no cached result existed.
12. THE Farmer_App SHALL send only the PIN_Code to the India Post service and SHALL NOT send the device position, the Area_Selection, or any Preference.
13. THE Farmer_App SHALL display the district, state, and post office names returned by the India Post service as received, and SHALL display every other label from the Translation_Layer.
14. FOR ALL PIN_Lookup_Results, serializing the result for the cache then parsing it SHALL produce a PIN_Lookup_Result equal to the original (round-trip property).

### Requirement 45: Choose Substation

**User Story:** As a Farmer, I want to see which substations serve my area and which feeder has power now, so that I can choose the right substation.

#### Acceptance Criteria

1. WHEN the Choose substation step opens with a seed Village recorded, THE Setup_Flow SHALL list the Matching_Substations that serve that Village.
2. WHEN the Choose substation step opens with a PIN_Code recorded and no seed Village recorded, THE Setup_Flow SHALL list the Matching_Substations that serve the PIN_Code.
3. WHEN the Choose substation step opens from Use my location, THE Setup_Flow SHALL list all Demo_Substations.
4. WHERE a Reference_Position exists, THE Setup_Flow SHALL order the listed Substations by distance from the Reference_Position, nearest first.
5. WHERE no Reference_Position exists, THE Setup_Flow SHALL order the listed Substations in Seed_Data order.
6. THE Setup_Flow SHALL show for each listed Substation its name, its feeder count, and the name and remaining supply time of the Feeder that has power now or a label stating that no feeder has power now, computed by the Schedule_Engine from the Demo_Clock and the state of that Substation.
7. WHERE a Reference_Position exists, THE Setup_Flow SHALL show for each listed Substation its distance from the Reference_Position in kilometres with one decimal digit.
8. IF no Demo_Substation serves the recorded Village or PIN_Code, THEN THE Setup_Flow SHALL display a message stating plainly that no substation in the demo data serves this area, and SHALL list all Demo_Substations ordered per criteria 4 and 5.
9. WHEN the Farmer selects a listed Substation, THE Farmer_App SHALL store the Area_Selection with that Substation and SHALL open the My feeders step.
10. THE Setup_Flow SHALL leave the choice to the Farmer when exactly one Substation is listed, and SHALL NOT select a Substation automatically.
11. THE Setup_Flow SHALL give every listed Substation a touch target of at least 48 CSS pixels in height and a minimum item height of 64 CSS pixels.
12. THE Setup_Flow SHALL compute the distance from the Reference_Position with a pure function in the shared library.

### Requirement 46: Choose My Feeders (Optional)

**User Story:** As a Farmer, I want to mark the feeders that supply my tubewells and turn on alerts during setup, so that Overview shows them first.

#### Acceptance Criteria

1. THE My feeders step SHALL list the four Feeders of the Selected_Substation, each with its name, its Status_Pill, a toggle labelled as supplying my tubewells, and the Bell toggle.
2. WHEN the Farmer turns on the toggle for supplying my tubewells, THE Farmer_App SHALL add the Feeder to the Watchlist per Requirement 4, and WHEN the Farmer turns the toggle off, THE Farmer_App SHALL remove the Feeder from the Watchlist.
3. WHEN the Farmer turns on the Bell toggle, THE Farmer_App SHALL create an Alert_Subscription per Requirement 5 and SHALL offer notification permission per Requirement 6 criterion 12.
4. WHILE a Feeder is already in the Watchlist or already subscribed, THE My feeders step SHALL show the corresponding toggle as on.
5. THE My feeders step SHALL provide one primary button labelled Done when at least one toggle is on and labelled Skip when no toggle is on, and WHEN the Farmer activates it, THE Farmer_App SHALL open the Overview.
6. THE My feeders step SHALL give every toggle a touch target of at least 48 by 48 CSS pixels.

### Requirement 47: Area Selection Persistence and Location Privacy

**User Story:** As a Farmer, I want the app to remember my area and keep my location private, so that I do not set up again and my position is not shared.

#### Acceptance Criteria

1. WHEN the Farmer chooses a Substation, THE Farmer_App SHALL write the Area_Selection, holding the Substation identifier, the PIN_Code or none, and the village reference or none, to the Area_Store within 1 second.
2. WHEN the Farmer_App starts, THE Farmer_App SHALL restore the Area_Selection from the Area_Store.
3. IF the stored Area_Selection is missing, malformed, or names an unknown Substation, THEN THE Farmer_App SHALL treat it as absent, SHALL discard the stored value, and SHALL redirect to "/setup" per Requirement 41.
4. IF the stored Area_Selection names a known Substation but holds an invalid PIN_Code or village reference, THEN THE Farmer_App SHALL keep the Substation and SHALL discard only the invalid fields.
5. WHEN the Area_Selection changes in one browser tab, THE Farmer_App SHALL apply the change in other open tabs of the same browser within 1 second.
6. FOR ALL Area_Selections, saving to the Area_Store then loading SHALL produce an equal Area_Selection (round-trip property).
7. THE Area_Store SHALL be separate from the Preferences, so that the Preferences round-trip in Requirement 21 is unaffected.
8. THE Farmer_App SHALL keep every device position obtained in the Setup_Flow only in memory and SHALL NOT write it to localStorage or IndexedDB or send it to any server.
9. WHEN the Substation_Operator activates the reset control per Requirement 14, THE AgroGrid SHALL leave the Area_Selection unchanged.

### Requirement 48: Substation Scoping of All Screens

**User Story:** As a Farmer or Substation_Operator, I want every screen to show only the substation I chose, so that I never see another village's feeders by mistake.

#### Acceptance Criteria

1. THE Farmer_App SHALL scope the Overview, the Live_Map, the Feeder_Detail_Drawer, the Notification_Center, and the Operator_Panel to the Feeders of the Selected_Substation.
2. THE shared state store SHALL hold one independent persisted state per Substation, and an operator or schedule action SHALL change only the state of the Substation it applies to.
3. WHEN the Selected_Substation changes, THE Farmer_App SHALL close any open Feeder_Detail_Drawer, Contact_Sheet, and Report_Drawer and SHALL update every open screen to the new Substation within 1 second without a page reload.
4. THE Farmer_App SHALL keep stored Watchlist entries and Alert_Subscriptions of Feeders that belong to other Substations unchanged and SHALL display only those of the Selected_Substation.
5. IF a stored Watchlist or Alert_Subscription entry names a Feeder identifier that exists in no Demo_Substation, THEN THE Farmer_App SHALL discard that entry per Requirement 4 criterion 10.
6. THE Farmer_App SHALL raise Alert_Events, count unread alerts, and list alerts in the Notification_Center only for Feeders of the Selected_Substation, and SHALL keep alerts of other Substations stored, subject to the limit in Requirement 6 criterion 15.
7. THE Live_Map SHALL fit its initial view to the Feeder_Zones of the Selected_Substation, SHALL list those four Feeders in the Feeder_Strip, and SHALL limit Local_Search and Feeder_Zone matching to those Feeders.
8. THE Schedule_Engine SHALL compute each Substation from that Substation's own Rotation_Sequence, so that the invariants in Requirements 2, 7, 8, and 13 hold for each Substation separately.
9. THE Operator_Panel SHALL display the Selected_Substation name at the top of the panel, and the power control, fault logging, shift rotation, Mark as Known action, operator action log, and Field_Report list SHALL apply to that Substation only.
10. THE Demo_Clock SHALL be shared by all Substations.
11. THE Sidebar header SHALL display the Active_Substation name in the selected language.
12. WHEN the Setup_Flow needs the state of a Substation that is not selected, THE Farmer_App SHALL compute it from the stored state or the Seed_Data of that Substation without modifying it.

### Requirement 49: Overview Layout

**User Story:** As a Farmer, I want a short header and one summary of what is happening now, so that I can read the state of my substation in a few seconds.

#### Acceptance Criteria

1. THE Overview header SHALL display the Selected_Substation name as the page heading, the village name when the Area_Selection holds a village or otherwise the PIN_Code when the Area_Selection holds one, and a Change link.
2. THE Change link SHALL have a touch target of at least 48 by 48 CSS pixels and SHALL open the Setup_Flow per Requirement 41 criterion 8.
3. THE Now_Summary SHALL be one bordered surface placed directly below the Overview header, with three lines: Power now, Next, and Faults.
4. WHILE the viewport width is below 768 CSS pixels, THE Now_Summary SHALL stack its three lines vertically, and WHILE the viewport width is 768 CSS pixels or more, THE Now_Summary SHALL show its three lines side by side.
5. THE Power now line SHALL show the name of each Feeder whose Feeder_Status is ACTIVE or COMPENSATION and the remaining supply time in hours and minutes, or a label stating that no feeder has power now.
6. THE Next line SHALL show the name of the Feeder at the Queue_Position that follows the running Feeder, or at Queue_Position 1 when no Feeder has power, its start time rendered through the Format_Time_Helper, and the time remaining until its Projected_Start_Time.
7. THE Faults line SHALL show the number of Feeders whose Feeder_Status is FAULT, or a label stating that there are no faults, and the number of Feeders that have a Compensation_Window pending or running, labelled Make-up power.
8. THE "My feeders" and "All feeders" sections SHALL each have a 16px semibold heading and one container with a `--surface` background and a 1px solid `--border`, holding Feeder_Rows separated by 1px solid `--border` dividers, without per-row card borders, shadows, or colored backgrounds.
9. THE Overview screen SHALL list Feeder_Rows in Queue_Order within each section.
10. WHILE the Watchlist holds no Feeder of the Selected_Substation, THE Overview screen SHALL hide the "My feeders" section and SHALL show one line under the "All feeders" heading explaining that opening a feeder and choosing Add to My feeders saves it.
11. THE Overview screen SHALL render every time through the Format_Time_Helper, every number with `tabular-nums`, and every label from the Translation_Layer.
12. THE Overview screen SHALL follow the spacing and type scale in `.kiro/steering/tech.md` and SHALL render without horizontal scrolling at a viewport width of 320 CSS pixels.

### Requirement 50: Compact Feeder Row

**User Story:** As a Farmer, I want each feeder to take one compact line that shows what I need, so that I can scan all feeders without scrolling through large cards.

#### Acceptance Criteria

1. THE Feeder_Row SHALL be a list item with a minimum height of 72 CSS pixels, and all Feeder_Rows SHALL have the same height at the same viewport width.
2. THE Feeder_Row SHALL show a compact Status_Pill with the status dot, the status icon, and a short text label, the Feeder name, the shift window of the Feeder for the current Rotation_Day rendered through the Format_Time_Helper with `tabular-nums`, the queue turn number with `tabular-nums`, and a time chip.
3. WHILE the Feeder has no Block in the current Rotation_Day, THE Feeder_Row SHALL show a rest-day label in place of the shift window.
4. WHILE the Feeder_Status is ACTIVE or COMPENSATION, THE time chip SHALL show the remaining supply time in hours and minutes.
5. WHILE the Feeder_Status is QUEUED, THE time chip SHALL show the time remaining until the Projected_Start_Time.
6. WHILE the Feeder_Status is FAULT, THE time chip SHALL show the Fault category label "Cause known" or "Cause not known yet".
7. WHILE a Compensation_Window exists and the Feeder_Status is not COMPENSATION, THE Feeder_Row SHALL show a Make-up power badge with its duration.
8. THE Feeder_Row SHALL show the Bell toggle and a decorative chevron icon at its trailing edge.
9. THE Feeder_Row SHALL NOT show the Lineman name, the Lineman phone number, a Contact Lineman button, the Transformer_ID, a Pin to My Feeders control, a Details button, or a Report field issue button.
10. WHEN a Farmer activates the Feeder_Row outside the Bell toggle, by pointer, touch, Enter key, or Space key, THE Overview screen SHALL open the Feeder_Detail_Drawer for that Feeder.
11. WHEN a Farmer activates the Bell toggle of a Feeder_Row, THE Farmer_App SHALL toggle the Alert_Subscription per Requirement 5 and SHALL NOT open the Feeder_Detail_Drawer.
12. THE Feeder_Row SHALL expose an accessible name containing the Feeder name, the status, and the shift window.
13. THE Feeder_Row SHALL show the Feeder name on one line with an ellipsis when it is too long, SHALL never truncate a time or a number, and SHALL render without horizontal scrolling at a viewport width of 320 CSS pixels.
14. WHEN the pointer hovers over the Feeder_Row or the Feeder_Row has keyboard focus, THE Feeder_Row SHALL show a `--surface-2` background and a visible focus ring drawn with Monochrome_Tokens.
15. THE Feeder_Row SHALL render digits as Gurmukhi numerals WHILE the language is Punjabi, and as Western numerals WHILE the language is English.
16. THE Feeder_Row SHALL update its time chip once per minute and its status within 1 second of a shared state change.

### Requirement 51: Feeder Detail Drawer Contents

**User Story:** As a Farmer, I want everything about one feeder, including the lineman's contact, in one place, so that the list stays simple and I can still reach the lineman quickly.

#### Acceptance Criteria

1. THE Feeder_Detail_Drawer SHALL display, in this order, the header with the Feeder name, its Status_Pill, and a close button; the current status block with the shift window, the countdown or time until start, and the queue turn; the Make-up power window when one exists; the fault details when a Fault is logged; the Lineman card; the actions Add to My feeders and Bell; the Transformer_IDs and Landmarks; the 7-day fairness schedule; and the Report field issue button and the Field_Report feed.
2. THE Make-up power block SHALL show the start time, the end time, and the duration in minutes.
3. THE fault details SHALL show the Fault category, the reason and the ETA when the Fault is Known, the label stating that the cause is under investigation when the Fault is Unknown, and the lost minutes.
4. THE Lineman card SHALL show the Lineman name and a Contact Lineman button that opens the Contact_Sheet per Requirement 28, whether or not a Fault is logged.
5. WHILE a Fault is logged, THE Feeder_Detail_Drawer SHALL place the Lineman card directly after the fault details.
6. THE Add to My feeders action SHALL add the Feeder to the Watchlist per Requirement 27 criteria 6 and 7, and SHALL show a pinned state with a label and an icon while the Feeder is in the Watchlist.
7. THE Feeder_Detail_Drawer SHALL show the Transformer_IDs as stored and the Landmark names in the selected language.
8. THE Feeder_Detail_Drawer SHALL show the Report field issue button only WHILE the Feeder_Status is FAULT, per Requirement 29.
9. WHEN a Farmer presses the Escape key while the Contact_Sheet is open inside the Feeder_Detail_Drawer, THE Farmer_App SHALL close the Contact_Sheet, SHALL return focus to the Contact Lineman button, and SHALL keep the Feeder_Detail_Drawer open.
10. WHEN the shared state changes while the Feeder_Detail_Drawer is open, THE Feeder_Detail_Drawer SHALL update within 1 second.
11. THE Feeder_Detail_Drawer SHALL fit the viewport with an internal vertical scroll area, and SHALL render without horizontal scrolling at a viewport width of 320 CSS pixels.

### Requirement 52: Verification of Area Selection and Overview

**User Story:** As a developer, I want the area-selection and overview logic covered by tests and layout checks, so that the new flow ships without regressions.

#### Acceptance Criteria

1. THE functions for PIN_Code validation and normalisation, village-name search, Matching_Substation selection, distance and nearest-first ordering, India Post response parsing, PIN_Lookup_Result serialization, Area_Selection serialization, Now_Summary derivation, and Feeder_Row derivation SHALL reside in the shared library with no React or browser dependencies and SHALL have unit tests.
2. THE PIN_Code normalisation SHALL have a property-based test that normalising twice gives the same result as normalising once, and that a Gurmukhi numeral string and its Western numeral string normalise to the same value.
3. THE PIN_Code validation SHALL have a property-based test that a string is valid if and only if it holds exactly six digits and does not begin with 0.
4. THE nearest-first ordering SHALL have property-based tests that the output is a permutation of the input, that distances are non-negative and non-decreasing along the output, and that the distance between two coordinates is symmetric.
5. THE PIN_Lookup_Result serializer and the Area_Selection serializer SHALL have round-trip property-based tests.
6. THE India Post response parser SHALL have unit tests for a success response, an error response, a "no records" response, and a malformed response, and the PIN_Lookup SHALL have unit tests with an injected fetch function for timeout, failure, and cache hit with no request.
7. THE Seed_Data SHALL have tests that every Demo_Substation has exactly four Feeders, that all Feeder identifiers are unique across Demo_Substations, and that the Rotation_Sequence of each Demo_Substation satisfies Requirement 2 criterion 5 and Requirement 7 criterion 4.
8. THE Feeder_Row derivation SHALL have a test that no Feeder_Row output contains a Lineman name, a Lineman phone number, or a Transformer_ID.
9. THE project SHALL pass `tsc` and `next build` with zero errors.
10. THE Farmer_App SHALL render "/setup", "/", "/map", "/settings", and the Operator_Panel without horizontal scrolling at viewport widths of 320, 390, and 1280 CSS pixels.
11. WHEN no Area_Selection is stored, THE Farmer_App SHALL reach "/setup" from "/", "/map", "/settings", and the Operator_Panel, and WHEN Skip is activated, THE Farmer_App SHALL show the Overview of the Default_Substation.
12. WHEN the Selected_Substation changes, THE Overview SHALL show the Feeders of the new Substation and SHALL hide Watchlist entries of other Substations while keeping them stored.
