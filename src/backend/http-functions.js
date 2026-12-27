/* ============================================================
   backend/http-functions.js — WhatsApp webhook
   Callback URL to give Meta:  https://www.3orsna.com/_functions/whatsapp
   GET  = Meta's one-time verification handshake
   POST = delivery statuses and guest replies (Accept / Decline taps)
   ============================================================ */
import { ok, forbidden, response } from 'wix-http-functions';
import crypto from 'crypto';
import { WA } from 'backend/config';
import { secretValue } from 'backend/whatsapp';
import { handleWebhook, weddingIcs } from 'backend/data';
import { html as adminDashboard } from 'backend/iframes/admin-dashboard';
import { html as coupleDashboard } from 'backend/iframes/couple-dashboard';
import { html as editVenue } from 'backend/iframes/edit-venue';
import { html as guestList } from 'backend/iframes/guest-list';
import { html as homeLatest } from 'backend/iframes/home-latest';
import { html as signup } from 'backend/iframes/signup';
import { html as talentDashboard } from 'backend/iframes/talent-dashboard';
import { html as talentDirectory } from 'backend/iframes/talent-directory';
import { html as talentEdit } from 'backend/iframes/talent-edit';
import { html as talentProfile } from 'backend/iframes/talent-profile';
import { html as vendorAdd } from 'backend/iframes/vendor-add';
import { html as vendorDashboard } from 'backend/iframes/vendor-dashboard';
import { html as venueDetail } from 'backend/iframes/venue-detail';
import { html as venues } from 'backend/iframes/venues';
import { html as weddingBuilder } from 'backend/iframes/wedding-builder';
import { html as weddingInvite } from 'backend/iframes/wedding-invite';

const header = (req, name) => {
  const h = req.headers || {};
  const k = Object.keys(h).find(x => x.toLowerCase() === name);
  return k ? String(h[k]) : '';
};

export async function get_whatsapp(request) {
  const q = request.query || {};
  const verify = await secretValue(WA.secrets.verifyToken);
  if (q['hub.mode'] === 'subscribe' && verify && q['hub.verify_token'] === verify) {
    return ok({ headers: { 'Content-Type': 'text/plain' }, body: String(q['hub.challenge'] || '') });
  }
  return forbidden({ body: 'forbidden' });
}

export async function post_whatsapp(request) {
  const raw = await request.body.text();

  /* Only Meta can produce this signature: HMAC-SHA256 of the raw body
     keyed with your app secret. Without it, anyone could post fake
     "Accept" replies and change a couple's guest list. */
  const secret = await secretValue(WA.secrets.appSecret);
  const given = header(request, 'x-hub-signature-256').replace(/^sha256=/, '');
  const expected = secret ? crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex') : '';
  const valid = given && expected && given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given, 'utf8'), Buffer.from(expected, 'utf8'));
  if (!valid) return forbidden({ body: 'bad signature' });

  try { await handleWebhook(JSON.parse(raw)); }
  catch (e) { console.error('whatsapp webhook', e); }
  return ok({ body: 'ok' });            // always 200 once verified, or Meta keeps retrying
}
/* ---------- iframes ----------
   Every HTML element on the site holds a small loader that fetches its page
   from here: GET /_functions/iframe/<name>  →  { html }.
   JSON, not text/html, because free Wix sites can't send text/html.
   Uploading a new backend/iframes/<name>.js to GitHub and publishing updates the iframe. */
const IFRAMES = {
    'admin-dashboard': adminDashboard,
    'couple-dashboard': coupleDashboard,
    'edit-venue': editVenue,
    'guest-list': guestList,
    'home-latest': homeLatest,
    'signup': signup,
    'talent-dashboard': talentDashboard,
    'talent-directory': talentDirectory,
    'talent-edit': talentEdit,
    'talent-profile': talentProfile,
    'vendor-add': vendorAdd,
    'vendor-dashboard': vendorDashboard,
    'venue-detail': venueDetail,
    'venues': venues,
    'wedding-builder': weddingBuilder,
    'wedding-invite': weddingInvite,
};

export function get_iframe(request) {
    const name = String((request.path && request.path[0]) || '').replace(/\.html$/, '');
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
    };
    if (!Object.prototype.hasOwnProperty.call(IFRAMES, name)) {
        return response({ status: 404, headers, body: { error: 'Unknown iframe: ' + name } });
    }
    return ok({ headers, body: { html: IFRAMES[name] } });
}

/* GET /_functions/ics/{slug} — "Add to calendar" on a wedding invitation.
   The invitation box can't download files, so the page opens this address and
   the browser adds the event (or saves wedding.ics). Published weddings only. */
export async function get_ics(request) {
    const slug = String((request.path && request.path[0]) || '').replace(/\.ics$/, '');
    const ics = await weddingIcs(slug).catch(() => null);
    if (!ics) return response({ status: 404, headers: { 'Content-Type': 'text/plain' }, body: 'Not found' });
    return ok({
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': `attachment; filename="${slug || 'wedding'}.ics"`,
            'Cache-Control': 'no-cache'
        },
        body: ics
    });
}
