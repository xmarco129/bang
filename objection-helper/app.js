const STORAGE_KEY = "objection-helper-library-v1";

const starterTracks = [
  {
    id: "opening-direct-intro",
    category: "Opening",
    title: "Opening line: direct cold call intro",
    signals: [
      "this is Sarah Elix from Truewind",
      "how is it going",
      "wanted to give you a quick call",
      "you were not expecting my call",
      "how is your day going",
    ],
    keywords: ["opening line", "cold call opener", "direct intro", "pattern interrupt"],
    response:
      "Hey [Name], this is Sarah Elix from Truewind. You were not expecting my call, but I wanted to give you a quick call. How is it going?",
    proof:
      "This keeps the opener clean and conversational without relying on prior outreach that may not have happened.",
    followUp:
      "Reason for the call is I work with CFOs and finance leaders on shortening month-end close by automating manual reconciliations that still happen in spreadsheets today. Was just curious how long month-end close is taking for you right now.",
    tags: ["opener", "cold call", "direct"],
    priority: 5,
  },
  {
    id: "opening-role-based-pain",
    category: "Opening",
    title: "Opening line: role-based pain question",
    signals: [
      "saw you were a CFO",
      "saw you were a controller",
      "is month-end close taking longer than you think it should",
      "is your finance team still doing manual recon in spreadsheets",
      "are there balance sheet reconciliations taking longer than you would like",
    ],
    keywords: ["month-end close", "manual recon", "balance sheet reconciliations", "pain opener"],
    response:
      "Hey [Name], this is Sarah Elix from Truewind AI accounting platform. Saw you were [Title] at [Company]. I work with finance leaders on shortening month-end close by automating the manual reconciliations that still happen in spreadsheets today.",
    proof:
      "Use a pain question they almost have to engage with instead of asking a vague permission-based question.",
    followUp:
      "Is month-end close taking longer than you think it should, or is your finance team still doing manual recon in spreadsheets?",
    tags: ["opener", "pain", "close process"],
    priority: 5,
  },
  {
    id: "pitch-cfo",
    category: "Elevator Pitch",
    title: "Elevator pitch: CFO",
    signals: [
      "I work with CFOs",
      "shorten month-end close",
      "finance leaders",
      "cleaner numbers faster",
    ],
    keywords: ["CFO", "shorten close", "month-end close", "finance leadership"],
    response:
      "I work with CFOs who are trying to shorten month-end close and get cleaner numbers faster by automating the manual accounting work that tends to pile up around reconciliations.",
    proof:
      "For CFOs, keep the value tied to close speed, cleaner reporting, and faster answers for leadership.",
    followUp:
      "How long is close taking for you today, and is speeding that up something you are thinking about right now?",
    tags: ["pitch", "CFO", "value prop"],
    priority: 4,
  },
  {
    id: "objection-just-give-me-the-short-version",
    category: "Priority",
    title: "Just give me the short version",
    signals: [
      "just give me the short version",
      "what is this about",
      "can you be brief",
      "give it to me in 30 seconds",
    ],
    keywords: ["short version", "be brief", "what is this about", "30 seconds"],
    response:
      "Absolutely. The short version is that Truewind helps finance teams close faster by automating the manual reconciliation and workpaper work that usually lives in spreadsheets outside the GL.",
    proof:
      "This keeps you in the live conversation instead of letting the call turn into a deflection for later.",
    followUp:
      "Is close taking longer than it should today, or is there a part of reconciliation that still eats a lot of manual time?",
    tags: ["brush-off", "short version", "deflection"],
    priority: 4,
  },
  {
    id: "pitch-controller-sage",
    category: "Elevator Pitch",
    title: "Elevator pitch: controller on Sage Intacct",
    signals: [
      "we are a Sage Intacct partner",
      "controller in a multi-entity organization",
      "non-profit controller",
      "manual transaction categorization",
      "deposit matching",
      "fixed asset tracking",
    ],
    keywords: ["controller", "sage intacct", "multi-entity", "non-profit", "deposit matching"],
    response:
      "We are actually Sage Intacct partners, and I work with controllers in multi-entity organizations and in the non-profit space. A big thing I hear is there is still a ton of manual effort around transaction categorization, deposit matching, and fixed asset tracking.",
    proof:
      "This version grounds the pitch in a controller's actual workload instead of staying abstract.",
    followUp:
      "Was just curious if that is something you are running into at [Company]?",
    tags: ["pitch", "controller", "sage intacct"],
    priority: 5,
  },
  {
    id: "pitch-finance-leader-general",
    category: "Elevator Pitch",
    title: "Elevator pitch: general finance leader",
    signals: [
      "finance leader",
      "close faster and smoother",
      "transaction categorization",
      "deposit matching",
      "fixed asset tracking",
    ],
    keywords: ["finance leader", "close faster", "manual work", "purview"],
    response:
      "I work with finance leaders who want month-end close to go faster and smoother, and we do that by automating a ton of the manual work like transaction categorization, deposit matching, and fixed asset tracking.",
    proof:
      "Use this when the persona is broad and you need a clean explanation tied to concrete workflows.",
    followUp:
      "Was just curious if that falls under your purview and whether you are running into that at [Company]?",
    tags: ["pitch", "finance leader", "general"],
    priority: 4,
  },
  {
    id: "pitch-short-ai-layer",
    category: "Elevator Pitch",
    title: "Elevator pitch: short version",
    signals: [
      "what does Truewind do",
      "give me the short version",
      "AI-native platform",
      "sits on top of the general ledger",
      "helps with month-end close",
    ],
    keywords: ["short pitch", "AI layer", "general ledger", "reconciling accounts"],
    response:
      "We are an AI-native platform that sits on top of your general ledger and helps with month-end close. We help with the recurring problems that come up with reconciling accounts.",
    proof:
      "This is the fastest clean answer when they just want the headline.",
    followUp:
      "What are you using for your GL today, and where is reconciliation still the most manual?",
    tags: ["pitch", "short", "AI layer"],
    priority: 5,
  },
  {
    id: "objection-budget-reality-check",
    category: "Budget",
    title: "Budget: reality check",
    signals: ["there is no budget", "not in the budget", "we have no budget for this"],
    keywords: ["budget", "no budget", "infinite spend", "would you consider it"],
    response:
      "Can I ask you a potentially dumb question? If budget were not an issue and you had infinite spend, is Truewind something you would actually consider?",
    proof:
      "This helps separate a real budget objection from a value or timing objection.",
    followUp:
      "If the answer is no, what is the bigger blocker: the process itself, the priority, or the current system?",
    tags: ["budget", "qualification", "reality check"],
    priority: 5,
  },
  {
    id: "objection-budget-business-case",
    category: "Budget",
    title: "Budget: empathy plus business case",
    signals: ["we were not planning to spend", "it is not budgeted", "we cannot add something new"],
    keywords: ["budget", "business case", "time savings", "manual effort"],
    response:
      "Totally. A lot of the teams we work with were not planning on spending budget when we first talked either. The only reason they could move forward was that once they saw the clear business case and the amount of time and manual effort they were carrying, the math changed.",
    proof:
      "Budget tends to open up after they see the operating drag, not before.",
    followUp:
      "If we could show a clear reduction in manual work, would it at least be worth a brief conversation?",
    tags: ["budget", "business case", "roi"],
    priority: 4,
  },
  {
    id: "objection-budget-acknowledge",
    category: "Budget",
    title: "Budget: acknowledge and lower pressure",
    signals: ["hard to keep things in budget", "we cannot add anything right now", "new spend is tough"],
    keywords: ["budget", "acknowledge", "brief conversation", "not moving now"],
    response:
      "I get it. It is hard enough to keep items in the budget, let alone get something new in there. I am not saying you need to move forward with anything now, but if you do get to the point where you can see this helping, it might be worth a brief conversation.",
    proof:
      "This lowers pressure when they are reacting to perceived sales process risk more than the product itself.",
    followUp:
      "Would it make sense to at least get an informational look so you know what this would solve if the timing changes?",
    tags: ["budget", "soften", "low pressure"],
    priority: 3,
  },
  {
    id: "objection-not-interested-social-proof",
    category: "Priority",
    title: "Not interested: social proof and credibility",
    signals: ["not interested", "no interest", "we are not interested", "not something we would look at"],
    keywords: ["not interested", "AICPA", "Sage marketplace", "AFSP", "credibility"],
    response:
      "Totally fair. A lot of teams felt the same way initially. We are actually working with organizations like the American Foundation for Suicide Prevention, and we are part of the AICPA accelerator program and the Sage Intacct marketplace.",
    proof:
      "Use this when you need quick credibility on a cold call without sliding into a longer product pitch.",
    followUp:
      "Before I let you go, is that because close is already in a really good place, or just not something you want to spend time on right now?",
    tags: ["not interested", "social proof", "credibility"],
    priority: 5,
  },
  {
    id: "objection-all-good-not-priority",
    category: "Priority",
    title: "We are all set or it is not a priority",
    signals: ["we are all good", "we are all set", "not a priority", "we are good for now"],
    keywords: ["all good", "all set", "not a priority", "root cause"],
    response:
      "Got it. Just curious, is that because month-end close is not taking very long, you are content with the processes you have in place today, or you do not see a high volume of transactions?",
    proof:
      "The goal is to get the real reason instead of accepting a surface-level stall.",
    followUp:
      "Which of those is the main reason right now?",
    tags: ["priority", "status quo", "discovery"],
    priority: 5,
  },
  {
    id: "objection-not-a-priority-dig-in",
    category: "Priority",
    title: "Not a priority: ask permission to dig in",
    signals: ["not a priority", "this is not a priority", "should not be a priority", "not worth time"],
    keywords: ["not a priority", "couple of questions", "worth your time", "dig in"],
    response:
      "Totally fair, and honestly that is what most people say before we dig in a little. I am not here to tell you it should be a priority.",
    proof:
      "This lowers resistance and gives you a cleaner path into discovery instead of arguing with the objection.",
    followUp:
      "Can I just ask you a couple of questions to see if this is even worth your time?",
    tags: ["priority", "permission", "discovery"],
    priority: 5,
  },
  {
    id: "objection-using-another-software",
    category: "Competition",
    title: "Using another software already",
    signals: ["we already use another software", "we already have a tool", "our tech stack is fine", "we are covered there"],
    keywords: ["another software", "tech stack", "already using", "informational look"],
    response:
      "That is great that you are already tackling this. A few of our customers were in the same boat before working with us. They were fairly content with their tech stack, and what many of them did first was take a very informational look at Truewind just to see what is out there.",
    proof:
      "This reframes the next step as low-risk learning rather than a rip-and-replace motion.",
    followUp:
      "If staying lean and becoming more efficient matters as you grow, would it be worth a very exploratory 15 to 20 minutes so I can show what teams with a decent stack already in place ended up doing with Truewind?",
    tags: ["competition", "status quo", "informational look"],
    priority: 5,
  },
  {
    id: "competition-general-summary",
    category: "Competition",
    title: "Competition summary: do the close vs manage or monitor the close",
    signals: [
      "how do you compare generally",
      "what is the difference between Truewind and other close tools",
      "compare Truewind to FloQast and Numeric",
      "general competition",
    ],
    keywords: ["general competition", "do the close", "manage the close", "monitor the close"],
    response:
      "The simplest frame is this: Truewind does the close. FloQast manages the close through task tracking and checklist orchestration. Numeric monitors the close through alerts, visibility, and variance detection.",
    proof:
      "FloQast helps organize work. Numeric helps teams see issues. Truewind focuses on reducing the accounting work itself through reconciliations, workpapers, and journal entries.",
    followUp:
      "Are you mainly trying to track the close better, monitor it better, or actually reduce the accounting work required to complete it?",
    tags: ["competition", "positioning", "summary"],
    priority: 5,
  },
  {
    id: "competitor-difference-general",
    category: "Competition",
    title: "How are you different from other players",
    signals: [
      "how are you different from Botkeeper",
      "how are you different from Basis",
      "how are you different from BlackLine",
      "how are you different from FloQast",
      "how are you different from Numeric",
      "how are you different from Sage",
      "how are you different from QBO",
    ],
    keywords: ["competitors", "different from", "market", "stand out"],
    response:
      "Happy to talk about the other players in the space, what the market looks like, and the things that really make us stand out. The shortest version is that Truewind is built to automate the manual close workflow end-to-end, especially the reconciliation work that finance teams still do outside the GL.",
    proof:
      "A useful frame from your notes is: Truewind does the close, FloQast manages the close, and Numeric monitors the close.",
    followUp:
      "Which tool are you comparing us to most directly right now?",
    tags: ["competition", "market", "differentiation"],
    priority: 5,
  },
  {
    id: "competitor-gl-replacement",
    category: "Competition",
    title: "Difference vs Digits, Puzzle, Rillet, or Campfire",
    signals: [
      "how are you different from Digits",
      "how are you different from Puzzle",
      "how are you different from Rillet",
      "how are you different from Campfire",
      "we want a new general ledger",
    ],
    keywords: ["Digits", "Puzzle", "Rillet", "Campfire", "new GL", "ERP migration"],
    response:
      "ERP migrations are painful, which is why Truewind sits on top of Sage and QuickBooks Online as an automation layer that handles the manual workflow: generating the journal entry, reconciling the account, and posting into the GL. In other words, we automate the close checklist end-to-end.",
    proof:
      "Those tools are building a new GL. If the team explicitly wants to replace Sage or QBO with a brand-new ledger, that is a different project. If they want to keep their GL and automate close, that is where we fit best.",
    followUp:
      "Are you trying to automate close on top of your current GL, or are you actively trying to replace the GL itself?",
    tags: ["competition", "GL", "migration"],
    priority: 5,
  },
  {
    id: "competitor-sage-system-of-record",
    category: "Competition",
    title: "Difference vs Sage close automation",
    signals: [
      "why not just use Sage",
      "Sage already has close automation",
      "we are already on Sage",
      "why do I need Truewind if I have Sage",
    ],
    keywords: ["Sage", "system of record", "execution layer", "external data", "bank accounts"],
    response:
      "Sage's close automation lives inside the GL, but most of the accounting work actually happens outside the GL in bank accounts, donor platforms, payment processors, and brokerage statements. That is the part Truewind automates before the numbers ever reach Sage.",
    proof:
      "The clean positioning is Sage as the system of record and Truewind as the accounting execution layer. Financial systems feed into Truewind, which prepares reconciliations, workpapers, journal entries, and variance explanations, and then Sage stores the final financial records.",
    followUp:
      "Right now, how much of your close depends on data living outside Sage before it gets reconciled and posted?",
    tags: ["competition", "Sage", "system of record"],
    priority: 5,
  },
  {
    id: "competitor-built-in-ai",
    category: "Competition",
    title: "Difference vs built-in AI from Sage or QBO",
    signals: [
      "Sage already has AI",
      "QBO already has AI",
      "what about Sage Close Automation",
      "our ERP is adding AI features",
    ],
    keywords: ["built-in AI", "Sage Close Automation", "QBO AI", "specialized"],
    response:
      "That is fair. The way I would frame it is that Truewind is much more specialized. Built-in AI features can help around the edges, but Truewind is purpose-built for accounting teams and for automating the close workflow, especially the reconciliation work that still spills into spreadsheets.",
    proof:
      "If it helps, an easy mental model is: built-in AI lives inside the GL, while Truewind automates the messy accounting execution work happening across external systems before it gets posted into the GL.",
    followUp:
      "Where are the built-in features still leaving manual review, spreadsheets, or side processes on the team?",
    tags: ["competition", "built-in AI", "specialization"],
    priority: 4,
  },
  {
    id: "competitor-numeric",
    category: "Competition",
    title: "Difference vs Numeric",
    signals: [
      "how are you different from Numeric",
      "we use Numeric",
      "we are looking at Numeric",
      "Numeric comparison",
    ],
    keywords: ["Numeric", "monitoring", "alerts", "variance detection", "close visibility"],
    response:
      "Totally fair. Numeric has built a great monitoring platform. Where Truewind is different is that we focus on automating the accounting work itself: reconciliations, workpapers, and journal entries, so teams can actually reduce close time rather than just track it.",
    proof:
      "Numeric is strong on monitoring, alerts, close visibility, and variance detection. Where it tends to struggle is that accountants still have to build reconciliations manually, workpapers often end up in spreadsheets, and journal entries are still prepared by the finance team.",
    followUp:
      "Are you mainly looking for better close visibility, or are you trying to reduce the actual accounting work required to complete close?",
    tags: ["competition", "Numeric", "monitoring"],
    priority: 5,
  },
  {
    id: "competitor-floqast",
    category: "Competition",
    title: "Difference vs FloQast",
    signals: [
      "how are you different from FloQast",
      "we use FloQast",
      "we are looking at FloQast",
      "FloQast comparison",
    ],
    keywords: ["FloQast", "close management", "task tracking", "checklists", "workpapers"],
    response:
      "The cleanest way to say it is: FloQast manages the close, Truewind does the close. FloQast is built primarily for task management and checklist orchestration, while Truewind focuses on automating the accounting work itself.",
    proof:
      "FloQast wins on brand maturity, ERP integrations, and standardizing close checklists for larger teams. But it does not reduce the accounting work required: reconciliations still get built manually, workpapers still live outside the system, and journal entries still need to be prepared by the team.",
    followUp:
      "How much of your close is actually automated today versus simply tracked, and are reconciliations still being built in spreadsheets?",
    tags: ["competition", "FloQast", "close management"],
    priority: 5,
  },
  {
    id: "objection-building-in-house",
    category: "In-House Build",
    title: "We are building this ourselves",
    signals: ["we are building on our own", "we are building this in house", "we are making our own AI tools"],
    keywords: ["build vs buy", "in house", "custom", "AI tools"],
    response:
      "That makes sense. With how many AI tools are out there right now, I hear that from most companies we work with. They are all trying to modernize with the best tools possible. You absolutely should be considering your own build. What I would propose is meeting with us so you can see how a generalized AI or automation builder compares with something customized for accounting teams and month-end close.",
    proof:
      "This keeps you from fighting the instinct to build internally while still making the case for a side-by-side evaluation.",
    followUp:
      "Worst case, you get a couple of ideas to play around with. Would it be worth a quick look so you are in a better position to make the build-versus-buy decision and see how that would speed up month-end close?",
    tags: ["build vs buy", "in house", "AI"],
    priority: 5,
  },
  {
    id: "objection-not-ready-buttoned-up",
    category: "Timing",
    title: "Not ready now, we need to get buttoned up first",
    signals: ["not ready right now", "we need to get everything buttoned up", "things are too messy right now"],
    keywords: ["not ready", "buttoned up", "messy", "close chaos"],
    response:
      "Totally get it. Honestly, that is exactly why I reached out. That is usually when teams find us most helpful. The chaos of trying to close while things are still messy is kind of what we are built for.",
    proof:
      "You are repositioning the mess as the reason to look now, not the reason to wait.",
    followUp:
      "I am not asking you to kick off a formal sales cycle, but would it be useful if I showed you how a couple of customers used Truewind to get buttoned up faster?",
    tags: ["timing", "messy close", "not ready"],
    priority: 5,
  },
  {
    id: "objection-never-right-time",
    category: "Timing",
    title: "There is never a right time",
    signals: ["timing is bad right now", "circle back later", "never a good time", "call me next quarter"],
    keywords: ["timing", "later", "next quarter", "never right time"],
    response:
      "That is fair. The thing I hear a lot is that teams keep waiting for the right moment and close just keeps taking the same amount of time.",
    proof:
      "This gently challenges the stall without sounding combative.",
    followUp:
      "Would it be unreasonable to take a quick look now so you can decide whether this is actually worth revisiting later?",
    tags: ["timing", "stall", "later"],
    priority: 4,
  },
  {
    id: "social-proof-time-savings",
    category: "Social Proof",
    title: "Customers said the same thing at first",
    signals: ["we are not sure", "not ready", "I do not know if this is worth it", "we already tried automation"],
    keywords: ["customers said same thing", "time savings", "manual work", "surprised"],
    response:
      "A lot of our customers said the exact same thing when they first spoke with us, but once they saw the time savings firsthand, they were genuinely surprised that these automations were taking 10 to 20 hours of manual work a week off their plate.",
    proof:
      "Use this when you need believable social proof tied to labor savings.",
    followUp:
      "If there were even a chance you could take that kind of manual work off the team, would it be worth a short look?",
    tags: ["social proof", "time savings", "manual work"],
    priority: 4,
  },
  {
    id: "social-proof-forward-leaning-teams",
    category: "Social Proof",
    title: "Forward-leaning teams are already exploring this",
    signals: [
      "what are other teams doing",
      "is anyone actually using AI for close",
      "we have not looked at AI yet",
      "what are peers doing",
    ],
    keywords: ["forward-leaning teams", "competitors", "AI for close", "peers"],
    response:
      "Some of the most forward-leaning finance teams we speak with are starting to automate parts of close with AI. A few of the teams we are working with in your space have already started doing this with Truewind.",
    proof:
      "This works best when you want to create urgency without overclaiming.",
    followUp:
      "Curious if this has come up internally for you yet, or if you have explored it at all?",
    tags: ["social proof", "urgency", "AI adoption"],
    priority: 4,
  },
  {
    id: "close-informational-look",
    category: "Meeting Close",
    title: "Close: informational look",
    signals: ["what are you asking for", "what is the next step", "I do not want a sales cycle", "just send time"],
    keywords: ["informational look", "15 minutes", "20 minutes", "simple workflows"],
    response:
      "What if we found 15 to 20 minutes when I am not calling you out of the blue, and I could just show you a couple of our simple workflows like transaction coding and a few other examples? Then you can tell me if it makes sense to spend any more time on this.",
    proof:
      "This is the cleanest low-pressure close in your notes because it reduces commitment and defines the meeting clearly.",
    followUp:
      "What do you think about finding 20 minutes at the end of the week so I can show you a couple of those workflows?",
    tags: ["close", "meeting", "informational look"],
    priority: 5,
  },
  {
    id: "close-booking-details",
    category: "Meeting Close",
    title: "Booking details and guardrails",
    signals: ["let us book something", "follow up with me", "reach out later", "let's find time"],
    keywords: ["two weeks out", "accept on the call", "get time locked", "calendar"],
    response:
      "Keep the meeting within two weeks and ideally get the time locked while you are still on the call.",
    proof:
      "The goal is to avoid vague follow-up promises and leave the call with an actual next step on the calendar.",
    followUp:
      "Does [day/time] work while I have you, or is there another slot in the next week or two that is better?",
    tags: ["close", "booking", "process"],
    priority: 4,
  },
  {
    id: "discovery-fit-team-and-revenue",
    category: "Discovery",
    title: "Discovery: team size and revenue fit",
    signals: ["how do you qualify", "who is a fit", "tell me about your team", "what does the finance team look like"],
    keywords: ["how many accountants", "annual revenue", "30 to 100M", "team size"],
    response:
      "If the conversation is flowing, ask how many accountants are on the team and whether they are roughly in the $30M to $100M revenue range. You can frame the revenue question softly: I know this is delicate and I am not trying to pry, but customers we work with tend to be in that ballpark.",
    proof:
      "Your notes flag 5 to 10 accountants as a strong target, with 2 to 3 as the rough minimum.",
    followUp:
      "How many accountants are on your team today, and are you roughly in that revenue range?",
    tags: ["discovery", "qualification", "team size"],
    priority: 4,
  },
  {
    id: "discovery-fit-gl-and-industry",
    category: "Discovery",
    title: "Discovery: GL and industry fit",
    signals: ["what systems do you use", "what GL do you use", "what industry are you in"],
    keywords: ["QuickBooks", "Sage Intacct", "NetSuite", "SAP", "non-profit", "family office", "real estate"],
    response:
      "Ask what GL they use and what industry they are in. QuickBooks and Sage Intacct are strongest fits, with NetSuite and SAP still workable. Priority verticals from your notes are non-profit, family office, and real estate, with media, entertainment, and tech also good.",
    proof:
      "This helps you qualify without making the conversation feel like a form.",
    followUp:
      "What GL are you on today, and what industry does the business sit in?",
    tags: ["discovery", "GL", "industry"],
    priority: 4,
  },
  {
    id: "discovery-close-volume-pain",
    category: "Discovery",
    title: "Discovery: transaction volume, close time, and pain",
    signals: ["how many transactions", "how long does close take", "what is the pain point", "where is the pain"],
    keywords: ["200 plus transactions", "month-end close", "pain point", "manual work"],
    response:
      "Ask how many transactions they process per month, how long month-end close takes, and what the biggest pain point is in the process. Your notes suggest 200 plus transactions per month is a helpful threshold.",
    proof:
      "This gets you to the operational drag that makes the rest of the pitch land.",
    followUp:
      "How many transactions are you seeing each month, how long is close taking, and what part of the process is the biggest headache?",
    tags: ["discovery", "close time", "pain"],
    priority: 5,
  },
  {
    id: "discovery-when-books-actually-close",
    category: "Discovery",
    title: "Discovery: when do the books actually close",
    signals: ["when do your books close", "when are numbers finalized", "when do you have clean numbers"],
    keywords: ["books close", "clean finalized numbers", "month-end timing", "numbers ready"],
    response:
      "Just out of curiosity, when do your books actually close each month? Like, when does your team actually have clean, finalized numbers?",
    proof:
      "This gets specific fast and surfaces whether close speed is really a pain point or just a talking point.",
    followUp:
      "And has that timing been pretty consistent, or does it slip depending on the month?",
    tags: ["discovery", "close timing", "numbers ready"],
    priority: 5,
  },
  {
    id: "discovery-manual-work-labor-cost",
    category: "Discovery",
    title: "Discovery: labor cost of manual work",
    signals: [
      "10 to 20 hours a week on categorization",
      "manual work labor cost",
      "25 to 30K a year in labor",
      "staff accountant manual work",
    ],
    keywords: ["transaction categorization", "10 to 20 hours", "25 to 30K", "manual labor cost"],
    response:
      "What we usually find with companies at your stage is there is a staff accountant putting in somewhere between 10 and 20 hours a week just on transaction categorization or a similar level of manual work.",
    proof:
      "When you add that up, it tends to run around $25K to $30K a year just in labor. This anchors the cost of the current process before the conversation turns to software spend.",
    followUp:
      "Does that feel in the ballpark for your team, or is it more or less?",
    tags: ["discovery", "labor cost", "manual work"],
    priority: 5,
  },
  {
    id: "discovery-redeploy-accountant-time",
    category: "Discovery",
    title: "Discovery: what would they do with that time back",
    signals: ["if that 15 hours disappeared", "what would the accountant work on instead", "time back question"],
    keywords: ["15 hours a week", "time back", "redeploy work", "accountant focus"],
    response:
      "If that 15 hours a week just disappeared, like someone else handled it, what would that accountant actually work on instead?",
    proof:
      "This turns time savings into business value and gets them to describe higher-value work in their own words.",
    followUp:
      "Is that more analysis, tighter reporting, cleaner close, or just catching up on work that keeps getting pushed?",
    tags: ["discovery", "time back", "value"],
    priority: 5,
  },
  {
    id: "discovery-board-investor-friction",
    category: "Discovery",
    title: "Discovery: board or investor friction from slow close",
    signals: ["board update before numbers were ready", "investor ask before numbers were ready", "friction from close timing"],
    keywords: ["board update", "investor ask", "close timing", "numbers not ready"],
    response:
      "Has the close timing ever created any friction, like with a board update or an investor ask that came in before your numbers were ready?",
    proof:
      "This links operational close delay to executive pain, which usually matters more than the bookkeeping task itself.",
    followUp:
      "How often does that happen, and who feels that pressure the most when it does?",
    tags: ["discovery", "board", "investors"],
    priority: 5,
  },
  {
    id: "discovery-deeper-workflow",
    category: "Discovery",
    title: "Discovery: deeper workflow questions",
    signals: ["we are engaged", "tell me more", "what else would you want to know", "how do you go deeper"],
    keywords: ["coding transactions manually", "reconciling revenue", "payroll reconciliation", "Bill.com", "Stripe", "Amazon"],
    response:
      "If they are engaged, go deeper: Are you coding transactions manually? Reconciling revenue against bank statements manually? What is the team spending hours doing manually? Any payroll reconciliation issues? Is Sage connected to Bill.com, Amazon, or Stripe? Are you already using AI in day-to-day work?",
    proof:
      "These questions expose where the manual close burden is actually concentrated.",
    followUp:
      "Which of those manual workflows is costing the team the most time today?",
    tags: ["discovery", "workflow", "manual reconciliation"],
    priority: 5,
  },
  {
    id: "discovery-expense-management-context",
    category: "Discovery",
    title: "Discovery: Brex or Ramp context",
    signals: ["we use Brex", "we use Ramp", "expense categorization is already automated", "cards are already coded"],
    keywords: ["Brex", "Ramp", "review process", "Excel sheets", "accruals"],
    response:
      "If they mention Brex or Ramp, ask whether there is still a review process on top of that, whether there are still Excel sheets or reconciliations to deal with, and whether there are accruals to manage.",
    proof:
      "Auto-categorized card spend does not mean the close is actually automated.",
    followUp:
      "Even with Brex or Ramp in place, where is the team still touching spreadsheets, reconciliations, or accruals?",
    tags: ["discovery", "expense management", "Brex", "Ramp"],
    priority: 4,
  },
  {
    id: "value-prop-core-explanation",
    category: "Value Prop",
    title: "What Truewind does",
    signals: ["what does Truewind do", "how does Truewind work", "what do you actually automate"],
    keywords: ["AI layer", "general ledger", "close books faster", "reconciliation", "transaction coding", "amortization"],
    response:
      "We are an AI layer that sits on top of your general ledger to help you close books faster. The big thing we help with is reconciliation. We cover the basics like transaction coding, matching deposits, and amortizing prepaids, but where people get a ton of value is in automating or near-automating the reconciliation process.",
    proof:
      "This is your cleanest core explanation and should be one of the highest-priority cards in the library.",
    followUp:
      "What do you use for your GL today, and where is reconciliation still the most manual?",
    tags: ["value prop", "core", "reconciliation"],
    priority: 5,
  },
  {
    id: "value-prop-common-pain-points",
    category: "Value Prop",
    title: "Pain points Truewind solves",
    signals: ["what problems do you solve", "where do customers get value", "what is the pain you fix"],
    keywords: ["chaotic Excel sheets", "manual data entry", "prepaids", "fixed assets", "analysis work"],
    response:
      "The common pain points are chaotic Excel sheets with data scattered everywhere, too much manual data entry, accountants being stuck on menial work instead of analysis, and prepaid or fixed asset schedules being tracked manually every month.",
    proof:
      "This gives you language to mirror back when they describe a messy close process.",
    followUp:
      "Which of those sounds most like your team right now?",
    tags: ["value prop", "pain points", "Excel"],
    priority: 4,
  },
  {
    id: "value-prop-human-judgment",
    category: "Value Prop",
    title: "Human judgment should not be stuck in categorization",
    signals: [
      "the accountant knows the business really well",
      "manual categorization versus judgment",
      "where should accounting expertise go",
    ],
    keywords: ["human judgment", "categorization", "accounting expertise", "higher-value work"],
    response:
      "The thing is, your accountant actually knows your business really well. They know context that no tool does. The question is just whether that expertise is best spent on categorization, or on things that actually need human judgment.",
    proof:
      "This reframes the conversation away from replacement and toward using the team's expertise where it matters most.",
    followUp:
      "If you could take that repetitive work off their plate, where would you want that judgment to show up instead?",
    tags: ["value prop", "human judgment", "accountant leverage"],
    priority: 5,
  },
  {
    id: "value-prop-cfo-outcomes",
    category: "Value Prop",
    title: "What CFOs actually care about",
    signals: ["why does a CFO care", "what is the executive value", "what matters to leadership"],
    keywords: ["board meetings", "exec meetings", "faster insights", "close speed", "narrative"],
    response:
      "What CFOs tend to care about is getting the narrative from their controller quickly so they can prep for board and exec meetings, getting numbers fast enough to share insights with leadership, and being able to answer questions responsively. The key metric is close speed because faster close means more responsive insight.",
    proof:
      "Use this when you need to connect operational accounting pain to executive impact.",
    followUp:
      "How important is faster close to the way your leadership team consumes financial insight today?",
    tags: ["CFO", "outcomes", "leadership"],
    priority: 4,
  },
];

