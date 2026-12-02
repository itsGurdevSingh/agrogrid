# Requirements Document

## Introduction

AgroGrid is a rural agricultural power-feeder and tubewell shift tracker for one village substation. Four 11kV agricultural feeders share the day's power in three 8-hour blocks. Farmers use AgroGrid to see when their feeder has power, to run tubewells in their assigned window, and to learn what to do when an outage or fault interrupts supply. Substation operators use a PIN-protected panel to change feeder state, log faults, and rotate the shift sequence.

This MVP runs on pre-seeded demo data with no backend. Feeder state, operator actions, and farmer preferences live in the browser. The MVP covers: seeded substation data, an All Feeders live board, a My Feeders watchlist, bell-icon alert subscriptions with a notification center, fair rotation with automatic compensation and fault transparency, an operator panel, and a bilingual high-contrast UI.

This revision adds a global UI/UX overhaul (left navigation rail on large screens, bottom bar on mobile, a 12-column dashboard with summary tiles and compact Feeder cards, plain farmer-friendly wording, and custom SVG icons), a Settings page (time format, language, theme), a redesigned map (custom controls, compliant OpenStreetMap credit, search, Locate Me, Feeder zone interaction), progressive Lineman contact, and device-local Farmer field issue reports that the Operator_Panel can use to upgrade an Unknown_Fault to a Known_Fault. Where a new requirement conflicts with an earlier one, the earlier requirement has been amended in place.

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
- **Seed_Data**: The pre-loaded dataset of Feeders, GeoJSON geometry, Landmarks, Transformer_IDs, Lineman records, statuses, and queue positions.
- **Watchlist**: The set of Feeders a Farmer has pinned, stored in browser localStorage.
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
- **Navigation_Rail**: The compact vertical main navigation shown at viewport widths of 1024 CSS pixels and above.
- **Bottom_Bar**: The main navigation bar fixed to the bottom of the viewport at widths below 1024 CSS pixels.
- **Dashboard**: The responsive 12-column home screen of the Farmer_App containing Summary_Tiles, compact Feeder cards, and the Detail_Stage.
- **Summary_Tile**: A Dashboard tile showing one count or time: Feeders running now, next turn, Feeders with faults, or make-up windows.
- **Feeder_Card**: The compact card showing one Feeder's status, queue turn, countdown, make-up window, and Lineman name.
- **Detail_Stage**: The Dashboard area showing the map and the details of the selected Feeder.
- **Make_Up_Power**: The farmer-facing label for a Compensation_Window.
- **Settings_Page**: The Farmer_App screen, reachable from the main navigation, where the Farmer sets Time_Format, Language, and Theme.
- **Preferences**: The three persisted Farmer settings: Time_Format, Language, and Theme.
- **Time_Format**: The Preferences choice of 12-hour AM/PM (default) or 24-hour display of times.
- **Format_Time_Helper**: The single pure function `formatTime` in the shared library that renders every displayed time from an instant, a Time_Format, and a language.
- **Theme**: The Preferences choice of Night Field Mode (dark, default) or Daylight Mode (light).
- **Map_Controls**: The custom floating zoom, Locate Me, and search controls drawn over the map in place of the default Leaflet controls.
- **Attribution_Credit**: The compact "© OpenStreetMap" credit linking to https://www.openstreetmap.org/copyright.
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

## Requirements

### Requirement 1: Pre-Seeded Village Substation Data

**User Story:** As a Farmer, I want the village feeders to be pre-loaded with their geography, people, and status, so that I can use AgroGrid immediately without setup.

#### Acceptance Criteria

1. THE AgroGrid SHALL provide Seed_Data containing exactly four Feeders for one village substation.
2. THE Seed_Data SHALL define for each Feeder a feeder identifier, a display name in English and Punjabi, a GeoJSON boundary polygon, and a GeoJSON line geometry.
3. THE Seed_Data SHALL define for each Feeder at least two Landmarks, each with a name in English and Punjabi and a coordinate.
4. THE Seed_Data SHALL define for each Feeder at least two Transformer_IDs, each with a coordinate.
5. THE Seed_Data SHALL define for each Feeder exactly one Lineman with a name and a phone number.
6. THE Seed_Data SHALL define an initial Feeder_Status and an initial Queue_Position for each Feeder.
7. THE Seed_Data SHALL define the three Blocks as A 06:00-14:00, B 14:00-22:00, and C 22:00-06:00.
8. THE Seed_Data SHALL assign each Feeder an initial slot in the Rotation_Sequence such that each of the four slots is held by exactly one Feeder.
9. FOR ALL Feeders in the Seed_Data, serializing the Feeder to JSON then parsing the JSON SHALL produce a Feeder equal to the original (round-trip property).
10. IF the Seed_Data fails validation at load time, THEN THE AgroGrid SHALL display an error message naming the invalid field and the affected Feeder.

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

