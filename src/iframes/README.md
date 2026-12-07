# 3orsna iframes

**Loaders — paste each one ONCE into its page's HTML element** (Edit Code → select all → paste → Update). Wix ignores this folder itself.

A loader asks the page for the site's address and loads the real iframe from the site: `/_functions/iframe/<name>` (served by `get_iframe` in `src/backend/http-functions.js` from `src/backend/iframes/<name>.js`).

**To update an iframe:** upload the new `src/backend/iframes/<name>.js` to GitHub, then Publish. The loaders never change.

The iframes only appear on the published site (the editor preview may show an empty box).

| File | Page | Element ID |
|---|---|---|
| home-latest.html | HOME | #latestFrame |
| signup.html | SIGN UP | #signupFrame |
| venues.html | VENUES | #html1 |
| venue-detail.html | VENUES (Item) | #html1 |
| talent-directory.html | WEDDING TALENT | #html1 |
| talent-profile.html | Talent (Item) | #html1 |
| talent-edit.html | Talent Edit (Item) | #html1 |
| talent-dashboard.html | TALENT DASHBOARD | #html1 |
| vendor-dashboard.html | VENDOR DASHBOARD | #html1 |
| vendor-add.html | ADD LISTING | #addFrame |
| couple-dashboard.html | MY WEDDING | #dashFrame |
| wedding-builder.html | EDIT WEDDING | #builderFrame |
| guest-list.html | MY GUESTS | #guestsFrame |
| wedding-invite.html | Weddings (Item) | #inviteFrame |
| admin-dashboard.html | Admin Dashboard | #adminFrame |

EDIT VENUE (Item) still uses the client's own iframe, which isn't in this folder.
