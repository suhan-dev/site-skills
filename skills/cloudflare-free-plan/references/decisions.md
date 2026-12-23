# Decisions

| Chosen | Instead of | Why |
|---|---|---|
| One D1 database for a site, made on first use | migrations run by hand | nobody on a small team runs a migration; a preview and a local run have their tables by themselves |
| Columns are only added | renaming, dropping | the deploy before works on the same rows, so a deploy can be taken back |
| A shared frame for APIs (`memberApi`) | each API with its own checks | the check of the member, the size of a body and the silence about database errors are in one place and tested once |
| Asking with a number | asking for everything | the answer is empty nearly always, and then costs one or two rows |
| A small table beside the big one for "what is new?" | an index on the time of each row | one write more for each change, and the question never touches the big table |
| Asking, with a live line only for the chat | a live line for everything | one thing on the site is worth a second; the rest is as good within a minute, and there is nothing more to run |
| A Durable Object that only passes on | one that also stores the messages | D1 stays the only store, and the site works without the object |
| D1 | KV | KV has 1,000 writes a day and answers with old values |
| D1 | files in the repository, written by a bot | each change would be a commit and a build; there are 500 builds a month |
| Files from the build for what a deploy changes | rows | static data costs no row, and is in the history of the repository |
| `METER` in a header | a page of statistics | it costs nothing, needs no table, and stands beside the request it belongs to |
| Limits written down with a date and a link | limits in the text of each skill | they change; there is one place to put right |
| Fail closed | fail open | the gate is a Function: failing open would show private files to everybody |
| Staying free | a small paid plan | the user's choice; the calculator says when it no longer fits |