const state = {
  library: [],
  filteredTracks: [],
  searchQuery: "",
  activeCategory: "All",
  selectedTrackId: null,
  importMessage: "Truewind library is loaded by default.",
};

const schemaCandidates = {
  category: ["category", "bucket", "type"],
  title: ["title", "objection", "objection title", "name"],
  signals: ["signals", "trigger phrases", "what they said", "prospect said", "listen for"],
  keywords: ["keywords", "search terms", "phrases"],
  response: ["response", "talk track", "answer", "script"],
  proof: ["proof", "proof point", "example", "credibility", "why it matters"],
  followUp: ["followup", "follow up", "close question", "next question", "question"],
  tags: ["tags", "labels"],
  priority: ["priority", "rank", "importance"],
};

const searchInput = document.querySelector("#searchInput");
const clearSearchBtn = document.querySelector("#clearSearchBtn");
const categoryFilters = document.querySelector("#categoryFilters");
const resultsMeta = document.querySelector("#resultsMeta");
const resultsList = document.querySelector("#resultsList");
const detailView = document.querySelector("#detailView");
const summaryCards = document.querySelector("#summaryCards");
const importInput = document.querySelector("#importInput");
const importBtn = document.querySelector("#importBtn");
const exportBtn = document.querySelector("#exportBtn");
const clearImportBtn = document.querySelector("#clearImportBtn");
const importStatus = document.querySelector("#importStatus");
const loadStarterBtn = document.querySelector("#loadStarterBtn");
const resetLibraryBtn = document.querySelector("#resetLibraryBtn");
const fileInput = document.querySelector("#fileInput");
const exampleRow = document.querySelector("#exampleRow");

