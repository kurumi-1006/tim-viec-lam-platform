# Android course concepts applied in Tìm Việc Làm Mobile

This map connects the supplied eight-chapter Android study guide to code that
serves a real app flow. It records both the concepts used and the ones that do
not fit the current product architecture.

| Course area | Application in the project |
| --- | --- |
| Android project, SDK and Gradle | `app/build.gradle` defines the Android application module, SDK levels, Java compatibility, dependencies, and build-time API configuration. |
| Activity, Intent, Context and lifecycle | Activities use explicit intents and named extras. `activity/MainActivity`, `activity/AuthActivity`, `activity/JobDetailsActivity`, `activity/JobApplicationActivity`, and `ProfileFragment` save transient navigation/form state in `Bundle` so configuration changes do not silently reset the user flow. |
| View, ViewGroup, layouts and adapters | Screen structure stays in Android XML layouts. `JobAdapter` uses a recycled-row `ViewHolder` so views are looked up once per row instead of on every bind. |
| Fragment lifecycle and back stack | The main destinations are Fragments managed by `ViewPager`; nested profile pages use `ProfilePageNavigator`, which saves/restores the current page and its back history. |
| Preferences and persistence | `SessionStore` uses private `SharedPreferences` for the signed-in session and active role. UI navigation/form state uses `Bundle`, which is the right lifetime for temporary screen state. |
| Storage, Cursor and CRUD | User-selected CVs and images are read through the Storage Access Framework and `ContentResolver`. `MultipartUpload` uses a `Cursor` to inspect provider metadata and reads the file off the main thread. The backend remains the source of truth for profile and job records. |
| JSON and Volley | `ApiClient` and `AuthApiClient` parse JSON API envelopes and report network errors. `AppRequestQueue` gives all API and image requests one application-scoped Volley queue. |
| BroadcastReceiver and system events | No receiver was added: current screens have no system-broadcast requirement. File-picker results use lifecycle-aware Activity Result contracts; backend updates use explicit API callbacks. |

## Main implementation points

- `app/src/main/java/com/timkiemvieclam/activity/MainActivity.java`: restores the selected
  bottom-navigation destination and Jobs setup gate.
- `app/src/main/java/com/timkiemvieclam/activity/AuthActivity.java`: restores the OTP
  challenge and its resend deadline across Activity recreation.
- `app/src/main/java/com/timkiemvieclam/activity/JobApplicationActivity.java`: uses an
  Activity Result document picker and restores application-specific state.
- `app/src/main/java/com/timkiemvieclam/fragment/JobsFragment.java`:
  restores search mode, query, location, category and active filter values.
- `app/src/main/java/com/timkiemvieclam/activity/NotificationActivity.java` and
  `fragment/ActivityFragment.java`: restore notification filters and the current
  activity subsection/filter.
- `app/src/main/java/com/timkiemvieclam/activity/JobDetailsActivity.java`: restores the
  selected information tab and local save/follow state.
- `app/src/main/java/com/timkiemvieclam/fragment/ProfileFragment.java` and
  `helper/ProfilePageNavigator.java`: preserve profile-section navigation and
  use Activity Result contracts for CV, avatar, and company-logo selection.
- `app/src/main/java/com/timkiemvieclam/adapter/JobAdapter.java`: demonstrates
  adapter row recycling with a ViewHolder.
- `app/src/main/java/com/timkiemvieclam/network/AppRequestQueue.java`:
  application-wide Volley queue shared by API and image loading.

SQLite is intentionally not introduced for server-owned jobs or profiles: a
second writable copy would create synchronization and conflict rules the app
does not currently need. Likewise, a `BroadcastReceiver` would add no value
without an actual system-broadcast workflow such as connectivity monitoring or
scheduled background work.
