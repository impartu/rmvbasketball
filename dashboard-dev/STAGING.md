# Genesis development and publishing

[Production](https://rmvbasketball.com/genesis/) · [Staging](https://rmvbasketball.com/genesis-preview/) · [GitHub Pages settings](https://github.com/impartu/rmvbasketball/settings/pages)

## Deployment boundary

Verified on December 16, 2026. The public repository impartu/rmvbasketball publishes the root of main via GitHub Pages, with custom domain rmvbasketball.com and HTTPS enforced. GitHub's generated pages-build-deployment workflow was the only active workflow, the last four builds used main, and there were no repository webhooks. The pre-staging main commit was 77f129cb77a0834999be806a2ab248a49f4f71e4. Production HTML SHA-256 was e67d58dfc55172ae61caf31e061c036bcff39296eb6df7081155d8d8c309ac07. Recheck live settings before publishing again.

- Pushing codex/genesis-dashboard backs up development code without publishing a website. Never push all branches or a private prototype backup.
- A preview release adds or updates only genesis-preview/index.html on top of current remote main in a separate commit. The preview is independent at the file and application level. GitHub still rebuilds the entire site on a shared origin. It has no independent per-directory deploy targets. See [GitHub's publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
- Never merge the development branch into main. Never push the raw preview folder as the release. The development branch has a readable template at the same path. Pulling main directly into development after a preview release can create a conflict. Port reviewed changes to unrelated files individually.
- Preview approval covers only the scoped publication authorized by the owner. Production replacement always needs explicit separate approval. No setting changes or automated merge triggers are required.

## Access and data

The public shell requests a 256-bit random key, then uses [Web Crypto AES-GCM](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt) to open an authenticated encrypted page. The encrypted artifact includes the artwork, markup, analytics stub and aggregate totals. A fresh nonce is used for each build. There is no key in Git, URLs, logs or browser storage. The owner copy is in the development clone's .git/Genesis preview key.txt with mode 600. Save a secure backup in a password manager. A fresh clone needs the same file restored privately with that mode. Share only with permitted testers through a secure channel. Do not put it in the group text or commit it. Lock or reload when done.

This is a shared decryption key for limited testing, with no user accounts, identity checks, audit log or individual revocation. It cannot make the existing production links, public Sheets, public source template or previously downloaded copies private. People with write access to the domain could change the unlock code. Keep private media, player data, family votes, phone numbers, authentication credentials and any sensitive notes off this host. An authenticated service with server-side authorization is required before adding those capabilities. If a key leaks, withdraw the preview or re-encrypt both private input files and the release with a new random key and a fresh nonce. Rotate by decrypting both inputs with the old key locally, backing up the old key securely, generating 32 random bytes, saving their base64url encoding outside Git and resealing via seal.cjs. Old keys still decrypt old snapshots and ciphertext in history. Never expose sensitive data on the assumption that rotation erases it.

Both locked and unlocked pages request noindex, nofollow, noarchive, nosnippet and noimageindex. The site needs to allow a crawler to see that directive. [Google indexing guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing). There is no tracking library or production ID in the staging payload. Test events stay in memory in dataLayer. The staging page does not persist schedules. Only the two existing published read-only feeds are used after unlock. The original restrictions at external links still apply. Do not modify Grok Bot, Sheets, their publishing settings or production analytics when releasing a preview.

## Development

Use the isolated dashboard clone, Node.js, Git and the authenticated GitHub CLI. Chrome and Playwright are for checks only. On this Mac the installed test runtime can be used without installing project dependencies.

~~~sh
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
git switch codex/genesis-dashboard
git fetch origin
git status -sb
python3 -m http.server 8743 --bind 127.0.0.1 --directory genesis-preview
~~~

Edit the readable files under genesis-preview. The public template uses fictional teams, example statistics, dummy links and no live feeds. The staging builder replaces marked fixtures in memory from two local encrypted files, .git/preview-inputs.sealed and .git/team-stats.sealed. Back up both privately, separately from the key. Restore these same files to a trusted new clone before staging. The first holds reviewed template sections and read-only connection details, the second the numeric team-only matrix. Keep these inputs outside Git. Review any changes to marked fixture sections in the reciprocal private templates. Use the seal.cjs open and seal functions locally for approved input edits. No team input files belong in the public development branch. The production stats adapter requires review before promotion. See [data assumptions and fixture format](README.md). The Huddle stays local. In a second terminal with the same NODE_PATH, run the following.

~~~sh
node dashboard-dev/verify.cjs
node dashboard-dev/layout.cjs
git diff --check
gh api repos/impartu/rmvbasketball/pages --jq '{source,build_type,status,cname}'
gh api repos/impartu/rmvbasketball/actions/workflows --jq '.workflows[] | {name,path,state}'
gh api repos/impartu/rmvbasketball/hooks --jq '[.[]|{active,events}]'
~~~

Review each staged file and the outgoing commits for secrets or private data. Commit only the intended paths. Confirm the automation is still limited to main. The next command updates only the development branch.

~~~sh
git push --no-follow-tags origin refs/heads/codex/genesis-dashboard:refs/heads/codex/genesis-dashboard
~~~

## Prepare a preview release

Start with a clean, pushed development commit. The commands below prepare a local candidate only. The browser check requires network access to the two published feeds. It starts a temporary loopback server, rejects a bad key, checks the unlocked dashboard, verifies that no GA requests fire and relocks. A successful check records the tested artifact hash and development commit. A rebuild changes the ciphertext, so rerun the test after every build.

~~~sh
git fetch origin
node dashboard-dev/build.cjs
node dashboard-dev/stage-test.cjs
node dashboard-dev/prepare-release.cjs
~~~

The last command uses a temporary Git index to create a single-parent commit directly on origin/main. It refuses additional file changes. Record the full printed base and candidate hashes. Inspect both before obtaining approval for publication. Use the actual printed hashes for BASE and CANDIDATE below.

~~~sh
git diff --name-status "$BASE" "$CANDIDATE"
git diff --exit-code "$BASE" "$CANDIDATE" -- . ':(exclude)genesis-preview/index.html'
git ls-remote origin refs/heads/main
~~~

The only diff must be genesis-preview/index.html. Confirm remote main still equals BASE. If it moved, fetch and prepare again. Do not force. After approval of the preview-only change, publish the exact candidate.

~~~sh
git push --no-follow-tags origin "$CANDIDATE:refs/heads/main"
gh api repos/impartu/rmvbasketball/pages/builds/latest --jq '{status,commit,updated_at}'
~~~

Wait until the published SHA matches and the build is successful. Allow for cache propagation. Check both URLs, using the exact locally tested artifact. The live browser test refuses to enter a key unless the HTTPS URL and HTML bytes match the local copy.

~~~sh
node dashboard-dev/stage-test.cjs --live
git fetch origin
git show "$BASE:genesis/index.html" | shasum -a 256
curl -fsSL https://rmvbasketball.com/genesis/ | shasum -a 256
~~~

Both hashes must match. Also compare all existing site paths in Git and the production icon and logo bytes. For a new production release use that release's expected files. Do not exercise production clicks during testing with GA enabled.

## Rollback

With approval, restore the previous preview alone. Use a verified full SHA from main before the offending release. The command below prepares a new commit on current origin/main, preserves other changes and removes only the preview file if the target predates staging. No history rewrite or forced update is needed.

~~~sh
git fetch origin
node dashboard-dev/prepare-release.cjs --rollback "$PREVIOUS_MAIN"
~~~

Review and publish the resulting candidate using the same single-file steps. Restore the prior encrypted artifact locally from the selected Git object for the exact-byte browser test, with the matching key. If intentionally withdrawn, verify a 404 on staging and an unchanged production hash. A rollback cannot revoke copies already downloaded.

## Production release

Follow the [production checklist](README.md#release-and-rollback) with separate explicit authorization. Start a clean release branch from up-to-date main. Port only reviewed production files into genesis/, never the gate, testing stub or example totals. Resolve the data contract, confirm the production GA guard and Button labels, test at /genesis/ and record the previous SHA. Review a diff scoped only to genesis/ and confirm the staging blob is unchanged. After explicit approval, publish the single production revision. Validate both URLs, live data, resources and authorized GA checks. Roll back by reverting only that production release commit on current main, resolving any conflict through review. Verify production matches the intended previous version and staging is unchanged. Never reset shared history.
