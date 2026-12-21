// Global app state. Roster/medical/etc. start empty — real data comes from
// the Google Sheet via API.pullAll() on launch, or from localStorage on
// subsequent loads.

// The backend. Neither URL is a secret — authorization is enforced server-side
// by per-device tokens issued through the invite flow (auth_tokens), which is
// why this file being public code changes nothing.
//
// THE DEFAULT IS NOW POSTGRES. The Supabase Edge Function speaks the exact
// protocol js/api.js and js/sync.js already spoke, so nothing else in the app
// had to change for this line to move — which was the whole point of building
// the migration that way.
const SUPABASE_API_URL = "https://oyowmrclgpindpckyxgl.supabase.co/functions/v1/api";

// The old Google Sheets backend. Kept as the documented way back: it is still
// deployed and still holds the data as it stood at the cutover, so
// `localStorage.setItem("cougar-api-url", COUGAR_SHEETS_URL)` in a console
// returns a device to it. Anything written there after the cutover is stranded,
// so this is a rollback lever, not a second home.
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzazMTu4y4XjjDXBGWN_aAE51fzP_z23zQUZnuKjWWPJ3fNNjUPbp3DbZW9T66OQysr/exec"

// Per-device backend override. Three jobs:
//   1. Rollback lever — point one device back at the Sheet, or forward at a
//      replacement, without shipping a build.
//   2. Lets a single device trial a new backend before everyone moves.
//   3. Lets the e2e suite pin a sentinel URL, so specs script the backend by
//      protocol rather than by hardcoding whoever is hosting it today.
const API_URL_KEY = "cougar-api-url";
const API_URL = localStorage.getItem(API_URL_KEY) || SUPABASE_API_URL;

// Storage key is versioned so we can invalidate stale caches in users' browsers.
// Bumped at a change of intake: every phone in the field still holds the
// PREVIOUS cohort, and until it drops that cache it keeps showing a company
// that has gone home. See docs/INTAKE-MIGRATION.md.
//
// Also bumped whenever 4Ds are REDEALT within a cohort, which is the subtler
// case: the men are the same, so nothing looks stale, but a phone holding the
// old seating will happily write a row against a 4D that now belongs to
// someone else. The rev bumps stop it overwriting; only dropping the cache
// stops it acting on the wrong man. See scripts/reseat.mjs and scripts/depart.mjs.
//   v1 "cougar-data"     - contained a hardcoded personnel fallback
//   v2 "cougar-data-v2"  - the BMT cohort, archived at intake 16
//   v3 "cougar-data-v3"  - intake 16 before platoon 9 was re-sectioned
//   v5 "cougar-data-v5"  - before section 9-4 closed up behind a departure
//   v6 "cougar-data-v6"  - before a man moved 7-2 -> 9-4 and a late enlistee joined 7-2
//   v9 "cougar-data-v9"  - before a man moved 9-3 -> 9-2 (9307 -> 9210) and 9-3 closed up
//   v10 "cougar-data-v10" - before 9-4 and 7-4 closed up behind departures (9406, 7402 posted out)
const STORAGE_KEY = "cougar-data-v13";
const STORAGE_KEY_LEGACY = ["cougar-data", "cougar-data-v2", "cougar-data-v3", "cougar-data-v4", "cougar-data-v5", "cougar-data-v6", "cougar-data-v7", "cougar-data-v8", "cougar-data-v9", "cougar-data-v10"];
const AUTH_KEY = "cougar-auth";
const FILTER_KEY = "cougar-filter";
const IPPT_AGG_KEY = "cougar-ippt-agg";
const FITNESS_SENT_KEY = "cougar-fitness-sent";
const DIRTY_KEY = "cougar-dirty-tabs";
// Failed granular write ops, persisted beside the dirty markers so a reload
// can replay the exact edits instead of degrading to a full-tab replace.
// Payload: { v:1, tabs: { TabName: [modes] } } - see persistDirtyOps (sync.js).
const DIRTY_OPS_KEY = "cougar-dirty-ops-v1";
const CUSTOM_STATUS_KEY = "cougar-custom-statuses";
const COMBINED_KEY = "cougar-combined-groups";
const DUTY_KEY = "cougar-duty";
const PARADE_STATES_KEY = "cougar-parade-snapshots";

// Sheet-tab-name → STATE-array-key lookup. The autoSync coalesce path uses
// this when flushing a queued replace push: by the time the flush runs the
// caller's `data` snapshot is stale, so we re-read the latest STATE[arrayKey]
// from this map. Kept in state.js because it's tightly coupled to the STATE
// shape above.
const TAB_TO_STATE = {
  "Roster": "roster",
  "Medical": "medical",
  "Attendance": "attendance",
  "IPPT": "ippt",
  "ConductDetail": "conductDetail",
  "Appointments": "appointments",
  "Leave": "leave",
  "MSK": "msk",
  "Conducts": "conducts",
  // The duty schedule (0009). STATE.duty was a per-device map until the
  // promotion above; it is rows now, like every other tab.
  "Duty": "duty",
  "Calendar": "calendar",
  "OilRules": "oilRule"
};

