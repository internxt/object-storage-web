# Sub-Account Console — Acceptance Criteria

## Feature: Authentication

### Login

#### Scenario: Successful login with valid credentials

Given the user is on the login page
When the user enters a valid email and password
And the user submits the form
Then the user is redirected to the Buckets page

#### Scenario: Login with invalid credentials

Given the user is on the login page
When the user enters credentials that do not match any account
And the user submits the form
Then an error message is shown
And the user stays on the login page

#### Scenario: Login with empty fields

Given the user is on the login page
When the email or password field is empty
Then the submit button is disabled
And the form cannot be submitted

#### Scenario: Login request in progress

Given the user is on the login page
And the login request is in progress
When the user views the submit button
Then the submit button shows a loading indicator
And the submit button is disabled

#### Scenario: Login with a temporarily locked account

Given the user has entered a wrong password 5 times in a row
When the user tries to log in again within the next 15 minutes
Then a message says the account is locked until a given time and that the password can be reset
And the user stays on the login page

#### Scenario: Toggle password visibility

Given the user is on the login page
When the user clicks the password visibility toggle
Then the password field switches between hidden and visible text

### Password recovery

#### Scenario: Reach the password recovery page from the login page

Given the user is on the login page
When the user clicks the "Forgot password?" link
Then the user is taken to the password recovery page

#### Scenario: Request a reset link for an existing account

Given the user is on the password recovery page
When the user enters the email of an existing account
And the user submits the form
Then a confirmation screen is shown
And the confirmation states that a link was sent if an account exists
And the confirmation states that the link expires in one hour

#### Scenario: Request a reset link for an email without an account

Given the user is on the password recovery page
When the user enters an email that belongs to no account
And the user submits the form
Then the same confirmation screen is shown as for an existing account
And nothing in the response reveals whether the account exists

#### Scenario: Request a reset link with a malformed email

Given the user is on the password recovery page
When the email field does not contain a valid address
Then the submit button is disabled
And the form cannot be submitted

#### Scenario: Request a reset link while the verification service is blocked

Given the user is on the password recovery page
And the browser blocks the verification script
When the user submits the form
Then an error explains that verification could not be loaded
And the user stays on the form so the request can be retried

#### Scenario: Open a valid reset link

Given the user has received a reset link
When the user opens the link
Then the page asks for a new password and its confirmation

#### Scenario: See the password policy while typing

Given the user is on the reset password page
When the user types a password that does not meet the policy
Then the unmet requirements are listed under the field
And the confirmation field stays disabled

#### Scenario: Confirm the new password

Given the user has typed a password that meets the policy
When the user types a confirmation that differs from it
Then an error states that the passwords do not match
And the submit button is disabled

#### Scenario: Set a new password successfully

Given the user has typed a valid password twice
When the user submits the form
Then a confirmation message is shown
And the user is redirected to the login page

#### Scenario: Log in with the new password

Given the user has completed a password reset
When the user logs in with the new password
Then the user is redirected to the Buckets page
And the previous password is no longer accepted

#### Scenario: Open a reset link that was already used

Given the user opens a reset link that has already been used
When the user submits a new password
Then the page states that the link is no longer valid
And the page offers to request a new link

#### Scenario: Open an expired reset link

Given the user opens a reset link that has expired
When the user submits a new password
Then the page states that the link is no longer valid
And the page offers to request a new link

#### Scenario: Open the reset password page without a link

Given the user opens the reset password page with no token in the address
Then the page states that the link is no longer valid
And the page offers to request a new link

#### Scenario: Request a reset link for an organization that uses single sign-on

Given the user belongs to an organization with single sign-on enabled
When the user requests a reset link
Then the same confirmation screen is shown as for any other account
And no reset link is sent

### Session

#### Scenario: Redirect to Buckets with active session

Given the user has an active session
When the user opens the app
Then the user is redirected to the Buckets page

#### Scenario: Redirect to login with expired or missing session

Given the session has expired or does not exist
When the user opens the app
Then the user is redirected to the login page

#### Scenario: Logout

Given the user has an active session
When the user opens the user menu
And the user clicks Log out
Then the session is destroyed
And the user is redirected to the login page

## Feature: Billing

#### Scenario: Billing link is visible for an admin on a sub-account without a partner

Given the user is an admin
And the sub-account does not belong to a partner
When the user views the console navbar
Then a "Billing" link is visible next to the other tabs

#### Scenario: Billing link is not visible for sub-accounts with a partner

