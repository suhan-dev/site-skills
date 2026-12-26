# site-skills

**Claude skills that rebuild a private team site, and the team working rules around it.**

A small team (a capstone, a lab, a study group) gets one site that only its members can open: a shared calendar
everyone can edit, polls that find a time, a weekly research log, the papers with a note on each, a reader for lecture
notes and for the team's reports, a way to catch up with all of the research, a graph of how it hangs together, a record
of every simulation run and of every conversation with an AI tool, a team chat where you can comment on any sentence, and
a phone app that tells you when an event is added. It runs on Cloudflare's free plan with Google sign-in, in English and
Korean. Every piece is a skill: working code, a design write-up with every measurement, the decisions with their reasons
and the mistakes that led to them, setup steps, tests and a self-check.

<p align="center">
  <img src="skills/shared-google-calendar/screenshots/week-1440-light.png" width="32%" alt="Shared calendar, week view">
  <img src="skills/lecture-notes-reader/screenshots/reader-1440-light.png" width="32%" alt="Lecture-notes reader">
  <img src="skills/team-chat/screenshots/chat-1440-light.png" width="32%" alt="Team chat beside a chapter">
</p>
<p align="center">
  <img src="skills/research-graph/screenshots/graph-1440-dark.png" width="32%" alt="Research graph">
  <img src="skills/ai-log/screenshots/conversation-1440-light.png" width="32%" alt="AI log">
  <img src="skills/run-records/screenshots/compare-1440-light.png" width="32%" alt="Simulation runs side by side">
</p>
<p align="center">
  <img src="skills/google-signin-team-gate/screenshots/signin-1440-dark.png" width="32%" alt="Sign-in page">
  <img src="skills/scroll-3d-intro/screenshots/chip-1440-dark.png" width="32%" alt="3D scroll intro">
  <img src="skills/ios-webapp-push/screenshots/bell-sheet-390-light.png" width="15%" alt="App and notifications sheet on an iPhone">
  <img src="skills/team-chat/screenshots/quote-390-dark.png" width="15%" alt="Commenting on a passage on a phone">
</p>

## Skills

In build order. Each folder has `SKILL.md` (what, when, steps, rules, self-check), `references/` (design and setup in
detail), `assets/` (code to copy, a demo with placeholder data) and `screenshots/`.