// Persisted set of tab names with unpushed local changes. Survives reloads
// in its own localStorage key (separate from STORAGE_KEY) so a "Clear cache"
// of the data doesn't lose the dirty markers we need to know to retry.
function loadDirty() {
  try {
    const raw = localStorage.getItem(DIRTY_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch { return new Set(); }
}
function saveDirty() {
  localStorage.setItem(DIRTY_KEY, JSON.stringify([...(STATE.dirty || [])]));
}

// User-created medical statuses, persisted per-device. Shape:
//   [{ name: "Excuse Finger", participates: true }]
// `participates` = recruit normally still does the conduct despite this status
// (drives the wizard's "not participating" default). Custom statuses are
// always in-camp/restricted and never get +1/+2 ghost tags. Lives in its own
// localStorage key so a data-cache reset doesn't wipe the user's status list.
function loadCustomStatuses() {
  try {
    const arr = JSON.parse(localStorage.getItem(CUSTOM_STATUS_KEY) || "[]");
    return Array.isArray(arr) ? arr.filter(s => s && s.name) : [];
  } catch { return []; }
}
function saveCustomStatuses() {
  localStorage.setItem(CUSTOM_STATUS_KEY, JSON.stringify(STATE.customStatuses || []));
}

// Combined groups: saved set-formulas over platoons / groups / the
// whole company, e.g. "P4 − Guard Duty" = include {plt:4} minus exclude
// {grp:Guard Duty}. Membership is resolved LIVE from the current roster (see
// helpers.js combinedMemberSet), so they track group/platoon changes with no
// stored member list. Shape: [{ name, include:[token], exclude:[token] }] where
// a token is "company" | "plt:N" | "grp:NAME". Per-device config (own
// localStorage key); the underlying groups it references are the shared,
// synced part.
function loadCombinedGroups() {
  try {
    const arr = JSON.parse(localStorage.getItem(COMBINED_KEY) || "[]");
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(c => c && c.name)
      .map(c => ({
        name: String(c.name),
        include: (Array.isArray(c.include) ? c.include : []).map(String),
        exclude: (Array.isArray(c.exclude) ? c.exclude : []).map(String)
      }));
  } catch { return []; }
}
function saveCombinedGroups() {
  localStorage.setItem(COMBINED_KEY, JSON.stringify(STATE.combinedGroups || []));
}

// ── The duty schedule ───────────────────────────────────────────────────────
//
// STATE.duty is an ARRAY of rows now, synced like every other tab:
//   { id, date, role, d4, slot, status, source, note }
// The command team (CDO / CDS / COS and a PDS per platoon) heads every parade
// state and ROTATES daily, which is why this is keyed per ISO date rather than
// held as a roster attribute. It used to live in localStorage, per device; the
// comment that stood here promised the promotion would touch nothing outside
// dutyForDate and setDutyHolder, and it did not.
//
// The id IS the natural key - duty-<date>-<role><slot> - so two phones editing
// the same slot converge on one row instead of minting two, with no unique
// index and therefore no failing write for js/sync.js to retry forever.
const DUTY_ROLES = ["CDO", "CDS", "COS", "PDS", "GD", "SENTRY"];
const dutyRowId = (dateIso, role, slot) => `duty-${dateIso}-${role}${slot || ""}`;
// "PDS 7" <-> role PDS + slot 7. Only PDS carries a slot in the command team;
// SENTRY numbers its 9 places, everything else is bare.
const dutyRoleKey = (role, slot) => (slot ? `${role} ${slot}` : role);
function dutyParseRoleKey(key) {
  const m = /^([A-Z]+)\s*(.*)$/.exec(String(key || "").trim());
  return m ? { role: m[1], slot: m[2] } : { role: String(key || ""), slot: "" };
}

const dutyRowsOn = dateIso =>
  (STATE.duty || []).filter(r => r && r.date === dateIso);

// The rows literally recorded for a date, with NO carry-forward.
//
// This is the planner's read, and the distinction matters: dutyForDate below
// inherits the most recent earlier team, which is right for a parade state
// (most appointments carry over) and wrong for coverage. Counting an inherited
// value as a filled slot would report a month as covered when not one row of
// it had been written, and the gap it hid is a duty nobody turns up for.
function dutyExactForDate(dateIso, opts) {
  const draft = !!(opts && opts.includeDraft);
  const out = {};
  dutyRowsOn(dateIso).forEach(r => {
    if (!draft && r.status && r.status !== "published") return;
    if (!r.d4) return;
    out[dutyRoleKey(r.role, r.slot)] = String(r.d4);
  });
  return out;
}

// The command team for a date, as { roleKey: d4 } - the shape every existing
// caller already expects.
//
// `opts.includeDraft` is OFF by default, and that is a safety property rather
// than a preference: a draft month must never reach a filed parade state.
//
// An unrecorded date inherits the most recent EARLIER date's team as a
// starting point - most appointments carry over and the PDS corrects whichever
// rotated - and never a later one: tomorrow's plan must not rewrite what
// yesterday actually filed. Unchanged by the promotion, deliberately.
//
// Use dutyExactForDate for anything measuring COVERAGE. An inherited team is a
// convenience for whoever is filing a parade state, not evidence that the day
// has been rostered.
function dutyForDate(dateIso, opts) {
  const draft = !!(opts && opts.includeDraft);
  const here = dutyExactForDate(dateIso, opts);
  if (Object.keys(here).length) return here;
  const earlier = (STATE.duty || [])
    .filter(r => r && r.date && r.date < dateIso && r.d4
                 && (draft || !r.status || r.status === "published"))
    .map(r => r.date).sort();
  const prev = earlier.length ? earlier[earlier.length - 1] : null;
  return prev ? dutyExactForDate(prev, opts) : {};
}

// The single write point. Signature unchanged, so the parade-state picker did
// not have to learn anything.
function setDutyHolder(dateIso, roleKey, d4, opts) {
  if (!dateIso || !roleKey) return;
  STATE.duty = STATE.duty || [];
  const status = (opts && opts.status) || "published";
  const source = (opts && opts.source) || "manual";

  // Materialise the inherited team on first edit, so changing one appointment
  // does not drop the five that were only being inherited.
  if (!dutyRowsOn(dateIso).length) {
    const inherited = dutyForDate(dateIso);
    Object.keys(inherited).forEach(k => {
      if (k === roleKey) return;
      const { role, slot } = dutyParseRoleKey(k);
      dutyWriteRow(dateIso, role, slot, inherited[k], status, "inherited");
    });
  }

  const { role, slot } = dutyParseRoleKey(roleKey);
  dutyWriteRow(dateIso, role, slot, d4, status, source);
}

// Upsert or soft-delete one slot, and push it. Surgical row writes only: a
// full-tab push from one phone would clobber a month another phone just built.
function dutyWriteRow(dateIso, role, slot, d4, status, source) {
  const id = dutyRowId(dateIso, role, slot);
  const i = (STATE.duty || []).findIndex(r => r && r.id === id);
  if (!d4) {
    if (i >= 0) STATE.duty.splice(i, 1);
    saveLocal();
    if (typeof autoSync === "function") autoSync("Duty", { type: "delete", id });
    return;
  }
  const row = { id, date: dateIso, role, slot: slot || "", d4: String(d4),
                status: status || "published", source: source || "manual", note: "" };
  if (i >= 0) STATE.duty[i] = { ...STATE.duty[i], ...row }; else STATE.duty.push(row);
  saveLocal();
  if (typeof autoSync === "function") autoSync("Duty", { type: "upsert", row });
}

// One-time promotion of the per-device command team (DUTY_KEY) into the synced
// tab. The map on this phone is the only copy of what was actually filed on
// those dates, so it is converted rather than dropped.
//
// MERGE, never replace: anything the server already has wins, because it has
// been through a device that ran this migration before. The ids are
// deterministic, so two phones promoting their own overlapping maps produce
// the SAME ids and the upserts converge instead of doubling.
//
// The old key is RENAMED rather than deleted - one reload of undo, and the
// rename is its own idempotence guard. It deliberately does NOT go on the
// legacy-key list, which triggers a destructive drop of the dirty markers.
function migrateLegacyDutyRoster() {
  let raw;
  try { raw = localStorage.getItem(DUTY_KEY); } catch { return; }
  if (!raw) return;
  let map;
  try { map = JSON.parse(raw); } catch { map = null; }
  if (map && typeof map === "object") {
    STATE.duty = STATE.duty || [];
    const have = new Set(STATE.duty.map(r => r && r.id));
    Object.keys(map).forEach(date => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !map[date] || typeof map[date] !== "object") return;
      Object.keys(map[date]).forEach(roleKey => {
        const d4 = map[date][roleKey];
        if (!d4) return;
        const { role, slot } = dutyParseRoleKey(roleKey);
        const id = dutyRowId(date, role, slot);
        if (have.has(id)) return;                 // the server already knows
        have.add(id);
        // These dates were FILED, so they are published, and they are marked
        // `legacy` so the import and the generator can tell them apart.
        STATE.duty.push({ id, date, role, slot: slot || "", d4: String(d4),
                          status: "published", source: "legacy", note: "" });
      });
    });
    if (STATE.duty.length) {
      if (STATE.dirty && typeof STATE.dirty.add === "function") STATE.dirty.add("Duty");
      if (typeof saveDirty === "function") saveDirty();
    }
  }
  try {
    localStorage.setItem(DUTY_KEY + "-migrated-v1", raw);
    localStorage.removeItem(DUTY_KEY);
  } catch { /* a full quota is not worth failing the launch over */ }
}

