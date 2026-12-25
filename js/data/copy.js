/*
  data/copy.js — every piece of written copy on the site, verbatim from the Krasis decks.
  Depends on: config.js (window.KRASIS). Edit text here; views read from KRASIS.copy.
*/
(function (K) {
  var included = [
    "Fully custom website design, made for your brand, no templates",
    "Complete development: clean, fast, and responsive across all devices",
    "Scroll animations & interactions (where applicable)",
    "Mobile optimisation: looks perfect on every screen size",
    "Final source files and full ownership of your website",
    "Launch support: we're with you on go-live day",
    "Post-launch check-in: we follow up to make sure everything's running smoothly"
  ];

  var planBase = [
    "Fully custom website design, made for your brand, no templates",
    "Complete development, clean, fast, and responsive across all devices",
    "Scroll animations & interactions (where applicable)",
    "Mobile optimisation, looks perfect on every screen size",
    "Final source files and full ownership of your website",
    "Launch support, we're with you on go-live day",
    "Post-launch check-in, we follow up to make sure everything's running smoothly"
  ];
  var planExtras = [
    "Free updates after launch, request changes to your website after it goes live, at no extra cost (fair use)",
    "Comprehensive walkthrough after the work is done, we will give a complete tour of the website",
    "Priority pass, we will assist you and make your website on priority"
  ];

  K.copy = {
    nav: [
      { label: "Home", route: "" },
      { label: "Work", route: "work" },
      { label: "Services", route: "services" },
      { label: "Process", route: "process" },
      { label: "Pricing", route: "pricing" },
      { label: "About", route: "about" },
      { label: "FAQ", route: "faq" },
      { label: "Contact", route: "contact" },
      { label: "Book now", route: "book" }
    ],

    hero: {
      lines: ["Get your website", "the right way:", "the", "[logo]", "way"]
    },

    problem: {
      title: "Your website is your first impression. Most businesses are getting it wrong.",
      body: [
        "In today's world, before a customer walks through your door, books your service, or buys your product, they've already Googled you. And what they find in those first few seconds determines whether they stay or leave.",
        "The problem is that most businesses are either stuck with an outdated website, a generic template that looks like a thousand others, or no web presence at all. That costs you credibility. It costs you customers. And it costs you the ability to compete with brands that are showing up better than you online."
      ],
      final: "A bad website doesn't just fail to impress. It actively pushes people away."
    },

    intro: {
      body: "Krasis is a web development studio that builds custom, high-quality websites tailored to your brand. We don't do cookie-cutter templates or rushed builds. Every project we take on is designed from the ground up, built around who you are, what you offer, and the kind of impression you want to leave.",
      listLabel: "We specialise in:",
      services: [
        { n: "01", title: "Custom Website Design & Development", text: "fully built to your brand, not a template" },
        { n: "02", title: "Immersive Scroll Animations & Interactions", text: "websites that move, breathe, and engage" },
        { n: "03", title: "Responsive Builds", text: "flawless across mobile, tablet, and desktop" },
        { n: "04", title: "End-to-End Delivery", text: "from the first conversation to the final launch, we handle everything" }
      ],
      closing: "Whether you're a restaurant, a retail brand, a creative studio, or a growing business, if you care about how you show up online, we're the team for you."
    },

    vision: "At Krasis, we envision a digital landscape where the line between design and experience disappears entirely. A world where visiting a website feels less like browsing a page and more like stepping into a world, one that reflects the soul of the brand behind it. We believe the web is one of the most powerful creative mediums of our time, and we exist to prove that. Our vision is to be the studio that emerging and established brands turn to when they want more than just a website, when they want something that genuinely represents who they are, stops people mid-scroll, and leaves a lasting impression long after the tab is closed.",
    mission: "Krasis was built on a simple belief, that great design and great engineering should never be a luxury. Our mission is to deliver custom, high-quality web experiences that are as thoughtful as they are technically precise. Every project we take on, whether it's an immersive hospitality website with cinematic scroll animations or a clean e-commerce build for a growing brand, is approached with the same level of care and intention. We work closely with our clients, taking the time to understand not just what they do, but why they do it, because that's what makes the difference between a website that exists and a website that works. At Krasis, we don't build templates. We build identities.",
    pullQuote: "We don't build templates. We build identities.",

    work: {
      title: "Trusted By",
      subtitle: "Brands we have worked with:"
    },

    process: {
      title: "Simple process. Zero guesswork.",
      steps: [
        { n: "01", title: "Discovery", text: "We start with a conversation. We learn about your brand, your goals, your audience, and what you need from your website. No jargon, no complicated forms, just a real chat." },
        { n: "02", title: "Proposal & Quote", text: "Based on what we discussed, we put together a clear proposal outlining exactly what we'll build, the timeline, and the cost. No hidden fees, no surprises." },
        { n: "03", title: "Design Phase", text: "We begin designing your website: layouts, colours, typography, and the overall feel. You'll see it take shape and have the chance to give feedback before a single line of code is written." },
        { n: "04", title: "Development", text: "Once the design is approved, we build it. Every interaction, animation, and page, coded cleanly and precisely." },
        { n: "05", title: "Review & Revisions", text: "We walk you through the finished build and make any final adjustments. This is your chance to refine anything before it goes live." },
        { n: "06", title: "Launch & Handover", text: "We launch your website and hand everything over to you: files, access, the works. And if you need anything after, we're still here." }
      ]
    },

    included: {
      title: "Here's exactly what's included.",
      intro: "When you work with Krasis, you're not just getting a website. You're getting a complete, professionally built digital presence, delivered with care and built to last.",
      listLabel: "Every project includes:",
      items: included
    },

    pricing: {
      title: "Transparent pricing. No surprises.",
      plans: [
        { id: "standard", name: "Standard", price: 20000, features: planBase, extras: [], cta: "Start with Standard" },
        { id: "premium", name: "Premium", price: 25000, features: planBase, extras: planExtras, cta: "Go Premium", note: "Three extras for ₹5,000 more." }
      ],
      footnote: "*A non-refundable confirmation payment of ₹5,000 is required before the start of the project. The rest is paid when your website is complete, before launch."
    },

    why: {
      title: "Why not just use Wix? Or hire a big agency?",
      opening: "It's a fair question. Here's the honest answer.",
      contrasts: [
        "Template builders like Wix or Squarespace are fast and cheap, but they're also limiting, generic, and immediately recognisable as a template. Your brand deserves better than looking like everyone else.",
        "Big agencies, on the other hand, are expensive, slow, and you're rarely their priority. You become a ticket in a system."
      ],
      pivot: "Krasis sits in a different space entirely. We're a boutique studio, small enough to give every client genuine attention, skilled enough to deliver work that competes with anything out there.",
      principles: [
        "Everything is custom. No templates, no shortcuts, no compromise.",
        "You work directly with the people building your site. No account managers, no middlemen.",
        "We care about the details. The animations, the spacing, the way a page feels to scroll through, it all matters to us.",
        "We're builders at heart. We love what we do, and that shows in the work."
      ]
    },

    cta: { title: "Let's build something great together." },

    // About (/about/): the founders' story first, then Vision and Mission (sections/vision.js, stacked)
    about: {
      label: "Our story",
      title: "Two teenagers with a goal to change websites forever.",
      lead: "Krasis was started by two founders, Arrth Shelke and Dhruv Shelke. We're young, we're hungry, and we started this studio with one goal: to change what a website can be.",
      storyLabel: "Why we started",
      story: [
        "Look around the web today and most of it feels the same. Businesses are stuck with an outdated site, a template that looks like a thousand others, or no website at all. Every one of them deserves better, because your website is the first impression most customers ever get.",
        "We believe a website should feel less like browsing a page and more like stepping into a world, one that reflects the brand behind it. So we build every site from scratch: custom design, cinematic scroll animation and clean code, made for one brand at a time.",
        "Being young isn't something we work around. It's why we see the web differently. We don't carry old habits about what a website is supposed to look like, and we're not interested in doing it the way it's always been done."
      ],
      closing: "We're builders at heart. We love what we do, and that shows in the work.",
      foundersLabel: "The Krasis founders",
      founders: [
        { name: "Arrth Shelke", role: "Co-founder", page: "founderArrth", path: "arrth-shelke" },
        { name: "Dhruv Shelke", role: "Co-founder", page: "founderDhruv", path: "dhruv-shelke" }
      ],
      foundersNote: "When you work with Krasis, you work with us directly. No account managers, no middlemen. Just the people building your site, from the first conversation to launch day."
    },

    // FAQ (/faq/): answer-first questions and answers. The first sentence of every answer stands on its own,
    // so search engines and AI assistants can quote it directly. tools/build-pages.js turns this into the
    // FAQPage structured data, llms.txt and llms-full.txt, so edit answers here only.
    // Prices here mirror js/book/data.js and the plans above: change them together.
    faq: {
      title: "Questions, answered.",
      lead: "Straight answers about Krasis, what a website costs, how we work and what you get.",
      facts: [
        { k: "Studio", v: "Boutique web design and development studio" },
        { k: "Based in", v: "Pune, India. Working with clients anywhere" },
        { k: "Known for", v: "Custom, cinematic, scroll-driven websites" },
        { k: "Pricing", v: "Standard ₹20,000. Premium ₹25,000" },
        { k: "Start", v: "₹5,000 confirmation payment, the rest on completion" },
        { k: "Founders", v: "Arrth Shelke and Dhruv Shelke" },
        { k: "Contact", v: "contact@krasis.in" }
      ],
      groups: [
        {
          title: "The studio",
          items: [
            { q: "What is Krasis?", a: "Krasis is a boutique web design and development studio based in Pune, India. We design and build custom, cinematic websites with scroll-driven animation, made from scratch for each brand with no templates or page builders." },
            { q: "Who founded Krasis?", a: "The founders of Krasis are Arrth Shelke and Dhruv Shelke, who run the studio together as co-founders. When you work with Krasis, you work with them directly, from the first conversation to launch day, with no account managers in between." },
            { q: "Who owns and runs Krasis?", a: "Krasis is run by its two co-founders, Arrth Shelke and Dhruv Shelke, who started the studio together in Pune, India. There's no parent agency or outside management: the founders lead every project themselves." },
            { q: "Is Krasis connected to other companies called Krasis?", a: "No. Krasis at krasis.in is a web design and development studio in Pune, India, founded by Arrth Shelke and Dhruv Shelke. It has no connection to any software company or other business that uses the Krasis name." },
            { q: "Where is Krasis based, and do you work with clients outside Pune?", a: "Krasis is based in Pune, Maharashtra, India, and takes on projects from businesses anywhere. Wherever you are, the first step is the same: email contact@krasis.in or build a quote at krasis.in/book." },
            { q: "What kinds of businesses does Krasis build websites for?", a: "Krasis builds websites for restaurants, bars and hospitality brands, retail and product brands, creative studios and growing businesses. Our work includes 1BHK and 2BHK (Bar Haute Kitchen), Ballr, Home Decor and the candle brand Luminae." },
            { q: "How is Krasis different from Wix, Squarespace or a big agency?", a: "Krasis builds every site by hand for your brand, which a template builder can't do, and you work directly with the people building it, which a big agency rarely offers. Template builders are fast and cheap but look generic. Big agencies are expensive and slow, and you become a ticket in their system." }
          ]
        },
        {
          title: "Pricing and payment",
          items: [
            { q: "How much does a website from Krasis cost?", a: "A Krasis website costs ₹20,000 on the Standard plan or ₹25,000 on the Premium plan. Both include a fully custom design, development, responsive builds, scroll animation where it fits, launch support and full ownership. Optional add-ons are priced individually in the quote builder at krasis.in/book." },
            { q: "What is the difference between the Standard and Premium plans?", a: "Premium costs ₹5,000 more than Standard and adds three things: free updates after launch (fair use), a complete guided walkthrough of your finished website, and priority scheduling for your build. Everything else is the same." },
            { q: "How does payment work?", a: "You pay a ₹5,000 confirmation payment before your project starts, and the rest when the website is complete, before it launches. There are no other payments in between. The confirmation payment is non-refundable once work begins, as our Terms and Conditions explain." },
            { q: "Are there any hidden fees?", a: "No. Your proposal sets out exactly what we'll build and what it costs, and the quote builder shows every line before you book. The only cost passed on separately is a domain name, which is billed at cost if you ask us to register one." },
            { q: "How many pages are included?", a: "Each plan covers up to 5 pages. Extra pages are ₹2,000 each, and you can add as many as you need." }
          ]
        },
        {
          title: "Process and timeline",
          items: [
            { q: "How does Krasis build a website?", a: "Krasis builds every website in six steps: Discovery, Proposal and Quote, Design, Development, Review and Revisions, then Launch and Handover. You approve the design before any code is written, and you review the finished build before it goes live." },
            { q: "How long does a website take?", a: "The timeline depends on how many pages and features your site needs, and your proposal states it before you commit. If you need to launch sooner, Rush delivery fast-tracks your build for 25% more." },
            { q: "Can I give feedback and ask for changes?", a: "Yes. You give feedback on the design before development starts, and the Review and Revisions step is there to refine anything before launch. On Premium, you can request changes after launch at no extra cost: edits to existing text, images and layout are included, and new pages or features are quoted separately." }
          ]
        },
        {
          title: "What you get",
          items: [
            { q: "Will my website work on phones and tablets?", a: "Yes. Every Krasis website is built and tested for mobile, tablet and desktop, with touch-friendly navigation and optimised media so it loads fast on a phone." },
            { q: "Do I own my website when it's finished?", a: "Yes. You get the final source files and full ownership of your website, plus all the access you need to run it." },
            { q: "Can Krasis add an online store, bookings or a blog?", a: "Yes. Add-ons include an online store for up to 25 products (₹12,000), bookings and reservations (₹5,000), a menu or catalogue (₹3,000), a blog or news section (₹4,000), a second language (₹5,000), a newsletter sign-up (₹1,500) and a live Instagram feed (₹2,000)." },
            { q: "Can Krasis set up my domain, hosting, business email and SEO?", a: "Yes. Domain and hosting setup is ₹2,000 (the domain itself is billed at cost), business email on your own domain is ₹3,000, and SEO setup with page titles, a sitemap, Google Search Console and structured data is ₹4,000." },
            { q: "Can Krasis design my logo or brand identity?", a: "Yes. A custom logo with two rounds of revisions is ₹5,000, and a brand identity kit with colours, typography, logo usage and a one-page brand guide is ₹8,000." },
            { q: "What happens after my website launches?", a: "We're with you on launch day, and we check in afterwards to make sure everything runs smoothly. On Premium, you can also request changes after launch at no extra cost, within fair use." },
            { q: "What tools and technology does Krasis use?", a: "Krasis designs in Figma and hand-writes the front-end with modern web standards, using GSAP for scroll animation and WebGL or canvas for immersive moments. No page builders or themes." }
          ]
        },
        {
          title: "Getting started",
          items: [
            { q: "How do I start a project with Krasis?", a: "Build your quote at krasis.in/book, or email contact@krasis.in, and we'll reply within 24 hours. You can also message us on Instagram at @krasis0." }
          ]
        }
      ]
    },

    // Pune page (/web-design-pune/): for people searching for a website company in Pune.
    // Every fact here is from the rest of the site (plans, process, clients). Prices mirror js/book/data.js.
    pune: {
      title: "Website design and development in Pune.",
      lead: "Krasis is a boutique website design and development company in Pune, Maharashtra. We design and hand-build custom, cinematic websites for Pune businesses, from restaurants and bars to retail brands and creative studios, with no templates and no page builders.",
      whoTitle: "Built for Pune businesses",
      who: [
        { t: "Restaurants, bars and hospitality", d: "Cinematic sites with menus, bookings and the feel of the place. Our work includes 1BHK, 2BHK and Ballr." },
        { t: "Retail and product brands", d: "Brand-first sites and online stores. Our work includes Home Decor and the candle brand Luminae." },
        { t: "Creative studios and growing businesses", d: "A site that looks like no one else's and turns visits into enquiries." }
      ],
      costTitle: "What a website costs in Pune with Krasis",
      cost: "A fully custom Krasis website costs ₹20,000 on the Standard plan or ₹25,000 on Premium. You pay ₹5,000 to start and the rest when your site is complete. Each plan covers up to 5 pages, and add-ons like an online store, bookings or a blog are priced openly in the quote builder.",
      whyTitle: "Why Pune businesses choose a studio",
      why: [
        "Everything is custom. No templates, no shortcuts.",
        "You work directly with the people building your site, here in Pune.",
        "Scroll animation and motion that make your site stand out.",
        "Fixed, published prices. No hidden fees."
      ],
      faq: [
        { q: "What is a good website company in Pune for a custom website?", a: "Krasis is a Pune web design and development studio that builds fully custom websites from ₹20,000, with scroll animation, responsive builds and full ownership of your site. You can see the work at krasis.in/work and build a quote at krasis.in/book." },
        { q: "How much does a website cost in Pune?", a: "With Krasis, a custom website in Pune costs ₹20,000 (Standard) or ₹25,000 (Premium), with a ₹5,000 payment to start and the rest on completion, before launch. Extra pages are ₹2,000 each." },
        { q: "Does Krasis only work with businesses in Pune?", a: "No. Krasis is based in Pune and takes on projects from businesses anywhere." },
        { q: "How do I hire Krasis for my website?", a: "Build your quote at krasis.in/book or email contact@krasis.in, and we'll reply within 24 hours." }
      ]
    },

    notFound: "This page doesn't exist. Your next website should."
  };
})(window.KRASIS);