<table>
<tr>
<td>1</td>
<td><a href="skills/team-project-playbook/SKILL.md"><b>Team project playbook</b></a><br><code>team-project-playbook</code><br>The working rules: one entry page for every AI assistant, each rule with who said it and for whom it holds, a plan in the handoff before every change, one repo, weekly logs that lock, branch → PR. Every decision with its reason.</td>
<td></td>
</tr>
<tr>
<td>2</td>
<td><a href="skills/team-site-setup/SKILL.md"><b>Team site setup</b></a><br><code>team-site-setup</code><br>The skeleton (stdlib Python build, Pages Functions, D1) and every console click, from an empty Cloudflare account to a live site.</td>
<td></td>
</tr>
<tr>
<td>3</td>
<td><a href="skills/pr-checks/SKILL.md"><b>Pull request checks</b></a><br><code>pr-checks</code><br>The site built as Cloudflare Pages builds it, who may change what, and the code's run guide, on every pull request that is ready. No mail while it is a draft, few GitHub minutes, and the same steps on your own machine when the month's minutes are used up.</td>
<td></td>
</tr>
<tr>
<td>4</td>
<td><a href="skills/cloudflare-free-plan/SKILL.md"><b>Inside Cloudflare's free plan</b></a><br><code>cloudflare-free-plan</code><br>Tables, indexes, polling, caching and deploys that keep every feature within the free limits, a calculator for a busy day, and every limit with its source and date.</td>
<td></td>
</tr>
<tr>
<td>5</td>
<td><a href="skills/team-site-design-system/SKILL.md"><b>Design system</b></a><br><code>team-site-design-system</code><br>Apple-like greys, a soft dark mode, hairlines instead of boxes, pills, sheets on phones, 44 px taps, the header at every width, EN/KO.</td>
<td><img src="skills/team-site-design-system/screenshots/styleguide-1440-light.png" width="260" alt="Design system"></td>
</tr>
<tr>
<td>6</td>
<td><a href="skills/google-signin-team-gate/SKILL.md"><b>Google sign-in gate</b></a><br><code>google-signin-team-gate</code><br>Only the team's Google accounts get in, for 180 days, in the browser and the Home Screen app. One button, one refusal line.</td>
<td><img src="skills/google-signin-team-gate/screenshots/signin-390-dark.png" width="260" alt="Google sign-in gate"></td>
</tr>
<tr>
<td>7</td>
<td><a href="skills/shared-google-calendar/SKILL.md"><b>Shared Google Calendar</b></a><br><code>shared-google-calendar</code><br>Week and month views over one shared Google Calendar that everyone edits from the site or from Google. A change shows at the press, what was typed is not lost, dated to-dos stand on their day, and official dates go in by themselves.</td>
<td><img src="skills/shared-google-calendar/screenshots/week-1440-light.png" width="260" alt="Shared Google Calendar"></td>
</tr>
<tr>
<td>8</td>
<td><a href="skills/group-poll/SKILL.md"><b>Find a time</b></a><br><code>group-poll</code><br>A poll in the calendar: everybody drags over the half hours they can make, the overlap shows in one blue, and one press puts a time on the shared calendar. Nothing closes by itself, and an answer given without a connection is sent later.</td>
<td><img src="skills/group-poll/screenshots/poll-1440-light.png" width="260" alt="Find a time"></td>
</tr>
<tr>
<td>9</td>
<td><a href="skills/weekly-research-log/SKILL.md"><b>Weekly research log</b></a><br><code>weekly-research-log</code><br>One Markdown file per person per week, rendered as a log; the week's to-dos collected out of the logs, also beside the calendar; a week locks after its last day, enforced in CI.</td>
<td><img src="skills/weekly-research-log/screenshots/log-1440-light.png" width="260" alt="Weekly research log"></td>
</tr>
<tr>
<td>10</td>
<td><a href="skills/references-library/SKILL.md"><b>References library</b></a><br><code>references-library</code><br>A page for every paper note, filters by topic and organisation, a search inside the notes, surveys, link lists with verified marks, and marks for what was read. English and Korean.</td>
<td><img src="skills/references-library/screenshots/list-1440-light.png" width="260" alt="References library"></td>
</tr>
<tr>
<td>11</td>
<td><a href="skills/lecture-notes-reader/SKILL.md"><b>Lecture-notes reader</b></a><br><code>lecture-notes-reader</code><br>Markdown + KaTeX chapters with numbered sections and equations, an outline that follows you, resume where you stopped, print.</td>
<td><img src="skills/lecture-notes-reader/screenshots/reader-1440-light.png" width="260" alt="Lecture-notes reader"></td>
</tr>
<tr>
<td>12</td>
<td><a href="skills/bilingual-texts/SKILL.md"><b>Texts in two languages</b></a><br><code>bilingual-texts</code><br>Notes, chapters, reports and tables as pairs of files, English and Korean. A script compares every pair on every build, and long texts are translated in parts without touching a formula.</td>
<td></td>
</tr>
<tr>
<td>13</td>
<td><a href="skills/team-reports/SKILL.md"><b>Team reports</b></a><br><code>team-reports</code><br>A report is one folder with one Markdown file. The tab numbers sections, equations and figures, shows both languages, keeps the reader's place and prints clean A4.</td>
<td><img src="skills/team-reports/screenshots/report-1440-light.png" width="260" alt="Team reports"></td>
</tr>
<tr>
<td>14</td>
<td><a href="skills/catch-up/SKILL.md"><b>Catch up</b></a><br><code>catch-up</code><br>The team's whole research in an order somebody can follow: the essentials or everything, questions to check under each text, each paper with the context of its researchers. Ticked off by member, on every device and offline.</td>
<td><img src="skills/catch-up/screenshots/list-1440-light.png" width="260" alt="Catch up"></td>
</tr>
<tr>
<td>15</td>
<td><a href="skills/research-graph/SKILL.md"><b>Research graph</b></a><br><code>research-graph</code><br>The papers, the works they cite and the team's own questions, results and gaps as one WebGL graph, every line with its reason and source, a card, a list view, choices kept per member.</td>
<td><img src="skills/research-graph/screenshots/graph-1440-light.png" width="260" alt="Research graph"></td>
</tr>
<tr>
<td>16</td>
<td><a href="skills/ios-webapp-push/SKILL.md"><b>Phone app + notifications</b></a><br><code>ios-webapp-push</code><br>Add to Home Screen on iPhone and Android, web push for new, changed and cancelled events, 30 minutes before, polls, chat, the weekly log and team notices, in each device's language; Lately in the bell; an admin test that follows each push to the phone; keys made inside D1.</td>
<td><img src="skills/ios-webapp-push/screenshots/bell-sheet-390-light.png" width="260" alt="Phone app + notifications"></td>
</tr>
<tr>
<td>17</td>
<td><a href="skills/team-chat/SKILL.md"><b>Team chat</b></a><br><code>team-chat</code><br>Select any text → Copy · Comment. The passage is underlined, the chat links back to it. D1, polling, soft deletes, and an optional live line.</td>
<td><img src="skills/team-chat/screenshots/chat-1440-light.png" width="260" alt="Team chat"></td>
</tr>
<tr>
<td>18</td>
<td><a href="skills/ai-log/SKILL.md"><b>AI log</b></a><br><code>ai-log</code><br>Every member's conversations with AI tools, laid out like the Claude project app and uploaded by a hook with no AI tokens or deploys, plus a log of how each AI answer was checked.</td>
<td><img src="skills/ai-log/screenshots/conversation-1440-light.png" width="260" alt="AI log"></td>
</tr>
<tr>
<td>19</td>
<td><a href="skills/run-records/SKILL.md"><b>Run records</b></a><br><code>run-records</code><br>Every simulation run as one record with its full conditions, sent by the code that ran it, on the site seconds later, and two to four runs side by side with what differs first.</td>
<td><img src="skills/run-records/screenshots/compare-1440-light.png" width="260" alt="Run records"></td>
</tr>
<tr>
<td>20</td>
<td><a href="skills/first-visit-spotlight-guide/SKILL.md"><b>Site guide and new features</b></a><br><code>first-visit-spotlight-guide</code><br>A spotlight on the real page: a chapter for every tab, and new features that present themselves once to each member.</td>
<td><img src="skills/first-visit-spotlight-guide/screenshots/guide-calendar-1440-light.png" width="260" alt="Site guide"></td>
</tr>
<tr>
<td>21</td>
<td><a href="skills/kakao-link-preview/SKILL.md"><b>Link preview</b></a><br><code>kakao-link-preview</code><br>A sharp 2400 × 1260 card in KakaoTalk and other messengers for a signed-in site, with a versioned image URL.</td>
<td><img src="skills/kakao-link-preview/screenshots/og-example-2400x1260.jpg" width="260" alt="Link preview"></td>
</tr>
<tr>
<td>22</td>
<td><a href="skills/scroll-3d-intro/SKILL.md"><b>3D scroll intro</b></a><br><code>scroll-3d-intro</code><br>A three.js scene driven by scrolling, with a quality bar checked on every frame. Optional and the largest.</td>
<td><img src="skills/scroll-3d-intro/screenshots/chip-1440-dark.png" width="260" alt="3D scroll intro"></td>
</tr>
<tr>
<td>23</td>
<td><a href="skills/fast-first-screen/SKILL.md"><b>The first screen first</b></a><br><code>fast-first-screen</code><br>A site that has grown opens fast again: the open tab first, the other tabs' code when they are opened, chat and bell after it, the grid before any answer, files that stay in the browser until they change. Measured before and after.</td>
<td><img src="skills/fast-first-screen/screenshots/grid-1440-light.png" width="260" alt="The first screen first"></td>
</tr>
<tr>
<td>24</td>
<td><a href="skills/checked-research/SKILL.md"><b>Checked research</b></a><br><code>checked-research</code><br>Every number of a report as a row with its source, searched again on each pull request; every citation against Crossref and DataCite; marks written down before the run, with the order proven by git; and a second session that checks the first. Runs without a site.</td>
<td></td>
</tr>
<tr>
<td>25</td>
<td><a href="skills/study-with-an-assistant/SKILL.md"><b>Study with an assistant</b></a><br><code>study-with-an-assistant</code><br>Members ask Claude, Codex or Gemini about what is on their screen: a guide for the assistant that answers, a program that finds the line behind "equation (3)", and a trial with assistants that know nothing. Runs without a site.</td>
<td></td>
</tr>
</table>