// Parade-state snapshots (Compare feature): every FP/LP "Copy to Clipboard"
// archives the exact textarea text (including hand edits) because past parade
// states can NOT be regenerated faithfully — manual book-outs/force-ins are
// day-scoped mutable roster fields and the borderline overrides are session-
// only. The shared ParadeStates sheet tab is the cross-device store; this is
// the local cache + offline fallback. Own localStorage key so a data-cache
// reset (or a readAll rebuild of STORAGE_KEY) can't wipe history.
// Shape: { snapshots: [{id,type,dateIso,time,savedAt,text}], pendingIds: [] }
// — pendingIds are snapshots not yet pushed to the sheet (offline / failed).
function loadParadeSnapshots() {
  try {
    const d = JSON.parse(localStorage.getItem(PARADE_STATES_KEY) || "{}");
    return {
      snapshots: Array.isArray(d.snapshots) ? d.snapshots.filter(s => s && s.id && s.text) : [],
      pendingIds: Array.isArray(d.pendingIds) ? d.pendingIds.map(String) : []
    };
  } catch { return { snapshots: [], pendingIds: [] }; }
}
function saveParadeSnapshots(store) {
  // Newest-first, pruned to 60 (~a month of FP+LP) to respect the ~5MB
  // localStorage quota; the sheet keeps everything. Snapshots still awaiting
  // a push are EXEMPT from the prune — dropping one would silently lose data
  // that never reached the sheet.
  const pending = new Set((store.pendingIds || []).map(String));
  const snapshots = (store.snapshots || [])
    .slice().sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
    .filter((s, i) => i < 60 || pending.has(s.id));
  const kept = new Set(snapshots.map(s => s.id));
  // Drop only ids with no backing snapshot (orphans), never live pending data.
  const pendingIds = (store.pendingIds || []).filter(id => kept.has(id));
  // Quota failure must never break the caller (the Copy flow) — history is
  // best-effort; the clipboard copy is not.
  try { localStorage.setItem(PARADE_STATES_KEY, JSON.stringify({ snapshots, pendingIds })); }
  catch { /* quota exceeded — keep going without persisting */ }
}