Given the sub-account belongs to a partner
When the user views the console navbar
Then the "Billing" link is not visible, regardless of the user's role
(billing for these accounts is managed through the partner instead)

#### Scenario: Billing link is not visible for non-admin members

Given the user is not an admin
And the sub-account does not belong to a partner
When the user views the console navbar
Then the "Billing" link is not visible

#### Scenario: Open the billing portal

Given the "Billing" link is visible
When the user clicks it
Then a Stripe billing portal session is opened in a new tab,
scoped to the sub-account's own Stripe customer

## Feature: Buckets section

### Viewing the bucket list

#### Scenario: View list of buckets

Given the user is on the Buckets page
Then they see a list of buckets with name, region and creation date

#### Scenario: Paginate bucket list

Given there are more buckets than fit on one page
When the user navigates to a different page
Then the list updates to show the buckets for that page

#### Scenario: First page pagination arrow is disabled

Given the user is on the first page
When the user views the pagination controls
Then the previous page arrow is disabled

#### Scenario: Last page pagination arrow is disabled

Given the user is on the last page
When the user views the pagination controls
Then the next page arrow is disabled

#### Scenario: Buckets page is loading

Given the Buckets page is loading
When the user views the page
Then a loading state is shown in place of the table

#### Scenario: No buckets exist

Given there are no buckets
When the user is on the Buckets page
Then an empty state is shown

### Searching buckets

#### Scenario: Filter buckets by search term

Given the user is on the Buckets page
When the user types in the search field
Then the list filters in real time to show only buckets whose name matches the search term

#### Scenario: No buckets match the search term

Given the user is on the Buckets page
When the user types a search term that matches no buckets
Then an empty state is shown

#### Scenario: Clear search term

Given the user has typed a search term
When the user clicks the clear button
Then the search field is cleared
And the full bucket list is restored

### Opening a bucket

#### Scenario: Navigate to bucket detail

Given the user is on the Buckets page
When the user clicks on a bucket name
Then they are navigated to that bucket's detail page

### Creating a bucket

#### Scenario: Create Bucket button is visible to all users

Given the user is on the Buckets page
When the user views the page
Then the Create Bucket button is visible, regardless of the user's permissions

#### Scenario: Create bucket fails for users without full or full access limited permissions

Given the user does not have full or full access limited permissions
When the user attempts to create a bucket
Then the action fails
And an error message is shown
And no bucket is created

#### Scenario: Open Create Bucket dialog

Given the user is on the Buckets page
When the user clicks Create Bucket
Then a dialog is shown with Bucket Name, Select Region, Bucket Versioning, Bucket Logging and Object Locking fields

#### Scenario: Successfully create a bucket

Given the user has full or full access limited permissions to all the buckets
And the Create Bucket dialog is open
When the user fills in a valid name and region and clicks Create
Then the dialog is closed
And the bucket is created and appears in the list

#### Scenario: Create button is disabled when required fields are empty

Given the Create Bucket dialog is open
When the Bucket Name or Select Region field is empty
Then the Create button is disabled

#### Scenario: Create bucket with invalid name

Given the Create Bucket dialog is open
When the user enters a name that does not follow S3 naming rules
(3–63 characters, lowercase letters, numbers and hyphens only,
must start and end with a letter or number, no consecutive hyphens)
Then an error is shown
And the Create button is disabled

#### Scenario: Enable Bucket Versioning on creation

Given the Create Bucket dialog is open
When the user enables the Bucket Versioning toggle
Then versioning will be enabled for the bucket on creation

#### Scenario: Enable Bucket Logging on creation

Given the Create Bucket dialog is open
When the user enables the Bucket Logging toggle
Then logging will be enabled for the bucket on creation

#### Scenario: Object Locking requires Versioning

Given the Create Bucket dialog is open
And the Bucket Versioning toggle is disabled
When the user views the Object Locking toggle
Then the Object Locking toggle is disabled

#### Scenario: Enable Object Locking on creation

Given the Create Bucket dialog is open
And the Bucket Versioning toggle is enabled
When the user enables the Object Locking toggle
Then object locking will be permanently enabled for the bucket on creation

#### Scenario: Default retention option appears only with Object Locking

Given the user is in the Create Bucket dialog
When Object Locking is enabled
Then a "Set default retention" checkbox is shown
And when Object Locking or Versioning is turned off, the checkbox and its settings are hidden and reset

#### Scenario: Configure default retention on creation

Given Object Locking is enabled in the Create Bucket dialog
When the user checks "Set default retention"
Then the user can pick Governance or Compliance mode and a duration in days or years
And the Create button stays disabled until a time scale and a whole-number duration of at least 1 are set
And a decimal or zero duration keeps the Create button disabled