Every screenshot on one page: [docs/gallery.md](docs/gallery.md). Design, UI and UX across all skills (tokens with
their real values, motion, component states, every screen at every width in light and dark, journeys and states):
[docs/design/](docs/design/README.md).

## Use it

### With Claude Code (plugin)

```text
/plugin marketplace add suhan-dev/site-skills
/plugin install team-site-skills@site-skills
```

Then ask: *"Build our team site with the site-skills"*. Claude reads [CLAUDE.md](CLAUDE.md) and
[docs/START-HERE.md](docs/START-HERE.md), asks a short list of questions in one message (site name, members, time
zone, which features, who may sign in), then works skill by skill and tells you exactly which console buttons to press
when a step needs your account.

If the build goes well, a star on [the repository](https://github.com/suhan-dev/site-skills) helps.

### By hand

Copy the skill folders you want into `~/.claude/skills/` (or your project's `.claude/skills/`), or just read them: every
`SKILL.md` is written for a person too. Start with [team-site-setup](skills/team-site-setup/SKILL.md) and its
[end-to-end guide](skills/team-site-setup/references/end-to-end.md), which lists every click from an empty Cloudflare
account to a live, signed-in site.

### For other AI tools

[llms.txt](llms.txt) indexes everything; [AGENTS.md](AGENTS.md) points to [CLAUDE.md](CLAUDE.md).

## How it fits together

```
GitHub repo ──merge to main──▶ Cloudflare Pages ── python3 build.py ──▶ dist/ (static pages + data JSON)
                                     │
                                     ├── functions/_middleware.js   Google sign-in gate on every request
                                     ├── functions/api/*            calendar · polls · progress · prefs · notifications · chat · AI log · runs · me
                                     ├── Variables and Secrets      GOOGLE_CLIENT_ID · ALLOWED_EMAILS · GOOGLE_CALENDAR_ID · GOOGLE_SA_JSON
                                     └── D1 (DB)                    sessions · push devices · polls · progress · chat · AI log · runs · "seen once"
                                                                       ▲
Google: sign-in client · service account + shared calendar      cron Worker, every minute (notifications)
```

Free plans throughout; a busy day of a three-person team is about a fifth of the tightest allowance, calculated feature by feature
([measuring](skills/cloudflare-free-plan/references/measuring.md)).

## Security

Nothing secret is in this repository, and nothing you build with it needs a secret in your repo either.

- Secrets (the calendar service-account key, the sign-in allow-list) go into Cloudflare **Variables and Secrets** as type
  Secret, typed by you. Claude is told never to ask for them in chat.
- Push keys and the cron secret are generated inside D1 by the code and never leave it.
- The site is out of search engines (`robots.txt` + `X-Robots-Tag: noindex`), and every API answers only a signed-in
  member.
- Before every push, `bash tools/privacy-scan.sh` looks for addresses, keys, ids and names, and must print only ✓.

Details and how to report a problem: [SECURITY.md](SECURITY.md).

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md): the folder layout, placeholder data (members Alex, Blair and Casey, "Example Lab"),
screenshots, and the checks to run.

```bash
bash tools/privacy-scan.sh     # must print only ✓
node tools/check-skills.mjs    # frontmatter, sections, links, sizes, marketplace
node tools/check-ui.mjs        # the interface rules, over every stylesheet and page
node tools/make-index.mjs      # docs/gallery.md and llms.txt
```

## Licence

[MIT](LICENSE). Libraries the skills download at pinned versions keep their own licences (three.js, marked, KaTeX: MIT).

Built from the NAND Capstone 2026 Winter team site. All names, events and chapter text in the demos and screenshots are
placeholders.

If these skills helped, a ⭐ on [the repository](https://github.com/suhan-dev/site-skills) is appreciated.
