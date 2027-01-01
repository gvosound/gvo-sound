// The ad campaigns shown on the team-only page at /campaigns/.
// Served only by GET /api/campaigns with the team code (CAMPAIGNS_CODE), never baked into the page.
// To add a campaign: copy one entry, give it a new id, put its videos in /campaigns/media/, push.
// Comments and the team's own ideas live in the form sheet ("Campaign comments", "Campaign ideas"), not here.
//
// status: 'idea' | 'review' | 'ready' | 'running' | 'done'
// ads:    { file, poster, label, for }   file and poster are paths under /campaigns/media/
// checks: [text, done]                   what has to be true before it runs

export const STATUS = {
  idea: 'Idea',
  review: 'Ready for review',
  ready: 'Approved, getting set up',
  running: 'Running',
  done: 'Finished',
};

export const CAMPAIGNS = [
  {
    id: 'girls-night',
    title: 'Girls Night Out',
    tagline: 'Sing It. Shoot It. Keep It.',
    status: 'review',
    summary: 'A 4-hour studio party for birthdays and girls nights: the group records a song with a GVO engineer, a photographer shoots the night, and they leave with the recap.',
    facts: [
      ['Offer', 'The Studio Party package: from $799 for 4 hours, up to 8 guests. Engineer, photographer and recap included. Open to everyone; this ad speaks to girls nights and birthdays.'],
      ['Add-ons', 'Extra guests $40 each, extra hour $150, decor $150–$250, food through a partner, soda or mocktail package about $75, extra edited reel $75, song mixed and ready to post $100.'],
      ['Deposit', '$200 at booking. The balance is due 48 hours before the party.'],
      ['Runs', 'Galentine’s push now through Feb 10 (Galentine’s weekend is Sat Feb 13). After that it runs as the everyday birthday ad.'],
      ['Who sees it', 'Women 21–45 within about 25 miles of Annapolis.'],
      ['Budget', '$15 a day for 14 days to start, about $210. Keep going only if it books.'],
      ['Working means', 'A booking for every $150 or less in ad spend. One $799 party covers the whole first test.'],
    ],
    ads: [
      { file: 'girls-night-20s.mp4', poster: 'girls-night-20s.jpg', label: '20-second cut', for: 'For people who don’t know GVO yet. This is the main ad.' },
      { file: 'girls-night-40s.mp4', poster: 'girls-night-40s.jpg', label: '40-second cut', for: 'For people who already follow GVO or visited the site. It tells the whole story, from the party back to the phone call.' },
    ],
    copy: [
      ['Primary text', 'Her birthday. Her song. Book 4 hours at GVO Sound with your own engineer and a photographer, and leave with the song and the recap. Up to 8 guests, from $799.'],
      ['Headline', 'Girls Night Out at GVO Sound'],
      ['Button', 'Book now → gvosound.com'],
    ],
    checks: [
      ['Price approved by Cory: $799 for up to 8', true],
      ['Studio Party listed in Square with the $200 deposit and add-ons', false],
      ['Booking link for the package on gvosound.com', false],
      ['Written OK from every woman who appears in the ad', true],
      ['Song confirmed as licensed or a GVO artist’s', false],
      ['A game for the package that isn’t a drinking game', false],
      ['Decide on the $749 early-bird price for parties booked by Jan 31 (needs its own end card)', false],
    ],
    notes: 'Nothing with alcohol is in either cut, on purpose. Ads that show drinking are treated as alcohol ads and get held to stricter rules. At the next party, film a wide shot of the lounge before anything is on the table, a birthday moment, the photographer working, and the group hearing their song back.',
    results: '',
  },
  {
    id: 'dirtbike-jersey',
    title: 'Pain Is Temporary Dirtbike Jersey',
    tagline: 'Pain is temporary. Pride is forever.',
    status: 'review',
    summary: 'GVO’s first ad: the GV★SD dirt bike jersey, cut down to 10 seconds with no wheelies or burnouts so Meta approves it.',
    facts: [
      ['Offer', 'The jersey, $65, sizes XS–4XL. Shop online or pick up free at 109 Gibralter Ave.'],
      ['Runs', '7 days to start.'],
      ['Budget', '$10–15 a day, about $70–105 for the test.'],
      ['Working means', 'Jersey sales tracked from the ad link. After 7 days, decide whether to spend more.'],
    ],
    ads: [
      { file: 'jersey-10s.mp4', poster: 'jersey-10s.jpg', label: '10-second cut', for: 'The ad version. The full edit with the stunts still goes up as a regular post.' },
    ],
    copy: [
      ['Primary text', 'Pain is temporary. Pride is forever. The GV★SD dirt bike jersey is out now. Shop online or pull up to 109 Gibralter Ave.'],
      ['Headline', 'Pain Is Temporary Dirtbike Jersey'],
      ['Description', '$65 · Sizes XS–4XL'],
      ['Button', 'Shop now → gvosound.com/shop/pain-is-temporary-dirtbike-jersey'],
    ],
    checks: [
      ['10-second cut with no stunts', true],
      ['Song confirmed as licensed or a GVO artist’s', false],
      ['Written OK from every rider who appears', false],
    ],
    notes: 'Meta doesn’t allow ads that show dangerous driving or stunts outside professional or fictional settings, and a rejection on a new ad account can get the account restricted. That’s why the ad is the clean cut.',
    results: '',
  },
];
