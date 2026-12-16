// "What's New" patch notes. Shown once per version, in a modal on launch.
//
// How it works: APP_VERSION is the current release number (keep it equal to the
// ?v=NNN cache-buster in index.html). We persist the last version a device has
// seen under SEEN_VERSION_KEY. On launch, maybeShowPatchNotes() shows every
// PATCH_NOTES entry newer than what this device last saw, then stamps the
// current version so the same notes never re-appear.
//
// To ship notes for a new release: bump APP_VERSION + the ?v= in index.html,
// then prepend a new entry to PATCH_NOTES (newest first) describing what changed.

const APP_VERSION = 178;

// Its own localStorage key (NOT inside STORAGE_KEY) so a data-cache "Clear cache"
// doesn't wipe it and re-trigger the popup — same convention as DIRTY_KEY /
// CUSTOM_STATUS_KEY in state.js.
const SEEN_VERSION_KEY = "cougar-seen-version";

// Newest first. `v` is the numeric version (matches APP_VERSION when released);
// only entries with v > lastSeen are shown. `items` is a list of plain strings
// (or {t, d} for a titled line with a description).
const PATCH_NOTES = [
  {
    v: 178,
    date: "16 Dec 2026",
    title: "Parade state: MA book-outs go under OTHERS",
    intro: "Someone booked out for a medical appointment is now listed under OTHERS in the parade state.",
    items: [
      { t: "🚪 Out for MA, listed under OTHERS", d: "When you book someone out for an outside appointment today, the parade state lists him under OTHERS with the appointment, time and place. The appointment still shows under MA too." }
    ]
  },
  {
    v: 176,
    date: "6 Dec 2026",
    title: "IPPT: Best shows everyone's best",
    intro: "On the IPPT tab, tapping Best now lists every man's best result, not just the stats.",
    items: [
      { t: "★ One row per man", d: "With Best on, the results table shows each man once, with his highest score and which IPPT it came from, top score first. Anyone still YTT is at the bottom." },
      { t: "↺ Latest keeps every result", d: "Tap Latest to see every result again, in IPPT order, to edit or delete one." }
    ]
  },
  {
    v: 175,
    date: "16 Nov 2026",
    title: "Stronger roster filters",
    intro: "On the Roster you can now show only or hide anything in one tap, filter on any column, and save the filters you use every day.",
    items: [
      { t: "± Show only or hide", d: "Tap a chip, or a value in a column's menu, to show only those people (green +). Tap its − to hide them instead (red). Tap the same again to clear. Hiding MC hides everyone on MC, even someone with another status as well." },
      { t: "⚑ Quick chips for each platoon", d: "PL 1, PL 2 and so on, plus Mounted and Dismounted (which replace the old dropdown), sit with In camp and On leave. On a phone the chips scroll sideways." },
      { t: "+ Filter on any column", d: "Tap + Filter next to the search box to filter on any column, even one that is not in the table, like Qualifications or Age." },
      { t: "▤ Every filter in words", d: "Each filter shows above the table, like \"Status: LD, not MC\". Tap it to change it, or ✕ to remove it. Switching between column layouts keeps your filters." },
      { t: "☆ Save view", d: "Keep the columns and filters on screen as a named view, then pick it from the list at the top whenever you need it." },
      { t: "⇄ Any or all, and ranges", d: "Pick two values on Status, Role or Qualifications and choose whether someone needs any of them or all of them. Number columns take a lowest and highest value, and date columns a from and to." }
    ]
  },
  {
    v: 174,
    date: "16 Nov 2026",
    title: "Tidier statuses, and permanent ones",
    intro: "Statuses typed slightly differently are now treated as one status, so they no longer clutter the dashboard, the status filters and the parade state.",
    items: [
      { t: "🩺 Spellings merged", d: "\"Excuse boots\", \"Excuse Boots\" and \"excused boot\" all show as one status. So do \"Grenades & Explosives\" and \"from Grenade and Explosives\", \"push-ups\" and \"pushups\"." },
      { t: "Aa One way of writing", d: "Every status is written as Excuse + Title Case, e.g. \"Excuse Headgear\"." },
      { t: "🔫 Live and blank firing split", d: "Excuse Live Firing and Excuse Blank Firing are now two separate statuses in the list. A combined one is saved as both." },
      { t: "📲 Custom statuses on every phone", d: "A custom status saved for reuse now shows in everyone's status list after they sync, with its \"still participates\" setting. Pick it from the Custom group instead of typing a new one." },
      { t: "♾️ Permanent statuses", d: "Log Report Sick → tick Permanent under the dates. The status has no end date and stays on until you remove it; the parade state prints it as PERM. For restrictions like LD or an Excuse, not MC." },
      { t: "＋ New custom status", d: "If you type a status that already exists under another spelling, the entry is filed under the existing one." }
    ]
  },
  {
    v: 173,
    date: "2 Nov 2026",
    title: "Qualifications, PES and SOC",
    intro: "Each man's card now shows his PES and latest SOC, the weapons he is THT-trained on, and his qualifications such as CPR/AED and the basic drone package.",
    items: [
      { t: "🩺 PES and SOC on the profile", d: "Open a man: PES and SOC sit in his Profile next to ration and education." },
      { t: "🎯 THT weapons and 🎓 quals", d: "Shown as chips under his role. Tap ✎ next to his role to change them, or to add a qualification with an expiry date." },
      { t: "🎓 Award to many at once", d: "Roster ⋯ menu → 🎓 Quals shows who holds each qualification, and lets you tick everyone who just passed a course." },
      { t: "📋 Qualifications view", d: "On the Roster, pick the Qualifications view to see PES, SOC, THT weapons and quals for everyone in one table." }
    ]
  },
  {
    v: 172,
    date: "2 Nov 2026",
    title: "IPPT card in the profile",
    intro: "The IPPT card in a man's profile now shows two scores, and opens the rest of his IPPT.",
    items: [
      { t: "Best and most recent", d: "The card shows his best IPPT score and his most recent one, each with the IPPT it came from." },
      { t: "▾ Tap for details", d: "Tap the card to open his best per station, progression chart and every attempt. Tap again to close it. Opening a man from the IPPT tab shows them straight away." }
    ]
  },
  {
    v: 171,
    date: "2 Nov 2026",
    title: "One box to pick a person",
    intro: "The person search and the person list are now the same box.",
    items: [
      { t: "▾ Tap to see everyone", d: "Tap the box and the full list drops down. Tap a name to pick him." },
      { t: "⌕ Or type", d: "Type a 4D or part of a name in the same box and the list shrinks as you type. Enter picks the first man on it." }
    ]
  },
  {
    v: 170,
    date: "2 Nov 2026",
    title: "A man's IPPT at a glance",
    intro: "Tap a man's IPPT score to see every IPPT he has taken and his best at each station.",
    items: [
      { t: "★ Best per station", d: "His best score, most push-ups, most sit-ups and fastest 2.4km, and which IPPT each one was from." },
      { t: "☰ IPPT history", d: "Every IPPT he has taken, BMT first, with each station's result. His bests are in orange." },
      { t: "⌕ From the IPPT tab", d: "Tap a score in the results table, or a name in Top Performers or Most improved, to go straight to his IPPT." }
    ]
  },
  {
    v: 169,
    date: "28 Oct 2026",
    title: "Who came to a conduct",
    intro: "The Detail tab now shows one conduct at a time: who attended and who didn't.",
    items: [
      { t: "⌕ Find a conduct", d: "The newest conduct opens first. Tap its name and type the conduct or the date, like 22/10. ‹ › step to the one before or after." },
      { t: "✓ Who came, by platoon", d: "Everyone who attended, platoon by platoon with each platoon's count. Who didn't attend is listed with the reason. Search a 4D or name to check one man." },
      { t: "⇩ Take the lists out", d: "Export copies the name list for WhatsApp, or downloads this conduct as a spreadsheet. It can also download every conduct as one sheet: a row per man, a column per conduct." },
      { t: "✓ From Attendance", d: "Tap a row on the Attendance tab to see who came to that conduct." }
    ]
  },
  {
    v: 168,
    date: "28 Oct 2026",
    title: "Fewer taps",
    intro: "The things you do most now take fewer taps.",
    items: [
      { t: "▤ Bottom bar on phones", d: "Dashboard, Medical, Attendance and Roster are one tap away at the bottom of the screen. More opens the full menu. The ☰ button at the top still works too." },
      { t: "✚ Act from a man's card", d: "Open a man and tap Report sick, Appointment or Leave. He is already picked in the form." },
      { t: "⌕ Search shows names", d: "Search results show the name, not just the 4D. Press Go on the keyboard to open the top result." },
      { t: "◱ One tap to the parade state", d: "On the Dashboard the left button opens First Parade before noon and Last Parade after. If you mostly use another report, it opens that one. ▾ still lists them all." },
      { t: "🚪 Book Out remembers", d: "Book Out opens on the choice you used last time: today or date range, and who it applies to." }
    ]
  },
  {
    v: 167,
    date: "22 Oct 2026",
    title: "Master NR",
    intro: "The Roster tab is now the Master NR. It looks the same until you pick a different view.",
    items: [
      { t: "🗂 Views", d: "Pick a view at the top: Daily strength, Out of camp, Medical, IPPT, Leave or Contacts / NOK. Default is the roster you know." },
      { t: "▾ Filter like a spreadsheet", d: "Tap any column heading, the same as Google Sheets or Excel. Sort A to Z, search the values, and tick only the ones you want: untick (Select all), then tick Gunner to see only the Gunners. A man who is 2 LMG / Gunner counts as a Gunner too." },
      { t: "☑ Columns", d: "Tap + Columns to choose what shows and save your own view. Your views stay on your phone." },
      { t: "🚙 Bronco Operators are Mounted", d: "They now count as vehicle crew, alongside Gunners and Hunter Drivers." },
      { t: "⚡ Quick filters", d: "One tap for In camp, Out of camp, On status, On MC/LD, On leave or Appointment today." },
      { t: "⋯ More", d: "Export or copy exactly what you see. + Commander, Groups, the full export and Re-push all have moved under ⋯." }
    ]
  },
  {
    v: 166,
    date: "20 Oct 2026",
    title: "Edits no longer undo each other",
    intro: "Saving a change now sends only what you changed.",
    items: [
      { t: "🛡 Two commanders, one man", d: "If you tag a man while someone else is fixing his phone number or next of kin, both changes now stick. Before, your save could quietly put back his old details." }
    ]
  },
  {
    v: 164,
    date: "20 Oct 2026",
    title: "Menu is back",
    intro: "The bottom bar from the last update did not work, so it has been taken out while we fix it.",
    items: [
      { t: "☰ Menu button", d: "Tap ☰ at the top to reach every page, as before." }
    ]
  },
  {
    v: 162,
    date: "20 Oct 2026",
    title: "Mounted and dismounted",
    intro: "Every man is now tagged Mounted or Dismounted, worked out from his role.",
    items: [
      { t: "🚙 Crew are Mounted", d: "Hunter Drivers and Gunners are Mounted, everyone else is Dismounted. A man with both kinds of role, like 2 LMG / Gunner, is tagged Mounted + Dismounted and shows under both." },
      { t: "🔎 Filter the roster", d: "The Roster tab has a Mounted / Dismounted picker. Change a man's role and his tag follows." }
    ]
  },
  {
    v: 161,
    date: "20 Oct 2026",
    title: "Section roles",
    intro: "Every man now carries his role in the section: 1 LMG, GL, 2 MAT, Steel Net and so on.",
    items: [
      { t: "🎯 Roles on the roster", d: "The Role column on the Roster tab shows each man's role instead of just \"Recruit\". A dash means he has no role yet." },
      { t: "✎ Change a role from his card", d: "Open a man and tap ✎ next to his role. Pick from the usual roles or type your own." }
    ]
  },
  {
    v: 156,
    date: "28 Sep 2026",
    title: "Platoon 7 and 9 seating",
    intro: "One man moved from section 7-2 to section 9-4, and a late enlistee from our BMT joined 7-2. Your phone drops its cached copy once on opening and pulls a fresh one, because a phone holding the old seating can write a record against a number that now belongs to somebody else.",
    items: [
      { t: "🔢 Three 4Ds in 9-4 moved down one", d: "Section 9-4 is numbered alphabetically, so the man joining it took a seat in the middle and the three after him each moved down by one. Their medical and IPPT records moved with them." },
      { t: "🪖 The new man in 7-2 kept his BMT history", d: "His BMT medical and IPPT records came across, the same as for everyone who came through from BMT with the company. Nobody else in 7-2 changed number." },
    ],
  },
  {
    v: 155,
    date: "23 Sep 2026",
    title: "IPPT at Keat Hong",
    intro: "The IPPT tab now leads with the company's IPPTs at Keat Hong. The five BMT IPPTs are all still there, in one card at the bottom of the tab.",
    items: [
      { t: "🏃 IPPT KH comes first", d: "Stats, awards, the YTT chase list, top performers and the full results table are all for IPPT at Keat Hong. The chase list shows everyone without a KH result yet." },
      { t: "🗂 BMT results, one tap away", d: "Tap \"BMT IPPT results\" at the bottom of the tab to open every BMT chart and result. It stays open until you close it." },
      { t: "📝 Pick the phase when adding a result", d: "+ Add now asks for Keat Hong or BMT. A man's profile labels each IPPT as KH 1, BMT 3 and so on." },
      { t: "🧮 Auto-calculated scores fixed", d: "The form was using the push-up table for sit-ups and rounding run times into the wrong band, so some pre-filled scores were a few points off. Both now match the official tables." },
    ],
  },
  {
    v: 145,
    date: "17 Sep 2026",
    title: "Commanders stand with their platoon",
    intro: "Every commander used to be filed under COY HQ on the parade state, no matter which platoon he actually runs. A PC or PS can now be tagged to his platoon, and he is counted in that platoon's block instead.",
    items: [
      { t: "🎖️ Tag a commander to a platoon", d: "Roster → + Commander (or ✎ on a commander's profile) now has a Platoon picker. Leave it on COY HQ for company HQ - the OC, the CSM and anyone else who is not with one platoon." },
      { t: "🪖 He appears in his platoon's block", d: "On the parade state a tagged commander is filed under PL 7 / PL 8 / PL 9 and counted on that block's OFFICER or WOSPEC line - never on the ENLISTEE line, so the platoon's man count stays exactly what it was." },
      { t: "🔍 And in his platoon's view", d: "Filtering the app to a platoon now shows that platoon's commanders alongside its men, instead of hiding every commander." },
      { t: "➕ Adding a commander is back in reach", d: "The Add Commander form had no button anywhere in the app. It is on the Roster toolbar now." },
    ],
  },
  {
    v: 144,
    date: "16 Sep 2026",
    title: "Four men changed bunks",
    intro: "Two pairs swapped seats - one in platoon 8, one in platoon 9 - so four 4Ds changed hands. Your phone drops its cached copy once on opening and pulls a fresh one, because a phone holding the old seating can write a record against a number that now belongs to somebody else.",
    items: [
      { t: "\ud83d\udd01 Platoon 8", d: "Toh Jia Le moves to section 1 and Francis Cheng to section 4. They exchanged 4Ds, so nobody else in the platoon changed number." },
      { t: "\ud83d\udd01 Platoon 9", d: "Toh Wen Ho and Muhammad Farheen Bin Rosli exchanged 4Ds the same way." },
      { t: "\ud83d\udcf1 Nothing of yours is lost", d: "Only the local cache is dropped. Every record follows the man to his new number, and unsaved changes are pushed first as usual." },
    ],
  },
  {
    v: 142,
    date: "16 Sep 2026",
    title: "Everyone lists by rank now",
    intro: "The Roster and the person dropdowns used to come out in 4D order, so the OC sat somewhere in the middle of a list of recruits. They now read top down by rank.",
    items: [
      { t: "🎖️ Highest rank first", d: "The Roster table and every “who is this for?” dropdown - medical, IPPT, Book Out, Leave, Log Conduct, the FP/LP duty pickers and the Access screen - now start at the most senior person and end at the most junior." },
      { t: "🔢 Same person, same place", d: "Inside one rank nothing moved: two 3SGs still read in 4D order, so a list you know stays where you expect it." },
      { t: "🧹 Blank ranks go to the bottom", d: "Someone with no rank filled in still shows up, just last, rather than disappearing or landing at the top." },
    ],
  },
  {
    v: 141,
    date: "16 Sep 2026",
    title: "Hospitalisation Leave is now a status you can log",
    intro: "An MO-issued hospitalisation leave is not an MC and it is not ordinary leave: the man is away from camp and cannot come in to endorse anything. It now has its own entry in Report Sick instead of being typed in as a note.",
    items: [
      { t: "🏥 Pick it like any other status", d: "Report Sick → Status now lists Hospitalisation Leave under “Severe (away from camp)”, next to MC and Warded. There is no “consume in camp” option for it, because that is exactly what it rules out." },
      { t: "📊 Counted away, everywhere", d: "Strength board, roster Camp column, Out of Camp panel and the parade state all treat it like an MC: out of camp, not participating, and extended re-issues merge into one span." },
      { t: "📝 Its own line on the parade state", d: "It files under ATT C alongside MC, but reads “14D HOSP LEAVE (Post-op) (010926-140926)” so HQ can see it is not an MC." },
    ],
  },
  {
    v: 140,
    date: "16 Sep 2026",
    title: "Everyone is a PTE",
    intro: "The whole company is posted into unit training, so nobody in Cougar is a recruit any more. Platoons 7 and 8 were still filed as REC on every report; they are not now. Rank is read off the roster in one place, so a man's rank follows him wherever his name is printed.",
    items: [
      { t: "🎖️ PTE on every surface", d: "The parade state, the Medical Status List, the MSK report, the conduct chat message, the fitness report and the profile card all read the rank off the roster. Nothing prints REC as a fixed word any more." },
      { t: "🤖 The Telegram bot too", d: "The bot announced every enlistee as REC when he reported sick or registered, no matter what the roster said. It now uses his real rank." },
      { t: "🔄 Comparing two parade states across a promotion", d: "A man whose rank changed between the two states used to read as one person leaving and a different one arriving. He now reads as the same man, which is what he is." },
    ],
  },
  {
    v: 139,
    date: "15 Sep 2026",
    title: "The parade state is now the battalion's format",
    intro: "40 SAR asked all five companies to file one common format so HQ can collate the battalion's strength without re-typing it. First and Last Parade State now generate exactly that. Everything you already record still appears - it is just grouped by platoon and written one line per record instead of a five-line block, which is about 65% less text.",
    items: [
      { t: "\ud83c\udfd7\ufe0f Grouped by platoon, COY HQ first", d: "Instead of one company-wide list, the state is a block per sub-unit: COY HQ, then each platoon, each with its own present/strength, officer/wospec/enlistee split and its own six sections." },
      { t: "\ud83d\udcdd One line per record", d: "\u201c1101 REC TAN WEI MING - 4D MC (Conjunctivitis) (010926-040926) @ Woodlands Polyclinic\u201d replaces the old S/N block. Someone with an MC and an excuse gets two lines - one per fact - but is only ever counted once in the strength." },
      { t: "\ud83c\udf96\ufe0f Pick the command team", d: "The FP/LP screen now asks for CDO, CDS, COS and a PDS per platoon. It rotates daily, so your picks are saved against that parade\u2019s date and the next day starts from the last team you filed." },
      { t: "\ud83d\udd24 The section names changed", d: "MEDICAL STATUS is now STATUS, MEDICAL APPT is now MA, RSI sits under REPORT SICK, and leave has its own OFF/LEAVE section. Warded, guard duty, courses and book-outs all file under OTHERS." },
      { t: "\ud83d\udd0e Compare still works across the change", d: "Comparing today\u2019s state against one you copied before this release still reports the same person-level changes - the old format is still understood." },
    ],
  },
  {
    v: 138,
    date: "15 Sep 2026",
    title: "Handing out access from your phone",
    intro: "Giving someone the app used to mean someone running commands on a laptop. It is now a screen in the app - but only on your device.",
    items: [
      { t: "\u{1F511} Access tab", d: "Pick a person from the roster, tap Create link, tap Copy. The link is tagged to them, so everything they do in the app is recorded under their name." },
      { t: "\u{1F441}\uFE0F See who can get in", d: "Who currently has access, when they last used it, and which invites have been sent but not opened yet." },
      { t: "\u{1F6AB} Take access away", d: "Remove a device that is already signed in, or cancel a link that has not been opened. Both from the same screen." },
      { t: "\u{1F464} The app knows who you are", d: "It now shows who this device is signed in as, instead of holding an anonymous key." },
    ],
  },
  {
    v: 137,
    date: "15 Sep 2026",
    title: "Platoon 9 has new 4Ds, and everyone is a PTE",
    intro: "Platoon 9 has been re-sectioned into its Hunter crews, so fourteen men are holding a new 4D today. Their records — medical, IPPT, route march — moved with them, and the app has already thrown away the old numbers. The platoon is also PTE now rather than REC, and the parade state says so.",
    items: [
      { t: "🔢 Fourteen new 4Ds in platoon 9", d: "Sections 1, 3 and 4 were re-dealt; section 2 kept the numbers it had. Search still works on either the 4D or the name, and nothing of anyone’s history was left behind on the old number." },
      { t: "🎖️ PTE, not REC", d: "The parade state, the MSK report and the fitness report all read the rank off the roster now instead of printing REC for every enlistee. Platoons 7 and 8 are unchanged until their posting comes through." },
      { t: "📱 Your phone reloaded its data once", d: "Opening the app today cleared the cached copy and pulled a fresh one, so a phone could not act on the old seating by mistake. Nothing you had saved is lost — this only affects the local copy." },
    ],
  },
  {
    v: 132,
    date: "14 Sep 2026",
    title: "Changes from other phones show up twice as fast",
    intro: "The app checks for other people\u2019s changes on a timer, and that timer was twenty seconds. It is now ten. Nothing you do changes \u2014 edits made on someone else\u2019s phone simply appear about twice as quickly on yours.",
    items: [
      { t: "\u23f1\ufe0f About six seconds instead of eleven", d: "Book someone out on one phone and the next phone picks it up in roughly six seconds on average, rather than eleven. The check itself was never the slow part \u2014 the wait between checks was." },
      { t: "\ud83d\udcf5 Still nothing while the app is closed", d: "Checks only run while the app is open on screen. A backgrounded app makes none at all, and picking your phone back up triggers an immediate check rather than waiting for the next one." },
    ],
  },
  {
    v: 131,
    date: "14 Sep 2026",
    title: "The app now runs on a real database",
    intro: "Everything the app stores has moved off the spreadsheet onto a proper database. Nothing looks different and nothing you do changes, but it is faster, it can tell you apart from other people, and it can no longer lose a record by writing two of them into the same row.",
    items: [
      { t: "⚡ Faster, and it stops fighting itself", d: "Saves no longer queue behind each other the way they did when everyone wrote to one spreadsheet. Loading the whole company takes seconds rather than the better part of a minute." },
      { t: "🔐 Your own access, on your own device", d: "Access is per person and per device now, instead of one shared key passed around. A lost phone can be cut off on its own, and every change is recorded against whoever made it." },
      { t: "🔒 Personal details are encrypted", d: "Date of birth, blood type, allergies, other medical conditions, address and next-of-kin details are stored scrambled, so a copy of the database on its own does not reveal them." },
      { t: "📅 Booked appointments no longer disappear", d: "An appointment saved as “not resolved” could be read back as resolved and drop off the dashboard and the parade state. It now stays until you tick it off yourself." },
      { t: "📚 Every BMT record came across", d: "All 6,631 records from the BMT phase were moved and then checked one field at a time against a backup of the old spreadsheet. 2,250 of them had no usable ID or shared one with someone else’s record; each was given its own." },
    ],
  },
  {
    v: 130,
    date: "13 Sep 2026",
    title: "Records stop overwriting each other",
    intro: "Every record you add gets an ID, and the app had been picking those IDs in a way that let two phones land on the same number. When that happened the two records became one: editing one person's entry quietly rewrote someone else's. This release fixes how IDs are made and how records are matched.",
    items: [
      { t: "🆔 No two records share an ID again", d: "IDs used to start from a random number each time you opened the app, so two phones that opened it the same morning could hand out identical IDs all day. They are now built from the exact time plus a random tail, so they cannot clash." },
      { t: "🏥 Editing an entry edits that entry", d: "16 medical and leave records in the system currently share an ID with a different person's record - one medical ID belongs to both a back injury in May and a fever in July. Editing either one used to overwrite the first match. New records can no longer collide this way." },
      { t: "✏️ Edit buttons keep working on new records", d: "The edit and delete buttons on every table now handle the new ID format, so records added from today behave exactly like older ones." },
    ],
  },
  {
    v: 129,
    date: "2 Sep 2026",
    title: "Statuses show the full picture",
    intro: "When someone's MC is extended, it is logged as a second MC starting the day after the first one ends. The parade state used to report only the first one, so the chat read as if they were back days early. Every status display now shows the whole stretch, plus the date they are actually back.",
    items: [
      { t: "🏥 Extended MC reads as one stretch", d: "MC 020726-030726 followed by MC 040726-050726 now prints \"Status: 4D MC (extended) / Duration: 020726 - 050726\" instead of stopping at 030726. Same for LD, Excuses and any custom status - and for two blocks of the same leave type back to back." },
      { t: "🔙 \"Back <date>\" on the strength board", d: "Currently Out of Camp and the Roster's Camp column now say when each person is due back, worked out across every extension, so nobody has to add up the records themselves." },
      { t: "🩹 Recovery tags wait for the real end", d: "The MC+1 / LD+2 recovery tags no longer fire on the day an extension picks up - they start after the whole stretch ends, and show once instead of once per record." },
      { t: "📅 One absence, listed once", d: "Out today / This week no longer lists the same person twice when their leave continues into next week without a gap." },
    ],
  },
  {
    v: 128,
    date: "22 Jul 2026",
    title: "Simpler conduct message + faster status ticking",
    intro: "The conduct chat message now keeps everyone who dropped out in one Fallout list, and the Log Conduct wizard is quicker to fill in for big lists.",
    items: [
      { t: "📋 Report Sick folds into Fallout", d: "The conduct message no longer has a separate Report Sick section. Anyone who reported sick is listed under Fallout with \"(report sick)\" on their reason, and the Fallout count includes them. \"Pending\" is never shown as a status. (The wizard still has separate Report Sick / Fallout inputs - only the copied message changed.)" },
      { t: "✓ Select / deselect all on status", d: "Under the Status Personnel filters there's now Set all: ✓ Not participating / Participating. Filter to a status type first (MC, LD, Excuse …) and it flips just that group." },
      { t: "➕ Add button follows you down", d: "Fallout and Report Sick now have a + Add / + Add group at the bottom of the list too, so you don't have to scroll back up to add another person. Adding a row no longer jumps the view to the top." },
    ],
  },
  {
    v: 127,
    date: "12 Jul 2026",
    title: "Faster saving + never lose a change",
    intro: "Booking out a whole platoon or group used to save one person at a time and could take a minute. Now the whole group saves in one go, and if a save ever fails the app keeps trying on its own.",
    items: [
      { t: "⚡ Group actions save in one shot", d: "Book out / book in a platoon, program or group, or log group leave, and every person is sent together in a single save instead of one slow request each. A 40-person book-out that took ~a minute now finishes in seconds." },
      { t: "🔁 Saves that retry themselves", d: "If a save fails (bad signal, server busy), the app now retries automatically in the background - the status pill shows a countdown - instead of just sitting on \"unsaved\" until you tap Retry." },
      { t: "🔐 Clear \"Sign in again\" prompt", d: "If your access link has expired, the pill now says Sign in again and points you to the Sync tab, instead of looping on Retry forever. Your unsaved changes are kept and pushed once you sign back in." },
      { t: "💾 Unsaved changes survive a refresh", d: "Close the tab or reload with changes still pending and they're remembered exactly, then pushed automatically - no more redoing a bulk edit." },
    ],
  },
  {
    v: 126,
    date: "11 Jul 2026",
    title: "Compare parade states",
    intro: "See exactly what changed between two parade states - who went out, who came back, and what moved - instead of eyeballing two WhatsApp messages.",
    items: [
      { t: "🔀 Compare with previous", d: "In the First/Last Parade modal, tap ⇄ Compare with previous: pick an earlier parade state (or paste one in - other formats work best-effort) and get a card-by-card diff: strength deltas, newly listed, no longer listed, and changes like REPORT SICK → ATTC or an extended MC." },
      { t: "📸 Snapshots save on Copy", d: "Every time you copy a First/Last Parade state it is archived automatically (including your manual edits) to a shared ParadeStates history, so any commander can compare against what was actually sent - even from another phone." },
      { t: "📋 Copy change summary", d: "One tap turns the diff into a plain-text \"changes since last parade\" message for the group chat." },
      { t: "🧭 Compare any two", d: "Generate Report ▾ → 🔀 Compare Parade States compares any two saved or pasted states." },
    ],
  },
  {
    v: 124,
    date: "9 Jul 2026",
    title: "Log Conduct wizard: groups, filters, easier ticking",
    intro: "The Log Conduct wizard now works for any slice of the company, and the Status Personnel checklist is built for thumbs.",
    items: [
      { t: "⦿ Log a conduct for a group", d: "Below the PTP/BMT/Combined buttons there is now a scope dropdown: pick a platoon, group or combined group and the status list + total strength follow it. The scope shows on the attendance table and in the chat-format message." },
      { t: "👆 Tap anywhere on a status row", d: "The whole row toggles not-participating - no more hunting for the tiny checkbox. Rows highlight when ticked." },
      { t: "🔎 Status filters + smarter order", d: "Chips filter the checklist by status type (MC, LD, Excuse …) and by participating vs not. Rows sort needs-attention first, then by severity. Hidden rows still count in the totals." },
      { t: "💤 Fallout / Report Sick by group", d: "+ Add group logs a whole platoon / program / group in one row with one shared reason - it expands to one record per member on save." },
    ],
  },
  {
    v: 123,
    date: "9 Jul 2026",
    title: "One Book Out flow for book-outs and leave",
    intro: "Booking out and logging leave used to be two separate forms for the same idea. Now there is one Book Out flow: say who, out for how long, and why.",
    items: [
      { t: "🚪 One Book Out button everywhere", d: "Dashboard, Roster and the person view all open the same form. \"Today only\" is the classic book-out that books back in automatically tomorrow; \"Date range (leave)\" logs a proper Leave record - no more picking the right form first." },
      { t: "🏥 Appointment book-outs built in", d: "Pick someone with an outside appointment today and the reason is prefilled from the appointment. The one-tap 🚪 Out on the appointment row still works too." },
      { t: "📅 Out / Leave tab shows everything", d: "The renamed Out / Leave tab now also lists today's manual book-outs and manual book-ins above the timeline, so \"who is not here and why\" has a single answer." },
      { t: "↩ Book in vs ✓ Book in anyway", d: "Book in used to mean two different things. Now: Book in simply reverses a book-out, while Book in anyway (with a confirm) counts someone on MC/leave as in camp for today. A manual book-in gets its own ✕ Undo." },
    ],
  },
  {
    v: 121,
    date: "7 Jul 2026",
    title: "IPPT charts that cover IPPT 3 (and beyond)",
    intro: "With IPPT 3 recorded, the old fixed \"IPPT 1 vs IPPT 2\" charts stopped telling the story. The comparison charts now span every conduct.",
    items: [
      { t: "📈 Score Progression", d: "One line per recruit across all IPPTs - green went up, red went down, with the bold company average on top. Missed conducts are bridged, so a 1 → 3 journey still draws." },
      { t: "🔀 Compare any two conducts", d: "The improved/declined scatter now has pair buttons (IPPT 1 → 2, 1 → 3, 2 → 3, …) and defaults to first vs latest. Below it: the most improved recruits and the biggest drops for that pair." },
      { t: "🏅 Award Mix by Conduct", d: "One stacked %-bar per IPPT showing the Fail / Pass / Silver / Gold / Gold★ mix, so tier movement is visible even when different people took each conduct." },
    ],
  },
  {
    v: 114,
    date: "4 Jul 2026",
    title: "Log Leave / Out for a whole group",
    intro: "The Leave / Out form can now cover a slice of the company in one entry, not just one person.",
    items: [
      { t: "👥 Apply to a scope", d: "Pick \"Apply to\" → a platoon, training program, group, or combined group (each shows its recruit count) and one Log creates an entry per recruit." },
      { t: "🙋 Still one-at-a-time when you want", d: "Leave it on \"One person\" for the classic single-recruit entry; editing an entry always stays single." },
    ],
  },
  {
    v: 113,
    date: "3 Jul 2026",
    title: "Book out by group, platoon or program",
    intro: "Booking out and filtering now work on whole slices of the company, not just one recruit at a time.",
    items: [
      { t: "🚪 Scoped book-out", d: "The Book Out picker can book out the whole company, a platoon, a training program, or a group in one tap - recruits already out (MC / leave) are skipped." },
      { t: "⦿ Recruit groups", d: "Create ad-hoc groups that cut across platoons (e.g. Guard Duty) from Roster → ⦿ Groups. Filter the whole app by a group, or book one out on its own." },
      { t: "▣ Combined groups", d: "Mix platoons / programs / groups with + and − to save scopes like \"P4 − Guard Duty\" - tap chips to build, use them as a filter or a book-out scope." },
    ],
  },
  {
    v: 112,
    date: "3 Jul 2026",
    title: "Roster now shows real camp status",
    intro: "The Roster's Camp column used to show a red \"Out\" button on everyone, even recruits who were actually in camp.",
    items: [
      { t: "🏕️ In camp / Out at a glance", d: "Each recruit shows their true camp status - \"In camp\", or \"Out\" with the reason (Medical / Leave / Booked out) - matching the Dashboard exactly." },
      { t: "🔁 Book in / Book out always offers the opposite", d: "The button flips to whatever they're not: an out recruit shows Book In, an in-camp recruit shows Book Out." },
      { t: "💪 Full manual strength control", d: "Book In on someone out on MC/leave counts them present for today (shown as \"In camp · manual\"); Book Out sends anyone out - both reset to their real status the next day." },
      { t: "📋 Parade state stays consistent", d: "Anyone kept in camp is no longer listed under ATTC - their MC/status shows under MEDICAL STATUS marked \"(kept in camp)\" instead." },
    ],
  },
  {
    v: 106,
    date: "2 Jul 2026",
    title: "Welcome to the Cougar Data System",
    intro: "Quick tour of what you can do here. Tap the ☰ menu (phone) or the sidebar (laptop) to switch between sections.",
    items: [
      { t: "📊 Dashboard", d: "Company-wide parade state and fitness at a glance." },
      { t: "👥 Roster & 🔎 Detail", d: "Search any recruit by 4D or name; tap a person for their full medical / IPPT / conduct history." },
      { t: "🏥 Medical & 📅 Leave / Out", d: "Log MCs, statuses, and who's out of camp — this feeds the parade state automatically." },
      { t: "🏃 IPPT · 🥾 Route March · 🪖 SOC", d: "Record and track conduct results and scoring." },
      { t: "🔄 Sync & I/O", d: "Everyone shares one live Google Sheet — changes sync across all devices. Import/export CSV here." },
      "Works on phone and laptop, nothing to install — just open the link.",
    ],
  },
];

