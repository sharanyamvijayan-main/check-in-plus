/* Check-in+ · deployment settings
 *
 * liveUrl: address of the optional live AI function (see README, "Live AI demo").
 * Leave it null and the prototype stays fully simulated: nothing leaves the browser.
 * When it's set, a "Live AI (demo)" switch appears in Accessibility > Voice and audio.
 * It is off until someone turns it on.
 */
window.CHECKIN = window.CHECKIN || {};
CHECKIN.config = {
  liveUrl: null, // e.g. 'https://your-project.vercel.app/api/intake'
};
