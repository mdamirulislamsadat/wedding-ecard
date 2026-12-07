// ─────────────────────────────────────────────────────────────────────────────
//  EVERYTHING YOU MAY WANT TO CHANGE IS IN THIS FILE.
//  Times are Bangladesh time (+06:00), so countdowns are right for every guest
//  wherever they are.
// ─────────────────────────────────────────────────────────────────────────────

// Two sites are built from this project (addresses are used for the WhatsApp preview):
// the full invitation, Gaye Holud + Wedding Reception (`npm run build` → folder "dist")
export const site = {
  url: 'https://raisa-sudais-wedding-invitation.netlify.app',
  title: 'Raisa weds Sudais',
  description: 'হলুদ সন্ধ্যা · ১৪ অক্টোবর | Wedding Reception · 16 October 2026',
};
// …and the Wedding Reception only, for all other guests: nothing about the Gaye Holud is in it
// (`npm run build:reception` → folder "dist-reception-only")
export const receptionSite = {
  url: 'https://raisa-sudais-wedding-reception.netlify.app',
  title: 'Raisa weds Sudais — Wedding Reception',
  description: 'Wedding Reception · Friday, 16 October 2026 · 7:30 pm · Gulshan Shooting Club, Dhaka',
};

export const events = {
  holud: {
    id: 'holud',
    title: 'রাইসা ও সুদাইস এর হলুদ সন্ধ্যা',
    start: '2026-10-14T19:00:00+06:00',
    end: '2026-10-14T23:00:00+06:00',
    location: 'আন-নূর কনভেনশন হল, আফতাব নগর, বাড্ডা, ঢাকা',
    map: 'https://maps.app.goo.gl/AATxUaLZcsAXhfFi6',
    details: 'লোকেশন: https://maps.app.goo.gl/AATxUaLZcsAXhfFi6',
  },
  reception: {
    id: 'reception',
    title: 'Wedding Reception — Sudais & Raisa',
    start: '2026-10-16T19:30:00+06:00',
    end: '2026-10-16T23:00:00+06:00',
    location: 'Gulshan Shooting Club, Gulshan, Dhaka',
    map: 'https://maps.app.goo.gl/3DgaXhdCUMKnyoT29',
    details: 'Location: https://maps.app.goo.gl/3DgaXhdCUMKnyoT29',
  },
};

// Words shown on the site (not on the cards themselves).
export const text = {
  holud: {
    tap: 'কার্ড খুলতে ট্যাপ করুন',
    units: ['দিন', 'ঘণ্টা', 'মিনিট', 'সেকেন্ড'],
    map: 'লোকেশন দেখুন',               // under the pot icon
    calendar: 'ক্যালেন্ডারে যোগ করুন',   // under the calendar icon
    side: 'হলুদ সন্ধ্যা',                // label under the small Holud card at the side
    during: 'হলুদ সন্ধ্যা চলছে — চলে এসো!',
    after: 'আলহামদুলিল্লাহ, হলুদ সন্ধ্যা সম্পন্ন হয়েছে। পাশে থাকার জন্য তোমাদের ধন্যবাদ।',
  },
  reception: {
    tap: 'Tap the seal to open',
    units: ['Days', 'Hours', 'Minutes', 'Seconds'],
    map: 'View Location',                // under the palki icon
    calendar: 'Add to Calendar',         // under the calendar icon
    side: 'বিয়ের কার্ড দেখুন',            // label under the small wedding card at the side
    during: 'The reception has begun — we’re waiting for you!',
    after: 'Alhamdulillah. Thank you for celebrating with us.',
  },
  skip: 'Skip ›',
  rotate: 'ফোনটি সোজা করে ধরুন · Please hold your phone upright',
};
