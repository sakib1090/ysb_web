import { sectionDef, type NavItem, type Section } from "./cms";

/**
 * Starting content for the CMS. It reproduces the website as it was before the CMS, so turning the CMS on
 * changes nothing visible; from then on every word is edited in the Admin Panel. This is organisational copy,
 * not demo data: it contains no fictional people or figures (live sections pull real records).
 * The website also falls back to these when a page is missing from the database (before migration 0004 runs).
 */
let n = 0;
const sid = () => `s${(++n).toString(36).padStart(5, "0")}`;
const S = (type: string, data: Record<string, unknown>, hidden = false): Section => ({ id: sid(), type, hidden, data: { ...(sectionDef(type)?.defaults ?? {}), ...data } });
const btn = (label: string, href: string, style: "primary" | "outline" = "primary", label_bn?: string) => ({ label, href, style, ...(label_bn ? { label_bn } : {}) });
const app = (a: string, note = "") => S("app", { app: a, note });

export function defaultPages(): { slug: string; title: string; sections: Section[]; seo: { title?: string; description?: string } }[] {
  n = 0;
  return [
    {
      slug: "home",
      title: "Home",
      seo: { title: "", description: "Connecting Bangladesh's next generation of entrepreneurs through community, mentorship, innovation, and opportunity." },
      sections: [
        S("hero", {
          eyebrow: "National Youth Entrepreneurship Platform", eyebrow_bn: "জাতীয় তরুণ উদ্যোক্তা প্ল্যাটফর্ম",
          title: "Where Young Ideas Become Ventures.", title_bn: "যেখানে তরুণদের আইডিয়া হয়ে ওঠে উদ্যোগ।",
          body: "Connecting Bangladesh's next generation of entrepreneurs through community, mentorship, innovation, and opportunity.",
          body_bn: "কমিউনিটি, মেন্টরশিপ, উদ্ভাবন ও সুযোগের মাধ্যমে বাংলাদেশের পরবর্তী প্রজন্মের উদ্যোক্তাদের সংযুক্ত করছি।",
          primaryLabel: "Join the Community", primaryLabel_bn: "কমিউনিটিতে যোগ দিন", primaryHref: "/register",
          secondaryLabel: "Explore Founders", secondaryLabel_bn: "উদ্যোক্তাদের খুঁজুন", secondaryHref: "/founders",
          stats: [{ value: "8", label: "divisions", label_bn: "বিভাগ" }, { value: "64", label: "districts", label_bn: "জেলা" }, { value: "1", label: "national network", label_bn: "জাতীয় নেটওয়ার্ক" }],
          showcase: "live",
        }),
        S("feature_grid", {
          index: "01", eyebrow: "The ecosystem", title: "One platform for every stage of a young founder's journey.",
          body: "From a first idea in a campus club to a verified venture with a national network — YSB brings the pieces together.",
          layout: "tiles", columns: "3", tinted: true,
          items: [
            { icon: "Users", title: "Founder Network", body: "A verified national directory of young founders, with profiles built around ventures, not job titles.", href: "/founders", linkLabel: "Explore" },
            { icon: "School", title: "Campus Network", body: "Entrepreneurship clubs in schools, colleges and universities, each with a faculty advisor and monthly Startup Market.", href: "/campus", linkLabel: "Explore" },
            { icon: "HeartHandshake", title: "Mentorship", body: "Request time from experienced operators. Mentors control their own availability.", href: "/mentors", linkLabel: "Explore" },
            { icon: "Trophy", title: "Startup Awards", body: "An annual national awards programme with published criteria and an independent jury.", href: "/awards", linkLabel: "Explore" },
            { icon: "CalendarDays", title: "Events & Summits", body: "Founder meetups, campus startup days, pitch competitions and the national summit.", href: "/events", linkLabel: "Explore" },
            { icon: "BookOpen", title: "Learning & Development", body: "Practical, bilingual guides and courses — from trade licence to term sheet.", href: "/learn", linkLabel: "Explore" },
          ],
        }),
        S("founders", { index: "02", eyebrow: "Founder discovery", title: "Meet the founders building across Bangladesh.", linkLabel: "Browse all founders", linkHref: "/founders", count: 4, verifiedOnly: true }),
        S("startups", { index: "03", eyebrow: "Startup discovery", title: "Ventures from Teknaf to Tetulia.", body: "A national directory of youth-led businesses, searchable by sector, stage and district.", linkLabel: "Explore the directory", linkHref: "/startups", count: 4, featuredOnly: true }),
        S("campus_network", {
          index: "04", eyebrow: "Campus Network", title: "An entrepreneurship club on every campus.",
          body: "Schools, colleges and universities run YSB clubs with a student executive committee and a faculty advisor. Clubs host monthly Startup Markets and send activity reports to their district coordinator.",
          steps: [
            { title: "Apply", body: "A student organiser and a faculty advisor submit a campus application." },
            { title: "Review", body: "District coordinators review. Schools require institutional approval and safeguarding sign-off." },
            { title: "Launch", body: "Approved clubs get a dashboard for members, events, Startup Markets and reports." },
          ],
          buttons: [btn("Start a campus club", "/campus/apply"), btn("Browse institutions", "/campus", "outline")],
          showChart: true,
        }),
        S("programmes", { index: "05", eyebrow: "Programs", title: "Structured programmes, not one-off events.", linkLabel: "All programmes", linkHref: "/programs", layout: "compact" }),
        S("events", { index: "06", eyebrow: "Upcoming events", title: "Meet in person. Learn together.", linkLabel: "Full calendar", linkHref: "/events", showFlagship: true }),
        S("awards", {
          index: "07", eyebrow: "National Youth Startup Awards", title: "Recognising the ventures shaping Bangladesh's next decade.",
          body: "Twelve categories. Published eligibility rules and judging criteria. An independent jury with conflict-of-interest declarations and an audit trail for every decision.",
          buttons: [btn("Submit a nomination", "/awards/nominate"), btn("Categories & criteria", "/awards", "outline")], showTimeline: true, showCategories: true,
        }),
        S("opportunities", { index: "08", eyebrow: "Opportunities", title: "Grants, accelerators, internships and more.", body: "Curated listings from partners. YSB never guarantees funding or selection.", linkLabel: "See all opportunities", linkHref: "/opportunities", count: 4 }),
        S("stories", { index: "09", eyebrow: "Founder stories", title: "Honest accounts from people building things.", linkLabel: "Read more stories", linkHref: "/stories" }),
        S("impact", { eyebrow: "Impact" }),
        S("cta", {
          title: "Your idea deserves a chance to grow.", title_bn: "আপনার আইডিয়া বেড়ে ওঠার সুযোগ পাওয়ার যোগ্য।",
          body: "Membership is free for young people across Bangladesh. Create a profile, register your venture and join a campus club in minutes.",
          buttons: [btn("Become a Member", "/register", "primary", "সদস্য হোন"), btn("Register Your Startup", "/register?intent=startup", "outline", "আপনার স্টার্টআপ নিবন্ধন করুন")], style: "dark",
        }),
      ],
    },
    {
      slug: "about",
      title: "About YSB",
      seo: { title: "About YSB", description: "Youth Startup Bangladesh is an independent nonprofit building a national youth entrepreneurship ecosystem." },
      sections: [
        S("page_header", { eyebrow: "About YSB", title: "A national, independent home for young founders.", body: "Youth Startup Bangladesh is a nonprofit youth entrepreneurship development, networking and ecosystem-building organisation working across all 8 divisions and 64 districts." }),
        S("mission_vision", {
          missionTitle: "Mission", mission: "To empower young people across Bangladesh with entrepreneurship education, founder networking, mentorship, startup development opportunities, campus programmes and access to the wider business ecosystem.",
          visionTitle: "Vision", vision: "The largest accessible youth entrepreneurship ecosystem in Bangladesh — where every aspiring young entrepreneur can discover opportunities, connect with people, develop ideas, launch ventures and grow businesses.",
        }),
        S("numbered_list", {
          eyebrow: "Our objectives", title: "Ten commitments that shape every programme.",
          items: [
            "Promote entrepreneurship among young people.", "Connect founders and aspiring entrepreneurs nationwide.", "Build a verified directory of young founders and their businesses.",
            "Establish entrepreneurship clubs in schools, colleges and universities.", "Organise national startup competitions and annual awards.", "Provide mentorship, training and startup development support.",
            "Organise founder meetups, summits, networking events and startup expos.", "Connect young founders with investors, mentors, partners and opportunities.",
            "Encourage women entrepreneurship and rural entrepreneurship.", "Build a transparent, inclusive and sustainable startup ecosystem.",
          ].map((text) => ({ text })),
        }),
        S("feature_grid", {
          eyebrow: "Governance & transparency", title: "Independent by design.", body: "YSB is an independent nonprofit initiative. Nonprofit activities are governed separately from any technology or commercial partner.",
          layout: "cards", columns: "3",
          items: [
            { icon: "Scale", title: "Independent governance", body: "A board and advisory council with published terms of reference and conflict-of-interest declarations." },
            { icon: "FileSearch", title: "Transparency", body: "Annual reports, award judging criteria and policies are public." },
            { icon: "Handshake", title: "Partner separation", body: "Partners can sponsor programmes but never influence verification, awards or directory ranking." },
          ],
        }),
        S("team", { eyebrow: "People", title: "Leadership, team & advisory council", emptyText: "Official appointments will be published here." }),
        S("regional_network", { title: "Regional network" }),
        S("partners", { title: "Partners", emptyText: "Partners will be listed here once agreements are signed." }),
      ],
    },
    {
      slug: "programs",
      title: "Programs",
      seo: { title: "Programs" },
      sections: [S("page_header", { eyebrow: "Programs", title: "Structured programmes for every stage." }), S("programmes", { layout: "full" })],
    },
    {
      slug: "trust",
      title: "Verification & trust",
      seo: { title: "Verification & trust" },
      sections: [
        S("page_header", { eyebrow: "Trust & safety", title: "What a verified badge means — and what it doesn't." }),
        S("callout", { icon: "BadgeCheck", tone: "brand", body: "A verified badge appears **only after an authorised YSB administrator approves** the relevant documents. YSB does not certify the legal status, financial credibility or investment-worthiness of any business." }),
        S("table", {
          columns: [{ label: "Verification type" }, { label: "What is checked" }],
          rows: [
            { c1: "Founder identity", c2: "National ID or student ID reviewed by an authorised admin. Documents deleted after decision." },
            { c1: "Business", c2: "Trade licence, RJSC certificate or equivalent reviewed. Does not certify financial performance or legal standing." },
            { c1: "Institution", c2: "Confirmed through official institutional contact." },
            { c1: "Campus club", c2: "Approved application with faculty advisor consent." },
            { c1: "Mentor", c2: "Professional background checked against public sources and references." },
            { c1: "Organisational representative", c2: "Appointment letter from YSB national secretariat." },
          ],
        }),
        S("verification_legend", {}),
      ],
    },
    {
      slug: "contact",
      title: "Contact",
      seo: { title: "Contact" },
      sections: [
        S("page_header", { eyebrow: "Contact", title: "Talk to the YSB team.", body: "Partnerships, campus clubs, media and member support." }),
        S("contact", { showForm: true, items: [{ icon: "Mail", title: "Email", value: "hello@ysb.example" }, { icon: "MapPin", title: "National Secretariat", value: "Dhaka — address to be published" }, { icon: "Clock", title: "Response time", value: "Within 2 working days" }] }),
      ],
    },
    {
      slug: "campus",
      title: "Campus Network",
      seo: { title: "Campus Network", description: "Entrepreneurship clubs in schools, colleges and universities across Bangladesh." },
      sections: [
        S("page_header", { eyebrow: "Campus Network", title: "Entrepreneurship clubs in schools, colleges and universities.", body: "Each club has a student executive committee, a faculty advisor and a monthly Startup Market — and reports to its district coordinator.", dark: true, buttons: [btn("Apply to start a club", "/campus/apply")] }),
        S("feature_grid", {
          layout: "cards", columns: "4",
          items: [
            { icon: "School", title: "Institution profile", body: "Verified institution page with club status and leadership." },
            { icon: "Users", title: "Club management", body: "Members, executive committee and faculty advisor in one place." },
            { icon: "Store", title: "Monthly Startup Market", body: "Applications, approvals, schedules, sales and winners." },
            { icon: "FileCheck2", title: "Activity reports", body: "Monthly reports to the district coordinator." },
          ],
        }),
        app("campus"),
      ],
    },
    { slug: "founders", title: "Founder Directory", seo: { title: "Founder Directory", description: "Search young founders across all 8 divisions and 64 districts of Bangladesh." }, sections: [S("page_header", { eyebrow: "Founder Directory", title: "Find young founders across Bangladesh.", body: "Search by name, venture, district or sector. Contact details are never shown publicly — connect through the platform.", buttons: [btn("Create your founder profile", "/register"), btn("What does “Verified” mean?", "/trust", "outline")] }), app("founders")] },
    { slug: "startups", title: "Startup Directory", seo: { title: "Startup Directory", description: "A national directory of youth-led startups and businesses in Bangladesh." }, sections: [S("page_header", { eyebrow: "Startup & Business Directory", title: "Explore youth-led ventures, from idea stage to established.", body: "Filter by category, stage and location. Featured and verified ventures are marked; verification confirms documents were reviewed, not financial performance.", buttons: [btn("Register your startup", "/dashboard/businesses/new")] }), app("startups")] },
    { slug: "mentors", title: "Mentor Directory", seo: { title: "Mentor Directory", description: "Experienced operators who volunteer time with young founders." }, sections: [S("page_header", { eyebrow: "Mentors", title: "Learn from people who have done it.", body: "Mentors volunteer their time and choose which requests to accept. A request is not a guaranteed session." }), app("mentors")] },
    { slug: "events", title: "Events & Summits", seo: { title: "Events & Summits", description: "Founder meetups, campus startup days, pitch competitions and the National Youth Startup Summit." }, sections: [S("page_header", { eyebrow: "Events & Summits", title: "Meetups, markets, bootcamps and the national summit.", body: "Register in a click. Under-18 participants need guardian consent for in-person events." }), app("events")] },
    { slug: "opportunities", title: "Opportunities", seo: { title: "Opportunities", description: "Grants, accelerators, competitions, internships and training for young founders." }, sections: [S("page_header", { eyebrow: "Opportunities", title: "Grants, accelerators, competitions and jobs.", body: "Save listings to your dashboard and track where you've applied." }), S("app", { app: "opportunities", note: "**Listings are provided by partner organisations.** YSB does not guarantee funding, investment or selection. Always check eligibility on the organiser's own page." })] },
    { slug: "learn", title: "Learning Hub", seo: { title: "Learning Hub", description: "Bilingual guides, courses and templates for young entrepreneurs." }, sections: [S("page_header", { eyebrow: "Learning Hub · Entrepreneurship Academy", title: "Practical lessons, from first idea to first investor.", body: "Short, bilingual guides and courses written for founders building in Bangladesh." }), app("learn")] },
    { slug: "stories", title: "Founder Stories", seo: { title: "Founder Stories", description: "Interviews, journeys and lessons from young founders across Bangladesh." }, sections: [S("page_header", { eyebrow: "Founder Stories", title: "Honest accounts from people building things.", body: "Interviews, journeys, lessons from failure and campus innovation. Community submissions are moderated before publishing.", chips: "story_categories" }), app("stories"), S("cta", { title: "Have a story to share?", body: "Members can submit stories from their dashboard. Our editors review every submission.", buttons: [btn("Pitch a story", "/contact", "outline")], style: "light" })] },
    { slug: "news", title: "News & Announcements", seo: { title: "News & Announcements" }, sections: [S("page_header", { eyebrow: "News", title: "Announcements from YSB." }), app("news")] },
    {
      slug: "awards",
      title: "National Youth Startup Awards",
      seo: { title: "National Youth Startup Awards", description: "Twelve categories, published criteria and an independent jury." },
      sections: [
        S("page_header", { eyebrow: "{award.status} · {award.year} edition", title: "{award.name}", body: "YSB's signature annual programme recognising youth-led ventures from every division. Published eligibility rules, an independent jury and an audit trail for every decision.", dark: true, buttons: [btn("Submit a nomination", "/awards/nominate"), btn("Read the criteria", "#criteria", "outline")] }),
        S("awards_details", {
          categoriesTitle: "Twelve categories for {award.year}", judgingTitle: "How nominations are evaluated", hallTitle: "Past winners",
          principles: [
            { icon: "FileCheck2", title: "Eligibility", body: "Founders aged 16–35; venture operating in Bangladesh; one nomination per category per venture. Under-18 nominees require guardian consent." },
            { icon: "Scale", title: "Independent jury", body: "Jury members see only their assigned nominations and declare conflicts of interest before scoring." },
            { icon: "Gavel", title: "No silent changes", body: "Submitted jury scores are locked. Any administrative correction is logged in the audit trail with a reason." },
            { icon: "ShieldCheck", title: "Verification", body: "Shortlisted ventures go through business verification before finalists are announced." },
          ],
        }),
      ],
    },
  ];
}

