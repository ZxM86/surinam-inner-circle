/*
  Languages. English is the default and lives in index.html; Dutch lives here.

  - In index.html, data-t="key" marks text and data-t-label="key" marks an aria-label.
  - TEXT.en holds only the messages that scripts show. TEXT.nl holds those plus the whole page.
  - Values may hold simple HTML (<br>, <strong>, <em>). Never put anything a visitor typed in here.
  - The Terms are two separate pages: terms.html and terms-nl.html. Keep them the same.
  - Dutch copy is written, not translated word for word. Informal: je, never u.

  The choice is kept in this browser. A link with ?lang=nl opens the site in Dutch.
  npm test checks that no translation is missing.
*/
"use strict";

const TEXT = {
  en: {
    needName: "Enter your name.",
    needAge: "Enter your age.",
    badAge: "Enter your age in numbers, like 27.",
    tooYoung: "You need to be 18 or older to join.",
    needEmail: "Enter your email address.",
    badEmail: "This address looks incomplete. It should be like name@example.com.",
    needPhone: "Enter your WhatsApp number.",
    needCode: "Start with your country code, like +597.",
    badPhone: "Check this number. It has too few or too many digits.",
    badProfile: "Enter only your username, or the link to your profile.",
    badWebsite: "Enter a web address, like example.com.",
    needWhy: "Tell us why you want to join. A few lines is enough.",
    needDone: "Tell us what you’ve done so far. A few lines is enough.",
    needBring: "Tell us what value you can bring to the group.",
    needSource: "Choose how you found us.",
    needInviter: "Enter the name of the member who proposed you.",
    needVia: "Choose where you’re in touch with this member.",
    needTerms: "Agree to the Terms of Service to send your application.",
    needConsent: "Give your permission to send your application.",
    checkAnswer: "Check this answer.",
    sending: "Sending…",
    notSent: "Your application didn’t go through. Your answers are still here: check your connection and send it again.",
    notSentByUs: "Something went wrong on our side, so your application wasn’t sent. Your answers are still here: try again in a few minutes.",
    tooMany: "Too many applications came from your connection. Your answers are still here: wait ten minutes and send it again.",
    previewNote: "This is a preview. The form doesn’t send anything yet.",
    previewTitle: "This is what an applicant sees next.",
    previewText: "You’re looking at the preview, so nothing was sent. On the real site this reads: your application is in, it’s being processed, and you’ll get a message on WhatsApp or by email.",
    chatPreview: "This is a preview. Questions can’t be sent yet, because the WhatsApp number isn’t set.",
    chatClose: "Close the chat",
    chatDefault: "Hi, I have a question about The Suriname Inner Circle.",
  },

  nl: {
    // Messages from main.js
    needName: "Vul je naam in.",
    needAge: "Vul je leeftijd in.",
    badAge: "Vul je leeftijd in cijfers in, zoals 27.",
    tooYoung: "Je moet 18 of ouder zijn om mee te doen.",
    needEmail: "Vul je e-mailadres in.",
    badEmail: "Dit adres lijkt niet compleet. Het moet eruitzien als naam@voorbeeld.com.",
    needPhone: "Vul je WhatsApp-nummer in.",
    needCode: "Begin met je landcode, zoals +597.",
    badPhone: "Controleer dit nummer. Het heeft te weinig of te veel cijfers.",
    badProfile: "Vul alleen je gebruikersnaam in, of de link naar je profiel.",
    badWebsite: "Vul een webadres in, zoals voorbeeld.com.",
    needWhy: "Vertel waarom je erbij wilt. Een paar zinnen is genoeg.",
    needDone: "Vertel wat je al hebt gedaan. Een paar zinnen is genoeg.",
    needBring: "Vertel welke waarde je meebrengt voor de groep.",
    needSource: "Kies hoe je ons hebt gevonden.",
    needInviter: "Vul de naam in van het lid dat je heeft voorgedragen.",
    needVia: "Kies waar je contact hebt met dit lid.",
    needTerms: "Ga akkoord met de voorwaarden om je aanmelding te versturen.",
    needConsent: "Geef je toestemming om je aanmelding te versturen.",
    checkAnswer: "Controleer dit antwoord.",
    sending: "Bezig met versturen…",
    notSent: "Je aanmelding is niet verstuurd. Je antwoorden staan er nog: controleer je verbinding en verstuur opnieuw.",
    notSentByUs: "Er ging iets mis aan onze kant, dus je aanmelding is niet verstuurd. Je antwoorden staan er nog: probeer het over een paar minuten opnieuw.",
    tooMany: "Er kwamen te veel aanmeldingen via jouw verbinding. Je antwoorden staan er nog: wacht tien minuten en verstuur opnieuw.",
    previewNote: "Dit is een voorbeeldversie. Het formulier verstuurt nog niets.",
    previewTitle: "Dit ziet iemand na het aanmelden.",
    previewText: "Je bekijkt de voorbeeldversie, dus er is niets verstuurd. Op de echte site staat hier: je aanmelding is binnen, hij wordt verwerkt en je krijgt bericht via WhatsApp of e-mail.",
    chatPreview: "Dit is een voorbeeldversie. Vragen versturen kan nog niet, omdat het WhatsApp-nummer nog niet is ingesteld.",
    chatClose: "Sluit de chat",
    chatDefault: "Hoi, ik heb een vraag over The Suriname Inner Circle.",

    // The page, from top to bottom
    skip: "Naar de inhoud",
    navAbout: "Over ons",
    navRules: "Hoe het werkt",
    navJoin: "Meedoen",
    apply: "Aanmelden",
    applyJoin: "Meld je aan",
    navMain: "Hoofdmenu",
    navFooter: "Menu onderaan",
    heroLead: "Surinaamse ambitie zit over de hele wereld. Hier komt het samen.",
    heroWhat: "Een besloten netwerk van ondernemers, bouwers en doeners.",
    heroTerms: "<strong>Nu nog gratis. Later betaald, dus wees er snel bij.</strong><br>Iedereen meldt zich aan. Draagt een lid je voor, dan is je kans groter.<br>Opgericht in 2026",
    motto: "Suriname maakte ons.<br>Ambitie drijft ons.<br>Broederschap bindt ons.",
    aboutTitle: "Er is al genoeg ruis.",
    aboutLead: "Daarom houden we de cirkel klein.",
    aboutProblem: "Je kunt duizend contacten hebben en toch niemand om te bellen. Niemand die al heeft gedaan wat jij probeert. Niemand die zegt dat er een gat in je plan zit.",
    aboutAnswer: "In The Suriname Inner Circle vind je die mensen wel: Surinaamse ondernemers, bouwers en doeners, waar ter wereld ze ook terecht zijn gekomen. Iedereen bouwt. Iedereen helpt.",
    group: "Groep",
    groupText: "Vragen, kansen en introducties, waar je ook bent.",
    calls: "Calls",
    callsText: "Praat online met andere leden en leer de mensen achter de berichten kennen.",
    meetups: "Meet-ups",
    meetupsText: "Ook in het echt, want sommige dingen gebeuren alleen als je tegenover elkaar staat.",
    aboutRoots: "Paramaribo, Rotterdam of New York: waar je woont maakt niet uit. Je roots wel.",
    fieldLabel: "Honderden losse grijze stippen verdwijnen, tot twaalf gouden stippen een cirkel vormen waarin iedereen verbonden is",
    rulesTitle: "Eerst geven, dan ontvangen.",
    rulesLead: "Geen rangen. Geen toeschouwers. Dit is een besloten netwerkgroep, en een netwerk is zo sterk als wat mensen erin stoppen. Iedereen heeft dezelfde plek in de cirkel, dus iedereen draagt bij.",
    rule1: "Bouw aan iets echts",
    rule1Text: "Een bedrijf, een project, een team. Groot of klein, zolang er maar beweging in zit.",
    rule2: "Deel kansen",
    rule2Text: "Niets voor jou? Misschien wel voor iemand anders hier. Geef het door.",
    rule3: "Breng mensen samen",
    rule3Text: "Eén introductie kan iemand maanden zoeken schelen. Regel die.",
    rule4: "Help elkaar vooruit",
    rule4Text: "Stel de lastige vraag. Geef het eerlijke antwoord. Doe wat je hebt gezegd.",
    rule5: "Houd het vertrouwelijk",
    rule5Text: "Wat in de cirkel wordt gezegd, blijft in de cirkel.",
    rule6: "Geen spam",
    rule6Text: "Niemand komt hier om iets aangesmeerd te krijgen.",
    joinTitle: "Zo kom je erin",
    step1: "Je meldt je aan",
    step1Text: "Vul de aanmelding in. Vertel wie je bent, wat je hebt gedaan en wat je meebrengt.",
    step2: "Het wordt verwerkt",
    step2Text: "Elke aanmelding wordt afzonderlijk verwerkt. Er wordt contact met je opgenomen zodra er een besluit is.",
    step3: "Je bent verbonden",
    step3Text: "Je wordt lid van de broederschap. Vanaf daar is het aan jou.",
    applyTitle: "Je kunt alleen blijven bouwen, maar het hoeft niet.",
    applyIntro: "Meedoen is nu nog gratis. Later wordt het betaald, dus meld je snel aan. Het kost ongeveer vijf minuten. Een paar eerlijke zinnen per vraag is genoeg.",
    secure: "<strong>Je gegevens gaan via een versleutelde verbinding.</strong> De organisatoren lezen ze, en we verkopen ze nooit.",
    f_name: "Naam",
    f_age: "Leeftijd",
    f_email: "E-mail",
    f_phone: "WhatsApp-nummer",
    phoneHint: "Vermeld je landcode, zoals +597.",
    socials: "Je socials <em>niet verplicht</em>",
    socialsHint: "Kies wat je gebruikt, dan zien we wie je bent en wat je doet. Een gebruikersnaam of link is genoeg.",
    f_why: "Waarom wil je erbij?",
    f_done: "Wat heb je al gedaan?",
    doneHint: "Bedrijven, projecten, deals, banen. Een link helpt.",
    f_bring: "Welke waarde breng je mee voor de groep?",
    bringHint: "Vertel waarom je toegelaten moet worden: je vaardigheden, je netwerk, je ervaring.",
    f_source: "Hoe heb je ons gevonden?",
    f_inviter: "Welk lid heeft je voorgedragen?",
    inviterHint: "Voor- en achternaam.",
    f_via: "Waar heb je contact met dit lid?",
    f_detail: "Waar? <em>niet verplicht</em>",
    f_questions: "Heb je vragen voor ons? <em>niet verplicht</em>",
    agree: "Ik ben 18 of ouder en ga akkoord met de voorwaarden.",
    permit: "Ik geef toestemming om wat ik hier invul te gebruiken voor mijn aanmelding. Daar hoort bij dat ik Surinaamse roots heb.",
    readTerms: "Lees de voorwaarden",
    send: "Verstuur aanmelding",
    sentTitle: "Je aanmelding is binnen.",
    sentText: "Hij wordt nu verwerkt. Je krijgt bericht via WhatsApp of e-mail.",
    yourReference: "Je referentienummer:",
    again: "Terug naar het formulier",
    footerLine: "Verbindt Surinaams talent wereldwijd.<br>Opgericht in 2026.",
    termsLink: "Voorwaarden",
    chatTitle: "Heb je een vraag?",
    chatNote: "Typ hem hier en stuur hem naar ons via WhatsApp.",
    chatLabel: "Je vraag",
    chatSend: "Open WhatsApp",
    chatOpen: "Stel een vraag via WhatsApp",
    optChoose: "Maak een keuze",
    optProposed: "Een lid heeft me voorgedragen",
    optElsewhere: "Ergens anders",
    optApps: "WhatsApp of Telegram",
    optPerson: "Persoonlijk",
    langLabel: "Taal",

    // 404.html
    lostTitle: "Hier is niets.",
    lostText: "De link is misschien oud, of er zit een typefout in het adres.",
    lostHome: "Naar de homepage",
  },
};

