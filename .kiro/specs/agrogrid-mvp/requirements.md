# Requirements Document

## Introduction

AgroGrid is a rural agricultural power-feeder and tubewell shift tracker for one village substation. Four 11kV agricultural feeders share the day's power in three 8-hour blocks. Farmers use AgroGrid to see when their feeder has power, to run tubewells in their assigned window, and to learn what to do when an outage or fault interrupts supply. Substation operators use a PIN-protected panel to change feeder state, log faults, and rotate the shift sequence.

This MVP runs on pre-seeded demo data with no backend. Feeder state, operator actions, and farmer preferences live in the browser. The MVP covers: seeded substation data, an All Feeders live board, a My Feeders watchlist, bell-icon alert subscriptions with a notification center, fair rotation with automatic compensation and fault transparency, an operator panel, and a bilingual high-contrast UI.

### Assumptions

The product steering leaves the allocation of four feeders to three blocks undefined. This document makes the following assumptions. They can be changed by editing this section and the requirements that reference it.

- **A1 (Allocation):** In each Rotation_Day, three feeders each hold exactly one Block (A, B, or C) and the fourth feeder holds no Block and is idle for that day. No two feeders share a Block under the normal schedule.
- **A2 (Rotation):** The four feeders form a cyclic Rotation_Sequence of four slots: Block A, Block B, Block C, Idle. At each Rotation_Day boundary (06:00 local time), every feeder advances by one slot, so each feeder holds each slot once every four days.
- **A3 (Queue order):** The Queue_Order sorts feeders by Projected_Start_Time, earliest first. The ACTIVE feeder is position 1. The idle feeder for the day is last, and its Projected_Start_Time is the start of its Block on the next Rotation_Day.
- **A4 (Clock):** All times use a single local time zone for the village substation. The MVP uses a Demo_Clock that can be set to the real device time or to a chosen time for demonstration.
- **A5 (Heavy feeders):** Every feeder is classed as heavy agricultural load for the overload warning. Two feeders ACTIVE at the same time triggers the warning.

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
8. THE All Feeders screen SHALL display a map showing all four Feeder lines and boundaries from the Seed_Data on OpenStreetMap tiles.
9. WHEN a Farmer taps a Feeder on the map, THE Farmer_App SHALL show a popup with the Feeder name, Feeder_Status, Queue_Position, Projected_Start_Time, and the Bell toggle for that Feeder.
10. THE Farmer_App SHALL render the Projected_Start_Time of every Feeder assuming no interruption occurs after the current moment.

### Requirement 4: Multi-Feeder Farmer Watchlist (My Feeders)

**User Story:** As a Farmer with tubewells on several sides of the village, I want to save multiple feeders and compare them, so that I can plan my irrigation across all my connections.

#### Acceptance Criteria

1. THE Farmer_App SHALL provide a My Feeders screen showing the Feeders in the Watchlist.
2. WHEN a Farmer taps a Feeder on the Leaflet map and confirms the pin action, THE Farmer_App SHALL add that Feeder to the Watchlist.
3. WHEN a Farmer requests a GPS location match and the browser grants location permission, THE Farmer_App SHALL identify the Feeder whose boundary contains the device coordinate and offer to add that Feeder to the Watchlist.
4. IF the device coordinate lies outside every Feeder boundary, THEN THE Farmer_App SHALL display a message stating that no Feeder matches the location and SHALL offer the nearest Feeder by distance to its line.
5. IF the browser denies location permission or location is unavailable, THEN THE Farmer_App SHALL display a message stating that location is unavailable and SHALL keep the map tap and search methods available.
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
5. THE Fault and Lineman card SHALL show the Lineman name and phone number for the Feeder.
6. THE Fault and Lineman card SHALL include a Call Lineman button that opens a tel: link with the Lineman phone number.
7. THE Call Lineman button SHALL have a touch target of at least 48 by 48 CSS pixels.
8. THE Fault and Lineman card SHALL show the Compensation_Window computed for the lost minutes of the Fault.
9. THE Farmer_App SHALL display the Lineman name and phone number on every Feeder card, whether or not a Fault is logged.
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

1. THE Farmer_App SHALL display a Language_Toggle in the header of every farmer-facing screen.
2. WHEN the Farmer activates the Language_Toggle, THE Farmer_App SHALL switch every user-visible string on the current screen between English and Punjabi (ਪੰਜਾਬੀ) without a page reload within 200 ms.
3. THE Farmer_App SHALL obtain every user-visible string from the Translation_Layer.
4. FOR ALL string keys in the Translation_Layer, THE Translation_Layer SHALL provide both an English value and a Punjabi value that are non-empty.
5. WHEN the Farmer selects a language, THE Farmer_App SHALL store the selection in localStorage and SHALL restore it at the next start.
6. IF no language selection is stored, THEN THE Farmer_App SHALL default to English.
7. THE Farmer_App SHALL render Punjabi text in a font that supports the Gurmukhi script.
8. THE Farmer_App SHALL format times as 24-hour HH:MM and SHALL display Punjabi numerals or Western numerals consistently according to the selected language.
9. THE Farmer_App SHALL localize Feeder names, Landmark names, Fault categories, Feeder_Status labels, and Block names through data in the Seed_Data or the Translation_Layer.
10. THE Operator_Panel SHALL display its text in English only for the MVP.

### Requirement 16: High-Contrast Night Theme and Accessibility

**User Story:** As a Farmer working outdoors at night, I want a high-contrast dark screen with large text and large buttons, so that I can read and use the app easily in the field.

#### Acceptance Criteria

1. THE Farmer_App SHALL display the Night_Theme on every farmer-facing screen.
2. THE Night_Theme SHALL use a text-to-background contrast ratio of at least 7:1 for body text and at least 4.5:1 for large text and interface component boundaries.
3. THE Night_Theme SHALL use a base body font size of at least 18 CSS pixels and a size of at least 32 CSS pixels for the live timer of a Feeder.
4. THE Farmer_App SHALL provide every interactive control with a touch target of at least 48 by 48 CSS pixels.
5. THE Farmer_App SHALL convey Feeder_Status through both a label and a color or icon, so that status is not conveyed by color alone.
6. THE Farmer_App SHALL use a distinct color and icon for each of ACTIVE, QUEUED, FAULT, and COMPENSATION.
7. THE Farmer_App SHALL render all farmer-facing screens without horizontal scrolling at a viewport width of 360 CSS pixels.
8. THE Farmer_App SHALL load Leaflet map components on the client only.
9. THE Farmer_App SHALL render the Leaflet map with a dark-compatible presentation that keeps Feeder lines and markers distinguishable from the tiles.
10. IF OpenStreetMap tiles fail to load, THEN THE Farmer_App SHALL continue to display Feeder lines, markers, and a list view of all Feeders.

### Requirement 17: Quality and Test Coverage of Core Logic

**User Story:** As a developer, I want the schedule and compensation logic covered by unit and property-based tests, so that errors in power-window math are caught before farmers rely on them.

#### Acceptance Criteria

1. THE Schedule_Engine SHALL have unit tests covering each Block boundary at 06:00, 14:00, 22:00, and the midnight crossing within Block C.
2. THE Schedule_Engine SHALL have property-based tests for the properties stated in Requirements 2, 7, 8, and 13.
3. THE Schedule_Engine SHALL have unit tests for Outages that start before, end after, or span the 00:00 boundary of Block C.
4. THE Seed_Data parser and Watchlist, Alert_Subscription, and shared-state serializers SHALL have round-trip property-based tests.
5. THE project SHALL provide a single command that runs all unit and property-based tests once and exits.