1. THE Farmer_App SHALL display a Fault and Lineman card for every Feeder with a logged Fault.
2. THE Fault and Lineman card SHALL show the Fault category as Known or Unknown.
3. WHERE the Fault is a Known_Fault, THE Fault and Lineman card SHALL show the reason and an ETA for restoration.
4. WHERE the Fault is an Unknown_Fault, THE Fault and Lineman card SHALL show a label stating that the cause is under investigation.
5. THE Fault and Lineman card SHALL show the Lineman name for the Feeder and SHALL show the Lineman phone number only inside the Contact_Sheet per Requirement 28.
6. THE Call Lineman button inside the Contact_Sheet SHALL open a tel: link with the Lineman phone number.
7. THE Call Lineman button and the Contact Lineman button SHALL have a touch target of at least 48 by 48 CSS pixels.
8. THE Fault and Lineman card SHALL show the Make_Up_Power computed for the lost minutes of the Fault.
9. THE Farmer_App SHALL display the Lineman name and a Contact Lineman button on every Feeder_Card, whether or not a Fault is logged, and SHALL NOT display the Lineman phone number on any Feeder_Card.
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

1. THE AgroGrid SHALL keep Feeder state, Faults, Compensation_Windows, and the Rotation_Sequence in a single shared state store.
2. WHEN the shared state changes in one browser tab, THE AgroGrid SHALL propagate the change to other open tabs of the same browser within 1 second.
3. WHEN the shared state changes, THE AgroGrid SHALL persist the state to localStorage.
4. WHEN the AgroGrid starts, THE AgroGrid SHALL restore the shared state from localStorage, or SHALL load the Seed_Data if no stored state exists.
5. IF the stored shared state is malformed, THEN THE AgroGrid SHALL load the Seed_Data and SHALL display a notice that stored state was reset.
6. WHEN the Substation_Operator activates a reset control, THE AgroGrid SHALL restore the Seed_Data and the initial Demo_Clock after confirmation.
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

**User Story:** As a Farmer working outdoors at night, I want a high-contrast dark screen with large text and large buttons, so that I can read and use the app easily in the field.

#### Acceptance Criteria

1. THE Farmer_App SHALL display the Night_Theme on every farmer-facing screen WHILE the Theme preference is Night Field Mode, and SHALL display the Daylight Mode palette WHILE the Theme preference is Daylight Mode.
2. THE Night_Theme and the Daylight Mode palette SHALL each use a text-to-background contrast ratio of at least 7:1 for body text and at least 4.5:1 for large text and interface component boundaries.
3. THE Night_Theme and the Daylight Mode palette SHALL each use a base body font size of at least 18 CSS pixels and a size of at least 32 CSS pixels for the live timer of a Feeder.
4. THE Farmer_App SHALL provide every interactive control with a touch target of at least 48 by 48 CSS pixels.
5. THE Farmer_App SHALL convey Feeder_Status through both a label and a color or icon, so that status is not conveyed by color alone.
6. THE Farmer_App SHALL use a distinct color and icon for each of ACTIVE, QUEUED, FAULT, and COMPENSATION.
7. THE Farmer_App SHALL render all farmer-facing screens without horizontal scrolling at a viewport width of 360 CSS pixels.
8. THE Farmer_App SHALL load Leaflet map components on the client only.
9. THE Farmer_App SHALL render the Leaflet map with a presentation matching the selected Theme that keeps Feeder lines and markers distinguishable from the tiles.
10. IF OpenStreetMap tiles fail to load, THEN THE Farmer_App SHALL continue to display Feeder lines, markers, and a list view of all Feeders.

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