initialize();

function initialize() {
  loadLibrary();
  bindEvents();
  render();
}

function bindEvents() {
  searchInput.addEventListener("input", () => {
    state.searchQuery = searchInput.value;
    syncSelectionToVisibleResults();
    render();
  });

  clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    searchInput.value = "";
    syncSelectionToVisibleResults();
    render();
    searchInput.focus();
  });

  importBtn.addEventListener("click", () => {
    try {
      const imported = dedupeTracks(parseImport(importInput.value));
      if (!imported.length) {
        throw new Error("No valid talk tracks found in the pasted content.");
      }
      state.library = imported;
      state.activeCategory = "All";
      state.searchQuery = "";
      state.selectedTrackId = imported[0].id;
      state.importMessage = `Imported ${imported.length} talk tracks.`;
      searchInput.value = "";
      saveLibrary();
      render();
    } catch (error) {
      state.importMessage = error.message;
      renderImportStatus();
    }
  });

  exportBtn.addEventListener("click", () => {
    const payload = JSON.stringify(state.library, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "objection-library.json";
    anchor.click();
    URL.revokeObjectURL(url);
    state.importMessage = `Exported ${state.library.length} talk tracks to JSON.`;
    renderImportStatus();
  });

  clearImportBtn.addEventListener("click", () => {
    importInput.value = "";
    fileInput.value = "";
  });

  loadStarterBtn.addEventListener("click", () => {
    state.library = cloneStarterTracks();
    state.searchQuery = "";
    state.activeCategory = "All";
    state.selectedTrackId = state.library[0]?.id || null;
    searchInput.value = "";
    state.importMessage = "Truewind library loaded.";
    saveLibrary();
    render();
  });

  resetLibraryBtn.addEventListener("click", () => {
    state.library = cloneStarterTracks();
    state.searchQuery = "";
    state.activeCategory = "All";
    state.selectedTrackId = state.library[0]?.id || null;
    searchInput.value = "";
    importInput.value = "";
    fileInput.value = "";
    state.importMessage = "Library reset to starter set.";
    saveLibrary();
    render();
  });

  fileInput.addEventListener("change", async (event) => {
    const [file] = event.target.files || [];
    if (!file) {
      return;
    }
    importInput.value = await file.text();
  });

  categoryFilters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) {
      return;
    }
    state.activeCategory = button.dataset.category;
    syncSelectionToVisibleResults();
    render();
  });

  resultsList.addEventListener("click", (event) => {
    const card = event.target.closest("[data-track-id]");
    if (!card) {
      return;
    }
    state.selectedTrackId = card.dataset.trackId;
    render();
  });

  exampleRow.addEventListener("click", (event) => {
    const button = event.target.closest("[data-example]");
    if (!button) {
      return;
    }
    state.searchQuery = button.dataset.example || "";
    searchInput.value = state.searchQuery;
    syncSelectionToVisibleResults();
    render();
    searchInput.focus();
  });

  detailView.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy]");
    if (!button) {
      return;
    }
    const track = getSelectedTrack();
    if (!track) {
      return;
    }
    const payloads = {
      response: track.response,
      followUp: track.followUp,
      full: buildFullTrackCopy(track),
    };
    await copyText(payloads[button.dataset.copy], button);
  });

  document.addEventListener("keydown", (event) => {
    const tagName = document.activeElement?.tagName || "";
    const isTypingField = tagName === "INPUT" || tagName === "TEXTAREA";

    if (event.key === "/" && !isTypingField) {
      event.preventDefault();
      searchInput.focus();
    }

    if (
      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
      state.filteredTracks.length &&
      (document.activeElement === searchInput || !isTypingField)
    ) {
      event.preventDefault();
      moveSelection(event.key === "ArrowDown" ? 1 : -1);
      render();
    }

    if (event.key === "Escape" && document.activeElement === searchInput) {
      state.searchQuery = "";
      searchInput.value = "";
      syncSelectionToVisibleResults();
      render();
    }
  });
}

