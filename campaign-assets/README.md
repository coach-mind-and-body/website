# campaign-assets

Gift files for seasonal campaigns (for example `12-days-of-christmas/`).

These files are deliberately **not** in `public/`. They are copied into the
production image by the Dockerfile and only streamed by `/api/campaign-gift`
after the server checks a signed, expiring link, the visitor's signup and the
day's unlock time. New gifts are usually uploaded in Admin → Marketing →
Gift Campaigns instead (they go to the private bucket).
