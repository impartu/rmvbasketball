# Family Hub development

See [STAGING.md](STAGING.md) for the workflow, access controls, validation and rollback. The development branch contains synthetic fixtures. Link destinations are intentionally disabled and the analytics queue stays in memory. Use the encrypted staging site to test live published data. No private data, private configuration, credentials or extra dependencies belong in source control.

## Data assumptions

Use a single read-only source of truth. The reviewed live configuration stays in local encrypted inputs. Tournament rows use Starts, Ends, Venue, Tournament and Status. OFF rows are excluded. Unrecognized prose never becomes unverified game information. Display a separate most recent successful sync time and a schedule edit time only when a fixed source timestamp is available. The site does not need a write credential or access to any automation account.

The optional Schedule Modified field takes an ISO timestamp with zone. For a single venue, Public Address and Public Games can supply a verified destination and an array of game objects with date, time, court, opponent and optional tentative and condition fields. Use ISO dates and 24-hour Pacific times. The existing private adapter remains in the encrypted configuration. No schema change is required for this preview. Never publish a tab with player details, free-form notes, family responses or restricted links.

Summary record and trophies are independent from dated team trends. Compute trend averages from the team totals of the four games on each side of a comparison. Use the verified game result for scores. Avoid comparing children. Only use approved aggregates on a public release. Resource names and keys are checked against the original Hub during staging builds.

## Production release and rollback

1. Obtain approval for the release scope and confirm source access, media privacy, timestamps and freshness. Keep experimental family coordination local.
2. Use a clean release branch from current origin/main. Port only the reviewed production page and assets under genesis/. Never copy encrypted staging HTML or the public fixture template directly. Include only approved data and links. Restore the original production GA4 initialization, delegated resource event and Button dimension contract. Review the original icons and CNAME and preserve them.
3. Serve the release candidate locally under its intended path. Verify mapped resources, calendar imports, device sharing, accessibility, schedule changes, fallback and mobile layout. Test analytics with network requests intercepted before approval.
4. Compare all files with the new base, ensure no path outside genesis/ changes and record the prior SHA. Obtain explicit approval for the exact production diff. Publish only that reviewed release. Verify the expected Pages SHA, production assets and staging independently.
5. If rollback is approved, revert that release commit on top of current main, preserving all unrelated changes. Confirm the intended historical Hub content and unchanged staging bytes. Never force-push shared history.