// Reads the persisted "who got a fitness report and when" map.
// Shape: { "1101": "2026-05-27T14:40:25.296Z", ... }.
// Lives in localStorage so it doesn't get touched by saveLocal / pullAll,
// which means it survives `localStorage.removeItem(STORAGE_KEY)` resets.
function loadFitnessSent() {
  try {
    const raw = localStorage.getItem(FITNESS_SENT_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" ? obj : {};
  } catch { return {}; }
}
function saveFitnessSent(map) {
  localStorage.setItem(FITNESS_SENT_KEY, JSON.stringify(map || {}));
}
function markFitnessSent(d4, when) {
  if (!d4) return;
  STATE.fitnessSent[String(d4)] = when || new Date().toISOString();
  saveFitnessSent(STATE.fitnessSent);
}
function clearFitnessSent() {
  STATE.fitnessSent = {};
  saveFitnessSent(STATE.fitnessSent);
}
// Merge an external map (e.g. exported from another device) into the
// existing one. Keeps the most-recent timestamp per d4 when both sides have
// the same id, so you never accidentally "un-mark" a more-recent send by
// importing an older record.
function importFitnessSent(json) {
  let incoming;
  try { incoming = typeof json === "string" ? JSON.parse(json) : json; }
  catch (e) { return { ok: false, error: "Not valid JSON: " + e.message }; }
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    return { ok: false, error: "Expected an object like { \"1101\": \"2026-05-27T…\", ... }" };
  }
  let added = 0, updated = 0;
  for (const k of Object.keys(incoming)) {
    const key = padD4(k);
    const t = String(incoming[k] || "");
    if (!t) continue;
    if (!STATE.fitnessSent[key]) { STATE.fitnessSent[key] = t; added++; }
    else if (t > STATE.fitnessSent[key]) { STATE.fitnessSent[key] = t; updated++; }
  }
  saveFitnessSent(STATE.fitnessSent);
  return { ok: true, added, updated, total: Object.keys(STATE.fitnessSent).length };
}

