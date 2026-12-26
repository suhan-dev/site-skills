# Decisions

What the team that first used the graph chose, what it chose against, and why. The first part holds the team's own decisions,
in the order they were made. The second part holds the choices made when the graph was taken out of that site for this skill.
Where no reason was recorded, the table says so, and what is written there is what the choice gives, not a quote.

## The team's decisions

| Decision | Instead of | Why |
|---|---|---|
| The graph is the first view of its tab; the address of the tab opens it | a progress page or a story first | Not recorded. It is the one view that shows all of the research at once. |
| Every point is a paper of the team's list, an entry of its own (question, result, gap) or a real cited work. Nothing is drawn for effect, not even the smallest point | decorative particles, a cloud of dots for depth, a drawn outline of the shape | The team asked that every point be a real paper, also the smallest, and that the small ones say what to read next. Each point can be pressed and read. |
| The links place the points; no topic has a zone of its own | a sector or an island per topic | Not recorded. What it gives: two papers stand together because they are joined, not because they share a label; colour shows the topic. |
| Papers that share many cited works pull each other, even without a line of their own (`tiesOf` in `graph-shapes.js`) | only the lines that were drawn | Two papers with more than 400 works in common stood at opposite ends of the first picture. A shared work counts 1/(k−1), where k is how many of the team's papers it is joined to; a work joined to more than 30 counts nothing. Two papers are tied when the sum reaches 2. |
| It begins calmly out of the middle: a few hubs first, then one paper out of another along the links, then all. Nothing swings | all points at once; a spring that overshoots | The first look shows where things come from. The numbers were tuned on the graph of another site first and kept. |
| It moves like Obsidian's graph. A held point pulls its neighbours along. Names come with the zoom, large points first. The wheel zooms to the pointer, a flick glides on, and a sideways wheel moves the picture | zoom in steps, a pulled point that snapped back, points that spread out once in a second | The team asked for that graph's feel by name. |
| With reduced motion everything stands at once. In the 3D view the round button does the same; only the earlier 2D view still plays its opening when the button is pressed | the same in both views | Not recorded. This is how the code behaves: `replay()` in `graph-flat.js` starts the opening directly, `enter()` in `graph-space.js` asks for reduced motion first. |
| Small points answer a press from some way off. In the flat view that is 13 px beside the point for a mouse and 22 px for a finger; 30 px is too far | the drawn radius only | The team asked that small points be easier to press. A press beside a lone point means that point; between two, the nearer one answers. |
| The picture cannot be drawn into empty space. Closer in, its edge stops at a margin. The wheel out of a corner ends at the whole picture and no smaller | free panning | The team asked that it never go so far that only empty space is left. |
| A press on nothing lets go of the chosen point, also beside the picture | a choice that stays until the card is closed | Before, a press beside the picture left a point chosen, and that was taken for a fault. |
| Neon is the colour set a newcomer sees. Vivid, Calm and Deep stand beside it | Vivid as the default (the first one); a deeper set as the default (for a few hours) | Some members did not like Vivid. Three candidates were drawn with the real data, and a quieter, deeper set became the default. The same day the team made Neon the default and kept the deeper set as Deep. Why Neon won was not recorded. |
| A member who chose a set by hand keeps it when the default changes | resetting everybody to the new default | Only a choice is stored, never the default (the key stays empty until somebody presses a set). A change of default should not undo what somebody chose. |
| Calm is the six colours of the first graph of papers, a little softer | the cool blue-to-violet ramp that Calm was before | The team asked for those colours back. |
| Deep has its own numbers for light and for dark. Any two of its six colours stay 8 or more apart in OKLab (×100), also for the three kinds of colour blindness (Machado 2009). `test-graph-space.mjs` checks it | one ramp for both themes | A set that is chosen for being quiet must still tell the topics apart. Vivid falls to 1.9 in the same check. |
| On a computer the window on the left stands open until somebody folds it. It holds search, Read next, the topics and entries, view settings with one Set to default, filters and forces | settings behind a menu | The team asked for the settings to stand open, with one button back to the default. The reason was not recorded. |
| Forces are offered for the circle and the sphere only | forces for every shape | A figure of the site's own has its places; forces would pull it out of its shape. |
| When the colour means the year or the number of links, a key says so | a legend at all times | With topic colours the list on the left already is the key. |
| The details open on a card: on the right on a computer, at the bottom on a phone. The card holds the reason and the source of every line, and the way to the note or the report. What is chosen never lies under the card | a tooltip; a separate page | A line exists only with a reason and a source (rule 1 of `research/map/README.md`), so the reader sees both. The picture moves the chosen point out from under the card. |
| On a phone: the circle, the card at the bottom, points at full size | the same shapes as on a computer; smaller points on a small screen | Not recorded for the circle. Full-size points: smaller ones would be harder to press with a finger. |
| "View as a list" shows the same as text | a picture only | For a keyboard, a screen reader, or whoever prefers reading. |
| The earlier flat view stays behind a switch ("Earlier 2D view") | removing it | Not recorded. Its places are fixed by `places.py`, so it is the same at every visit. |
| The look (colour by, flat layout) is kept per member on the server; shape, colour set, sliders and filters on the device | everything on the device | The team asked that the choices be kept per member. Which ones go to the server is how the first site did it; no reason was recorded for the split. |
| The names of the cited works are a second file, fetched when somebody points at one, searches or opens a paper. Both files carry one stamp | one file with everything | The small points are needed at once, their titles rarely. If the site was rebuilt while the page was open, the stamps differ, and the page reloads instead of putting names on the wrong points. |
| A paper with several notes is one point; the other notes lead to it (`alias`) | one point per note | One paper, one place. The card lists the other notes. |
| A line from one of the team's points to a paper needs a source that cites that paper. The weight grows with how often it does | lines drawn from memory | A line with no evidence is not drawn. |
| What to read next is a list kept in `read-next.json`, chosen from the cited works, each with a reason | ranking the cited works in the page | Not recorded. In the first site an assistant chose them from the citation counts and the abstracts, and the list said so. |
| Nothing is calculated while nothing moves; nothing is drawn while another tab is open | an animation loop that always runs | Not recorded; the code states it as a rule. It saves the battery of phones and laptops. |
| One figure of the team's own subject on a computer | two such figures | A second figure, shaped after one of the team's plots, was taken out again. No reason was recorded. |

