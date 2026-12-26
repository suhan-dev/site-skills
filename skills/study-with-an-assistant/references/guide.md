# Writing the guide

One file, read by an assistant that has never seen the project, before its first answer. In the source project it grew to about 650 lines in one night; parts 1 to 3 stayed as they were, and parts 6 to 9 took all
the growth, because every trial and every reader brought questions the texts leave open.

| Part | What belongs in | What does not |
|---|---|---|
| 1. How to answer | the steps, the form, the kinds of numbers, the conditions without which a number means nothing, the cases that must not be mixed, the limits | anything about working in the repository |
| 2. From the screen to the file | a row for every address the site has, also for those whose content is only in the database; the rules by which the page numbers | paths that nobody can see on the screen |
| 3. The program | the commands that answer the questions people ask, with an example from your own texts; how to do without a shell | the list of all options |
| 4. The study in twelve lines | sentences that are true one by one | "we plan to" |
| 5. The line of study | for each step what to know before it and where people go wrong | the order itself: it is in `research/catchup.json` and would be wrong here after the next change |
| 6. Terms | only the ones that are mixed up, with what they are mixed up with; short codes; names that mean two things | definitions that stand in `research/WORDS.md` |
| 7. Results as a chain | question, method, number `[row]`, verdict, **what it does not say**; at the end what is still being calculated and which sentence waits for it | the whole report |
| 8. Questions with good answers | numbered questions, three groups; the table of numbers that seem to clash | questions nobody asked |
| 9. What must not be said any more | the old sentence as people would repeat it, in quotation marks, and what holds | the story of how it was found |
| 10. How this file stays right | what to change when a result, a heading or a branch changes | |

## What proved worth its place

- **"State of <date>" and "read it in pieces".** Many tools cut a long output without a word. An assistant that thinks it has read everything is worse than one that knows it has not.
- **An order for small contexts**: parts 1, 2 and 9 first.
- **The table of cases that must not be mixed.** The same quantity has other values in other texts because the case is another one. Without the table an assistant picks one or invents a contradiction.
- **"Numbers that seem to clash".** Members put two pages side by side. The row says why both are right, or which one holds.
- **What a result does not say**, in the same breath as the result. It is what assistants leave out first.
- **Questions that are not about the research**: "what did Blair do this week?" An empty log means that nothing was written down, not that nothing was done.
- **An answer for what must not be told**: the server's address, a password. Say that it is not here on purpose and whom to ask, so the assistant does not go looking.
- **"Check signs, units and arithmetic before you write."** Some answers began with a guess and corrected it two lines later.
- **One question back, now and then.** The items of `catch-up` have questions with answers for it.

## Part 9 in detail

The left column is searched: `where.py` compares the words of a question, and any number in it, with this table and prints a hit before everything else. So write the old sentence with the words and the number people
remember. A sentence leaves the site when it is corrected; it stays in heads, slides and older reports for weeks, and the member asks about exactly that one.

The heading must hold the words "not be said any more"; the program finds the table by them.

## Keeping it right

`where.py --check` finds what can be found by a program: links, headings, addresses, paths, section numbers written before a title, and numbers with a row beside them. The rest needs a reader. In the source project a second session
compared every number and condition of the guide with the result files in the night it was written, and found 25 places to mend; after the next large addition another one found 31. Plan that round. It is **`checked-research`**'s auditor with
the guide as the text.