#### Scenario: Create a bucket with default retention

Given the user has configured a default retention in the Create Bucket dialog
When the user clicks Create
Then the bucket is created first
And the default retention rule is then saved on that bucket

#### Scenario: Default retention fails after the bucket is created

Given the bucket was created successfully
When saving the default retention rule fails
Then the bucket still exists
And the user is told to set the retention from the bucket's Properties

#### Scenario: Cancel bucket creation

Given the Create Bucket dialog is open
When the user clicks Cancel or the X button
Then the dialog is closed and no bucket is created

#### Scenario: Create bucket request in progress

Given the Create Bucket dialog is open
And the create bucket request is in progress
When the user views the Create button
Then the Create button shows a loading indicator
And the Create button is disabled

### Deleting a bucket

#### Scenario: Context menu is visible to all users

Given the user is on the Buckets page
When the user views a bucket row
Then a context menu icon is visible, regardless of the user's permissions

#### Scenario: Context menu shows View and Delete options

Given the user is on the Buckets page
When the user clicks the context menu icon on a bucket row
Then a menu is shown with View and Delete options

#### Scenario: Delete from context menu fails for users without full permissions

Given the user does not have full access
When the user attempts to delete a bucket from the context menu
Then the action fails
And an error message is shown
And the bucket is not deleted

#### Scenario: Delete from context menu shows confirmation dialog

Given the context menu is open
When the user clicks Delete
Then a confirmation dialog is shown requiring the user to type the bucket name to proceed

#### Scenario: Delete button in Properties shows confirmation dialog

Given the user is on the bucket Properties tab
When the user clicks Delete
Then a confirmation dialog is shown requiring the user to type the bucket name to proceed

#### Scenario: Delete button is disabled until bucket name is typed

Given the confirmation dialog is shown
When the user has not typed the bucket name correctly
Then the Delete button is disabled

#### Scenario: Confirm bucket deletion

Given the user has full access to the bucket
And the confirmation dialog is shown
When the user types the bucket name correctly and clicks Delete
Then the bucket is deleted
And the user is redirected to the Buckets page

#### Scenario: Cancel bucket deletion

Given the confirmation dialog is shown
When the user clicks the X button
Then the dialog is closed and the bucket is not deleted

## Feature: Bucket detail - Objects

### Viewing objects

#### Scenario: View list of objects

Given the user is on the bucket detail page
Then they see a list of objects with name, size and last modified date

#### Scenario: Objects page is loading

Given the objects list is loading
When the user views the page
Then a loading state is shown in place of the table

#### Scenario: No objects exist

Given there are no objects in the bucket
When the user is on the bucket detail page
Then an empty state is shown

#### Scenario: Breadcrumb navigation is shown

Given the user is on the bucket detail page
When the user views the page
Then a breadcrumb showing Buckets > bucket name is displayed

#### Scenario: Navigate back to Buckets via breadcrumb

Given the user is on the bucket detail page
When the user clicks Buckets in the breadcrumb
Then they are navigated back to the Buckets page

### Searching objects

#### Scenario: Filter objects by prefix

Given the user is on the bucket detail page
When the user types a prefix in the search field
Then the list filters to show only objects whose name starts with that prefix

#### Scenario: No objects match the prefix

Given the user is on the bucket detail page
When the user types a prefix that matches no objects
Then an empty state is shown

#### Scenario: Clear prefix search

Given the user has typed a prefix in the search field
When the user clicks the clear button
Then the search field is cleared
And the full object list is restored

### Show Versions

#### Scenario: Show Versions toggle is visible when versioning is enabled

Given the bucket has versioning enabled
When the user is on the bucket detail page
Then the Show Versions toggle is visible

#### Scenario: Show Version ID column

Given the bucket has versioning enabled
When the user enables the Show Versions toggle
Then a Version ID column is shown for each object
And folders show N/A as their Version ID

#### Scenario: Hide Version ID column

Given the Show Versions toggle is enabled
When the user disables the toggle
Then the Version ID column is hidden

### Selecting objects

#### Scenario: Select individual objects

Given the user is on the bucket detail page
When the user checks one or more object checkboxes
Then those objects are marked as selected
And the Delete Selected button becomes active

#### Scenario: Select all objects

Given the user is on the bucket detail page
When the user checks the header checkbox
Then all _visible_ objects in the list are selected

#### Scenario: Delete Selected is disabled when a non-empty folder is selected