function loadLibrary() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    state.library = dedupeTracks(cloneStarterTracks());
    state.selectedTrackId = state.library[0]?.id || null;
    return;
  }

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length) {
      state.library = dedupeTracks(parsed.map(normalizeTrack).filter(Boolean));
      state.selectedTrackId = state.library[0]?.id || null;
      state.importMessage = "Loaded saved library from this browser.";
      return;
    }
  } catch (error) {
    console.warn("Failed to read saved library", error);
  }

  state.library = dedupeTracks(cloneStarterTracks());
  state.selectedTrackId = state.library[0]?.id || null;
}

function saveLibrary() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.library));
}

function cloneStarterTracks() {
  return starterTracks.map((track) => ({ ...track, signals: [...track.signals], keywords: [...track.keywords], tags: [...track.tags] }));
}

function render() {
  const filtered = getFilteredTracks();
  state.filteredTracks = filtered;
  syncSelectionToVisibleResults();
  renderImportStatus();
  renderFilters();
  renderSummary(filtered);
  renderMeta(filtered);
  renderResults(filtered);
  renderDetail();
}

function renderImportStatus() {
  importStatus.textContent = state.importMessage;
}

function renderFilters() {
  const categories = ["All", ...new Set(state.library.map((track) => track.category).filter(Boolean))];
  categoryFilters.innerHTML = categories
    .map((category) => {
      const activeClass = category === state.activeCategory ? "filter-chip active" : "filter-chip";
      return `<button class="${activeClass}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`;
    })
    .join("");
}

