# Newsletter

The sign-up form (`app/components/NewsletterForm.vue`) is above the footer on every page. Link to
it from anywhere with `#newsletter-form`, e.g. `https://stadaconatenants.ca/#newsletter-form`.
Addresses are saved in WordPress; nothing is emailed automatically.

- **Lists:** cms.stadaconatenants.ca/wp-admin → **Subscribers**. Tabs **Subscribed** and **Unsubscribed**
  (both kept: someone who unsubscribes stays on the Unsubscribed list and is never emailed or
  imported again). Search, add, unsubscribe, resubscribe, delete, import a CSV, and
  **Download subscribed** / **Download unsubscribed** (CSV).
- **Form → CMS:** `POST /wp-json/stad/v1/subscribe` (address, the page it was on, a hidden
  honeypot; 5 tries per 10 minutes per connection). Each sign-up stores the consent text
  (`STAD_CONSENT_TEXT`, cms/mu-plugins/stad-headless/config.php), as Canada's anti-spam law asks.
- **Unsubscribe:** every subscriber has a private link, `https://stadaconatenants.ca/unsubscribe/?t=…`
  (the `Unsubscribe` column of the subscribed CSV). The page asks before unsubscribing (mail
  scanners open links) → `POST /wp-json/stad/v1/unsubscribe`.
- **For a mail tool (e.g. SerialMailer):** `GET /wp-json/stad/v1/export` (subscribed CSV; a user
  with the **SerialMailer Export** role and an Application Password). Who can manage the lists:
  administrators and the **Newsletter Manager** role.
- Code: `cms/mu-plugins/stad-headless/subscribers*.php`, `subscribe.php` (ported from reissue.pub).

## Each send
1. Download the **subscribed** list fresh (people who unsubscribed are left out).
2. Footer of every email: sender name, mailing address, contact, and the person's `Unsubscribe` link.
3. Send a test to yourself first.
