# Set up the Power Automate flow for host emails

The iPad sends each check-in to a Power Automate flow. The flow emails the host from your Microsoft 365 mailbox. This takes about 10 minutes and needs a **Power Automate Premium** license (the "When an HTTP request is received" trigger is premium).

> Tip: send from a shared mailbox such as `frontdesk@slalom.com` rather than your own. You'll need "Send As" permission on it (your M365 admin can grant this).

## 1. Create the flow

1. Go to **make.powerautomate.com** → **Create** → **Instant cloud flow**.
2. Name it `Front desk visitor email`, choose the trigger **When an HTTP request is received**, and click **Create**.
3. In the trigger, set **Who can trigger the flow** to **Anyone**. Leave the JSON schema empty.

## 2. Read the check-in

4. Add the action **Data Operation → Parse JSON**.
   - **Content:** choose **Body** from the trigger.
   - **Schema:** paste this:

```json
{
  "type": "object",
  "properties": {
    "hostEmail": { "type": "string" },
    "hostName": { "type": "string" },
    "subject": { "type": "string" },
    "html": { "type": "string" },
    "visitorName": { "type": "string" },
    "visitorCompany": { "type": "string" },
    "visitorEmail": { "type": "string" },
    "purpose": { "type": "string" },
    "checkedInAt": { "type": "string" },
    "office": { "type": "string" },
    "photoBase64": { "type": "string" },
    "photoFileName": { "type": "string" },
    "test": { "type": "boolean" }
  },
  "required": ["hostEmail", "subject", "html"]
}
```

## 3. Send the email

5. Add a **Condition**: `photoBase64` **is not equal to** (leave the right side empty).
6. Under **True**, add **Office 365 Outlook → Send an email from a shared mailbox (V2)** (or **Send an email (V2)** to send from your own account):
   - **Original Mailbox Address:** your front-desk mailbox (shared-mailbox action only)
   - **To:** `hostEmail`
   - **Subject:** `subject`
   - **Body:** `html`
   - **Show all → Attachments:**
     - **Name:** `photoFileName`
     - **Content:** switch to **Expression** and enter `base64ToBinary(body('Parse_JSON')?['photoBase64'])`
7. Under **False**, add the same email action with **To**, **Subject** and **Body** only (no attachment).

## 4. Reply to the iPad

8. After the Condition (not inside it), add **Request → Response**:
   - **Status Code:** `200`
   - **Headers:** key `Access-Control-Allow-Origin`, value `*`
   - **Body:** `{"ok": true}`

   This step lets the iPad know the email went out. Without it, the iPad reports "Failed" even when the email was sent.

## 5. Connect the iPad

9. **Save** the flow. Open the trigger again and copy the **HTTP URL** it now shows.
10. On the iPad, press and hold the Slalom logo for 2 seconds, enter the admin PIN, go to **Email**, paste the URL, and tap **Save**.
11. Pick yourself under **Send a test email** and tap **Send test**. You should get the email within a minute.

Keep the flow URL private. Anyone who has it can make the flow send an email to a host.