const STATE = {
  nav: "dashboard",
  apiUrl: API_URL,
  authToken: localStorage.getItem(AUTH_KEY) || "",
  // Who this device is signed in as, answered by the backend on launch. Null
  // until then, and null for an offline/unauthenticated session. `canInvite`
  // is a rendering hint ONLY - the backend enforces it regardless of what this
  // says, because this file is public code.
  me: null,
  roster: [], medical: [], attendance: [], ippt: [], conductDetail: [], appointments: [], leave: [], msk: [],
  // Canonical conduct registry: [{id: "c001", name: "Orientation Run"}, ...].
  // Source of truth for the conduct dimension — records on attendance/polar/
  // conductDetail reference entries here via `conductId` instead of carrying
  // free-text conduct names. Empty array on first load triggers the migration
  // modal that promotes legacy string `conduct` fields to ids.
  conducts: [],
  // Per-DATE context for the duty grid (PH, IPPT, NDP, CONFINED, XWB) and the
  // off-in-lieu entitlement rules. Absence is NOT here: OFF/AL are Leave rows
  // and MC is a Medical row, all read through outOfCampMap.
  calendar: [],
  oilRule: [],
  // Global view scope: "" = all. Persisted across reloads so leaving the app
  // mid-task and coming back doesn't blow away the section you were focused on.
  // filterRole adds a third dimension on top of platoon/section — toggles
  // between "All", "Commander", "Recruit" (lets the user see parade-state-style
  // strength without commanders polluting recruit-only views and vice versa).
  filterRole: "",
  filterPlt: "",
  filterSect: "",
  // Ad-hoc recruit-group scope: "" = all. Filters every per-recruit view to one
  // named group (e.g. "Guard Duty") or a combined group ("c:<name>"). Membership
  // lives on the Roster row (`groups` column); the name list is derived. See helpers.js.
  filterGroup: "",
  // Saved combined-group formulas (see loadCombinedGroups). Surfaced in the
  // group filter dropdown and the book-out picker alongside plain groups.
  combinedGroups: loadCombinedGroups(),
  // The duty schedule, as rows (see dutyForDate) — the CDO/CDS/COS/PDS
  // block at the head of every parade state.
  duty: [],
  // IPPT stats aggregation: "latest" (most recent attempt per recruit) or
  // "best" (highest-scoring attempt). Drives the IPPT tab's stats row, charts,
  // and leaderboard. In "best" mode the results table also shows one row per
  // recruit (his best); "latest" keeps every row.
  ipptAggMode: localStorage.getItem(IPPT_AGG_KEY) === "best" ? "best" : "latest",
  // Per-device record of which recruits have already had a fitness report
  // emailed to them. Drives the "skip already sent" default on bulk send so
  // a session interrupted mid-batch (or a fresh device) can resume without
  // double-sending. Map of d4 → ISO timestamp of last successful send.
  fitnessSent: loadFitnessSent(),
  // Set of sheet-tab names with unpushed local changes (push failed or
  // never attempted). Drives the sidebar "X tabs need retry" warning and
  // the on-launch dirty-restore prompt.
  dirty: loadDirty(),
  // User-created medical statuses (see loadCustomStatuses). Reusable in the
  // Report Sick form's status dropdown alongside the built-in vocabulary.
  customStatuses: loadCustomStatuses(),
  // Per-tab server revision last seen by this device, keyed by SHEET name
  // ("Roster", "Medical", …). Sent as `baseRev` on every write so the server
  // can reject a stale overwrite, and compared against the lightweight revCheck
  // poll to decide which tabs to auto-refresh. Persisted WITH the data (not a
  // separate key) so a reloaded stale tab pushes with the rev it actually last
  // saw — a desynced rev would defeat the staleness check.
  seatEpoch: null,
  rev: {},
  charts: {}
};

function setIpptAggMode(mode) {
  STATE.ipptAggMode = mode === "best" ? "best" : "latest";
  localStorage.setItem(IPPT_AGG_KEY, STATE.ipptAggMode);
}

// Sheet column is "4d" (preserved verbatim by Apps Script readTab), but the
// rest of the codebase has always used r.id. Mirror the value into r.id at
// every entry point so callers don't have to think about it. Also strip
// legacy `conditions` field so it never round-trips back to the sheet.
// Canonicalize a 4D — strip any leading "C" (some sheets store recruit IDs
// as "C1101" rather than "1101"), then re-pad 1–3 digit numeric values to
// 4 digits so commander IDs like "0001" survive Google Sheets stripping
// the leading zeros. Output is always digit-only, never C-prefixed, so all
// layers join cleanly via `d4`.
function padD4(d4) {
  const s = String(d4 ?? "").trim().replace(/^C/i, "");
  if (/^\d{1,3}$/.test(s)) return s.padStart(4, "0");
  return s;
}

function normalizeRoster(roster) {
  return (roster || []).map(r => {
    const { conditions, ...rest } = r;
    const id = padD4(rest.id || rest["4d"] || rest["4D"] || "");
    // Auto-detect commander by id pattern (00xx) when the `role` column is
    // blank — this makes adding commanders straight from the Google Sheet
    // safe even if the user forgets to fill role="Commander". Explicit role
    // values from the sheet always win.
    const isCmdrById = /^00\d{2}$/.test(id);
    const role = rest.role || (isCmdrById ? "Commander" : "Recruit");
    return {
      ...rest,
      id,
      role,
      rank: rest.rank || "",
      leaveQuota: rest.leaveQuota !== undefined && rest.leaveQuota !== "" ? +rest.leaveQuota : "",
      // Out-of-camp ("booked out") persists per recruit. Sheets may return the
      // boolean as a real boolean or the text "TRUE"; coerce to a real boolean.
      // outReason / outSince (the local YYYY-MM-DD it was set) pass through ...rest.
      outOfCamp: rest.outOfCamp === true || String(rest.outOfCamp).toUpperCase() === "TRUE",
      // Manual "present" override (Book In on an otherwise-out recruit). Same
      // TRUE-text coercion; campInSince (the local YYYY-MM-DD) passes through ...rest.
      campIn: rest.campIn === true || String(rest.campIn).toUpperCase() === "TRUE",
      // Ad-hoc group membership: comma-delimited group names (e.g. "Guard,Range
      // Party"). Persistent (not day-scoped). Defaulted so the column survives a
      // full re-push (writeTab derives headers from the first row's keys).
      groups: rest.groups != null ? String(rest.groups) : "",
      // Section role ("1 LMG", "GL", "2 MAT"…). Free text, "" = unassigned.
      // Not `role` (Commander/Recruit) and not `appt` (a commander's VC/SC).
      billet: rest.billet != null ? String(rest.billet) : "",
      // Extra roles ("Medic, Runner") and qualifications ("CPR@2027-03-31, Range
      // Safety"), comma-delimited like groups. Parsed by getSecondaryRoles /
      // getQuals in helpers.js. Commanders carry them too.
      secondaryRoles: rest.secondaryRoles != null ? String(rest.secondaryRoles) : "",
      quals: rest.quals != null ? String(rest.quals) : "",
      // PES / SOC / THT (0015, real roster columns). PES grade ("A", "B1"...),
      // latest SOC ("SOC5", "None" = never did one), and the THT-trained
      // weapons. Primary/secondary is stored; the card shows weapons only.
      pes: rest.pes != null ? String(rest.pes) : "",
      socLevel: rest.socLevel != null ? String(rest.socLevel) : "",
      thtPrimary: rest.thtPrimary != null ? String(rest.thtPrimary) : "",
      thtSecondary: rest.thtSecondary != null ? String(rest.thtSecondary) : ""
    };
  });
}

