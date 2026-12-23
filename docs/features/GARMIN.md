# Garmin steps

The Garmin Steps widget shows Tony's steps for the current household day, progress toward 10,000 steps, and the percentage of that goal. It refreshes every five minutes and uses the household time zone to determine when "today" changes.

## Set up the Personal API

1. Sign in to [Garmin Connect](https://connect.garmin.com/app/settings/personalApiToken).
2. Select **Create Key**, accept Garmin's terms, and choose an expiration period.
3. Copy the key when Garmin displays it; it cannot be viewed again later.
4. In Prism, open **Settings → Integrations → Garmin**, paste the key, and connect.
5. In the dashboard editor, add **Garmin Steps** to the dashboard you want.

Garmin says Personal API keys can expire after 30, 90, or 180 days, or one year. If a key expires, create a replacement in Garmin Connect and reconnect it in Prism.

## Read-only behavior and credentials

Prism exchanges the key for a short-lived access token, then calls Garmin's daily-steps endpoint using `GET`. It does not create, edit, or delete Garmin activities or health data. The token exchange is a `POST` to Garmin's authentication endpoint; it does not write activity data.

Prism stores the Personal API key and temporary access token encrypted in its database using the configured `ENCRYPTION_KEY` (or `PIN_ENCRYPTION_KEY` fallback). The Personal API key is shown once by Garmin, so keep it private. Disconnecting removes the saved credentials from Prism; it does not revoke or modify anything in Garmin Connect. Revoke a key from Garmin Connect if you want to invalidate it there.

The Personal API is intended for accessing your own Garmin data in personal applications. Garmin's public documentation does not state a fee for Personal access; check Garmin's current terms when creating a key.

Official references:

- [Garmin Connect Developer Program overview](https://developer.garmin.com/gc-developer-program/overview/)
- [Garmin Connect Personal API FAQ](https://developer.garmin.com/gc-developer-program/personal/personal-faq/)