const nav = (id: string, label: string, href: string, label_bn?: string, parentId: string | null = null, description?: string): NavItem => ({ id, label, href, parentId, ...(label_bn ? { label_bn } : {}), ...(description ? { description } : {}) });

export const defaultHeader = (): NavItem[] => [
  nav("hfounders", "Founders", "/founders", "উদ্যোক্তা"),
  nav("hstartups", "Startups", "/startups", "স্টার্টআপ"),
  nav("hcampus", "Campus Network", "/campus", "ক্যাম্পাস নেটওয়ার্ক"),
  nav("hevents", "Events", "/events", "ইভেন্ট"),
  nav("hawards", "Awards", "/awards", "অ্যাওয়ার্ড"),
  nav("hopps", "Opportunities", "/opportunities", "সুযোগ"),
  nav("hmore", "More", "#", "আরও"),
  nav("habout", "About", "/about", "আমাদের সম্পর্কে", "hmore", "Mission, governance and team"),
  nav("hmentors", "Mentors", "/mentors", "মেন্টর", "hmore", "Find experienced mentors"),
  nav("hprograms", "Programs", "/programs", "কর্মসূচি", "hmore", "Structured programmes"),
  nav("hlearn", "Learning Hub", "/learn", "লার্নিং হাব", "hmore", "Guides, courses and templates"),
  nav("hstories", "Stories", "/stories", "গল্প", "hmore", "Founder interviews"),
  nav("hnews", "News", "/news", "সংবাদ", "hmore", "Announcements"),
  nav("hcontact", "Contact", "/contact", "যোগাযোগ", "hmore", "Talk to the YSB team"),
];