1. WHILE the viewport width is 1024 CSS pixels or more, THE Farmer_App SHALL display the Navigation_Rail on the left edge of every farmer-facing screen.
2. WHILE the viewport width is below 1024 CSS pixels, THE Farmer_App SHALL display the Bottom_Bar fixed to the bottom of every farmer-facing screen.
3. THE Navigation_Rail and the Bottom_Bar SHALL each provide entries for the Dashboard, All Feeders, My Feeders, Fair Schedule, and Settings_Page.
4. THE Navigation_Rail and the Bottom_Bar SHALL each mark the entry of the current screen with a label and a visual highlight.
5. THE Navigation_Rail and the Bottom_Bar SHALL each give every entry a touch target of at least 48 by 48 CSS pixels and a text label.
6. THE Farmer_App SHALL keep the Notification Bell visible in the header of every farmer-facing screen, per Requirement 6.
7. THE Farmer_App SHALL provide a way to open the Operator_Panel that is separate from the Navigation_Rail and the Bottom_Bar entries listed in criterion 3.
8. THE Bottom_Bar SHALL NOT cover the last row of screen content, so that all content remains reachable by scrolling.

### Requirement 19: Dashboard with Summary Tiles and Compact Cards

**User Story:** As a Farmer, I want to see the state of the village power at a glance, so that I can decide within seconds whether to run my tubewell.

#### Acceptance Criteria

1. THE Dashboard SHALL arrange its content on a 12-column grid that reflows to one column at viewport widths below 640 CSS pixels.
2. THE Dashboard SHALL display four Summary_Tiles: Feeders running now, next turn, Feeders with faults, and Make_Up_Power windows.
3. THE Summary_Tile for Feeders running now SHALL show the count of Feeders whose Feeder_Status is ACTIVE or COMPENSATION.
4. THE Summary_Tile for next turn SHALL show the name of the Feeder with Queue_Position next after the running Feeder and the time remaining until its Projected_Start_Time.
5. THE Summary_Tile for Feeders with faults SHALL show the count of Feeders whose Feeder_Status is FAULT.
6. THE Summary_Tile for Make_Up_Power windows SHALL show the count of Feeders that have a Compensation_Window pending or running.
7. THE Dashboard SHALL display one Feeder_Card for each of the four Feeders in Queue_Order.
8. THE Feeder_Card SHALL show the Feeder name, the Feeder_Status label with its icon, the Queue_Position, the live countdown, the Make_Up_Power start time, end time, and minutes when one exists, the Lineman name, the Bell toggle, and the Contact Lineman button.
9. WHEN a Farmer selects a Feeder_Card, THE Dashboard SHALL show that Feeder in the Detail_Stage with the map centred on its Feeder_Zone, its Fault and Lineman card when a Fault exists, and its Field_Reports.
10. WHILE no Feeder is selected, THE Detail_Stage SHALL show the map of all four Feeders.
11. WHEN the shared state changes, THE Dashboard SHALL update the Summary_Tiles and Feeder_Cards within 1 second without a page reload.
12. THE Feeder_Card SHALL present Feeder_Status, queue turn, countdown, and Make_Up_Power in a fixed order and position that is identical for all four Feeders.

### Requirement 20: Plain Farmer-Friendly Language and Custom Icons

**User Story:** As a Farmer with little technical background, I want simple words and clear pictures, so that I understand every screen without help.

#### Acceptance Criteria

1. THE Farmer_App SHALL label a Compensation_Window as "Make-up power" in English and with an equivalent Punjabi label from the Translation_Layer.
2. THE Farmer_App SHALL NOT display raw Feeder identifiers, raw Transformer_IDs outside search results, raw ISO date strings, or epoch values on any farmer-facing screen.
3. THE Farmer_App SHALL express durations as hours and minutes in words or with the labels "h" and "min" from the Translation_Layer.
4. THE Farmer_App SHALL express a Fault category as the labels "Cause known" and "Cause not known yet", with Punjabi equivalents, in place of the terms Known_Fault and Unknown_Fault.
5. THE Farmer_App SHALL draw every icon as an inline SVG authored in the project, with no external icon font or icon image request.
6. THE Farmer_App SHALL provide custom inline SVG icons for each of: Feeder, tubewell, transformer, power line, lineman, bell, make-up power, fault, map pin, location, settings, and each Feeder_Status.
7. THE Farmer_App SHALL give each informative icon an accessible text alternative and SHALL mark each decorative icon as hidden from assistive technology.
8. THE Farmer_App SHALL obtain every label named in this requirement from the Translation_Layer.

### Requirement 21: Settings Page and Persisted Preferences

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