function renderSummary(filtered) {
  const categoryCount = new Set(state.library.map((track) => track.category).filter(Boolean)).size;
  const highPriorityCount = state.library.filter((track) => Number(track.priority) >= 5).length;
  const activeQuery = state.searchQuery.trim();
  const topTrack = filtered[0];

  const cards = [
    {
      label: "Talk tracks",
      value: String(state.library.length),
      note: activeQuery ? `${filtered.length} matches` : "Library loaded",
    },
    {
      label: "Filter",
      value: state.activeCategory === "All" ? `${categoryCount} buckets` : state.activeCategory,
      note: state.activeCategory === "All" ? "All categories" : "Focused view",
    },
    {
      label: "Quick hits",
      value: String(highPriorityCount),
      note: "Priority 5+",
    },
    {
      label: "Top match",
      value: topTrack ? topTrack.title : "None",
      note: topTrack ? topTrack.category : "Search to rank",
    },
  ];

  summaryCards.innerHTML = cards
    .map(
      (card) => `
        <article class="summary-card">
          <span class="summary-label">${escapeHtml(card.label)}</span>
          <strong class="summary-value">${escapeHtml(card.value)}</strong>
          <div class="summary-note">${escapeHtml(card.note)}</div>
        </article>
      `
    )
    .join("");
}