Given the user has selected a folder that contains objects or subfolders
When the user views the Delete Selected button
Then the Delete Selected button is disabled

#### Scenario: Delete Selected is enabled when an empty folder is selected

Given the user has selected a folder that has no contents
When the user views the Delete Selected button
Then the Delete Selected button is enabled

### Deleting selected objects

#### Scenario: Delete selected objects

Given the user has one or more objects selected
When the user clicks Delete Selected
Then a confirmation dialog is shown

#### Scenario: Confirm deletion of selected objects

Given the user has write permissions on the bucket
And the confirmation dialog is shown
When the user confirms deletion
Then the selected objects are removed from the list

#### Scenario: Delete selected objects fails for users without write permissions

Given the user does not have write permissions on the bucket
When the user attempts to delete the selected objects
Then the action fails
And an error message is shown
And the objects remain in the list

#### Scenario: Cancel deletion of selected objects

Given the confirmation dialog is shown
When the user cancels
Then the objects remain in the list

### Upload Files

#### Scenario: Upload Files button is visible to all users

Given the user is on the bucket detail page
When the user views the page
Then the Upload Files button is visible, regardless of the user's permissions

#### Scenario: Upload files fails for users without write permissions

Given the user does not have write permissions on the bucket
When the user attempts to upload files
Then the action fails
And an error message is shown
And no files are uploaded

#### Scenario: Open Upload Files dialog

Given the user is on the bucket detail page
When the user clicks Upload Files
Then a dialog is shown with a drag and drop area and a Browse Files button

#### Scenario: Upload files via Browse Files

Given the user has write permissions on the bucket
And the Upload Files dialog is open
When the user clicks Browse Files and selects one or more files
Then the files are uploaded to the bucket
And they appear in the object list

#### Scenario: Upload files via drag and drop

Given the user has write permissions on the bucket
And the Upload Files dialog is open
When the user drags and drops one or more files into the drop area
Then the files are uploaded to the bucket
And they appear in the object list

#### Scenario: Upload a folder via drag and drop

Given the user has write permissions on the bucket
And the Upload Files dialog is open
When the user drags and drops a folder into the drop area
Then all files within that folder (including subfolders) are uploaded
And their keys preserve the folder's structure as a prefix
And they appear in the object list under that prefix

#### Scenario: Close Upload Files dialog by clicking outside

Given the Upload Files dialog is open
When the user clicks outside the dialog
Then the dialog is closed

#### Scenario: Remove a single pending file from the upload list

Given the Upload Files dialog is open
And one or more files are pending upload
When the user clicks the X icon on a file that is still pending
Then that file is removed from the list
And it is not uploaded

### Create Folder

#### Scenario: Create Folder button is visible to all users

Given the user is on the bucket detail page
When the user views the page
Then the Create Folder button is visible, regardless of the user's permissions

#### Scenario: Create folder fails for users without write permissions

Given the user does not have write permissions on the bucket
When the user attempts to create a folder
Then the action fails
And an error message is shown
And no folder is created

#### Scenario: Open Create Folder dialog

Given the user is on the bucket detail page
When the user clicks Create Folder
Then a dialog is shown with a Folder Name field and Cancel and Create buttons

#### Scenario: Successfully create a folder

Given the user has write permissions on the bucket
And the Create Folder dialog is open
When the user enters a valid folder name and clicks Create
Then the folder is created and appears in the object list

#### Scenario: Create button is disabled when folder name is empty

Given the Create Folder dialog is open
When the folder name field is empty
Then the Create button is disabled

#### Scenario: Cancel folder creation

Given the Create Folder dialog is open
When the user clicks Cancel or the X button
Then the dialog is closed and no folder is created

### Pagination

#### Scenario: Paginate object list

Given there are more objects than fit on one page
When the user navigates to a different page
Then the list updates to show the objects for that page

#### Scenario: First page pagination arrow is disabled

Given the user is on the first page
When the user views the pagination controls
Then the previous page arrow is disabled

#### Scenario: Last page pagination arrow is disabled

Given the user is on the last page
When the user views the pagination controls
Then the next page arrow is disabled

## Feature: Bucket detail - Properties

### Bucket Versioning

#### Scenario: View versioning status - Unversioned

Given the bucket has never had versioning enabled
When the user is on the Properties tab
Then the Bucket Versioning section shows Unversioned as the current state

#### Scenario: View versioning status - Enabled

Given the bucket has versioning enabled
When the user is on the Properties tab
Then the Bucket Versioning section shows Enabled as the current state