// Coerce every Medical record to the full current schema. Two reasons:
//   1) Drop legacy fields (type, conductMissed) so they don't round-trip.
//   2) Guarantee every row carries startDate/endDate keys — Apps Script's
//      writeTab generates sheet headers from Object.keys(data[0]) only, so
//      a stale first row missing the new keys would silently strip them
//      from the entire pushed sheet.
// true / false / "" (unknown) from a boolean or its text round-trip.
const boolFlag = v => (v === true || v === "TRUE" || v === "true") ? true
  : (v === false || v === "FALSE" || v === "false") ? false : "";

function normalizeMedical(records) {
  // Free-typed custom statuses drift ("Excuse Boots" / "excuse boots" /
  // "Excuse Boot"). Fold every spelling onto one name, chosen from this whole
  // batch so every device reading the same data agrees - see
  // medStatusCanonMap in helpers.js.
  const canonMap = medStatusCanonMap((records || []).map(r => r && r.status));
  return (records || []).map(r => {
    // Auto-migrate any legacy "Excused X" entries to the canonical "Excuse X"
    // spelling so badge colors / parade-state filters match consistently.
    let status = r.status || "";
    if (/^Excused /.test(status)) status = status.replace(/^Excused /, "Excuse ");
    // One-way spelling migration: the repo stores the British "Hospitalisation
    // Leave". A row imported or hand-typed as "Hospitalization Leave" is the
    // same status and must not read as an unknown custom one (it would land in
    // the parade STATUS catch-all and stop counting the man out of camp).
    status = canonMedStatus(status, canonMap);
    return {
      id: normId(r.id),
      d4: padD4(r.d4 || ""),
      date: r.date || "",
      reason: r.reason || "",
      // Where the recruit reported sick — only meaningful for report-sick-
      // outside cases (external clinic/hospital). Blank for in-camp report sick.
      location: r.location || "",
      status,
      startDate: r.startDate || "",
      endDate: r.endDate || "",
      // COS-set flag: an MC/Warded the recruit consumes IN camp. Keeps them
      // counted in strength (excluded from outOfCampMap) and out of ATTC, while
      // still showing under MEDICAL STATUS as "<N>D MC (consume in camp)".
      // Sheets round-trips booleans as the text "TRUE"/"FALSE", so coerce here.
      inCamp: r.inCamp === true || r.inCamp === "TRUE" || r.inCamp === "true",
      // A permanent status has no end date and stays active from its start
      // (e.g. a PERM excuse). Rides in the row's `extra` on the backend.
      permanent: r.permanent === true || r.permanent === "TRUE" || r.permanent === "true",
      // Custom statuses are shared through the records that use them (see
      // sharedCustomStatuses in helpers.js). `participates` is true / false for
      // a custom status logged since that started, "" when unknown; `oneOff` is
      // a custom status logged with "Save for reuse" unticked.
      participates: boolFlag(r.participates),
      oneOff: r.oneOff === true || r.oneOff === "TRUE" || r.oneOff === "true"
    };
  });
}

// Leave records get d4 padding plus a one-way migration of the legacy bare
// "Leave" type to its current "Annual Leave" spelling, so old records keep
// their badge color / calendar legend mapping after the rename.
function normalizeLeave(records) {
  return (records || []).map(r => {
    if (!r) return r;
    const out = r.d4 != null ? { ...r, d4: padD4(r.d4) } : { ...r };
    if ("id" in out) out.id = normId(out.id);
    if (out.type === "Leave") out.type = "Annual Leave";
    return out;
  });
}

// Duty rows. The d4 is padded like every other join key, and the full schema
// is emitted on every row because the frontend assumes a uniform shape.
// `slot` must stay a STRING - a PDS slot of "7" that arrives as the number 7
// would rebuild its id as duty-<date>-PDS7 either way, but every ===
// comparison against the platoon would then be false.
function normalizeDuty(records) {
  return (records || []).map(r => {
    if (!r) return r;
    const out = { ...r };
    if ("id" in out) out.id = normId(out.id);
    return {
      id: out.id ?? "", date: out.date ?? "", role: out.role ?? "",
      d4: out.d4 != null ? padD4(out.d4) : "",
      slot: out.slot == null ? "" : String(out.slot),
      status: out.status || "published", source: out.source ?? "", note: out.note ?? "",
      ...out,
      // after the spread, so a stale cached row cannot reintroduce a number
      d4: out.d4 != null ? padD4(out.d4) : "",
      slot: out.slot == null ? "" : String(out.slot),
    };
  });
}

