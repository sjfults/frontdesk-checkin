# Set up the Power Automate flow for host emails

The iPad sends each check-in to a Power Automate flow. The flow emails the host from your Microsoft 365 mailbox. This takes about 10 minutes and needs a **Power Automate Premium** license (the "When an HTTP request is received" trigger is premium).

> Tip: send from a shared mailbox such as `frontdesk@slalom.com` rather than your own. You'll need "Send As" permission on it (your M365 admin can grant this).

## 1. Create the flow

1. Go to **make.powerautomate.com** → **Create** → **Instant cloud flow**.
2. Name it `Front desk visitor email`, choose the trigger **When an HTTP request is received**, and click **Create**.
3. In the trigger, set **Who can trigger the flow** to **Anyone**. Leave the JSON schema empty.

## 2. Read the check-in

You'll fill in boxes with **expressions**, not typed text. Click in the box, click **fx** (Insert expression), paste the expression, and click **Add**. It shows up as a purple chip. Typing words like `Body` or `hostEmail` straight into a box won't work.

4. Under the trigger, add **Data Operation → Compose** and keep the name **Compose**. In **Inputs**, insert this expression:

```
json(base64ToString(coalesce(json(string(triggerBody()))?['$content'], base64(string(triggerBody())))))
```

## 3. Send the email

5. Add a **Condition**. In the left box, insert `length(coalesce(outputs('Compose')?['photoBase64'], ''))`, choose **is greater than**, and type `0` in the right box. (This sends check-ins with a photo down the True branch.)
6. Under **True**, add **Office 365 Outlook → Send an email from a shared mailbox (V2)** (or **Send an email (V2)** to send from your own account):

| Field | Expression |
|---|---|
| Original Mailbox Address | your front-desk mailbox, typed normally (shared-mailbox action only) |
| To | `outputs('Compose')?['hostEmail']` |
| Subject | `outputs('Compose')?['subject']` |
| Body | `outputs('Compose')?['html']` |
| Attachments Name (under Advanced parameters) | `outputs('Compose')?['photoFileName']` |
| Attachments Content | `base64ToBinary(outputs('Compose')?['photoBase64'])` |

7. Under **False**, add the same email action with only **To**, **Subject** and **Body** (no attachment).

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