1. WHILE the Theme is Night Field Mode, THE Farmer_App SHALL apply the dark palette to every farmer-facing screen, the Map_Controls, the Contact_Sheet, and the Report_Drawer.
2. WHILE the Theme is Daylight Mode, THE Farmer_App SHALL apply the light palette to every farmer-facing screen, the Map_Controls, the Contact_Sheet, and the Report_Drawer.
3. THE Farmer_App SHALL keep a contrast ratio of at least 7:1 between body text and its background in both Themes.
4. THE Farmer_App SHALL keep a contrast ratio of at least 4.5:1 for large text, icons, and interface component boundaries in both Themes.
5. THE Farmer_App SHALL convey Feeder_Status through a label and an icon in both Themes, with a distinct color for each of ACTIVE, QUEUED, FAULT, and COMPENSATION.
6. WHEN the Theme changes, THE Farmer_App SHALL apply the new Theme without a page reload and without a flash of the other Theme at the next start.
7. THE Farmer_App SHALL present map tiles, Feeder lines, Feeder_Zones, and markers so that they remain distinguishable in both Themes.

### Requirement 24: Map Controls and OpenStreetMap Attribution

**User Story:** As a Farmer, I want clean, large map controls and a clear map credit, so that I can use the map with one hand and the map data is properly credited.

#### Acceptance Criteria

1. THE Farmer_App SHALL hide the default Leaflet zoom controls and the default Leaflet attribution control on every map.
2. THE Farmer_App SHALL provide Map_Controls floating over the map with zoom in, zoom out, and Locate_Me buttons.
3. THE Map_Controls SHALL each have a touch target of at least 48 by 48 CSS pixels and an accessible label from the Translation_Layer.
4. WHEN a map first appears, THE Farmer_App SHALL display the Attribution_Credit as the text "© OpenStreetMap" linking to https://www.openstreetmap.org/copyright.
5. WHEN 5 seconds have passed since the Attribution_Credit appeared, THE Farmer_App SHALL collapse the Attribution_Credit into the Info_Button.
6. WHEN the Farmer first pans, zooms, or taps the map, THE Farmer_App SHALL collapse the Attribution_Credit into the Info_Button.
7. WHEN the Farmer activates the Info_Button, THE Farmer_App SHALL display the Attribution_Credit again and SHALL collapse the Attribution_Credit again after 5 seconds or on the next map interaction.
8. THE Info_Button SHALL remain visible and operable by keyboard and touch at all times while the map is displayed.
9. THE Farmer_App SHALL open the OpenStreetMap copyright link in a new browsing context.
10. THE Farmer_App SHALL display the Attribution_Credit in every Theme with a contrast ratio of at least 4.5:1 against the map behind it.
11. IF OpenStreetMap tiles fail to load, THEN THE Farmer_App SHALL keep the Attribution_Credit and the Info_Button available.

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
5. THE Farmer_App SHALL provide a one-tap Pin to My Feeders action and the Bell toggle for each Feeder, on the Feeder_Zone popup and on the Feeder_Card.
6. WHEN the Farmer activates Pin to My Feeders for a Feeder, THE Farmer_App SHALL add the Feeder to the Watchlist per Requirement 4 without a separate confirmation step.
7. WHILE a Feeder is already in the Watchlist, THE Farmer_App SHALL show the Pin to My Feeders action in a pinned state with a label and an icon.
8. THE Farmer_App SHALL give the zoom-to-feeder, Pin to My Feeders, and Bell controls a touch target of at least 48 by 48 CSS pixels.
9. THE Farmer_App SHALL show the Feeder_Status of each Feeder_Zone by label and icon on the map in addition to color.

### Requirement 28: Progressive Lineman Contact

**User Story:** As a Farmer, I want to see who the lineman is and reach him only when I need to, so that cards stay simple and the phone number is one tap away.

#### Acceptance Criteria

1. THE Feeder_Card SHALL show the Lineman name and a Contact Lineman button.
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

1. WHILE the Feeder_Status of a Feeder is FAULT, whether the Fault is Known or Unknown, THE Farmer_App SHALL display a prominent Report field issue button on the Feeder_Card and in the Detail_Stage of that Feeder.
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
10. WHEN the Substation_Operator activates the reset control per Requirement 14, THE AgroGrid SHALL delete all Field_Reports from the Report_Store after confirmation.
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