const lang = {
  now: "en",

  // The text for a key in the current language.
  get(key) {
    return TEXT[lang.now][key] ?? TEXT.en[key] ?? "";
  },

  // Shows a text in an element, and keeps it right when the language changes.
  say(element, key) {
    element.dataset.t = key;
    element.innerHTML = lang.get(key);
  },

  label(element, key) {
    element.dataset.tLabel = key;
    element.setAttribute("aria-label", lang.get(key));
  },

  set(code) {
    lang.now = code === "nl" ? "nl" : "en";
    document.documentElement.lang = lang.now;
    document.querySelectorAll("[data-t]").forEach((e) => { e.innerHTML = lang.get(e.dataset.t); });
    document.querySelectorAll("[data-t-label]").forEach((e) => e.setAttribute("aria-label", lang.get(e.dataset.tLabel)));
    document.querySelectorAll("button[data-lang]").forEach((e) => e.setAttribute("aria-pressed", String(e.dataset.lang === lang.now)));
    document.querySelectorAll('a[href*="terms"]').forEach((e) => {
      e.setAttribute("href", e.getAttribute("href").replace(/terms(-nl)?\.html/, lang.now === "nl" ? "terms-nl.html" : "terms.html"));
    });
    // On the page for a wrong address, the links to the home page keep the language too.
    document.querySelectorAll('a[href^="/"]').forEach((e) => {
      e.setAttribute("href", e.getAttribute("href").replace("?lang=nl", "").replace(/(?=#|$)/, lang.now === "nl" ? "?lang=nl" : ""));
    });
    document.dispatchEvent(new Event("lang")); // main.js listens, because texts change size
  },

  // Storage can be blocked, for example in a private window. The switch then still works.
  remember(code) { try { localStorage.setItem("lang", code); } catch { /* fine */ } },
  remembered() { try { return localStorage.getItem("lang"); } catch { return null; } },
};

{
  // Take the English texts from the page itself, so they're written down only once.
  document.querySelectorAll("[data-t]").forEach((e) => { TEXT.en[e.dataset.t] ??= e.innerHTML; });
  document.querySelectorAll("[data-t-label]").forEach((e) => { TEXT.en[e.dataset.tLabel] ??= e.getAttribute("aria-label"); });

  document.querySelectorAll("[data-lang]").forEach((e) => e.addEventListener("click", () => {
    lang.remember(e.dataset.lang);
    if (e.localName === "button") lang.set(e.dataset.lang); // on the Terms pages these are links
  }));

  const asked = new URLSearchParams(location.search).get("lang");
  if (document.querySelector("button[data-lang]")) lang.set(asked ?? lang.remembered() ?? "en");
}
