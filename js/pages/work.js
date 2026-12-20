/*
  pages/work.js — Work index (/work/): giant title, category filters, editorial list rows with a floating
  preview of the client logo that follows the cursor (fine pointers only). Rows are not links: a row whose client
  left a review (data/reviews.js) opens on tap or click to show that review, one row open at a time.
  Depends on: GSAP, utils.js, ui.js, data/projects.js, data/reviews.js, sections/reviews.js (stars).
*/
(function (K) {
  K.pages = K.pages || {};
  var FILTERS = ["All", "Hospitality", "Retail", "Creative", "E-commerce"];

  // Floating preview shows the supplied client logo
  function preview(p) {
    return '<div class="wpreview__logo">' + K.ui.logo(p.logo, "", { filter: p.logoFilter }) + "</div>";
  }

  K.pages.work = {
    render: function () {
      var filters = FILTERS.map(function (f, i) {
        return '<li><button type="button" class="filter label' + (i === 0 ? " is-active" : "") + '" data-filter="' + f + '" aria-pressed="' + (i === 0) + '">' + f + "</button></li>";
      }).join("");
      var rows = K.projects.map(function (p, i) {
        var rv = K.sections.reviews && K.sections.reviews.byslug(p.slug);
        var cells = '<span class="wrow__n label">' + K.pad(i + 1) + "</span>" +
          '<span class="wrow__name">' + K.esc(p.fullName) + "</span>" +
          '<span class="wrow__cat label">' + K.esc(p.category) + "</span>" +
          '<span class="wrow__year label">' + K.phText(p.year) + "</span>";
        if (!rv) {
          return '<li class="wrow" data-cat="' + K.esc(p.category) + '" data-slug="' + p.slug + '"><div class="wrow__link">' + cells + "</div></li>";
        }
        var id = "wrev-" + p.slug;
        return '<li class="wrow wrow--review" data-cat="' + K.esc(p.category) + '" data-slug="' + p.slug + '">' +
          '<button type="button" class="wrow__link" aria-expanded="false" aria-controls="' + id + '">' + cells +
          '<span class="wrow__more label"><span class="wrow__more-text">Review</span><span class="wrow__toggle" aria-hidden="true"></span></span>' +
          "</button>" +
          '<div class="wrow__panel" id="' + id + '" role="region" aria-label="' + K.esc(p.name) + ' review" hidden>' +
          '<div class="wrow__review">' +
          K.sections.reviews.stars(rv.rating) +
          '<blockquote class="wrow__quote"><span class="wrow__mark serif" aria-hidden="true">&ldquo;</span>' +
          "<p>" + K.esc(rv.quote) + "</p></blockquote>" +
          "</div></div></li>";
      }).join("");
      return '<section class="page-hero section" aria-labelledby="work-h1">' +
        K.ui.rule() +
        '<div class="container">' +
        '<h1 class="display page-hero__title" id="work-h1" data-anim="lines" data-manual>Work</h1>' +
        '<ul class="filters mt-l" aria-label="Filter projects by category">' + filters + "</ul>" +
        '<ul class="wlist mt-m">' + rows + "</ul>" +
        '<p class="wlist__empty body mute" hidden>No projects in this category yet.</p>' +
        "</div>" +
        '<div class="wpreview" aria-hidden="true"></div>' +
        "</section>";
    },
    mount: function (root) {
      var rows = K.$$(".wrow", root);
      var empty = K.$(".wlist__empty", root);
      K.$$(".filter", root).forEach(function (btn) {
        K.listen(btn, "click", function () {
          var f = btn.getAttribute("data-filter");
          K.$$(".filter", root).forEach(function (b) {
            b.classList.toggle("is-active", b === btn);
            b.setAttribute("aria-pressed", String(b === btn));
          });
          var shown = rows.filter(function (r) {
            var on = f === "All" || r.getAttribute("data-cat") === f;
            r.hidden = !on;
            return on;
          });
          empty.hidden = shown.length > 0;
          gsap.fromTo(shown, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.05 });
          ScrollTrigger.refresh();
        });
      });

      // Tap or click a client to read their review (one open at a time)
      var openRow = null;
      function setOpen(r, open) {
        var btn = K.$(".wrow__link", r);
        var panel = K.$(".wrow__panel", r);
        btn.setAttribute("aria-expanded", String(open));
        r.classList.toggle("is-open", open);
        gsap.killTweensOf(panel);
        if (open) {
          panel.hidden = false;
          if (K.flags.reduced) { gsap.set(panel, { height: "auto", opacity: 1 }); ScrollTrigger.refresh(); return; }
          gsap.fromTo(panel, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: 0.7, ease: "kOut", onComplete: function () { ScrollTrigger.refresh(); } });
          gsap.fromTo(K.$$(".rv__star.is-on", panel), { opacity: 0.15, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.45, stagger: 0.06, ease: "back.out(2)", delay: 0.15 });
        } else {
          if (K.flags.reduced) { panel.hidden = true; ScrollTrigger.refresh(); return; }
          gsap.to(panel, { height: 0, opacity: 0, duration: 0.5, ease: "kInOut", onComplete: function () { panel.hidden = true; ScrollTrigger.refresh(); } });
        }
      }
      K.$$(".wrow--review", root).forEach(function (r) {
        K.listen(K.$(".wrow__link", r), "click", function () {
          var willOpen = !r.classList.contains("is-open");
          if (openRow && openRow !== r) setOpen(openRow, false);
          setOpen(r, willOpen);
          openRow = willOpen ? r : null;
          if (willOpen) K.$(".wpreview", root) && gsap.to(K.$(".wpreview", root), { opacity: 0, scale: 0.9, duration: 0.3, overwrite: "auto" });
        });
      });

      gsap.fromTo(rows, { opacity: 0, y: K.flags.reduced ? 0 : 24 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.07, delay: 0.3 });

      // Floating preview following the cursor
      if (!K.flags.finePointer) return;
      var pv = K.$(".wpreview", root);
      var xTo = gsap.quickTo(pv, "x", { duration: 0.6, ease: "power3.out" });
      var yTo = gsap.quickTo(pv, "y", { duration: 0.6, ease: "power3.out" });
      var list = K.$(".wlist", root);
      K.listen(window, "mousemove", function (e) { xTo(e.clientX); yTo(e.clientY); });
      rows.forEach(function (r) {
        K.listen(r, "mouseenter", function () {
          if (r.classList.contains("is-open")) return; // the review is showing; keep the cursor preview out of its way
          pv.innerHTML = preview(K.projectBySlug(r.getAttribute("data-slug")));
          list.classList.add("is-hovering");
          r.classList.add("is-hover");
          gsap.to(pv, { opacity: 1, scale: 1, duration: 0.6, overwrite: "auto" });
        });
        K.listen(r, "mouseleave", function () {
          list.classList.remove("is-hovering");
          r.classList.remove("is-hover");
          gsap.to(pv, { opacity: 0, scale: 0.9, duration: 0.5, overwrite: "auto" });
        });
      });
    },
    intro: function (root) { K.reveal.play(K.$(".page-hero__title", root)); }
  };
})(window.KRASIS);
