/*
  pages/about.js — About (/about/): the founders' story ("Two teenagers with a goal to change websites forever"),
  the two founders set as large type (no photos), then Vision and Mission (sections/vision.js, stacked) and the
  outlined-squares cluster as ambient visual. Everything sits on this one page.
  Depends on: utils.js, ui.js, squares.js, sections/vision.js, data/copy.js.
*/
(function (K) {
  K.pages = K.pages || {};

  // "Arrth Shelke" → first name in the sans, surname in the accent serif (same pairing as "Krasis" in the Home intro)
  function founderName(name) {
    var parts = String(name).split(" ");
    var last = parts.length > 1 ? parts.pop() : "";
    return K.esc(parts.join(" ")) + (last ? ' <em class="serif">' + K.esc(last) + "</em>" : "");
  }

  K.pages.about = {
    render: function () {
      var a = K.copy.about;
      var founders = a.founders.map(function (f, i) {
        return '<li class="founder">' +
          '<span class="founder__n label">' + K.pad(i + 1) + "</span>" +
          '<h3 class="founder__name" data-anim="lines"><a class="founder__link" href="' + K.link(f.path) + '">' + founderName(f.name) + "</a></h3>" +
          '<p class="founder__role label">' + K.esc(f.role) + "</p>" +
          '<span class="rule-x founder__rule" aria-hidden="true"></span>' +
          "</li>";
      }).join("");

      return '<section class="page-hero section about-hero" aria-labelledby="about-h1">' +
        K.ui.rule() +
        '<div class="about__squares" aria-hidden="true"></div>' +
        '<div class="container grid">' +
        '<h1 class="display page-hero__title c-1-9" id="about-h1" data-anim="lines" data-manual data-label="About Krasis and its founders">About</h1>' +
        '<p class="label c-1-5 mt-xl" data-anim="fade">' + K.esc(a.label) + "</p>" +
        '<h2 class="h2 c-1-9 mt-s about__title" data-anim="lines">' + K.esc(a.title) + "</h2>" +
        '<p class="lead c-5-11 mt-l" data-anim="fade">' + K.esc(a.lead) + "</p>" +
        "</div></section>" +

        '<section class="section about-story" aria-labelledby="story-h">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h2 class="label c-1-5 about-story__label" id="story-h" data-anim="fade">' + K.esc(a.storyLabel) + "</h2>" +
        '<div class="c-6-12 about-story__body">' +
        a.story.map(function (t) { return '<p class="body" data-anim="fade">' + K.esc(t) + "</p>"; }).join("") +
        "</div>" +
        '<p class="h3 c-2-10 mt-xl about-story__closing" data-anim="lines">' + K.esc(a.closing) + "</p>" +
        "</div>" +
        '<div class="dots about-story__dots" aria-hidden="true"></div>' +
        "</section>" +

        '<section class="section founders" aria-labelledby="founders-h">' + K.ui.rule() +
        '<div class="container grid">' +
        '<h2 class="label c-1-5" id="founders-h" data-anim="fade">' + K.esc(a.foundersLabel) + "</h2>" +
        '<ol class="founders__list c-1-12 mt-m">' + founders + "</ol>" +
        '<p class="lead c-6-12 mt-l" data-anim="fade">' + K.esc(a.foundersNote) + "</p>" +
        "</div></section>" +

        K.sections.vision.render({ static: true, counter: false });
    },
    mount: function (root) {
      var s = K.squares.mount(K.$(".about__squares", root), { count: 30, cx: 0.84, cy: 0.26, spread: 0.3 });
      K.onLeave(s.destroy);
      K.sections.vision.mount(root);
      K.$$(".founder", root).forEach(function (li) {
        var tl = gsap.timeline({ scrollTrigger: { trigger: li, start: "top 88%", once: true } });
        if (K.flags.reduced) { tl.fromTo(li, { opacity: 0 }, { opacity: 1, duration: 0.6 }); return; }
        tl.fromTo(K.$(".founder__rule", li), { scaleX: 0 }, { scaleX: 1, duration: 1.2 }, 0)
          .fromTo(K.$$(".founder__n, .founder__role", li), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.08 }, 0.15);
      });
    },
    intro: function (root) { K.reveal.play(K.$(".page-hero__title", root)); }
  };
})(window.KRASIS);
