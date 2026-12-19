MADHU CAREER AI — V6.1 EMAIL + ADMIN REPAIR PATCH
================================================

This package combines the V5 admin/role-discovery repair with the Gmail inbox
extension. It is an OVERLAY PATCH for the project folder that contains
package.json. It is not a full project replacement.

WHAT THIS PATCH ADDS
--------------------
1. V5 admin repair and role-discovery files.
2. Gmail OAuth requests both:
   - gmail.readonly: preview recent inbox message headers/snippets.
   - gmail.send: send a prepared recruiter email only after the user's approval.
3. A private inbox preview in Settings. It loads up to 10 inbox messages from
   the last 30 days. It fetches headers and Gmail snippets only; no full message
   bodies or attachments.
4. Per-user Gmail tokens remain encrypted in the existing Supabase table.
5. Disconnect revokes the stored Google refresh token where possible.
6. Existing .env.local is NOT included, overwritten, or copied into this patch.

INSTALL
-------
1. Stop the Next.js server with Ctrl+C.
2. Extract ALL files and folders from this ZIP directly into:
   C:\Users\cmk\Pictures\MADHU_CAREER_AI_Automation_Required\MADHU_CAREER_AI
   Confirm package.json is in that folder.
3. Run MADHU_CAREER_AI_REPAIR_V6.bat.
   This fixed V6.1 package contains a direct payload folder; there is no nested patch ZIP to extract.
4. The installer creates a timestamped backup, copies the patch, then runs
   TypeScript validation and a Next.js production build.
5. Read MADHU_V6_UPDATE_LOG.txt, MADHU_V6_TYPESCRIPT_LOG.txt and
   MADHU_V6_BUILD_LOG.txt. Do not continue if validation fails.

GOOGLE CLOUD / GMAIL SETUP
--------------------------
A. Open Google Cloud Console and select/create the project for this app.
B. Enable the Gmail API.
C. Configure Google Auth Platform / OAuth consent screen:
   - Add your app name and support/developer contact.
   - Add the OAuth scopes:
     openid
     email
     https://www.googleapis.com/auth/gmail.readonly
     https://www.googleapis.com/auth/gmail.send
   - During local testing, keep the app in Testing and add your own Google
     account as a Test user.
   - Gmail read-only is a restricted Gmail scope. A public production app may
     require Google's OAuth verification and additional security review.
     Testing-mode restrictions and refresh-token expiry can apply.
D. Create an OAuth 2.0 Client ID of type Web application.
E. Add this Authorized redirect URI exactly:
   http://localhost:3000/api/integrations/google/callback
F. Add the values to the LOCAL .env.local file (do not send them in chat):

   GOOGLE_CLIENT_ID=your_oauth_client_id
   GOOGLE_CLIENT_SECRET=your_oauth_client_secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/integrations/google/callback
   EMAIL_TOKEN_ENCRYPTION_KEY=your_generated_key
   APP_URL=http://localhost:3000

Generate the encryption key in PowerShell from the project folder:
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

Copy the generated base64 value into EMAIL_TOKEN_ENCRYPTION_KEY. It must be
32 random bytes encoded as Base64. Keep it stable: changing it makes existing
stored Gmail refresh tokens unreadable. Back it up securely.

GMAIL RECONNECT
---------------
After adding gmail.readonly, users who connected Gmail using the older
gmail.send-only permission must disconnect and reconnect (or use Connect Gmail
again after disconnecting) to grant the new permission. Google consent should
show the new inbox permission. The callback saves the new granted scopes.

TEST
----
1. Start the app: npm.cmd run dev
2. Sign in to MADHU CAREER AI.
3. Open Settings & connections.
4. Click Connect Gmail and complete Google's consent.
5. Return to Settings and click Check inbox.
6. Confirm recent inbox headers/snippets appear.
7. Test a prepared recruiter email only from the Approval Centre. The app must
   still require the user to click the explicit approval/send action.

SECURITY / LIMITATIONS
----------------------
- Each signed-in user connects their own Gmail. No shared mailbox is used.
- Inbox preview is read-only and limited to 10 messages from the last 30 days.
- This patch does not yet create automated replies, send replies, or classify
  recruiter conversations into application records. Those are future features.
- No Gmail password, app password, OTP, or API secret should be entered into
  MADHU CAREER AI chat or committed to source control.
- Sending remains approval-gated. This patch does not enable autonomous sending.
- For Vercel/production, use the deployed domain in GOOGLE_REDIRECT_URI and
  APP_URL, and add the exact production redirect URI in Google Cloud Console.
  Do not leave localhost as the production callback.
- Existing .env.local values are preserved. Rotate any credentials that were
  previously shared or exposed.
- Run the V5 Supabase SQL only if it has not already been applied:
  supabase/madhu_full_repair.sql
  For Gmail table setup, run supabase/email_approval_integration.sql if the
  user_email_connections table does not already exist. Run schema migrations
  in the order documented by the project. The patch does not execute SQL.

VALIDATION PERFORMED FOR THIS PATCH
-----------------------------------
- The patch TypeScript check passed against the dependencies in the supplied
  project archive.
- A production build could not be completed in the build container because
  Next.js attempted to download its Linux SWC binary and the environment had
  no DNS/network access. The Windows installer therefore runs the production
  build on your PC and records the result in MADHU_V6_BUILD_LOG.txt.
