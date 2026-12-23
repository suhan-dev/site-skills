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
| 9:00 to midnight for every poll | choosing the hours | one question less, and students meet in the evening. The poll keeps its hours, so changing the default later is safe |
| Half hours | quarters | fifteen hours of quarters do not fit into a phone's height |
| One string for an answer | a row for each marked slot | 1 row written instead of up to 930 |
| Asking every minute, every 8 s while the window is open | a live line | that is soon enough here, and nothing more has to run |
| A poll is part of the calendar | a tab of its own | a time without the calendar beside it is half the question, and tabs are for places people go every day |
| No percent, no names in the grid's cells | "2/3" in each cell | the blue says it at a glance; the names are in the line below |