#### Scenario: View versioning status - Suspended

Given the bucket has versioning suspended
When the user is on the Properties tab
Then the Bucket Versioning section shows Suspended as the current state

#### Scenario: Enable versioning shows confirmation dialog

Given the bucket is in Unversioned state
When the user selects Enable Versioning
Then a confirmation dialog is shown

#### Scenario: Confirm enable versioning

Given the user has full or full access limited permissions
And the Enable Versioning confirmation dialog is shown
When the user clicks Confirm
Then versioning is enabled for the bucket
And the Bucket Versioning section shows Enabled as the current state

#### Scenario: Cancel enable versioning

Given the Enable Versioning confirmation dialog is shown
When the user clicks Cancel or the X button
Then the dialog is closed and versioning remains unchanged

#### Scenario: Suspend versioning shows confirmation dialog

Given the bucket has versioning enabled
When the user selects Suspend Versioning on the Properties tab
Then a confirmation dialog is shown

#### Scenario: Confirm suspend versioning

Given the user has full or full access limited permissions
And the Suspend Versioning confirmation dialog is shown
When the user clicks Confirm
Then versioning is suspended for the bucket
And the Bucket Versioning section shows Suspended as the current state

#### Scenario: Cancel suspend versioning

Given the Suspend Versioning confirmation dialog is shown
When the user clicks Cancel or the X button
Then the dialog is closed and versioning remains unchanged

#### Scenario: Versioning controls are visible to all users

Given the user is on the Properties tab
When the user views the Bucket Versioning section
Then the current versioning state and its controls are visible, regardless of the user's permissions

#### Scenario: Change versioning fails for users without full or full access limited permissions

Given the user does not have full or full access limited permissions
When the user attempts to enable or suspend versioning
Then the action fails
And an error message is shown
And the versioning state remains unchanged

### Bucket Logging

#### Scenario: Enable Bucket Logging shows additional fields

Given the user is on the Properties tab
When the user enables the Enable Bucket Logging toggle
Then the Logging Prefix field and Bucket to store logs dropdown become active

#### Scenario: Bucket to store logs dropdown shows available buckets

Given the Enable Bucket Logging toggle is enabled
When the user opens the Bucket to store logs dropdown
Then a list of available buckets is shown

#### Scenario: Successfully update bucket logging

Given the user has full or full access limited permissions
And the Enable Bucket Logging toggle is enabled
And the user has selected a bucket to store logs
When the user clicks Update
Then the logging configuration is saved

#### Scenario: Disable Bucket Logging

Given the user has full or full access limited permissions
And the Enable Bucket Logging toggle is enabled
When the user disables the toggle
And clicks Update
Then logging is disabled for the bucket

#### Scenario: Logging controls are visible to all users

Given the user is on the Properties tab
When the user views the Bucket Logging section
Then the current logging configuration and its controls are visible, regardless of the user's permissions

#### Scenario: Update bucket logging fails for users without full or full access limited permissions

Given the user does not have full or full access limited permissions
When the user attempts to update the logging configuration
Then the action fails
And an error message is shown
And the logging configuration remains unchanged

### Object Locking

#### Scenario: Object Locking section shows informational message when not enabled at creation

Given the bucket was created without Object Locking enabled
When the user is on the Properties tab
Then the Object Locking section shows an informational message explaining it must be enabled at creation time

#### Scenario: Object Locking section shows retention settings when enabled at creation

Given the bucket was created with Object Locking enabled
When the user is on the Properties tab
Then the Enable Bucket-Level Object Retention toggle is visible

#### Scenario: Enable Bucket-Level Object Retention shows retention mode options

Given the bucket was created with Object Locking enabled
When the user enables the Enable Bucket-Level Object Retention toggle
Then Governance Mode and Compliance Mode options are shown
And Time Scale and Retention Time fields are shown

#### Scenario: Select Governance Mode

Given the Enable Bucket-Level Object Retention toggle is enabled
When the user selects Enable Governance Mode
Then the Time Scale and Retention Time fields are required

#### Scenario: Select Compliance Mode

Given the Enable Bucket-Level Object Retention toggle is enabled
When the user selects Enable Compliance Mode
Then the Time Scale and Retention Time fields are required

#### Scenario: Time Scale dropdown shows available options

Given a retention mode is selected
When the user opens the Time Scale dropdown
Then Day(s) and Year(s) options are shown

#### Scenario: Update button is disabled when required fields are empty

Given a retention mode is selected
When the Time Scale or Retention Time field is empty
Then the Update button is disabled