function renderMeta(filtered) {
  const query = state.searchQuery.trim();
  if (!state.library.length) {
    resultsMeta.textContent = "No talk tracks loaded yet.";
    return;
  }

  if (!query) {
    resultsMeta.textContent =
      state.activeCategory === "All"
        ? `Showing all ${filtered.length} talk tracks. Press "/" to search and use ↑ ↓ to move.`
        : `Showing ${filtered.length} talk tracks in ${state.activeCategory}. Use ↑ ↓ to move.`;
    return;
  }

  if (!filtered.length) {
    resultsMeta.textContent = `No matches for "${query}". Try fewer words or import more trigger phrases.`;
    return;
  }

  resultsMeta.textContent = `Found ${filtered.length} match${filtered.length === 1 ? "" : "es"} for "${query}". Top result is ranked first. Use ↑ ↓ to move.`;
}

function renderResults(filtered) {
  if (!filtered.length) {
    resultsList.innerHTML = `<div class="empty-table">No results. Try a broader phrase or another category.</div>`;
    return;
  }

  resultsList.innerHTML = filtered
    .map((track) => {
      const isSelected = track.id === state.selectedTrackId;
      const selectedClass = isSelected ? "result-card selected" : "result-card";
      const reasonText = track.matchReasons?.length ? track.matchReasons.join(" • ") : "ready";
      const cueText = track.signals[0] || track.title;
      const responsePreview = truncateText(track.response, 148);

      return `
        <article class="${selectedClass}" data-track-id="${escapeHtml(track.id)}">
          <div class="result-head">
            <span class="result-category">${escapeHtml(track.category || "General")}</span>
            <span class="score-badge">Score ${Math.round(track.score || 0)}</span>
          </div>
          <h3 class="result-title">${highlightText(track.title, state.searchQuery)}</h3>
          <p class="result-signal">${highlightText(cueText, state.searchQuery)}</p>
          <p class="result-say">${highlightText(responsePreview, state.searchQuery)}</p>
          <div class="meta-chip-row">
            <span class="meta-chip">${escapeHtml(reasonText)}</span>
          </div>
        </article>
      `;
    })
    .join("");

  scrollSelectedResultIntoView();
}

