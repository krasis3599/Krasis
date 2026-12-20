/*
  data/seo.js — one entry per page: its address, search-result title and description.
  The router sets these on every page change, and tools/build-pages.js bakes them into each page's
  HTML (krasis.in/about/ etc.) so search engines see them without running JavaScript.
  Depends on: config.js (window.KRASIS).
*/
(function (K) {
  K.seo = {
    home: {
      path: "",
      title: "Krasis | Website Design & Development Company in Pune",
      description: "Krasis is a boutique web design and development studio in Pune, India. We build custom, cinematic, scroll-driven websites with no templates. Plans from ₹20,000."
    },
    work: {
      path: "work",
      title: "Our Work | Krasis, Web Design Studio in Pune",
      description: "Websites designed and built by Krasis, a Pune web design studio, for 1BHK, 2BHK, Ballr, Home Decor and Luminae."
    },
    services: {
      path: "services",
      title: "Services | Custom Website Design & Development | Krasis",
      description: "Custom website design and development, immersive scroll animations, responsive builds and end-to-end delivery from Krasis, Pune."
    },
    process: {
      path: "process",
      title: "Our Process | Krasis Web Design, Pune",
      description: "Discovery, proposal, design, development, review and launch: how Krasis builds your website. Simple process. Zero guesswork."
    },
    pricing: {
      path: "pricing",
      title: "Website Design Pricing | Krasis, Pune",
      description: "Transparent website pricing from Krasis: Standard ₹20,000 or Premium ₹25,000 for a fully custom, responsive website with scroll animations."
    },
    about: {
      path: "about",
      title: "Krasis Founders: Arrth Shelke and Dhruv Shelke | About Krasis",
      description: "The founders of Krasis are Arrth Shelke and Dhruv Shelke, two teenagers who started the Pune web design studio with a goal to change websites forever."
    },
    // One page per founder (pages/founder.js), so a search for either name finds them as co-founders of Krasis
    founderArrth: {
      path: "arrth-shelke",
      title: "Arrth Shelke, Co-founder of Krasis | Web Design Studio, Pune",
      description: "Arrth Shelke is a co-founder of Krasis, one of its two founders with Dhruv Shelke. Krasis is a boutique web design and development studio in Pune, India."
    },
    founderDhruv: {
      path: "dhruv-shelke",
      title: "Dhruv Shelke, Co-founder of Krasis | Web Design Studio, Pune",
      description: "Dhruv Shelke is a co-founder of Krasis, one of its two founders with Arrth Shelke. Krasis is a boutique web design and development studio in Pune, India."
    },
    faq: {
      path: "faq",
      title: "FAQ | Website Cost, Process & Timeline | Krasis, Pune",
      description: "Answers about Krasis, the Pune web design studio: website cost (₹20,000 or ₹25,000), payment, pages, timeline, ownership, add-ons and how to start."
    },
    pune: {
      path: "web-design-pune",
      title: "Website Design & Development Company in Pune | Krasis",
      description: "Krasis is a website design and development company in Pune building custom, cinematic websites for restaurants, retail brands and growing businesses. From ₹20,000."
    },
    contact: {
      path: "contact",
      title: "Contact Krasis | Start Your Website Project",
      description: "Start a website project with Krasis, a web design studio in Pune. Email contact@krasis.in or send an enquiry and we'll reply within 24 hours."
    },
    book: {
      path: "book",
      standalone: true, // book/index.html is its own page (the quote builder); build-pages.js only lists it in the sitemap
      title: "Book Your Website | Krasis, Web Design Studio in Pune",
      description: "Book your Krasis website: choose a package, add the extras you need and watch your price update live. Send your quote and we'll confirm within 24 hours."
    },
    notfound: {
      path: null,
      title: "Page not found | Krasis",
      description: "This page doesn't exist. Your next website should."
    }
  };
})(window.KRASIS);
