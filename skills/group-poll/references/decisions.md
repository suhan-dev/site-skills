# Decisions

## Why polls closed by themselves

Both sites that this comes from had polls that "closed too early". It was not one mistake but several, and each now has a check in `test-polls.mjs`.

| What happened | Why | Now |
|---|---|---|
| Somebody put a time on the calendar, and the poll was over for everybody | adding the time and ending the poll were one step | two steps. Adding leaves it open; "End poll with this time" is offered |
| A poll was gone at 9 in the morning of its last day | the server compared days in UTC; midnight there is 09:00 in Seoul | every day is the team's (`lib/days.js`) |
| A poll left the list on the evening of its last day, while the last member was marking | the list held only polls whose last day was not over | it stays for two weeks, below the others, and only stops reminding |
| "End" was pressed by mistake on a phone | one press, beside "Save", and no way back | it asks once more on the button, and "Open again" brings everything back |
| The window shut while somebody was marking | the window closed when the list no longer held the poll, or on a press beside it | it stays and says what happened; a press beside it does nothing while marks are not saved |
| Marks were gone after a reload or without a connection | they were only in the page | they are kept in the browser until the server has them |
| A poll opened again right after its window had closed could not be used | the browser reports the closing of a window late, and the report cleared the poll that was open by then | the report counts only when the window is really shut (→ 1fcc873) |

## Changed since the first version

The ids are commits of the site this was taken from.

| Before | After | Why | Where |
|---|---|---|---|
| Every poll had thirty rows, 9 to 24 | The form asks for the earliest and the latest hour, 9 and 24 at first; polls that are there keep theirs | every poll had all the rows, also one for an evening | ae03654 |
| A wrong title: delete the poll and its answers | The member who asked edits the title while the poll is open | the only way to mend the title took the answers with it | ae03654 |
| Who has not answered: a ring instead of a dot | "Not yet: …" in words under the names | it could only be told from the dots | e0a11f2 |
| A stroke by mistake had to be marked back slot by slot | "Undo" over my grid | a finger that meant to scroll marked or cleared times for good | e0a11f2 |
| "Done" shuts the window | "Close window", apart from "End poll" | "Done" read as if it ended the poll | e0a11f2 |
| The line above the calendar went once a member had answered | It stays, quietly | it is the way to the overlap where the list is far below *(inferred)* | e0a11f2 |
| "New poll" opened at once | It waits for the list and names the open polls | right after opening the site a poll could be running that the page did not know yet *(inferred)* | e0a11f2 |
| The member who asked had to look whether all had answered | One notification when the last answer is in, once per poll | not recorded; the source remembers it in a column, here the key `poll:all:<id>` does | e0a11f2 |
| Save on a weak signal: the answer was gone without a word | It is written into the browser first, sent again by itself, and says "Not saved yet" until it is saved | the member lost the answer and did not hear of it | 4462af1 |
| The last answer to arrive won | The server refuses an answer of another member and one that is older than what the member has saved since | an answer that waited on one device could take the place of a newer one *(inferred)* | 4462af1 |
| An answer to a poll that had ended: an error | It is dropped, and the poll's line says so until it was read | the member would believe that it had counted *(inferred)* | 4462af1 |
| "No time works" did not exist | A button and an answer of its own | not recorded in the commit; the reason that holds here is in the next table | 1262c59 |

## Different from the site it was taken from

| There | Here | Why |
|---|---|---|
| Marks are saved by themselves half a second after a stroke | a Save button; "Close window" saves, too | see the first row below |
| "Undo" at the lower edge of the sheet | over my grid, beside "No time works" | both change my times, and the lower row is full |
| A list of the best times beside the grid, which scrolls under the finger at its edge | the whole grid in view, the overlap in one blue | nothing scrolls, so nothing has to be found by scrolling. Not included here: the list of best times |
| A "Remind" button | one reminder by itself | see below |

## What was chosen

| Chosen | Instead of | Why |
|---|---|---|
| A Save button | saving by itself half a second after a stroke | an answer tells the others something. Half of one would call "everyone has answered" and change the overlap under somebody who is just taking a time |
| "No time works" as an answer of its own, with a button | an empty grid that is saved | an empty grid can also be one that was cleared to begin again, or saved by mistake. The others should know which it is |
| It is sent with the press | waiting for Save | it is a whole answer; there is nothing left to mark |
| Unsaved marks in the browser, for this member | a question "Leave without saving?" | nobody wants to answer that; the marks are simply there again |
| One reminder that comes by itself | a "Remind" button | nobody has to nag, and nobody can do it five times |
| Anybody can end a poll and add a time | only the one who asked | on a small team the one who asked is often not there; ending can be taken back |
| Only the one who asked can delete | anybody | deleting can't be taken back |
| Hours are whole ones and start with 9 to 24 | half hours in the form, or an empty choice | most polls need no other answer, and the grid has half hours anyway *(inferred)*. A poll keeps its hours, so changing the default later is safe |
| Days and hours cannot be changed later | editing them like the title | the answers are marked on them |
| Undo holds one step | a history | it is there for a slip of the finger *(inferred)* |
| An answer waits in the page's own storage | a service worker that sends in the background | the page sends it at the next opening, and needs no worker for it *(inferred)* |
| `age`, a length of time | the device's clock time | a device's clock can be wrong; how long it waited is right all the same |
| Half hours | quarters | fifteen hours of quarters do not fit into a phone's height |
| One string for an answer | a row for each marked slot | 1 row written instead of up to 930 |
| "Cancel" in the New event window has no way back to a poll | the source site's way: "Add to calendar" fills the form in, and cancelling leads back to the poll (551091a) | here the server makes the event with one press, so there is no form to cancel. `newEvent({ onSaved, onCancel })` of the calendar is there for a feature that fills one in |
| Asking every minute, every 8 s while the window is open | a live line | that is soon enough here, and nothing more has to run |
| A poll is part of the calendar | a tab of its own | a time without the calendar beside it is half the question, and tabs are for places people go every day |
| No percent, no names in the grid's cells | "2/3" in each cell | the blue says it at a glance; the names are in the line below |