#### Scenario: Successfully configure bucket-level object retention

Given the user has full or full access limited permissions
And a retention mode is selected
And the user has filled in Time Scale and Retention Time
When the user clicks Update
Then the retention configuration is saved

#### Scenario: Object Locking controls are visible to all users

Given the bucket was created with Object Locking enabled
When the user is on the Properties tab
Then the current object retention configuration and its controls are visible, regardless of the user's permissions

#### Scenario: Configure object retention fails for users without full or full access limited permissions

Given the user does not have full or full access limited permissions
When the user attempts to update the object retention configuration
Then the action fails
And an error message is shown
And the retention configuration remains unchanged

### Delete Bucket

#### Scenario: Delete button is visible to all users

Given the user is on the Properties tab
When the user views the page
Then the Delete button is visible, regardless of the user's permissions

#### Scenario: Delete bucket fails for users without full permissions

Given the user does not have full access
When the user attempts to delete the bucket from the Properties tab
Then the action fails
And an error message is shown
And the bucket is not deleted

#### Scenario: Delete bucket from Properties shows confirmation dialog

Given the user is on the Properties tab
When the user clicks Delete on the Properties tab
Then a confirmation dialog is shown requiring the user to type the bucket name to proceed

## Usage

### Viewing usage stats

- When the user navigates to the Usage page,
  then they see the latest day's summary: active storage, deleted storage, and active object count.
- When the user views the Deleted Storage stat,
  then its caption indicates it reflects data deleted within the last 30 days.
- When the page is loading,
  then a loading state is shown in place of the stats and table.

### Account Usage info tooltip

- When the user hovers the info icon next to "Account Usage",
  then a tooltip explains that usage is calculated once per day, that the UI updates
  with the latest data once that daily job completes, and that new accounts and new
  buckets will not see data reported until the next day.

### Viewing daily records

- When the page loads,
  then a table shows daily usage records for the last 30 days by default,
  with columns: date, active storage, deleted storage, and active objects.
- When there are no records for the selected range,
  then an empty state is shown.

### Pagination

- When there are more usage records than fit on one page,
  then the user can change the page size (25/50/100) and navigate between pages,
  same as the pagination controls used elsewhere in the app.
- When the user is on the first page,
  then the previous page arrow is disabled.
- When the user navigates to a page with fewer records than the page size,
  then the next page arrow is disabled.
- When the user changes page size or the date range,
  then the table resets back to the first page.

### Filtering by date range

- When the user sets a From date,
  then all dates before it are disabled in the To date picker.
- The date range is capped at 3 months: when the user sets a From date,
  then dates more than 3 months after it are disabled in the To date picker,
  and if the currently selected To date falls outside that window, it is adjusted
  to stay within 3 months of the new From date. The same applies symmetrically
  when the user changes the To date.
- When the user sets a From and To date and applies the filter,
  then the table updates to show only records within that range.

### Record ordering

- When the table loads,
  then records are always shown in descending order by date (most recent first).
- The Record Date column header is not clickable/sortable.

### Exporting as CSV

- When the user clicks Export CSV,
  then a CSV file is downloaded containing all records currently shown in the table,
  with a header row and one row per day.

## Bucket Detail

### Viewing bucket contents

- When the user opens a bucket,
  then they see a list of objects and folders with their name, size, and last modified date.
- When the page is loading,
  then a loading state is shown in place of the list.
- When the bucket is empty,
  then an empty state is shown.

### Navigating folders

- When the user clicks on a folder,
  then the list updates to show the contents of that folder.
- When the user clicks a segment in the breadcrumb,
  then they are navigated back to that level.

### Searching objects

- When the user types in the search field,
  then the list filters in real time to show only objects whose name contains the search term.
- When no objects match the search term,
  then an empty state is shown.

### Uploading files

- When the user clicks Upload and selects one or more files,
  then the files are uploaded to the current folder.
- When the upload is in progress,
  then a loading indicator is shown.
- When the upload fails,
  then an error message is shown.

### Creating a folder

- When the user clicks Create Folder, enters a name, and confirms,
  then the folder appears in the current directory.
- When the folder name is empty,
  then the confirm button is disabled.

### Downloading a file

- When the user clicks Download on a file,
  then the file is downloaded to their device.

### Copying an object path

- When the user clicks Copy Path on an object,
  then the object's path is copied to the clipboard.

### Deleting a single object

- When the user clicks Delete on an object,
  then a confirmation dialog is shown.
- When the user confirms,
  then the object is removed from the list.
