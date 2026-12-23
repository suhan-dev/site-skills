// How the others hear of something: an event (shared-google-calendar), a poll (group-poll), a message (team-chat). Those skills
// bring a file of the same name that sends nothing; this one takes its place on a site with notifications.
export { notifyMembers, notifyCreated, notifyChanged } from "./push.js";
export const on = true;
