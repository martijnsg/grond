/* Fundament. — contactformulier (/kennismaking) en brochure-aanvraag (homepage en /jaarprogramma/) via EmailJS.
   Spambescherming (honeypot, tijdcheck, reCAPTCHA) staat in /js/spamguard.js en wordt hieronder automatisch geladen,
   zodat er in de HTML-pagina's niets hoeft te veranderen. */
(function () {
  'use strict';

  var EMAILJS_PUBLIC_KEY  = 'BTzY2KRWEhyEDs6CR';
  var EMAILJS_SERVICE_ID  = 'service_xv1c43k';
  var EMAILJS_TEMPLATE_ID = 'template_z8hvrkl';
  // Template voor de automatische brochuremail aan de bezoeker. Instellen in EmailJS:
  //   To Email  = {{to_email}}
  //   Bcc       = robin@werkplaats.org, martijn@werkplaats.org   (zo krijgen jullie zelf een melding van elke aanvraag)
  //   Reply To  = robin@werkplaats.org
  //   Tekst bevat {{brochure_link}}
  //   Settings  = "Enable reCAPTCHA V2 verification" aan, met de geheime sleutel van reCAPTCHA
  // Zolang hier de placeholder staat, gaat alleen een melding naar Robin & Martijn en sturen zij de brochure zelf.
  var EMAILJS_BROCHURE_TEMPLATE_ID = 'template_z8kqvx2';
  var TEAM_EMAILS = 'robin@werkplaats.org, martijn@werkplaats.org';

  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function $(id) { return document.getElementById(id); }

  // Laat spamguard.js; lukt dat niet, dan werken de formulieren gewoon zonder extra bescherming.
  function loadGuard() {
    if (window.FundamentSpamGuard) return Promise.resolve(window.FundamentSpamGuard);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = '/js/spamguard.js';
      s.onload = function () { resolve(window.FundamentSpamGuard || null); };
      s.onerror = function () { console.error('spamguard.js kon niet laden'); resolve(null); };
      document.head.appendChild(s);
    });
  }
  var noGuard = {
    restart: function () {}, isBot: function () { return false; }, token: function () { return null; },
    withToken: function (p) { return p; }, reset: function () {}, enabled: false
  };
  function guardFor(G, opts) { return G ? G.protect(opts) : noGuard; }

  var CAPTCHA_MSG = 'Vink eerst "Ik ben geen robot" aan.';

  loadGuard().then(function (G) {
    if (window.emailjs && EMAILJS_PUBLIC_KEY !== 'YOUR_PUBLIC_KEY') {
      window.emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
    }

    // ── Contactformulier ───────────────────────────────────────────────────
    var submitBtn = $('cf-submit');
    if (submitBtn) {
      var contactGuard = guardFor(G, { root: $('contact-form'), beforeEl: submitBtn, armOn: [$('contact-form')] });

      submitBtn.addEventListener('click', function () {
        var name = $('cf-name').value.trim();
        var email = $('cf-email').value.trim();
        var message = $('cf-message').value.trim();
        if (!name || !email || !message) { alert('Vul alle velden in om je bericht te versturen.'); return; }
        if (!emailRe.test(email)) { alert('Vul een geldig e-mailadres in.'); return; }

        function showSuccess() { $('contact-form').style.display = 'none'; $('contact-success').style.display = 'block'; }
        if (contactGuard.isBot()) { showSuccess(); return; }
        if (contactGuard.token() === '') { alert(CAPTCHA_MSG); return; }

        submitBtn.textContent = 'Versturen...';
        submitBtn.disabled = true;
        function fail() {
          submitBtn.textContent = 'Verstuur bericht →';
          submitBtn.disabled = false;
          contactGuard.reset();
          $('contact-error').style.display = 'block';
        }

        if (EMAILJS_PUBLIC_KEY === 'YOUR_PUBLIC_KEY') { setTimeout(showSuccess, 800); return; }  // demo-modus
        if (!window.emailjs) { fail(); return; }  // EmailJS kon niet laden

        window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, contactGuard.withToken({
          from_name: name,
          from_email: email,
          reply_to: email,
          message: 'E-mailadres: ' + email + '\n\n' + message,
          to_emails: TEAM_EMAILS
        })).then(showSuccess, function (err) { console.error('EmailJS error:', err); fail(); });
      });
    }

    // ── Brochure aanvragen (modal) ─────────────────────────────────────────
    var overlay = $('brochure-overlay');
    if (overlay) {
      var openBtn = $('brochure-open-btn'), closeBtn = $('brochure-close-btn');
      var form = $('brochure-form'), formWrap = $('brochure-form-wrap');
      var okEl = $('brochure-success'), errEl = $('brochure-error'), bSubmit = $('brochure-submit');
      var brochureGuard = form ? guardFor(G, { root: form, beforeEl: bSubmit, armOn: [form] }) : noGuard;

      function openModal() {
        overlay.classList.add('active'); formWrap.style.display = 'block'; okEl.style.display = 'none'; errEl.style.display = 'none';
        brochureGuard.restart();
      }
      function closeModal() { overlay.classList.remove('active'); }
      if (openBtn) openBtn.addEventListener('click', openModal);
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var email = $('brochure-email').value.trim();
          if (!emailRe.test(email)) { alert('Vul een geldig e-mailadres in.'); return; }

          var autoReply = EMAILJS_BROCHURE_TEMPLATE_ID !== 'YOUR_BROCHURE_TEMPLATE_ID';
          function showDone() {
            okEl.innerHTML = autoReply
              ? '<strong>Verstuurd.</strong> Check je inbox: je ontvangt een mail met de link naar de brochure. Niets gezien? Kijk ook even in je spam.'
              : '<strong>Aanvraag ontvangen.</strong> We sturen de brochure zo snel mogelijk naar je toe.';
            formWrap.style.display = 'none';
            okEl.style.display = 'block';
          }
          if (brochureGuard.isBot()) { showDone(); return; }
          if (brochureGuard.token() === '') { alert(CAPTCHA_MSG); return; }

          bSubmit.textContent = 'Versturen...';
          bSubmit.disabled = true;
          errEl.style.display = 'none';
          function reset() { bSubmit.textContent = 'Stuur mij de brochure →'; bSubmit.disabled = false; brochureGuard.reset(); }

          // Zonder sleutel of zonder EmailJS kan er niets verzonden worden: geen valse "verstuurd"-melding.
          if (EMAILJS_PUBLIC_KEY === 'YOUR_PUBLIC_KEY' || !window.emailjs) { errEl.style.display = 'block'; reset(); return; }

          var brochureLink = location.origin + (form.getAttribute('data-brochure-path') || '');
          var request;
          if (autoReply) {
            // Eén mail: de brochure naar de bezoeker, met Robin & Martijn in Bcc als melding.
            // Eén verzending, omdat een reCAPTCHA-token maar één keer geldig is.
            request = window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_BROCHURE_TEMPLATE_ID, brochureGuard.withToken({
              to_email: email, email: email, reply_to: 'robin@werkplaats.org', from_name: 'Fundament.',
              brochure_link: brochureLink, page: location.pathname
            }));
          } else {
            // Nog geen brochure-template: alleen een melding naar Robin & Martijn via het contacttemplate.
            request = window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, brochureGuard.withToken({
              from_name: 'Brochure-aanvraag',
              from_email: email,
              reply_to: email,
              message: 'Nieuwe brochure-aanvraag via de website (' + location.pathname + ').\nE-mailadres: ' + email +
                       '\nStuur de brochure zelf: ' + brochureLink,
              to_emails: TEAM_EMAILS
            }));
          }
          request.then(showDone, function (err) {
            console.error('EmailJS error:', err);
            errEl.style.display = 'block';
          }).finally(reset);
        });
      }
    }
  });
})();