export const defaultFooter = (): NavItem[] => {
  const col = (id: string, title: string, links: [string, string][]) => [nav(id, title, "#"), ...links.map(([l, h], i) => nav(`${id}${i}`, l, h, undefined, id))];
  return [
    ...col("fexplore", "Explore", [["Founder Directory", "/founders"], ["Startup Directory", "/startups"], ["Mentors", "/mentors"], ["Campus Network", "/campus"], ["Search", "/search"]]),
    ...col("fprograms", "Programs", [["Events & Summits", "/events"], ["National Startup Awards", "/awards"], ["Opportunities", "/opportunities"], ["Learning Hub", "/learn"], ["Start a campus club", "/campus/apply"]]),
    ...col("forg", "Organisation", [["About YSB", "/about"], ["Mission & Vision", "/about#mission"], ["Governance", "/about#governance"], ["Founder Stories", "/stories"], ["News", "/news"], ["Contact", "/contact"]]),
    ...col("fpolicies", "Policies", [["Privacy Policy", "/policies/privacy"], ["Terms of Use", "/policies/terms"], ["Child Safeguarding", "/policies/safeguarding"], ["Code of Conduct", "/policies/code-of-conduct"], ["Community Guidelines", "/policies/community-guidelines"], ["Verification badges", "/trust"]]),
  ];
};