- When the user cancels,
  then nothing happens.

### Deleting multiple objects

- When the user selects one or more objects via the checkboxes and clicks Delete,
  then a confirmation dialog is shown indicating how many objects will be deleted.
- When the user confirms,
  then all selected objects are removed from the list.
- When the user cancels,
  then nothing happens and the selection is preserved.

### Selecting all objects

- When the user clicks the header checkbox,
  then all visible objects are selected.
- When the user clicks it again,
  then all objects are deselected.

### Properties tab

- When the user clicks the Properties tab,
  then they see read-only bucket metadata: name, region, visibility, object count,
  endpoint, versioning status, and encryption info — all matching the actual state of the bucket.

### Access control

- When the user navigates to the Buckets page,
  then they only see buckets they have been granted access to,
  and buckets belonging to other members are never shown.

## Settings

### Profile tab — viewing profile

- When the user opens the Settings page,
  then the Profile tab is shown by default with their avatar (initials), email, role, and account creation date.

### Profile tab — updating email

- When the user edits the email field and clicks Update,
  then the email is updated and a success message is shown.
- When the email field is empty or invalid,
  then the Update button is disabled.
- When the update request is in progress,
  then the button shows a loading indicator and is disabled.
- When the request fails,
  then an error message is shown and the email is not changed.

### Profile tab — changing password

- When the user fills in the old password, a new password, and the confirmation and submits,
  then the password is updated and a success message is shown.
- When the new password is shorter than 12 characters or lacks an uppercase letter, a lowercase letter, a digit or a special character,
  then the missing requirements are listed and the submit button is disabled.
- When the new password and confirmation do not match,
  then the submit button is disabled.
- When the old password field is empty,
  then the submit button is disabled.
- When the request fails,
  then an error message is shown and the password is not changed.

#### Scenario: Session survives changing your own password

Given the user is on the Profile tab with an active session
When the user successfully changes their own password
And the browser is refreshed afterwards
Then the user remains logged in, instead of being redirected to login

#### Scenario: Clear error message for an incorrect old password

Given the user is on the Profile tab changing their password
When the user submits an old password that does not match their current password
Then an error message reading "Incorrect old password" is shown
And the password is not changed

- When the user clicks the eye icon on any password field,
  then the field toggles between hidden and visible text.

### Members tab (admin only)

- When the user is an admin, then the Members tab is visible.
- When the user opens the Members tab,
  then they see a list of all members with their email, role, and date added.
- When the user is not an admin, then the Members tab is not visible.

### Members tab — adding a member

- When the admin clicks Add Member and fills in a valid email, password (if SSO is disabled), and role, and submits,
  then the new member appears in the list.
- When the email field is empty,
  then the submit button is disabled.
- When SSO is disabled and the password is shorter than 12 characters or lacks an uppercase letter, a lowercase letter, a digit or a special character,
  then the missing requirements are listed and the submit button is disabled.
- When SSO is enabled, the password field is optional.
- When the request is in progress,
  then the submit button shows a loading indicator and is disabled.
- When the request fails,
  then an error message is shown.

#### Scenario: Adding a member with an email that is already in use

Given the admin is on the Members tab
And an active member with that email already exists for the sub-account
When the admin fills in that email and submits the Add Member form
Then an error message reading "A member with this email already exists" is shown
And no new member is added to the list

### Members tab — removing a member

- When the admin clicks Remove on a member,
  then a confirmation dialog is shown.
- When the admin confirms,
  then the member is removed from the list.
- When the admin cancels,
  then nothing happens.
- When the member shown is the currently logged-in user,
  then the Remove button is not visible, regardless of their role.
- When a member removal is done, if the member's session is open and the browser
  is refreshed, then the session is immediately finished and the browser
  redirects to login.

### Members tab — assigning permissions

- When the admin clicks Assign Permissions on a member and fills in a bucket (a single bucket or all buckets) and access level and submits,
  then the permissions are saved and the modal closes.
- Each rule grants a whole bucket; there are four access levels:
  - Read — view the bucket and its contents (read objects and versions, list, and read bucket configuration: versioning, logging, object locking, ACL and retention).
  - Write — Read, plus saving and deleting objects.
  - Full limited — Write, plus changing the bucket configuration (versioning, logging, object locking), but it cannot delete the bucket.
  - Full — Full limited, plus deleting the bucket.
- When the admin clicks Advanced,
  then they can edit the raw IAM policy JSON directly instead of using the builder.
- When the raw JSON is invalid,
  then an error is shown and the policy cannot be saved.
