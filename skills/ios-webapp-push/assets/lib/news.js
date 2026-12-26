// How the others hear of something: an event (shared-google-calendar), a poll (group-poll), a message (team-chat). Those skills
// bring a file of the same name that sends nothing; this one takes its place on a site with notifications. forgetMembers is
// only here: a caller checks for it (team-chat's DELETE /api/messages takes back what still waits of a deleted message).
export { notifyMembers, notifyCreated, notifyChanged, forgetMembers } from "./push.js";
export const on = true;