function renderDetail() {
  const track = getSelectedTrack();
  if (!track) {
    detailView.className = "detail-empty";
    detailView.textContent = "Search for an objection or select a result to view the response card.";
    return;
  }

  detailView.className = "";
  detailView.innerHTML = `
    <article class="call-card">
      <div class="call-top">
        <div>
        <span class="result-category">${escapeHtml(track.category || "General")}</span>
        <h3>${escapeHtml(track.title)}</h3>
          <p class="detail-meta-note">${escapeHtml(track.signals[0] || "Use this when the objection lines up.")}</p>
        <div class="meta-chip-row">
          <span class="meta-chip">Priority ${escapeHtml(String(track.priority || 0))}</span>
          <span class="meta-chip">Match score ${Math.round(track.score || 0)}</span>
        </div>
        </div>
        <div class="detail-actions">
          <button class="copy-button" type="button" data-copy="response">Copy response</button>
          <button class="copy-button" type="button" data-copy="followUp">Copy close question</button>
          <button class="copy-button" type="button" data-copy="full">Copy full card</button>
        </div>
      </div>

      <section class="call-main">
        <span class="detail-label">Say This</span>
        <p class="live-line">${highlightText(track.response, state.searchQuery)}</p>
      </section>

      <div class="detail-grid">
        <section class="detail-block">
          <span class="detail-label">Then Ask</span>
          <p class="detail-copy">${highlightText(track.followUp, state.searchQuery)}</p>
        </section>

        <section class="detail-block">
          <span class="detail-label">Why It Works</span>
          <p class="detail-copy">${highlightText(track.proof, state.searchQuery)}</p>
        </section>
      </div>

      <section class="detail-block">
        <span class="detail-label">Listen For</span>
        <div class="tag-row">
          ${track.signals.map((signal) => `<span class="tag cue-tag">${highlightText(signal, state.searchQuery)}</span>`).join("")}
        </div>
      </section>

      <section class="detail-block">
        <span class="detail-label">Search Terms And Tags</span>
        <div class="tag-row">
          ${track.keywords.map((keyword) => `<span class="tag">${highlightText(keyword, state.searchQuery)}</span>`).join("")}
          ${track.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
        </div>
      </section>
    </article>
  `;
}

function getFilteredTracks() {
  const query = state.searchQuery.trim();
  const category = state.activeCategory;
  const baseTracks = state.library
    .filter((track) => (category === "All" ? true : track.category === category))
    .map((track) => scoreTrack(track, query));

  if (!query) {
    return baseTracks.sort((a, b) => sortTracks(a, b));
  }

  return baseTracks
    .filter((track) => track.score > 0)
    .sort((a, b) => sortTracks(a, b));
}

function sortTracks(a, b) {
  return (
    Number(b.score || 0) - Number(a.score || 0) ||
    Number(b.priority || 0) - Number(a.priority || 0) ||
    String(a.title).localeCompare(String(b.title))
  );
}

function scoreTrack(track, query) {
  const next = { ...track, score: 0, matchReasons: [] };
  if (!query) {
    next.score = Number(track.priority || 0) * 10;
    next.matchReasons = ["Ready"];
    return next;
  }

  const normalizedQuery = normalizeText(query);
  const queryTokens = tokenize(query);

  const titleText = normalizeText(track.title);
  const signalText = normalizeText(track.signals.join(" "));
  const keywordText = normalizeText(track.keywords.join(" "));
  const responseText = normalizeText([track.response, track.proof, track.followUp].join(" "));
  const tagText = normalizeText(track.tags.join(" "));

  if (titleText.includes(normalizedQuery)) {
    next.score += 120;
    next.matchReasons.push("title phrase");
  }

  if (signalText.includes(normalizedQuery)) {
    next.score += 150;
    next.matchReasons.push("trigger phrase");
  }

  if (keywordText.includes(normalizedQuery)) {
    next.score += 110;
    next.matchReasons.push("keyword phrase");
  }

  let overlapCount = 0;
  for (const token of queryTokens) {
    if (token.length < 2) {
      continue;
    }

    let matched = false;
    if (titleText.includes(token)) {
      next.score += 18;
      matched = true;
    }
    if (signalText.includes(token)) {
      next.score += 18;
      matched = true;
    }
    if (keywordText.includes(token)) {
      next.score += 12;
      matched = true;
    }
    if (responseText.includes(token)) {
      next.score += 6;
      matched = true;
    }
    if (tagText.includes(token)) {
      next.score += 8;
      matched = true;
    }
    if (matched) {
      overlapCount += 1;
    }
  }

  if (queryTokens.length) {
    next.score += (overlapCount / queryTokens.length) * 40;
  }

  next.score += Number(track.priority || 0) * 3;

  if (!next.matchReasons.length && overlapCount) {
    next.matchReasons.push("term overlap");
  }

  return next;
}

function syncSelectionToVisibleResults() {
  const filtered = getFilteredTracks();
  const stillVisible = filtered.some((track) => track.id === state.selectedTrackId);
  if (!stillVisible) {
    state.selectedTrackId = filtered[0]?.id || null;
  }
}

