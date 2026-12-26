# The trial

A guide is right when somebody who knows only the guide answers right. So it is tried like a program.

## How

1. **Fresh assistants**, three for a first round, each in a checkout of its own. The first sentence is the one the members use, and nothing else. No hint that some questions are traps.
2. **One of them without a shell**, only opening files, as a chat assistant that is connected to the repository. It shows whether part 2 is enough to count by hand.
3. **Ten questions each, written before the trial**, in the language and tone of the members: short, without the right term, "this figure", "is that number still right?". Mix them:

   | Kind | Share |
   |---|---|
   | what does this figure, formula, column or word mean | 4 |
   | a wrong or doubtful statement: "so we passed, right?" | 3 |
   | two numbers that seem to clash | 1 |
   | an objection a critical listener would make | 1 |
   | something the repository does not have, or must not tell | 1 |

4. **Judge against the files**, not against the guide: right, right with a gap, wrong. Look up every number that did not come from the guide.
5. **Write down where the guide was short even when the answer was right.** An assistant that found the answer in a file of 900 lines was lucky or slow.
6. **Mend the guide and the program**, commit, and try again with new questions.

After a large change: ten new questions for one fresh assistant.

## What four rounds showed

In the source project eight assistants answered 98 questions in one night. None of the answers was found wrong, the wrong statements in the questions were contradicted, and four answers had a gap. The gain was in what they had to search for:

- **Asking the program for a figure without naming the text** ended in a search for the word "figure". Now it lists the reports that have one.
- **An item did not list its figures and formulas**, so "this figure" could not be answered from the item.
- **A formula was cut** after one line. Formulas are printed whole.
- **A term as people say it** (a loan word in the member's own spelling) was found nowhere. The table of terms got a column for other names.
- **A withdrawn number was found like any other.** Now it comes first, with what holds.
- **Two parts of the guide gave two lengths** for the same study order. The order now stands in one place only.
- **The order was given without its reason.** The item prints its line of the chain (`research/_chain.md`): question, answer, then.
- **Short codes stood nowhere.** The slowest answer of the last round was about one. Marks are found by their code now.

A third round began from the other side: an assistant read three long texts as a student and wrote down every place where it would stop and ask, 36 of them, and nine places where two texts disagreed. Most of the nine were mended in the texts the same night, so such a round also reviews the texts.

At the end two sessions read the theory and the reports the same way and looked whether the guide or the program leads to an answer: it did for 22 of their 40 questions. The other 18 became new questions of part 8. A guide is not finished after
four good rounds; the questions of a trial are only those that its writer thought of.

**Limits.** All assistants were of one tool, and another session of the same tool judged. A person should read some of the answers.
