/* Fundament. — spambescherming voor de EmailJS-formulieren.
   Drie lagen:
   1. Honeypot: een onzichtbaar veld dat alleen bots invullen.
   2. Tijdcheck: een formulier dat binnen 3 seconden na openen wordt verstuurd, is vrijwel zeker een bot.
   3. Google reCAPTCHA v2 ("Ik ben geen robot"). EmailJS controleert dit zelf aan de serverkant,
      zodra in het EmailJS-template onder Settings "Enable reCAPTCHA V2 verification" aan staat.
      Daardoor werkt het ook tegen bots die EmailJS rechtstreeks aanroepen met de publieke sleutel.
   Zolang RECAPTCHA_SITE_KEY de placeholder is, doen alleen laag 1 en 2 mee. */
(function () {
  'use strict';

  var RECAPTCHA_SITE_KEY = '6Lei_TQuAAAAABi240jACQz5GaNSo590LWOVNVnl';
  var MIN_FILL_MS = 3000;

  var enabled = RECAPTCHA_SITE_KEY !== 'YOUR_RECAPTCHA_SITE_KEY';
  var loading = null;

  function loadRecaptcha() {
    if (!enabled) return Promise.resolve(null);
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      window.__fundamentRecaptchaReady = function () { resolve(window.grecaptcha); };
      var s = document.createElement('script');
      s.src = 'https://www.google.com/recaptcha/api.js?onload=__fundamentRecaptchaReady&render=explicit&hl=nl';
      s.async = true; s.defer = true;
      s.onerror = function () { loading = null; reject(new Error('reCAPTCHA kon niet laden')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  // Maakt een beschermer voor één formulier.
  //   root:      element waarin de honeypot komt (het formulier of de wrapper)
  //   beforeEl:  element waarvoor de captcha komt (meestal de verzendknop)
  //   armOn:     elementen waarop een focus/klik de captcha laat laden (scheelt laadtijd en cookies voor wie niets invult)
  function protect(opts) {
    var root = opts.root, beforeEl = opts.beforeEl;
    var startedAt = Date.now();
    var widgetId = null, box = null;

    // Honeypot
    var hpWrap = document.createElement('div');
    hpWrap.setAttribute('aria-hidden', 'true');
    hpWrap.style.cssText = 'position:absolute!important;left:-10000px!important;top:auto;width:1px;height:1px;overflow:hidden;';
    hpWrap.innerHTML = '<label>Laat dit veld leeg<input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
    root.appendChild(hpWrap);
    var hp = hpWrap.querySelector('input');

    if (enabled) {
      box = document.createElement('div');
      box.className = 'captcha-box';
      box.style.cssText = 'margin:0 0 1rem;min-height:78px;';
      beforeEl.parentNode.insertBefore(box, beforeEl);
    }

    function render() {
      if (!enabled || widgetId !== null) return Promise.resolve();
      return loadRecaptcha().then(function (g) {
        if (widgetId === null) widgetId = g.render(box, { sitekey: RECAPTCHA_SITE_KEY, theme: opts.theme || 'light' });
      });
    }

    function arm() { render().catch(function (e) { console.error(e); }); }
    (opts.armOn || [root]).forEach(function (el) {
      if (!el) return;
      el.addEventListener('focusin', arm, { once: true });
      el.addEventListener('pointerdown', arm, { once: true });
    });
    if (opts.eager) arm();

    return {
      // Opnieuw starten van de tijdmeting, bijvoorbeeld bij het openen van een modal.
      restart: function () { startedAt = Date.now(); arm(); },
      // Bot? Dan doen we alsof het gelukt is, maar versturen niets.
      isBot: function () { return hp.value !== '' || (Date.now() - startedAt) < MIN_FILL_MS; },
      // Geeft het reCAPTCHA-token terug, '' als het vinkje nog niet is gezet, of null als reCAPTCHA uit staat.
      token: function () {
        if (!enabled) return null;
        if (widgetId === null || !window.grecaptcha) return '';
        return window.grecaptcha.getResponse(widgetId) || '';
      },
      // Voegt het token toe aan de EmailJS-parameters.
      withToken: function (params) {
        var t = this.token();
        if (t) params['g-recaptcha-response'] = t;
        return params;
      },
      // Een token is maar één keer geldig: na elke verzendpoging resetten.
      reset: function () { if (widgetId !== null && window.grecaptcha) window.grecaptcha.reset(widgetId); },
      enabled: enabled
    };
  }

  window.FundamentSpamGuard = { protect: protect, enabled: enabled };
})();
