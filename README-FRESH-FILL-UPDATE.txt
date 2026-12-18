Mark's Pool Care v5.6.43 — Fresh Fill and maintenance
Update-only package; supersedes the v5.6.42 warning-only ZIP.

Overlay the nine app files together on v5.6.41 (commit f561cf1)
or the v5.6.42 warning-only update. Keep the rest of the app intact.
The README does not need to be uploaded. Nothing has been published.

Changes:
- Warn above the Fresh Fill pH field to balance alkalinity first and retest pH.
- Set the pH slider to 0.1 increments; direct number entry remains available.
- Remove the duplicate current-pH field from the shock calculator. Keep the
  product-label water-balance and re-entry checks. Dry scoop volumes require
  a conversion for the exact product; otherwise use weight or the label.
- Save Initial Shock and resume at the Fresh Fill retest. Valid final readings
  plus the startup confirmation enable Save Fresh Fill & Return Home.
- Count startup shock in the selected pool's records and suppress a repeat
  routine shock during unfinished startup or on the same day. Residential
  shock reminders do not round back before the chosen interval.
- Residential users can tap Monday through Sunday on Home to choose a
  weekly maintenance day. If needed, enable the residential schedule on Home.

Validated in a local DOM test with fictional data through the app UI,
including a reload, failed-save retry, day selection and repeat-shock guard.
Checked all release asset hashes. Not tested on a live customer device or
against a live Firebase account.