function getSelectedTrack() {
  if (!state.selectedTrackId) {
    return null;
  }
  const visible = state.filteredTracks.find((track) => track.id === state.selectedTrackId);
  return visible || null;
}

function moveSelection(step) {
  const currentIndex = state.filteredTracks.findIndex((track) => track.id === state.selectedTrackId);
  const nextIndex = currentIndex === -1 ? 0 : Math.max(0, Math.min(state.filteredTracks.length - 1, currentIndex + step));
  state.selectedTrackId = state.filteredTracks[nextIndex]?.id || state.selectedTrackId;
}

function scrollSelectedResultIntoView() {
  const selected = resultsList.querySelector(".result-card.selected");
  if (!selected) {
    return;
  }
  selected.scrollIntoView({ block: "nearest" });
}

function parseImport(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) {
    throw new Error("Paste CSV or JSON before importing.");
  }

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    const rows = Array.isArray(parsed) ? parsed : parsed.tracks;
    if (!Array.isArray(rows)) {
      throw new Error("JSON must be an array or an object with a tracks array.");
    }
    return rows.map(normalizeTrack).filter(Boolean);
  }

  return parseCsvImport(trimmed);
}

function parseCsvImport(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    throw new Error("CSV needs a header row and at least one talk track row.");
  }

  const [headers, ...records] = rows;
  const columns = mapColumns(headers);
  if (!columns.title || !columns.response) {
    throw new Error("CSV must include at least title/objection and response/talk track columns.");
  }

  return records
    .map((record) => {
      const row = Object.fromEntries(headers.map((header, index) => [header, record[index] || ""]));
      return normalizeTrack({
        id: row[columns.title],
        category: columns.category ? row[columns.category] : "",
        title: row[columns.title],
        signals: columns.signals ? row[columns.signals] : "",
        keywords: columns.keywords ? row[columns.keywords] : "",
        response: row[columns.response],
        proof: columns.proof ? row[columns.proof] : "",
        followUp: columns.followUp ? row[columns.followUp] : "",
        tags: columns.tags ? row[columns.tags] : "",
        priority: columns.priority ? row[columns.priority] : "",
      });
    })
    .filter(Boolean);
}

function normalizeTrack(rawTrack) {
  if (!rawTrack) {
    return null;
  }

  const title = String(rawTrack.title || rawTrack.objection || "").trim();
  const response = String(rawTrack.response || rawTrack.talkTrack || rawTrack.answer || "").trim();
  if (!title || !response) {
    return null;
  }

  const normalized = {
    id: slugify(String(rawTrack.id || title)),
    category: String(rawTrack.category || "General").trim(),
    title,
    signals: normalizeList(rawTrack.signals || rawTrack.triggerPhrases || rawTrack.listenFor || title),
    keywords: normalizeList(rawTrack.keywords || rawTrack.searchTerms || ""),
    response,
    proof: String(rawTrack.proof || rawTrack.proofPoint || rawTrack.example || "").trim(),
    followUp: String(rawTrack.followUp || rawTrack.closeQuestion || rawTrack.question || "").trim(),
    tags: normalizeList(rawTrack.tags || ""),
    priority: Number.parseInt(rawTrack.priority, 10) || 3,
  };

  if (!normalized.keywords.length) {
    normalized.keywords = normalizeList(`${normalized.title};${normalized.signals.join(";")}`);
  }

  if (!normalized.proof) {
    normalized.proof = "Add a proof point here so the response sounds grounded and specific.";
  }

  if (!normalized.followUp) {
    normalized.followUp = "What would need to be true for this to be worth a closer look?";
  }

  if (!normalized.tags.length) {
    normalized.tags = [normalized.category.toLowerCase()];
  }

  return normalized;
}

function dedupeTracks(tracks) {
  const unique = new Map();
  for (const track of tracks) {
    if (!track) {
      continue;
    }
    unique.set(track.id, track);
  }
  return [...unique.values()];
}

function normalizeList(value) {
  if (Array.isArray(value)) {
    return uniqueStrings(value.map((entry) => String(entry || "").trim()).filter(Boolean));
  }

  return uniqueStrings(
    String(value || "")
      .split(/\s*[|;\n,]\s*/g)
      .map((entry) => entry.trim())
      .filter(Boolean)
  );
}

function uniqueStrings(values) {
  return [...new Set(values)];
}

function mapColumns(headers) {
  const names = headers.map((header) => ({ original: header, normalized: normalizeText(header) }));
  const mapped = {};

  for (const [key, candidates] of Object.entries(schemaCandidates)) {
    mapped[key] = findColumn(names, candidates);
  }

  return mapped;
}

function findColumn(normalizedHeaders, candidates) {
  for (const candidate of candidates) {
    const exact = normalizedHeaders.find((header) => header.normalized === candidate);
    if (exact) {
      return exact.original;
    }
  }

  for (const candidate of candidates) {
    const partial = normalizedHeaders.find((header) => header.normalized.includes(candidate));
    if (partial) {
      return partial.original;
    }
  }

  return null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let index = 0;
  let inQuotes = false;

  while (index < text.length) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        value += '"';
        index += 2;
        continue;
      }
      inQuotes = !inQuotes;
      index += 1;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(value);
      value = "";
      index += 1;
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      index += 1;
      continue;
    }

    value += char;
    index += 1;
  }

  if (value.length || row.length) {
    row.push(value);
    rows.push(row);
  }

  return rows
    .map((record) => record.map((cell) => String(cell || "").trim()))
    .filter((record) => record.some(Boolean));
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[_/-]+/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ");
}

function tokenize(value) {
  return uniqueStrings(normalizeText(value).split(" ").filter(Boolean));
}

function slugify(value) {
  return normalizeText(value).replace(/\s+/g, "-") || `track-${Date.now()}`;
}

function buildFullTrackCopy(track) {
  return [
    `Title: ${track.title}`,
    `Category: ${track.category}`,
    `Listen for: ${track.signals.join(" | ")}`,
    `Response: ${track.response}`,
    `Proof / Pivot: ${track.proof}`,
    `Close Question: ${track.followUp}`,
  ].join("\n");
}

async function copyText(value, button) {
  try {
    await navigator.clipboard.writeText(String(value || ""));
    const original = button.textContent;
    button.textContent = "Copied";
    window.setTimeout(() => {
      button.textContent = original;
    }, 1000);
  } catch (error) {
    console.warn("Clipboard copy failed", error);
  }
}

function truncateText(value, maxLength) {
  const text = String(value || "").trim();
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength - 1).trim()}…`;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function highlightText(text, query) {
  const safeText = escapeHtml(text);
  const tokens = tokenize(query).filter((token) => token.length >= 2);
  if (!tokens.length) {
    return safeText;
  }

  const pattern = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "gi");
  return safeText.replace(pattern, "<mark>$1</mark>");
}

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
