// How the others hear of something: an event, a poll, a message. A site without notifications leaves this file as it is, and
// nothing is sent. The skill ios-webapp-push brings a file of the same name that hands everything on to its lib/push.js; when
// the site has that one already, keep it and do not copy this one over it.
//   on              whether anything is sent (some callers have to read more for it)
//   notifyMembers   (env, item): an item of the team's own tools; its shape stands in ios-webapp-push, lib/push.js
//   notifyCreated   (env, event): an event was added, as Google gave it back
//   notifyChanged   (env, was, is, by): an event was changed, or deleted (is = null), before and after, as Google gives them
export const on = false;
export async function notifyMembers(env, item) {}
export async function notifyCreated(env, event) {}
export async function notifyChanged(env, was, is, by) {}
