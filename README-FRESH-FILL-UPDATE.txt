Mark's Pool Care v5.6.47 — Fresh Fill and maintenance
Cumulative update-only package; supersedes the v5.6.42 through v5.6.46 ZIPs.

Overlay the app files and the videos folder together on v5.6.41 (commit f561cf1)
or the v5.6.42 through v5.6.46 updates. Keep the rest of the app intact.
The README does not need to be uploaded. Nothing has been published.

Changes:
- Warn above the Fresh Fill pH field to balance alkalinity first and retest pH.
- Set the pH slider to 0.1 increments; direct number entry remains available.
- Remove the duplicate current-pH field from the shock calculator. Keep the
  product-label water-balance and re-entry checks. Dry scoop volumes require
  a conversion for the exact product; otherwise use weight or the label.
- Save Initial Shock and resume at the bromine check. A valid bromine reading
  plus startup confirmation enables Save Fresh Fill & Return Home. No final
  pH entry is required; initial pH is retained. Saving does not clear the pool
  for use. Verify pH when sanitizer no longer interferes before use.
- Count startup shock in the selected pool's records and suppress a repeat
  routine shock during unfinished startup or on the same day. Residential
  shock reminders do not round back before the chosen interval.
- Residential users can tap Monday through Sunday on Home to choose a
  weekly maintenance day. If needed, enable the residential schedule on Home.

Validated in a local DOM test with fictional data through the app UI,
including a reload, failed-save retry, day selection and repeat-shock guard.
Checked all release asset hashes. Not tested on a live customer device or
against a live Firebase account.

Revision .44 verified through the app DOM: bromine-only completion, unchanged
pre-shock pH, Home return, and no repeat shock prompt.

Revision .45: after logging filter cleaning, the high pressure reading from
before cleaning remains in history but no longer sends the user back into
Clean Filter. A separate Record post-clean pressure button remains until a new
reading is saved; a new high reading can bring the cleaning reminder back.
Start Today’s Maintenance is hidden when there are no remaining steps.
Tested through both guided and full-checklist completion using fictional data.

Revision .46: two persistent Home buttons, Daily: pH & bromine and Weekly:
calcium hardness & alkalinity, open the existing test workflows. The weekly
button shows the residential maintenance weekday. Both stay available for
retests after the day's guided tasks are complete. Tested both buttons,
correct log placement, Home return and Friday setting with fictional data.

Revision .47: adds the approved RISE PowerClean Mini training MP4 unchanged.
Place the included videos folder in the app's root (merge it with your
existing videos folder; do not delete the old videos). Keep the filename
videos/RISE-PowerClean-Bromine-Feeder.mp4 and upload it along with the root
app files in one commit. The video is online-only, ending up beside the
written RISE feeder instructions at Reference > Bromine Feeder & Filter Care.
It is not shown for ECO/EVO, THRIVE, or other feeder profiles. No publication
was made from this workspace.
