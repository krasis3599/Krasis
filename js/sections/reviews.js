/*
  sections/reviews.js — Home section 06, "Five brands. Five stars.": client reviews.
  Desktop (1024px and up, motion allowed): the stage pins and each review takes a turn. Its words light up
  from 15% to full opacity as you scroll, the five stars fill one by one, then the next client wipes in.
  The client names along the bottom track progress and jump to a review when clicked.
  Below 1024px / reduced motion: the reviews stack as cards with once-only reveals.
  Content lives in data/reviews.js (quotes) and data/projects.js (logo, name, category).
  Depends on: GSAP, ScrollTrigger, utils.js, ui.js, reveal.js, smooth-scroll.js, data/reviews.js, data/projects.js.
*/
(function (K) {
  K.sections = K.sections || {};

  var MQ_PIN = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
  var MQ_STACK = "(max-width: 1023px), (prefers-reduced-motion: reduce)";
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.8l3.09 6.26 6.91 1-5 4.87 1.18 6.88L12 17.56l-6.18 3.25L7 13.93 2 9.06l6.91-1z"/></svg>';

  function items() {
    var r = K.reviews;
    if (!r || !r.items) return [];
    return r.items.map(function (it) {
      var p = K.projectBySlug(it.slug);
      return p && it.quote ? { p: p, rating: Math.max(0, Math.min(5, Math.round(it.rating || 0))), quote: it.quote } : null;
    }).filter(Boolean);
  }

  function stars(n) {
    var s = "";
    for (var i = 0; i < 5; i++) s += '<span class="rv__star' + (i < n ? " is-on" : "") + '">' + STAR + "</span>";
    return '<p class="rv__stars" role="img" aria-label="Rated ' + n + ' out of 5">' + s + "</p>";
  }

  function item(r, i, total) {
    var p = r.p;
    return '<li class="rv__item" data-i="' + i + '">' +
      '<figure class="rv__fig">' +
      '<blockquote class="rv__quote">' +
      '<span class="rv__mark serif" aria-hidden="true">&ldquo;</span>' +
      '<p class="rv__text">' + K.esc(r.quote) + "</p>" +
      "</blockquote>" +
      '<figcaption class="rv__meta">' +
      '<span class="rv__n" aria-hidden="true">' + K.pad(i + 1) + '<span class="rv__of label">/ ' + K.pad(total) + "</span></span>" +
      '<span class="rv__logo">' + K.ui.logo(p.logo, "", { filter: p.logoFilterSmall || p.logoFilter, lazy: true }) + "</span>" +
      '<span class="rv__who"><span class="rv__name">' + K.esc(p.fullName) + "</span>" +
      '<span class="rv__cat label">' + K.esc(p.category) + " · " + K.esc(K.txt(p.type)) + "</span></span>" +
      stars(r.rating) +
      "</figcaption>" +
      "</figure></li>";
  }

  K.sections.reviews = {
    stars: stars,
    byslug: function (slug) {
      var list = items();
      for (var i = 0; i < list.length; i++) if (list[i].p.slug === slug) return list[i];
      return null;
    },
    render: function () {
      var list = items();
      if (!list.length) return "";
      var c = K.reviews;
      // "Five brands. Five stars." — the second sentence gets the accent serif, like "Krasis" in the intro
      var title = K.esc(c.title).replace(/^(.*?[.?!]) (.+)$/, '$1<br class="br-d"> <em class="serif rv__em">$2</em>');
      var tabs = list.map(function (r, i) {
        return '<li><button type="button" class="rv__tab" data-to="' + i + '"><span class="rv__tab-n">' + K.pad(i + 1) + "</span>" +
          '<span class="rv__tab-name">' + K.esc(r.p.name) + "</span></button></li>";
      }).join("");
      return '<section class="section rv" aria-labelledby="rv-title" data-rv>' +
        K.ui.rule() +
        '<div class="dots rv__dots" aria-hidden="true"></div>' +
        '<div class="container grid rv__head">' +
        '<p class="label c-1-5" data-anim="fade">' + K.esc(c.label) + "</p>" +
        '<h2 class="h2 c-1-9 mt-s" id="rv-title" data-anim="lines">' + title + "</h2>" +
        '<p class="lead c-1-7 mt-m rv__lead" data-anim="fade">' + K.esc(c.lead) + "</p>" +
        "</div>" +
        '<div class="rv__stage">' +
        '<div class="container rv__inner">' +
        K.ui.plus("plus--tl") + K.ui.plus("plus--accent plus--tr") +
        '<ol class="rv__list">' + list.map(function (r, i) { return item(r, i, list.length); }).join("") + "</ol>" +
        '<nav class="rv__nav" aria-label="Jump to a client review"><span class="rv__bar" aria-hidden="true"><i></i></span><ol class="rv__tabs">' + tabs + "</ol></nav>" +
        "</div></div>" +
        K.ui.counter(6) +
        "</section>";
    },

    mount: function (root) {
      var sec = K.$("[data-rv]", root);
      if (!sec) return;
      var stage = K.$(".rv__stage", sec);
      var lis = K.$$(".rv__item", sec);
      var tabs = K.$$(".rv__tab", sec);
      var fill = K.$(".rv__bar i", sec);
      var n = lis.length;

      // Pinned sequence (desktop)
      K.media(MQ_PIN, function () {
        sec.classList.add("is-pinned");
        var words = lis.map(function (li) { return K.reveal.split(K.$(".rv__text", li), "opacity"); });
        var active = -1;
        function setActive(i) {
          if (i === active) return;
          active = i;
          tabs.forEach(function (t, k) {
            t.classList.toggle("is-active", k === i);
            if (k === i) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current");
          });
        }
        setActive(0);

        gsap.set(lis.slice(1), { opacity: 0 }); // opacity only, so screen readers still reach every review
        var tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: stage, start: "top top", end: "+=" + (n * 75) + "%",
            pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
            onUpdate: function (self) {
              gsap.set(fill, { scaleX: self.progress });
              setActive(Math.min(n - 1, Math.floor(self.progress * n * 0.9999)));
            }
          }
        });
        lis.forEach(function (li, i) {
          var at = i; // each review owns one unit of the timeline
          tl.fromTo(words[i], { opacity: 0.15 }, { opacity: 1, duration: 0.55, stagger: 0.55 / Math.max(1, words[i].length) }, at + 0.08)
            .fromTo(K.$$(".rv__star.is-on", li), { opacity: 0.15, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.06, stagger: 0.05, ease: "back.out(2)" }, at + 0.12);
          if (i < n - 1) {
            var next = lis[i + 1];
            tl.to(li, { opacity: 0, y: -40, duration: 0.14, ease: "power2.in" }, at + 0.84)
              .fromTo(next, { opacity: 0 }, { opacity: 1, duration: 0.01 }, at + 0.95)
              .fromTo(K.$(".rv__text", next), { clipPath: "inset(100% 0% 0% 0%)", y: 60 }, { clipPath: "inset(0% 0% -20% 0%)", y: 0, duration: 0.16, ease: "power2.out" }, at + 0.95)
              .fromTo(K.$(".rv__mark", next), { opacity: 0, scale: 0.6, rotation: -12 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.14, ease: "back.out(1.6)" }, at + 0.97)
              .fromTo(K.$(".rv__meta", next), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.14, ease: "power2.out" }, at + 0.99);
          } else {
            tl.to({}, { duration: 0.25 }, at + 0.75);
          }
        });

        // Clicking a client name scrolls to the point where that review is fully lit
        var st = tl.scrollTrigger;
        tabs.forEach(function (t, i) {
          K.listen(t, "click", function () {
            var y = st.start + (st.end - st.start) * ((i + 0.7) / n);
            if (K.scroll && K.scroll.to) K.scroll.to(y); else window.scrollTo(0, y);
          });
        });

        return function () {
          sec.classList.remove("is-pinned");
          gsap.set(lis, { clearProps: "all" });
        };
      });

      // Stacked cards (mobile, tablet, reduced motion)
      K.media(MQ_STACK, function () {
        lis.forEach(function (li) {
          var tl = gsap.timeline({ scrollTrigger: { trigger: li, start: "top 85%", once: true } });
          if (K.flags.reduced) { tl.fromTo(li, { opacity: 0 }, { opacity: 1, duration: 0.6 }); return; }
          tl.fromTo(li, { opacity: 0, y: 32 }, { opacity: 1, y: 0, duration: 1.2 })
            .fromTo(K.$$(".rv__star.is-on", li), { opacity: 0.15, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.5, stagger: 0.08, ease: "back.out(2)" }, 0.35);
        });
      });
    }
  };
})(window.KRASIS);
