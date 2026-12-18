# Backend Integration

Connectia'm is a client for a [Frappe](https://frappeframework.com/) site
that runs a custom Frappe app exposing the whitelisted methods listed
below. The app's Python module name is configured with
`VITE_FRAPPE_APP_NAME` (see [Configuration](CONFIGURATION.md)) and is
written as `<app>` in this document. All custom HTTP endpoints live under
`/api/method/<app>.api.*`, and realtime events flow through Frappe's
standard Socket.IO server.

## API base

The base URL is configured by `VITE_FRAPPE_API_URL` (see
[Configuration](CONFIGURATION.md)). Axios is configured in
[`src/services/api/`](../src/services/api/).

## Endpoint catalog

The canonical list lives in
[`src/services/api/endpoints.js`](../src/services/api/endpoints.js).
A summary, grouped by domain:

### Beneficiaries
- `GET <app>.api.beneficiary_api.get_beneficiaries`

### Volunteers
- `GET <app>.api.volunteer_api.get_volunteers`

### Community Agents
- `GET <app>.api.community_agent_api.get_community_agents`
- `GET <app>.api.community_agent_api.get_community_agents_detail`

### Activities
- `GET <app>.api.activity_api.get_activities`
- `GET <app>.api.activity_api.get_candidate_activities_for_beneficiary`
- `POST<app>.api.activity_api.create_activity`
- `POST<app>.api.activity_api.delete_activity`
- `POST<app>.api.activity_api.join_activity`
- `GET <app>.api.activity_api.get_activity_form_options`
- `GET <app>.api.activity_api.get_beneficiary_activity_status_options`
- `GET <app>.api.activity_api.get_beneficiary_activity_attendance_status_options`

### Activity blueprints
- `GET <app>.api.activity_blueprints.get_activity_blueprints`
- `POST<app>.api.activity_blueprints.create_activity_from_blueprint`

### Beneficiary ↔ Activity
- `GET <app>.api.beneficiary_activity_api.get_participants`
- `GET <app>.api.beneficiary_activity_api.get_confirmed_participants`
- `POST<app>.api.beneficiary_activity_api.assign_beneficiaries_to_activity`
- `POST<app>.api.beneficiary_activity_api.set_beneficiary_activity_attendance_status`
- `GET <app>.api.beneficiary_activity_api.get_beneficiary_assigned_activities`

### Calendar
- `GET <app>.api.calendar_api.get_beneficiary_calendar_events`
- `GET <app>.api.calendar_api.get_current_beneficiary_calendar_events`

### Surveys
- `GET <app>.api.survey_api.get_assigned_surveys_for_beneficiary`
- `GET <app>.api.survey_api.get_survey_details`
- `GET <app>.api.survey_api.get_surveys_for_beneficiaries`

### Form options
- `GET <app>.api.qualitative_interview.get_qualitative_interview_form_data` (hobbies list)

### Hobbies / interests
- `GET <app>.api.interests.get_interests`

### Authentication
- `GET <app>.api.boot_api.get_boot`
- `GET <app>.api.phone_login.verify_login_link`
- `POST<app>.api.phone_login.request_login_link`

> All of these URLs are built by the `apiMethod()` helper in
> [`src/services/api/endpoints.js`](../src/services/api/endpoints.js),
> which prefixes `/api/method/<app>.api.` using `VITE_FRAPPE_APP_NAME`.

## Realtime (Socket.IO)

The client connects to `VITE_FRAPPE_SOCKET_URL` and listens for Frappe
document events. The plumbing lives in:

- `src/services/api/socket.js`
- `src/services/api/frappeSocketPlugin.js`
- `src/composables/useFrappeSocket.js`
- `src/composables/useFrappeEventListener.js`
- `src/composables/useFrappeDocTypeListener.js`
- `src/composables/useChannels.js`
- `src/composables/useChannelUpdates.js`
- `src/composables/useChatMessages.js`

To disable the realtime layer (e.g. for offline development), set
`VITE_ENABLE_SOCKET=false`.

## Authentication

Two flows are supported:

1. **Email / password** via Frappe's standard `/api/method/login`.
2. **Phone login** via SMS magic link, using
   `<app>.api.phone_login.request_login_link` and
   `verify_login_link`.

After login, the app calls `boot_api.get_boot` to fetch the user
profile, permissions, and bootstrap data.