// Builds the modal HTML for the given entries (already filtered to what's new).
function renderPatchNotesHtml(entries) {
  return entries.map(function (n) {
    var head =
      '<div style="display:flex;align-items:center;gap:8px;margin:0 0 6px">' +
        '<span class="badge badge-accent">v' + n.v + '</span>' +
        (n.date ? '<span style="color:var(--muted);font-size:12px">' + n.date + '</span>' : '') +
      '</div>' +
      (n.title ? '<h4 style="margin:0 0 4px;color:var(--text)">' + n.title + '</h4>' : '') +
      (n.intro ? '<p style="margin:0 0 10px;color:var(--muted);font-size:13px;line-height:1.5">' + n.intro + '</p>' : '');
    var lis = (n.items || []).map(function (it) {
      if (it && typeof it === "object") {
        return '<li style="margin:0 0 8px;line-height:1.5">' +
          '<strong style="color:var(--text)">' + it.t + '</strong>' +
          (it.d ? '<br><span style="color:var(--muted);font-size:13px">' + it.d + '</span>' : '') +
        '</li>';
      }
      return '<li style="margin:0 0 8px;line-height:1.5;color:var(--muted);font-size:13px">' + it + '</li>';
    }).join("");
    return '<div style="margin:0 0 18px">' + head +
      '<ul style="margin:0;padding-left:18px">' + lis + '</ul></div>';
  }).join("") +
  '<div style="text-align:right;margin-top:4px">' +
    '<button class="btn btn-primary" onclick="closeModal()">Got it</button>' +
  '</div>';
}

// Reads the last-seen version for this device (null if never set / unparseable).
function loadSeenVersion() {
  try {
    var raw = localStorage.getItem(SEEN_VERSION_KEY);
    if (raw == null) return null;
    var n = parseInt(raw, 10);
    return isNaN(n) ? null : n;
  } catch (e) { return null; }
}

function stampSeenVersion() {
  try { localStorage.setItem(SEEN_VERSION_KEY, String(APP_VERSION)); } catch (e) {}
}

// Shows the "What's New" modal if this device hasn't seen the current version.
// Called at the end of bootstrap(), after the first render().
function maybeShowPatchNotes() {
  if (typeof openModal !== "function") return;   // modal infra must be loaded
  var seen = loadSeenVersion();
  // Brand-new device: show only the latest entry (a welcome / overview), not the
  // full history. Returning devices see every entry newer than what they saw.
  var entries = (seen == null)
    ? PATCH_NOTES.slice(0, 1)
    : PATCH_NOTES.filter(function (n) { return n.v > seen; });
  // Stamp regardless, so a version with no notes still advances the marker.
  stampSeenVersion();
  if (!entries.length) return;
  openModal("What's New", renderPatchNotesHtml(entries));
}