// Calendar rows are a fact about a DATE, not about a person, so there is no d4
// to pad. The full schema is emitted on every row because the frontend assumes
// a uniform shape everywhere (CLAUDE.md) and the backend no longer derives
// columns from row 0's keys the way writeTab did.
function normalizeCalendar(records) {
  return (records || []).map(r => {
    if (!r) return r;
    const out = { ...r };
    if ("id" in out) out.id = normId(out.id);
    return {
      id: out.id ?? "", date: out.date ?? "", code: out.code ?? "",
      label: out.label ?? "", note: out.note ?? "",
      ...out
    };
  });
}

// OIL entitlement rules. `appliesTo` is "ALL", an appointment class ("VC"/"SC")
// or ONE commander's 4D - so it is padded only when it looks like a 4D, never
// when it is a class token. `days` stays a string here and is coerced with an
// explicit + at the point of summing, like leave.days.
function normalizeOilRule(records) {
  return (records || []).map(r => {
    if (!r) return r;
    const out = { ...r };
    if ("id" in out) out.id = normId(out.id);
    const to = String(out.appliesTo ?? "");
    out.appliesTo = /^\d{1,4}$/.test(to) ? padD4(to) : to;
    return {
      id: out.id ?? "", event: out.event ?? "", appliesTo: out.appliesTo,
      days: out.days ?? "", notes: out.notes ?? "",
      ...out
    };
  });
}

// Row ids are TEXT, always. Sheets typed its id column as a NUMBER, so the app
// could get away with `row.id === +editId`. Postgres types every column as text
// (0001_init.sql), which makes that comparison false for the same row — and the
// failure is silent and destructive: submitMedical falls through its editId
// branch and APPENDS a duplicate instead of updating in place. Verified against
// the real backend: editing one record took Medical from 12 rows to 13.
//
// This is the same class as normalizeAppointments (resolved/outOfCamp) and
// normalizeMedical (inCamp) — Sheets handed back a real JS type and a
// text-typed backend hands back a string. Coercing at the read boundary keeps
// the whole app on one side of the line: ids are strings everywhere, so `===`
// is correct everywhere. A no-op against the Sheets backend, which is why this
// is safe to ship before the cutover rather than with it.
const normId = v => (v === null || v === undefined) ? "" : String(v).trim();

// Generic d4-padding + id-stringifying pass for layers that don't have their
// own normalizer. Applied at every read boundary (loadLocal, pullAll) so
// commander 4Ds stay 4 digits regardless of how Sheets mangles them on
// round-trip, and so ids never vary by backend.
// IPPT rows: the generic d4/id boundary, plus the `series` every IPPT consumer
// keys on (BMT vs KH, see ipptSeriesOf in js/helpers.js). Resolved once here so
// the rest of the app can read `row.series` and a row missing the field is
// back-filled the first time it is edited and pushed.
function normalizeIPPT(records) {
  return padD4OnLayer(records).map(r => (r ? { ...r, series: ipptSeriesOf(r) } : r));
}

function padD4OnLayer(records) {
  return (records || []).map(r => {
    if (!r) return r;
    const out = { ...r };
    if (out.d4 != null) out.d4 = padD4(out.d4);
    if ("id" in out) out.id = normId(out.id);
    return out;
  });
}

// Appointments carry two flags the app reads by plain truthiness: `resolved`
// hides the appointment from the dashboard and the parade state
// (js/render.js:907, js/forms.js:2235), and `outOfCamp` marks one the recruit
// leaves camp for (js/forms.js:1512, 2256, 2294).
//
// Sheets round-tripped both as REAL booleans, because they were checkbox cells
// — so `!a.resolved` worked and nothing here had to coerce. A text-typed
// backend returns the STRING "false", which is truthy, and every unresolved
// appointment would read as resolved and silently vanish from both screens.
// Coerce at the read boundary, exactly as normalizeRoster does for
// outOfCamp/campIn and normalizeMedical for inCamp. Real booleans are
// unaffected, so this is a no-op against the Sheets backend.
function normalizeAppointments(records) {
  const bool = v => v === true || String(v).toUpperCase() === "TRUE";
  return padD4OnLayer(records).map(r =>
    r ? { ...r, resolved: bool(r.resolved), outOfCamp: bool(r.outOfCamp) } : r);
}

// Conduct records (Attendance, ConductDetail) gained a `program` field (PTP /
// BMT / Combined). Guarantee every row carries it — defaulting legacy/missing
// values to "Combined" — so writeTab (which derives headers from the first
// row's keys) never strips the column on a full "Re-push all".
function normalizeAttendance(records) {
  return padD4OnLayer(records).map(r => r ? { ...r, program: r.program || "Combined" } : r);
}
function normalizeConductDetail(records) {
  return padD4OnLayer(records).map(r => r ? { ...r, program: r.program || "Combined" } : r);
}

