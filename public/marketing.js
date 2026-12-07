/* Camplo public marketing pages. The app remains hash-routed at /#/... */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var paths = {
    '/': 'home',
    '/pricing': 'pricing',
    '/about': 'about',
    '/affiliate': 'affiliate',
  };
  var descriptions = {
    home: 'Bring your campaign pages, leads, team, and connected data into one place. See what changed and decide what to do next with Camplo.',
    pricing: 'Straightforward monthly pricing for Camplo. Choose Starter or Watchtower, with no per-seat fees.',
    about: 'Camplo brings campaign pages, leads, team ownership, and connected data into one workspace.',
    affiliate: 'The Camplo affiliate programme is coming soon. Get in touch if you would like to hear when it opens.',
  };

  function logo() {
    return '<a class="mkt-logo" href="/" aria-label="Camplo home"><span class="mkt-mark">c<span>.</span></span><span>camplo</span></a>';
  }

  function header(page) {
    return '<header class="mkt-header"><div class="mkt-header-inner">' + logo() +
      '<button class="mkt-menu-button" type="button" aria-expanded="false" aria-controls="mkt-nav" aria-label="Open navigation"><span></span><span></span></button>' +
      '<nav class="mkt-nav" id="mkt-nav" aria-label="Main navigation">' +
        '<a href="/#product"' + (page === 'home' ? ' class="is-current"' : '') + '>Product</a>' +
        '<a href="/pricing"' + (page === 'pricing' ? ' class="is-current"' : '') + '>Pricing</a>' +
        '<a href="/about"' + (page === 'about' ? ' class="is-current"' : '') + '>About</a>' +
        '<div class="mkt-nav-actions"><a class="mkt-login" href="/#/login">Log in</a><a class="mkt-button mkt-button-small" href="/#/signup">Get started <span aria-hidden="true">↗</span></a></div>' +
      '</nav></div></header>';
  }

  function footer() {
    return '<footer class="mkt-footer"><div class="mkt-footer-main"><div class="mkt-footer-brand">' + logo() +
      '<p>Campaign operations for teams who mean it.</p></div><div class="mkt-footer-links"><div><span class="mkt-eyebrow">Explore</span><a href="/#product">Product</a><a href="/pricing">Pricing</a><a href="/about">About</a></div>' +
      '<div><span class="mkt-eyebrow">More</span><a href="/affiliate">Affiliate</a><a href="/#/login">Log in</a></div></div></div>' +
      '<div class="mkt-footer-bottom"><span>© 2026 Camplo</span><span>Campaign context. Clearer decisions.</span></div></footer>';
  }

  function cta(label, href, extra) {
    return '<a class="mkt-button' + (extra ? ' ' + extra : '') + '" href="' + href + '">' + label + ' <span aria-hidden="true">↗</span></a>';
  }

  function productPreview() {
    return '<div class="mkt-product-preview" aria-label="A view of campaign operations in Camplo">' +
      '<div class="mkt-window-top"><div class="mkt-window-dots" aria-hidden="true"><i></i><i></i><i></i></div><span>CAMPAIGN OVERVIEW</span><span class="mkt-window-context">Camplo</span></div>' +
      '<div class="mkt-preview-body"><aside class="mkt-preview-rail" aria-hidden="true"><b>c<span>.</span></b><i></i><i></i><i></i><i></i></aside>' +
      '<div class="mkt-preview-content"><div class="mkt-preview-heading"><div><span class="mkt-eyebrow">CAMPAIGN</span><h2>Everything in one place.</h2></div><span class="mkt-status"><i></i> Live view</span></div>' +
      '<div class="mkt-preview-columns"><div class="mkt-preview-card mkt-page-card"><div class="mkt-card-label"><span>Campaign page</span><span class="mkt-mini-icon">↗</span></div><div class="mkt-page-surface"><div class="mkt-page-topline"></div><div class="mkt-page-title-line"></div><div class="mkt-page-copy-line"></div><div class="mkt-page-copy-line short"></div><div class="mkt-page-cta"></div></div><div class="mkt-card-foot"><span class="mkt-dot-ok"></span> Hosted in Camplo</div></div>' +
      '<div class="mkt-preview-card mkt-lead-card"><div class="mkt-card-label"><span>Lead ownership</span><span class="mkt-mini-icon">⌁</span></div><div class="mkt-lead-row"><span class="mkt-avatar">—</span><span><b>New lead</b><small>Time waiting for an owner</small></span><i class="mkt-row-state mkt-waiting"></i></div><div class="mkt-lead-row"><span class="mkt-avatar owned">✓</span><span><b>Lead owned</b><small>Time since ownership was taken</small></span><i class="mkt-row-state mkt-owned"></i></div><div class="mkt-card-foot">Ownership stays visible</div></div></div>' +
      '<div class="mkt-preview-insight"><span class="mkt-insight-mark">↗</span><div><span class="mkt-eyebrow">CAMPAIGN INTELLIGENCE</span><b>Notice a change. Review the evidence.</b><small>Camplo observes and recommends. Your team decides.</small></div><span class="mkt-insight-arrow">→</span></div></div></div>' +
      '<div class="mkt-preview-caption"><span>Pages</span><i></i><span>Leads</span><i></i><span>Team</span><i></i><span>Campaign history</span></div></div>';
  }

  function processStrip() {
    return '<div class="mkt-process" aria-label="How Camplo works"><div class="mkt-process-item"><span class="mkt-step">01</span><div><h3>Deploy</h3><p>Host your campaign page in Camplo. Every lead it generates lands in the same workspace.</p></div></div>' +
      '<div class="mkt-process-item"><span class="mkt-step">02</span><div><h3>Own</h3><p>Every lead gets a name on it. You know who has it and how long they have had it.</p></div></div>' +
      '<div class="mkt-process-item"><span class="mkt-step">03</span><div><h3>See</h3><p>Camplo watches continuously. When something shifts, it tells you.</p></div></div></div>';
  }

  function campaignVisual() {
    return '<div class="mkt-visual mkt-campaign-visual"><div class="mkt-visual-top"><span class="mkt-eyebrow">CAMPAIGN WORKSPACE</span><span class="mkt-live-dot">Available in one view</span></div><div class="mkt-visual-grid"><div class="mkt-visual-box wide"><span class="mkt-visual-icon">▤</span><div><b>Campaign page</b><small>Hosted alongside its leads</small></div><span class="mkt-visual-check">✓</span></div><div class="mkt-visual-box"><span class="mkt-visual-icon">◎</span><div><b>Lead inbox</b><small>Every lead in context</small></div></div><div class="mkt-visual-box"><span class="mkt-visual-icon">◷</span><div><b>Ownership</b><small>Responsibility is visible</small></div></div><div class="mkt-visual-pulse"><span class="mkt-pulse-line"></span><span>Health Pulse</span><span class="mkt-pulse-dot"></span></div></div></div>';
  }

  function inboxVisual() {
    return '<div class="mkt-visual mkt-inbox-visual"><div class="mkt-visual-top"><span class="mkt-eyebrow">LEAD INBOX</span><span class="mkt-filter-pill">Ownership</span></div><div class="mkt-inbox-head"><span>Lead</span><span>Time waiting for an owner</span><span>Owner</span></div><div class="mkt-inbox-row"><span class="mkt-inbox-symbol">○</span><b>New lead</b><span class="mkt-wait-track"><i></i></span><span class="mkt-owner-empty">Waiting</span></div><div class="mkt-inbox-row"><span class="mkt-inbox-symbol is-owned">✓</span><b>Lead claimed</b><span class="mkt-wait-track owned"><i></i></span><span class="mkt-owner-empty is-owned">Owned</span></div><div class="mkt-inbox-foot"><span>Ownership starts accountability.</span><span class="mkt-arrow">↗</span></div></div>';
  }

  function thresholdVisual() {
    return '<div class="mkt-visual mkt-threshold-visual"><div class="mkt-visual-top"><span class="mkt-eyebrow">OWNER THRESHOLD</span><span class="mkt-watch-pill"><i></i> Watching</span></div><div class="mkt-threshold-line"><span class="mkt-threshold-track"><i></i></span><span class="mkt-threshold-marker"></span></div><div class="mkt-threshold-labels"><span>Lead arrives</span><span>Window passes</span></div><div class="mkt-threshold-note"><span class="mkt-notice-icon">!</span><span>Camplo flags a lead that is still waiting for an owner.</span></div></div>';
  }

  function intelligenceVisual() {
    return '<div class="mkt-visual mkt-intel-visual"><div class="mkt-visual-top"><span class="mkt-eyebrow">CAMPAIGN INTELLIGENCE</span><span class="mkt-insight-label">Observation</span></div><div class="mkt-intel-title"><span class="mkt-intel-icon">✳</span><h3>Campaign signals, with context.</h3></div><p>A change in lead volume. A shift in page performance. A rising cost per lead.</p><div class="mkt-evidence"><span class="mkt-evidence-line"></span><div><span class="mkt-eyebrow">EVIDENCE</span><b>Available campaign data</b><small>History gives later investigations context.</small></div><span class="mkt-evidence-open">↗</span></div><div class="mkt-intel-foot">Review the evidence. Make the call.</div></div>';
  }

  function integrations() {
    // HubSpot is omitted because the product catalog currently marks it as coming soon.
    return '<div class="mkt-integrations"><p>Works with tools your team already uses.</p><div class="mkt-logo-row" aria-label="Supported integrations"><span>GoHighLevel</span><span>Tally</span><span>Typeform</span><span>Meta Ads</span><span>Google Ads</span><span>Zapier</span><span>Notifuse</span></div></div>';
  }

  function home() {
    return '<main class="mkt-main mkt-home">' +
      '<section class="mkt-hero"><div class="mkt-container mkt-hero-grid"><div class="mkt-hero-copy"><span class="mkt-overline"><i></i> CAMPAIGN OPERATIONS</span><p class="mkt-tagline">Campaign context. Clearer decisions.</p><h1>Know what changed in your campaign. <em>Decide what to do next.</em></h1><p class="mkt-hero-sub">Camplo brings your campaign’s pages, leads, team, and connected data into one place — so you can see what changed, understand what it means, and decide what to do next.</p><div class="mkt-hero-actions">' + cta('Get started', '/#/signup') + '<span class="mkt-reassurance">Set up in minutes. No sales call required.</span></div><a class="mkt-text-link" href="/pricing">See simple monthly pricing <span aria-hidden="true">→</span></a></div><div class="mkt-hero-art">' + productPreview() + '</div></div></section>' +
      '<section class="mkt-problem-band"><div class="mkt-container"><span class="mkt-band-mark">c<span>.</span></span><p>Your campaign lives across pages, leads, team activity, and connected tools. Understanding what changed means bringing those pieces together.</p><span class="mkt-band-index">01 / CONTEXT</span></div></section>' +
      '<section class="mkt-section mkt-how"><div class="mkt-container"><div class="mkt-section-heading"><span class="mkt-eyebrow">HOW IT WORKS</span><h2>One campaign. A clearer picture.</h2></div>' + processStrip() + '</div></section>' +
      '<section class="mkt-section mkt-section-split" id="product"><div class="mkt-container mkt-split"><div class="mkt-section-copy"><span class="mkt-eyebrow">01 — ONE WORKSPACE</span><h2>One campaign. Everything in it.</h2><p>Deploy your campaign page in Camplo. The leads it generates, the team responsible for them, and the intelligence watching all of it — same place.</p><a class="mkt-arrow-link" href="/#/signup">Give your campaign a home <span>↗</span></a></div><div class="mkt-section-visual">' + campaignVisual() + '</div></div></section>' +
      '<section class="mkt-integration-wrap"><div class="mkt-container">' + integrations() + '</div></section>' +
      '<section class="mkt-signup-band"><div class="mkt-container"><p>Ready to give your first campaign a home?</p>' + cta('Get started', '/#/signup', 'mkt-button-outline') + '</div></section>' +
      '<section class="mkt-section mkt-section-split mkt-section-alt"><div class="mkt-container mkt-split mkt-split-reverse"><div class="mkt-section-copy"><span class="mkt-eyebrow">02 — LEAD OWNERSHIP</span><h2>See the lead. Know who owns it.</h2><p>See where each lead came from, when it arrived, and who has taken responsibility for it. Leads still waiting for an owner stay visible.</p><p>Ownership is one part of the campaign picture. Events supplied by connected tools add context to what happens next.</p></div><div class="mkt-section-visual">' + inboxVisual() + '</div></div></section>' +
      '<section class="mkt-section mkt-section-split"><div class="mkt-container mkt-split"><div class="mkt-section-copy"><span class="mkt-eyebrow">03 — A CLEAR THRESHOLD</span><h2>Set the window. Keep waiting leads in view.</h2><p>Choose how long a lead should wait for an owner. When that window passes, Camplo flags it so your team can review it.</p></div><div class="mkt-section-visual">' + thresholdVisual() + '</div></div></section>' +
      '<section class="mkt-section mkt-section-split mkt-section-alt"><div class="mkt-container mkt-split mkt-split-reverse"><div class="mkt-section-copy"><span class="mkt-eyebrow">04 — CAMPAIGN INTELLIGENCE</span><h2>Not just what changed. What to consider next.</h2><p>A change in lead volume. A shift in page performance. A rising cost per lead.</p><p>Camplo brings the available evidence together, investigates patterns, and recommends what to review or change. You can inspect the reasoning and make the call.</p><p>Campaign history gives later investigations context: what happened before, what changed, and which outcomes were recorded.</p></div><div class="mkt-section-visual">' + intelligenceVisual() + '</div></div></section>' +
      '<section class="mkt-section mkt-scenarios"><div class="mkt-container"><div class="mkt-section-heading mkt-scenario-heading"><span class="mkt-eyebrow">BUILT FOR CAMPAIGNS WITH A TEAM BEHIND THEM</span><h2>A product launch. A premium course. Your next property campaign.</h2><p>Different offers. Different audiences. One need: understand how the campaign is performing and what deserves attention next.</p></div><div class="mkt-scenario-grid">' +
      '<article class="mkt-scenario"><span class="mkt-scenario-num">01</span><span class="mkt-eyebrow">PRODUCT LAUNCH</span><h3>Know whether the launch is gaining traction.</h3><p>A product launch has one question: is the market responding? Camplo brings launch pages, incoming interest, team ownership, and available performance data into one place — helping you see how demand is changing, which signals deserve attention, and what the evidence supports doing next.</p></article>' +
      '<article class="mkt-scenario"><span class="mkt-scenario-num">02</span><span class="mkt-eyebrow">PREMIUM COURSE ENROLLMENT</span><h3>Know what’s happening between interest and enrollment.</h3><p>A premium course campaign has a specific goal: fill the next cohort before enrollment closes. Camplo brings campaign pages, incoming enquiries, team ownership, and available performance data into one place — helping you understand how demand is changing, where attention is needed, and what the evidence supports doing next.</p></article>' +
      '<article class="mkt-scenario"><span class="mkt-scenario-num">03</span><span class="mkt-eyebrow">PROPERTY SALES CAMPAIGN</span><h3>Know which properties are getting real attention.</h3><p>A property campaign is not just about generating enquiries. It is about understanding which listings and campaigns are attracting interest, whether enquiries are being handled, and where the team’s attention is needed as the campaign runs. Camplo brings it together so you can see what is changing and what the evidence supports doing next.</p></article></div></div></section>' +
      '<section class="mkt-final-cta"><div class="mkt-container mkt-final-inner"><span class="mkt-eyebrow">YOUR NEXT CAMPAIGN</span><h2>Give your next campaign a clearer direction.</h2><p>Bring its pages, leads, and team together. See what changes, inspect the evidence, and decide your next move.</p>' + cta('Get started', '/#/signup') + '</div></section></main>';
  }

  var faqs = [
    ['Can I change plans?', 'Yes. Upgrade or downgrade at any time.'],
    ['What are the plan limits?', 'Starter includes 3 campaigns, 5 deployments, 3 team members, and 3 connected tools. Watchtower removes those scale limits and adds cross-tool ownership monitoring plus Level 3/4 intelligence. Campaign retrospectives are included on every plan.'],
    ['What happens when I hit my plan limit?', 'You see an upgrade prompt. Lead visibility and ownership timers keep working regardless.'],
    ['Do I need my own AI API key?', 'No. Every paid plan includes a monthly AI credit allowance funded by Camplo. When credits run out, you can top up immediately or connect your own API key to keep using AI features. Rule-based monitoring continues regardless. BYOK is also available as a voluntary override on any plan at any time.'],
    ['What is cross-tool ownership monitoring?', 'After a lead is owned in Camplo, Camplo keeps watching it across your connected tools and surfaces where it stalls. This is available on Watchtower.'],
    ['What is campaign memory?', 'Camplo retains every campaign’s events, outcomes, and patterns from day one — on all plans. This history informs the intelligence on every plan. Watchtower adds Level 3 and Level 4 recommendations — diagnostic and strategic intelligence that actively reasons across your full campaign history and all connected tools.'],
    ['Are campaign retrospectives included?', 'Yes. Starter, Watchtower, and Agency include Campaign Retrospectives, generated when a campaign is completed and available as a branded PDF download.'],
    ['What is the Agency plan?', 'Watchtower for operators running campaigns for multiple clients. Your brand, their workspace — white label and unlimited client sub-accounts. $597/month. Coming soon.'],
  ];

  function pricing() {
    return '<main class="mkt-main mkt-inner-page"><section class="mkt-page-hero"><div class="mkt-container"><span class="mkt-overline"><i></i> PRICING</span><h1>Flat monthly pricing.</h1><p>One price. Everything included at that tier. No per-seat fees.</p><div class="mkt-price-note">USD · MONTHLY BILLING</div></div></section><section class="mkt-pricing-section"><div class="mkt-container"><div class="mkt-plan-grid">' +
      '<article class="mkt-plan-card"><span class="mkt-eyebrow">FOR CAMPAIGNS GETTING STARTED</span><h2>Starter</h2><p class="mkt-plan-price"><strong>$97</strong><span>/ month</span></p><p class="mkt-plan-line">The complete Camplo experience. 3 campaigns, 3 seats, 3 connected tools.</p>' + cta('Get started', '/#/signup?plan=starter') + '</article>' +
      '<article class="mkt-plan-card mkt-plan-featured"><div class="mkt-plan-top"><span class="mkt-eyebrow">FOR GROWING OPERATIONS</span><span class="mkt-plan-mark">MORE ROOM</span></div><h2>Watchtower</h2><p class="mkt-plan-price"><strong>$247</strong><span>/ month</span></p><p class="mkt-plan-line">Everything in Starter, unlimited. Plus deeper intelligence across your tools and campaign history.</p>' + cta('Get started', '/#/signup?plan=watchtower') + '</article></div>' +
      '<div class="mkt-agency-note"><span><span class="mkt-eyebrow">COMING SOON</span><b>Agency · $597/month</b></span><p>Watchtower for multiple clients — your brand, their workspace.</p></div>' +
      '<div class="mkt-pricing-footnotes"><p>Annual billing coming soon. Pay yearly, save two months.</p><p>Additional hosted deployments beyond the Starter limit: $15/month each.</p><p>Earn commission for every team you refer. <a href="/affiliate">Affiliate programme →</a></p></div></div></section>' +
      '<section class="mkt-faq-section"><div class="mkt-container mkt-faq-layout"><div><span class="mkt-eyebrow">GOOD TO KNOW</span><h2>Clear answers before you start.</h2><p>The complete product is included on every paid plan. Plans set the scale.</p></div><div class="mkt-faq-list">' + faqs.map(function (f, i) { return '<details class="mkt-faq"' + (i === 0 ? ' open' : '') + '><summary>' + f[0] + '<span aria-hidden="true">+</span></summary><p>' + f[1] + '</p></details>'; }).join('') + '</div></div></section></main>';
  }

  function about() {
    return '<main class="mkt-main mkt-inner-page mkt-about-page"><section class="mkt-page-hero"><div class="mkt-container"><span class="mkt-overline"><i></i> ABOUT CAMPLO</span><h1>A campaign is more than its numbers.</h1><p>Taking a product to market means connecting many moving parts: the offer, the page, the incoming interest, the people responsible for it, and the decisions made along the way.</p></div></section>' +
      '<section class="mkt-about-story"><div class="mkt-container mkt-about-grid"><span class="mkt-eyebrow">THE FOUNDING OBSERVATION</span><div><p>Those parts often live in different tools. Understanding the campaign means bringing their context together.</p><p>Camplo was built around that idea. It connects campaign pages, leads, team ownership, and available data from other tools — so its intelligence can investigate changes and recommend next steps.</p><p>The team still runs the campaign. Camplo helps them understand it.</p></div></div></section>' +
      '<section class="mkt-section mkt-about-product"><div class="mkt-container"><span class="mkt-eyebrow">WHAT WE BUILT</span><h2>One place for the whole campaign.</h2><p>Pages, leads, team, and connected data in one workspace. Camplo surfaces what it notices. You make the decision.</p><div class="mkt-truth-grid"><article><span class="mkt-truth-symbol">01</span><h3>A campaign has a home.</h3><p>Pages, leads, team, and campaign context — one workspace.</p></article><article><span class="mkt-truth-symbol">02</span><h3>Changes become visible.</h3><p>Camplo surfaces shifts in the available signals, with evidence to support further investigation.</p></article><article><span class="mkt-truth-symbol">03</span><h3>Campaign memory gives context.</h3><p>Camplo retains campaign history so later investigations and recommendations can draw on what happened before.</p></article></div></div></section>' +
      '<section class="mkt-trust"><div class="mkt-container"><span class="mkt-trust-dot"></span><p>Your campaign data belongs to you. Camplo does not sell lead data.</p></div></section>' +
      '<section class="mkt-about-cta"><div class="mkt-container"><div><span class="mkt-eyebrow">THE COST OF NOT KNOWING</span><h2>Know what deserves your attention next.</h2><p>A page’s performance changes. Enquiries rise or fall. Leads wait for an owner.</p><p>Camplo surfaces these signals with the available evidence — helping your team decide what to investigate rather than treating every change as a reason to act.</p></div>' + cta('Get started', '/#/signup') + '</div></section></main>';
  }

  function affiliate() {
    return '<main class="mkt-main mkt-inner-page"><section class="mkt-affiliate"><div class="mkt-container"><span class="mkt-overline"><i></i> AFFILIATE</span><h1>Refer a team. Earn every month they stay.</h1><p>Camplo’s affiliate programme is coming soon. If you’d like to hear when it opens, send us a note.</p><a class="mkt-button" href="mailto:support@camplo.app?subject=Camplo%20affiliate%20programme">Email for updates <span aria-hidden="true">↗</span></a><span class="mkt-reassurance">No spam. One email when it’s ready.</span></div></section></main>';
  }

  function notFound() {
    return '<main class="mkt-main mkt-inner-page"><section class="mkt-affiliate"><div class="mkt-container"><span class="mkt-overline"><i></i> CAMPLO</span><h1>This page isn’t here yet.</h1><p>Return to the Camplo home page to see how campaign operations fit together.</p>' + cta('Back to home', '/') + '</div></section></main>';
  }

  function enhance() {
    var menu = document.querySelector('.mkt-menu-button'), nav = document.getElementById('mkt-nav');
    if (menu && nav) menu.addEventListener('click', function () {
      var open = menu.getAttribute('aria-expanded') === 'true';
      menu.setAttribute('aria-expanded', String(!open));
      menu.setAttribute('aria-label', open ? 'Open navigation' : 'Close navigation');
      nav.classList.toggle('is-open', !open);
    });
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var nodes = document.querySelectorAll('[data-reveal]');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(nodes, function (node) { observer.observe(node); });
  }

  function renderIfRoute() {
    var hash = location.hash;
    if (hash.indexOf('#/') === 0) { document.body.classList.remove('camplo-marketing'); return false; }
    var path = location.pathname.replace(/\/+$/, '') || '/';
    if (path === '/login' || path === '/signup') { location.replace('/#/' + path.slice(1)); return true; }
    var page = paths[path] || (path === '/blog' ? 'blog' : null);
    if (!page) page = 'notFound';
    document.body.classList.add('camplo-marketing');
    document.body.classList.remove('has-mnav');
    var title = page === 'home' ? 'Camplo — Campaign context. Clearer decisions.' : page === 'pricing' ? 'Pricing — Camplo' : page === 'about' ? 'About — Camplo' : page === 'affiliate' ? 'Affiliate programme — Camplo' : 'Camplo';
    document.title = title;
    var description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute('content', descriptions[page] || descriptions.home);
    var content = page === 'home' ? home() : page === 'pricing' ? pricing() : page === 'about' ? about() : page === 'affiliate' ? affiliate() : notFound();
    app.innerHTML = header(page) + content + footer();
    window.scrollTo(0, 0);
    enhance();
    if (hash && hash.length > 1) {
      var anchor = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (anchor) setTimeout(function () { anchor.scrollIntoView(); }, 0);
    }
    return true;
  }

  window.CamploMarketing = { renderIfRoute: renderIfRoute };
})();