## Decisions of the port

| Decision | Instead of | Why |
|---|---|---|
| The skill ships the circle and the sphere, and a hook for one figure of the site's own (`addFigure`), with a neutral example: a ring | the first site's figure, a cut-open picture of its own subject | That figure only means something for that subject. A team draws its own; [shapes.md](shapes.md) says how. |
| Progress and Story, the other two views of the first site's tab, are left out | porting them too | They were written around that team's plan and contents. [screen.md](screen.md) says where they would go. |
| Topics, kinds of evidence, the report path, the verification files and the forbidden words live in `research/map/config.json` | lists written into the build and the scripts | Another site changes one file, not four scripts. |
| `basis` takes `measured` where the first site had a word for its own kind of measurement | that word | It names a kind of evidence any field has. |
| `cite-roles.txt` names both notes by id ("later>earlier") | a separate table of citation links that the first site kept | One file less to keep in step. |
| `build_graph.py` is a module of its own that `build.py` imports | the map parts inside one long `build.py` | The skill can be added to a site without editing its build. |
| Only the look of the graph is a per-member choice in `lib/prefs.js` | the first site's prefs, which also held the theme, the guide and Catch up | Those belong to other skills. `CHOICES` takes more. |
| The press tests of the flat view (`test-graph.mjs`) need fewer tries on a small map: `min(k, 2 × papers)` | 60 and 20 tries | The demo has ten papers. Every try must still hit; only the number of tries is smaller. |
