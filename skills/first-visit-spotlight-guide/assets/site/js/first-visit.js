// What a member sees first, in order, once the page is up. One thing at a time, never two sheets on top of each other.
//
//   1. In a phone's browser: "Add to Home Screen", at each new visit until the member has opened the installed app on such a
//      phone (ios-webapp-push: push.offerInstall(after)). When it closes, step 3 runs.
//   2. Inside the installed app: the question about notifications, when it opens for the first time (ios-webapp-push:
//      push.welcome()). The guide comes with the next opening.
//   3. The guide once on a computer and once in the installed app; later the features that are new since then (guide.auto).
//
// Nothing of this at an opening that has a goal of its own: a notification or a link led to one event, one message, one text.
//
// "Once the page is up" means 600 ms after load when there is no intro, or 400 ms after the intro ends
// (scroll-3d-intro fires "intro:done"), so nothing pops up over the intro.
//
// firstVisit({ member, guide, offerInstall, appWelcome, standalone, goal })
//   member             the signed-in member id (GET /api/me), or "" when nobody is known yet (then nothing happens)
//   guide              createGuide(...) from guide.js
//   offerInstall(after) → true if it opened the install sheet (and will call after() when it closes), else false
//   appWelcome()       → true if it opened the installed app's own first sheet, else false
//   standalone()       → true inside the installed app
//   goal()             → true when this opening leads to a place of its own
const CAME = location.search; // as the page was opened: the calendar and the chat take their part out of the address once they have read it
export function firstVisit({ member, guide, offerInstall = () => false, appWelcome = () => false,
  standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true,
  goal = () => /[?&](event|date|poll|chat)=/.test(CAME), introDoneEvent = "intro:done" } = {}) {
  if (!member || !guide || goal()) return;
  const welcome = () => { if (!appWelcome()) guide.auto(standalone() ? "app" : "web"); };
  const askOnce = () => { if (!offerInstall(welcome)) welcome(); };
  if (document.documentElement.classList.contains("intro-on")) {
    window.addEventListener(introDoneEvent, () => setTimeout(askOnce, 400), { once: true });
  } else setTimeout(askOnce, 600);
}
