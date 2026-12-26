// Optional: project threads that are taken one by one. A member who has a line here gets only the threads listed here
// onto the AI log (the server refuses every other thread of theirs, lib/conversations.js); members without a line
// switch each thread on in the thread itself, after their own yes (FOR-LLM.md, section F). Leave it empty unless a
// member has many threads and wants to choose them in one place.
// A module and not a .json file, because the Cloudflare Pages build can't read a JSON import. Keep the list valid JSON:
// build_verification.py reads it too.
//   id      the end of the conversation's address on the site: #ai/<member>/<id>
//   member  whose threads these are (an id from site/data/team.json)
//   tool    "claude-code" (a Claude project thread runs Claude Code)
//   project the project's name, shown above its threads
//   thread  the thread's own id (cmsg_…), from the thread's record
// Example: { "id": "heat-model", "member": "alex", "tool": "claude-code", "project": "Heat flow in a rod", "thread": "cmsg_01ExampleThreadIdAbCdEf" }
export default [
];