export const defaultProgrammes = () => [
  { name: "Campus Startup Market", audience: "Students", icon: "Store", tag: "Campus", summary: "Monthly markets run by campus clubs. Students sell real products, collect structured feedback and compete for best-seller recognition.", ctaLabel: "Find a campus club", href: "/campus" },
  { name: "Founder Mentorship Programme", audience: "Founders", icon: "HeartHandshake", tag: "Mentorship", summary: "Four months of structured mentorship, matched by stage and sector. Mentors volunteer; matching depends on availability.", ctaLabel: "Find a mentor", href: "/mentors" },
  { name: "Rural & Women Founders Track", audience: "Founders outside Dhaka", icon: "Sprout", tag: "Inclusion", summary: "Bootcamps, peer circles and meetups in every division, designed around local markets.", ctaLabel: "See upcoming meetups", href: "/events" },
  { name: "National Youth Startup Awards", audience: "All ventures", icon: "Award", tag: "Annual", summary: "Annual national recognition across 12 categories with an independent jury.", ctaLabel: "Nominate", href: "/awards" },
  { name: "Entrepreneurship Academy", audience: "Everyone", icon: "GraduationCap", tag: "Learning", summary: "Bilingual courses and templates — business registration to investor readiness.", ctaLabel: "Start learning", href: "/learn" },
  { name: "Delta Pitch & Regional Competitions", audience: "Early-stage teams", icon: "Rocket", tag: "Competitions", summary: "Regional pitch competitions feeding into the national summit.", ctaLabel: "See events", href: "/events" },
];