- When the request is in progress,
  then the submit button shows a loading indicator and is disabled.
- When the request fails,
  then an error message is shown.
- When the admin saves permissions, closes the modal, and opens it again, the modal should load the user's current permissions.
- When the admin clicks Use builder on a policy the builder cannot represent (custom rules the builder does not model, e.g. object prefixes or unknown actions),
  then a confirmation warns that switching resets everything to an empty builder.

### Access Keys tab

- When the user opens the Access Keys tab,
  then they see every access key they hold (masked by default) with its creation date,
  and the oldest one is labeled Primary.
- When the user clicks the eye icon on a key,
  then that access key is revealed.
- When the user clicks Copy on the access key or secret key of any key,
  then the value is copied to the clipboard.
- When the user clicks Generate Access Key in Manage Access Keys,
  then a secondary key is created and listed below the primary one.
- Given the user already holds 2 keys (the maximum allowed),
  then Generate Access Key is disabled.
- When the user clicks Delete Key on the secondary key and confirms,
  then that key is invalidated and removed from the list.
- Given a key is the primary one,
  then it offers no Delete Key option.
- When the user clicks Reset Access Keys,
  then a confirmation dialog is shown warning that every key, primary included, will be invalidated.
- When the user confirms,
  then all keys are deleted and a single new primary key is created and shown.
- When the user cancels,
  then the existing keys are preserved.

- Given the user is anywhere in the console,
  when they click the Access Keys shortcut in the header (left of the language selector),
  then Settings opens directly on the Access Keys tab.
- Given the user is already in Settings on another tab,
  when they click the Access Keys shortcut,
  then the Access Keys tab becomes the active one.
- Given the user opens Settings with an unknown or unavailable tab in the URL,
  then the Profile tab is shown.

### Account tab

#### Scenario: View account information

Given the user is on the Settings page
When the user opens the Account tab
Then they see read-only account information: email, account ID,
and a "Created at" field showing the sub-account (storage account) creation date
And the "Created at" field never shows a "—" placeholder

#### Scenario: Profile and Account tabs show different creation dates

Given the user is on the Settings page
When the user compares the "Created at" field on the Profile tab and the Account tab
Then the Profile tab shows when this member/user was added to the sub-account
And the Account tab shows when the sub-account itself was created
And both fields being present at the same time is expected, since they represent different dates

### Audit log tab (admin only)

#### Scenario: Only admins can reach the audit log

Given the user is on the Settings page
When the user is not an admin
Then the "Audit log" tab is not listed
And a standard member requesting the audit log endpoint gets a 403

#### Scenario: Browsing the audit log

Given the user is an admin on the Settings page
When the user opens the Audit log tab
Then they see one row per event with event type, actor email, resource path, IP and timestamp
And the newest events are listed first
And no action is offered on any individual entry

#### Scenario: Filtering by date range

Given the user is on the Audit log tab
When the user sets a "From" and/or "To" date and applies the filters
Then only events within that range are listed
And the pagination restarts from the first page

#### Scenario: The date range covers whole days

Given events recorded today
When the admin sets "To" to today's date and applies the filters
Then those events are still listed
And the range covers from the start to the end of the selected days, in the viewer's timezone

#### Scenario: Filtering by actor or resource

Given the user is on the Audit log tab
When the user types part of an email in "Actor email" or part of a path in "Resource path"
And applies the filters
Then only matching entries are listed, matched partially and case-insensitively

#### Scenario: Combining filters

Given the user is on the Audit log tab
When the user applies a date range, an actor email and a resource path at the same time
Then all conditions are applied together and only entries matching every one of them are listed

#### Scenario: Clearing the filters

Given the user has applied one or more filters
When the user clicks "Clear filters"
Then every filter field is emptied
And the full log is listed again from the first page

#### Scenario: Paginating the log

Given the audit log has more entries than one page
When the user clicks "Next"
Then the following page is listed and the range indicator updates
And "Previous" is disabled on the first page, and "Next" on the last one

#### Scenario: An event that never completed

Given an action was recorded but never confirmed as finished
When the admin browses the audit log
Then that entry is still listed, marked as "Incomplete"

#### Scenario: Events without IP or resource

Given an event has no IP or no resource path recorded
When the admin browses the audit log
Then those cells show a "—" placeholder instead of being empty

#### Scenario: An event whose actor no longer exists

Given the member who performed an event has since been deleted
When the admin browses the audit log
Then the entry is still listed
And the actor cell shows a "—" placeholder instead of being empty