// MSK records arrive from a Google Form that writes verbose column headers
// ("4D (e.g. C1234)", "Injury Description", "List of Exercises Given …").
// Apps Script readTab uses those headers as object keys verbatim, so we
// translate to short, stable keys here. Also strips any leading "C" on
// the 4D (the form column prompts for "C1234"-style input) and pads to
// 4 digits in case Sheets stripped a leading zero.
function normalizeMSK(records) {
  const pick = (r, ...keys) => {
    for (const k of keys) {
      const v = r[k];
      if (v !== undefined && v !== null && v !== "") return v;
    }
    return "";
  };
  return (records || []).map(r => {
    // Accepts every header variant the form may have used over time —
    // current ("4D (e.g. 1101)"), legacy ("4D (e.g. C1234)"), or just "4D".
    // The defensive `^C` strip handles any recruit who still types "C1101".
    const rawD4 = String(pick(r, "4D (e.g. 1101)", "4D (e.g. C1234)", "4D", "d4")).trim().replace(/^C/i, "");
    const clearedRaw = pick(r, "Cleared", "cleared");
    // manualRegions — comma-separated body region tags set by the dashboard
    // override UI. Overrides the auto-classifier for analytics. Persists
    // via pushTab so it round-trips to the MSK sheet on next Push All.
    const manualRegions = String(pick(r, "manualRegions", "ManualRegions", "Manual Regions") || "").trim();
    return {
      timestamp: pick(r, "Timestamp", "timestamp"),
      d4: padD4(rawD4),
      type: pick(r, "Type", "type"),
      description: pick(r, "Injury Description", "description", "Description"),
      physioDate: pick(r, "Date of Physio Visit", "physioDate", "PhysioDate"),
      exercises: pick(r, "List of Exercises Given (names of exercises)", "exercises", "Exercises"),
      cleared: clearedRaw === true || String(clearedRaw).toUpperCase() === "TRUE",
      manualRegions
    };
  });
}

function saveLocal() {
  const d = {
    roster: STATE.roster, medical: STATE.medical, attendance: STATE.attendance,
    ippt: STATE.ippt,
    conductDetail: STATE.conductDetail, appointments: STATE.appointments,
    leave: STATE.leave, msk: STATE.msk, conducts: STATE.conducts,
    // loadLocal reads these three, so saveLocal has to write them or every
    // duty edit is lost on the next reload - and on a backend that does not
    // know the tab yet, the command team would be lost outright, which is
    // worse than the per-device map this replaced.
    duty: STATE.duty, calendar: STATE.calendar, oilRule: STATE.oilRule,
    seatEpoch: STATE.seatEpoch ?? null,
    rev: STATE.rev || {}
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
}

function loadLocal() {
  // A cache under an older key is not merely stale, it belongs to a cohort that
  // has been archived. Drop the PENDING WRITES with it: the 4Ds they name have
  // been reissued to different people, so replaying one would file a commander's
  // unpushed edit against a stranger. Losing an unsent edit for a recruit who
  // has left is the lesser harm by a long way, and it is the window that
  // bumping this key exists to close.
  if (STORAGE_KEY_LEGACY.some(k => localStorage.getItem(k))) {
    STORAGE_KEY_LEGACY.forEach(k => localStorage.removeItem(k));
    [DIRTY_KEY, DIRTY_OPS_KEY].forEach(k => localStorage.removeItem(k));
    if (typeof discardStaleSeating === "function") discardStaleSeating();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // No cache is not an early return any more: the duty promotion below has
    // to run on a device that has the old command-team key but has never
    // cached data (a fresh install pointed at an existing account).
    const d = raw ? JSON.parse(raw) : {};
    STATE.roster = normalizeRoster(d.roster);
    STATE.medical = normalizeMedical(d.medical);
    STATE.attendance = normalizeAttendance(d.attendance);
    STATE.ippt = normalizeIPPT(d.ippt);
    STATE.conductDetail = normalizeConductDetail(d.conductDetail);
    STATE.appointments = normalizeAppointments(d.appointments);
    STATE.leave = normalizeLeave(d.leave);
    STATE.duty = normalizeDuty(d.duty);
    STATE.calendar = normalizeCalendar(d.calendar);
    STATE.oilRule = normalizeOilRule(d.oilRule);
    STATE.msk = normalizeMSK(d.msk);
    STATE.conducts = padD4OnLayer(Array.isArray(d.conducts) ? d.conducts : []);
    STATE.seatEpoch = Number.isSafeInteger(d.seatEpoch) ? d.seatEpoch : null;
    STATE.rev = (d.rev && typeof d.rev === "object") ? d.rev : {};
  } catch { /* fall through to empty state */ }
  migrateLegacyDutyRoster();
}

function setAuthToken(token) {
  STATE.authToken = token || "";
  if (token) localStorage.setItem(AUTH_KEY, token);
  else localStorage.removeItem(AUTH_KEY);
}

function loadFilter() {
  try {
    const raw = localStorage.getItem(FILTER_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    STATE.filterPlt = d.plt || "";
    STATE.filterSect = d.sect || "";
    STATE.filterRole = d.role || "";
    STATE.filterGroup = d.group || "";
  } catch { /* keep defaults */ }
}

function saveFilter() {
  localStorage.setItem(FILTER_KEY, JSON.stringify({ plt: STATE.filterPlt, sect: STATE.filterSect, role: STATE.filterRole, group: STATE.filterGroup }));
}