const list = (points: string[]) => points.map((p, i) => `${i + 1}. ${p}`).join("\n");
export const defaultPolicies = () => [
  { slug: "privacy", title: "Privacy Policy", body: list(["We collect only what is needed to run the platform.", "Email addresses and phone numbers are never public by default.", "Members control the visibility of their profile, education, businesses and connections.", "Data of members under 18 is private by default and never shown in public search.", "You can request export or deletion of your data."]) },
  { slug: "terms", title: "Terms of Use", body: list(["Membership is free and open to young people in Bangladesh.", "You are responsible for the accuracy of your profile and business information.", "YSB may remove content that breaks the Code of Conduct.", "Listings of opportunities are informational; YSB does not guarantee funding or selection."]) },
  { slug: "safeguarding", title: "Child Safeguarding Policy", body: list(["Members under 18 require guardian consent for in-person events.", "Adults cannot send private messages to members under 18.", "School clubs require institutional approval and a named staff safeguarding lead.", "Safeguarding concerns are escalated to a designated safeguarding lead within 24 hours.", "Minors' contact details, home addresses and photos are never published."]) },
  { slug: "code-of-conduct", title: "Code of Conduct", body: list(["Treat every member with respect.", "No harassment, discrimination or unsolicited sales.", "Declare conflicts of interest in awards and mentorship.", "Report concerns through the in-app report button."]) },
  { slug: "community-guidelines", title: "Community Guidelines", body: list(["Connection requests should include context.", "Collaboration requests must be relevant and specific.", "Community-submitted stories are moderated before publishing."]) },
  { slug: "data-retention", title: "Data Retention Policy", body: list(["Inactive accounts are reviewed after 24 months.", "Verification documents are deleted 90 days after a decision.", "Audit logs are retained for 7 years."]) },
];

