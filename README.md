# Renewal Desk

Renewal Desk is an independent guide for Philippine driver's license renewal and is not affiliated with LTO. It does not submit applications or payments to LTO; appointment availability and online payment records are illustrative.

## Run the project

1. Install Node.js 22.13 or later.
2. Extract the ZIP and open a terminal in the extracted folder.
3. Run `node server.mjs`.
4. Open [Renewal Desk](http://127.0.0.1:3000) or [the interactive preview](http://127.0.0.1:3000/preview.html).
5. Sign in with your account or choose **Create an account**. The preview uses the same server and accounts as the main page.

Forms start blank for new renewals. The site saves your entries in this browser so you can review or edit them later. Existing local records remain available.

A new renewal opens **Before you start**. Continue to **Your renewal tasks** to check requirements and work through the renewal steps. Returning drivers resume from the task list, with progress and any draft restored from the same browser.

While signed in, open **Renewal tasks** in the header to check the status of each task without leaving your current page. **View all renewal tasks** opens the full checklist, where completed tasks can be edited before an office visit.

Start with **View requirements**, then choose **Continue to license documents**. Attach JPG or PNG files for both sides of the current card. If the card was lost, choose **My license is lost**, attach the Affidavit of Loss, and confirm that you applied for a duplicate. The [LTO Citizen’s Charter, section 5.2](https://www.lto.gov.ph/wp-content/uploads/2024/05/LTO_CC_05-30-2024.pdf) lists the documents for that application. Files and confirmation are stored in this browser. Apply for the duplicate through LTO.

After saving the license documents, continue to the **CDE exam**. It has three questions; all three must be answered correctly to meet the 80% passing score. Answers and results are saved in the current browser, and explanations are available after submitting.

From a passing result, choose **Continue to medical certificate**. Enter the clinic name and date of issue, then attach a PDF, PNG, or JPG up to 5 MB. **Continue** saves the file in this browser; it is not sent to a clinic or to LTO.

After completing the requirements, fill in the **Driver's license renewal application**. Enter your name, birth date (you must be at least 16), address, mobile number, email, license number, license type, and the expiry date printed on your current license. Use 09 followed by nine digits or +63 followed by ten digits for your mobile number; invalid formats are flagged as you type. The expiry date may be in the past or future; expired licenses can still be renewed. **Review application** shows what you entered. **Edit details** returns to the form so you can correct and review your entries before booking.

On **Choose an LTO office and appointment**, choose a region, then a city or municipality in that region, then an LTO office that serves that location. Changing the region clears the city or municipality, office, date, and time. Changing the city or municipality clears the office, date, and time. Select a branch, check its listed address, then choose a date from the calendar and an available time in Philippine time. Some weekdays are marked fully booked in the local availability model. **Back** returns to application review and **Continue to payment** confirms the appointment and updates the task list.

The office picker contains a static directory snapshot covering all 18 geographic regions. Its 383 entries include district offices, extension offices, licensing centers, and driver’s license renewal offices. A branch can appear under its geographic region even if LTO’s directory files it under a different administrative office. Check the [official LTO directory](https://lto.gov.ph/directory/) or the [Bangsamoro Land Transportation Office](https://motc.bangsamoro.gov.ph/blto-barmm/) before visiting, since office locations and services may change. Appointment dates and times are illustrative and are not connected to LTO’s live booking system.

The branch list starts with the [2024 LTO Citizen’s Charter office directory](https://cdnc.heyzine.com/files/uploaded/aa0eca98eab0a56a3842039443dddb1c190e51b3.pdf). It also uses the [NCR office directory](https://www.ltoncr.com/lto-ncr-offices-directory/), [Pasig City Extension Office profile](https://www.ltoncr.com/pasig-city-extension-office/), regional directories for [Ilocos](https://lto.gov.ph/wp-content/uploads/2025/07/LTO-R1-Directory-07-01-2025.pdf), [CALABARZON](https://www.lto.gov.ph/wp-content/uploads/2023/09/LTO_R4A_Directory.pdf), [Western Visayas](https://www.lto.gov.ph/wp-content/uploads/2023/09/LTO_R6_Directory.pdf), [Central Visayas](https://www.lto.gov.ph/wp-content/uploads/2024/04/LTO_R7_Directory_04022024.pdf), [Eastern Visayas](https://lto.gov.ph/wp-content/uploads/2024/07/LTO-R8-7-23-2024.pdf), and [Northern Mindanao](https://lto.gov.ph/wp-content/uploads/2025/03/LTO-R10-Directory-03-12-2025-2.pdf), and selected additional entries from the [2019 LTO Citizen’s Charter](https://filipiknow.net/wp-content/uploads/2020/09/2019_Citizens-Charter-of-Land-Transportation-Office.pdf). Regional grouping follows the geographic boundaries for the [Negros Island Region](https://lawphil.net/statutes/repacts/ra2024/pdf/ra_12000_2024.pdf) and [Sulu](https://psa.gov.ph/content/province-sulu-officially-transferred-region-ix-zamboanga-peninsula).

On **Pay your fees**, review the order summary and choose a payment path. **Pay Online** lets you select GCash, Maya, or Credit/Debit Card and save a local payment record. No payment provider is contacted, no financial credentials are collected, and no charge is made.

**Pay at LTO Office** opens Application status directly. It shows **Pending Payment** and a walk-in payment slip with the amount due. You can change to another method until payment is made at the office. Both paths let you view and save the application and payment details as a PDF. After the PDF is saved, a thank-you page shows the application, transaction, and payment references with a link back to Application status.

Application status combines the completion state, references, payment record, and application details on one page, in that order.

Before an office visit, you can edit completed tasks from the renewal checklist. Application status also lets you update saved personal details, license documents, and the medical certificate. Changes update the local record only; they are not sent to LTO.

### Why these fields

The [LTO Citizen’s Charter, section 4](https://www.lto.gov.ph/wp-content/uploads/2024/05/LTO_CC_05-30-2024.pdf) describes entering required LTMS profile details before applying for renewal and selecting an appointment. The [LTO licensing form in the implementing rules, Annex A](https://www.lto.gov.ph/wp-content/uploads/2023/09/IRR-RA10930.pdf) is a reference for the identity, address, contact, and license fields. The [January 2024 LTO memorandum](https://naro.law.upd.edu.ph/issuances/3242) directs LTO offices to use LTMS records for plain renewals in place of requiring applicants to complete the paper form. Renewal Desk uses a short set of fields to help users check their details, which remain in the current browser.

## How sign-in works

| Endpoint | What it does |
| --- | --- |
| `POST /api/auth/register` | Accepts a test email and a password of 12 to 256 characters. Saves the account with a hashed password and signs the user in. |
| `POST /api/auth/login` | Accepts JSON with `username`, `password`, and an optional `remember` flag. Verifies the password hash and sets an HTTP-only session cookie. |
| `GET /api/auth/session` | Restores sign-in on page load. Returns `user: null` when the session is missing or expired. |
| `POST /api/auth/logout` | Accepts an empty JSON object, ends the server session, and clears the browser cookie. |

The frontend and routes run on the same server. A successful sign-in opens **Before you start** for new renewals and **Your renewal tasks** for returning drivers. Sessions expire after eight hours or when the server restarts. Renewal drafts stay in the current browser.

**Remember me** lets the browser keep the sign-in cookie after closing the browser, within the same eight-hour session limit. **Forgot password?** provides account recovery guidance. The project has no email delivery or password reset service.

Registered accounts persist in `.renewal-users.sqlite` across server restarts. Set `RENEWAL_DATABASE_PATH` to use a different file. Registration uses an email address and password.

## Use a private test account

PowerShell 7 example. Run these commands in the project folder, using your own test credentials.

```powershell
$env:RENEWAL_EMAIL = 'tester@example.test'
$env:RENEWAL_USERNAME = 'tester'
$env:RENEWAL_PASSWORD_HASH = Read-Host 'Choose a test password' -MaskInput | node hash-password.mjs
node server.mjs
```

Set all three values to add an operator-configured account. Registration works without setting any of them. Keep the hash out of source control. The server listens on loopback. If used behind a local HTTPS reverse proxy, set `RENEWAL_ORIGIN` to the HTTPS origin and forward the original `Host` header. The session cookie then uses the `Secure` attribute.
