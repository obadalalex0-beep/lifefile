// Právne texty LIFEFILE (Zásady ochrany osobných údajov a Podmienky používania).
// PREVÁDZKOVATEĽA A KONTAKT doplň nižšie – kým sú prázdne, na stránkach sa zobrazí „doplní sa“.
export const OPERATOR = {
  name: "", // napr. "Ján Novák" alebo "LIFEFILE s.r.o."
  address: "", // adresa / sídlo
  id: "", // IČO, ak ide o firmu alebo živnosť
  email: "", // kontaktný e-mail pre otázky o údajoch
};
export const LEGAL_VERSION = "2026-12-02";

type Section = { h: string; p: string[] };
export type LegalDoc = { title: string; updated: string; intro: string; sections: Section[] };

const fill = (v: string, fallback: string) => (v.trim() ? v : fallback);

export function privacy(lang: string): LegalDoc {
  const sk = lang !== "en";
  const o = {
    name: fill(OPERATOR.name, sk ? "[meno prevádzkovateľa – doplní sa]" : "[operator name – to be added]"),
    address: fill(OPERATOR.address, sk ? "[adresa – doplní sa]" : "[address – to be added]"),
    id: OPERATOR.id.trim() ? (sk ? `, IČO ${OPERATOR.id}` : `, company ID ${OPERATOR.id}`) : "",
    email: fill(OPERATOR.email, sk ? "[kontaktný e-mail – doplní sa]" : "[contact email – to be added]"),
  };
  if (sk)
    return {
      title: "Zásady ochrany osobných údajov",
      updated: `Platné od ${LEGAL_VERSION}`,
      intro: "LIFEFILE je aplikácia na prehľad osobných platieb, predplatného, poistiek, vozidiel, záruk a dokumentov. Na ochrane tvojich údajov nám záleží – tu nájdeš, aké údaje spracúvame, prečo a aké máš práva.",
      sections: [
        { h: "1. Prevádzkovateľ", p: [`Prevádzkovateľom je ${o.name}, ${o.address}${o.id}. Kontakt pre otázky o osobných údajoch: ${o.email}.`] },
        {
          h: "2. Aké údaje spracúvame",
          p: [
            "Údaje účtu: e-mail, meno (ak ho zadáš), jazyk, mena, krajina, časové pásmo, nastavenia a (ak ho zadáš) telefónne číslo pre SMS.",
            "Údaje, ktoré si do aplikácie vložíš: platby, predplatné, poistky, vozidlá a ich termíny, záruky, dokumenty a ich súbory, poznámky a údaje rodiny, s ktorou ich zdieľaš.",
            "Bezpečnostné údaje: záznamy o prihláseniach (typ zariadenia, čas a skrátená IP adresa), údaje o dvojfaktorovom overení a zariadeniach na upozornenia.",
            "Čísla platobných kariet ani prihlasovacie údaje do bánk nespracúvame – aplikácia ich odmietne uložiť. LIFEFILE neprijíma ani neposiela platby.",
          ],
        },
        {
          h: "3. Prečo ich spracúvame (účel a právny základ)",
          p: [
            "Na poskytovanie služby – evidenciu, kalendár, štatistiky, upozornenia a mesačný výpis (plnenie zmluvy, čl. 6 ods. 1 písm. b) GDPR).",
            "Na bezpečnosť účtu – záznam prihlásení, upozornenie na nové zariadenie, 2FA (oprávnený záujem, čl. 6 ods. 1 písm. f) GDPR).",
            "Údaje nepredávame, nepoužívame na reklamu ani na profilovanie.",
          ],
        },
        {
          h: "4. Kto sa k údajom dostane (sprostredkovatelia)",
          p: [
            "Supabase – databáza, prihlasovanie a úložisko súborov; údaje sú uložené v EÚ (Frankfurt, Nemecko).",
            "Vercel – prevádzka webovej aplikácie.",
            "Resend – odosielanie e-mailov (upozornenia, mesačný výpis), Google Firebase – upozornenia do mobilnej aplikácie, Twilio – SMS (len ak ich zapneš), Google – prihlásenie cez Google (len ak ho použiješ).",
            "Pri prenose mimo EÚ sa používajú štandardné zmluvné doložky Európskej komisie. Údaje zdieľané s rodinou vidia iba členovia tvojej rodiny.",
          ],
        },
        {
          h: "5. Ako dlho ich uchovávame",
          p: [
            "Kým máš účet. Po zmazaní účtu (Profil → Zmazať účet) sa údaje aj súbory okamžite vymažú; zo záloh databázy zmiznú najneskôr do 30 dní.",
            "Záznamy o prihláseniach slúžia na tvoju bezpečnosť a mažú sa spolu s účtom.",
          ],
        },
        {
          h: "6. Ako údaje chránime",
          p: [
            "Šifrované spojenie (HTTPS) a šifrovanie uložených údajov, každý používateľ vidí iba svoje údaje (vynucuje databáza), voliteľné dvojfaktorové overenie vynucované aj v databáze, zámok aplikácie (PIN, odtlačok, Face ID), upozornenie na prihlásenie z nového zariadenia a bezpečnostné hlavičky prehliadača.",
          ],
        },
        {
          h: "7. Tvoje práva",
          p: [
            "Máš právo na prístup k údajom, opravu, vymazanie, obmedzenie spracúvania, prenosnosť (Profil → Moje údaje → Excel alebo záloha) a právo namietať.",
            `Žiadosť pošli na ${o.email}. Máš tiež právo podať sťažnosť na Úrad na ochranu osobných údajov SR (dataprotection.gov.sk).`,
          ],
        },
        { h: "8. Cookies", p: ["Používame iba nevyhnutné cookies a úložisko v prehliadači – prihlásenie, jazyk, vzhľad a zámok aplikácie. Žiadne reklamné ani sledovacie cookies."] },
        { h: "9. Vek", p: ["Aplikácia je určená osobám od 16 rokov."] },
        { h: "10. Zmeny", p: ["O podstatných zmenách týchto zásad ťa upozorníme v aplikácii alebo e-mailom."] },
      ],
    };
  return {
    title: "Privacy Policy",
    updated: `Effective from ${LEGAL_VERSION}`,
    intro: "LIFEFILE is an app for keeping track of personal payments, subscriptions, insurance, vehicles, warranties and documents. This policy explains what data we process, why, and what rights you have.",
    sections: [
      { h: "1. Controller", p: [`The controller is ${o.name}, ${o.address}${o.id}. Contact for data questions: ${o.email}.`] },
      {
        h: "2. What data we process",
        p: [
          "Account data: email, name (if provided), language, currency, country, time zone, settings and (if provided) a phone number for SMS.",
          "Data you enter: payments, subscriptions, insurance, vehicles and deadlines, warranties, documents and files, notes, and family sharing data.",
          "Security data: sign-in records (device type, time and shortened IP address), two-factor authentication data and notification devices.",
          "We never process payment card numbers or bank credentials – the app refuses to store them. LIFEFILE does not receive or send payments.",
        ],
      },
      {
        h: "3. Why (purpose and legal basis)",
        p: [
          "To provide the service – records, calendar, statistics, reminders and the monthly statement (contract, Art. 6(1)(b) GDPR).",
          "To keep your account secure – sign-in records, new-device alerts, 2FA (legitimate interest, Art. 6(1)(f) GDPR).",
          "We do not sell data or use it for advertising or profiling.",
        ],
      },
      {
        h: "4. Processors",
        p: [
          "Supabase – database, authentication and file storage; data stored in the EU (Frankfurt, Germany).",
          "Vercel – web hosting. Resend – emails. Google Firebase – mobile notifications. Twilio – SMS (only if enabled). Google – Google sign-in (only if used).",
          "Transfers outside the EU rely on the European Commission's standard contractual clauses. Data shared with your family is visible only to your family members.",
        ],
      },
      { h: "5. Retention", p: ["While you have an account. After deleting your account (Profile → Delete account) data and files are erased immediately and disappear from database backups within 30 days."] },
      { h: "6. Security", p: ["Encrypted connections and storage, per-user access enforced by the database, optional two-factor authentication enforced in the database, app lock (PIN, fingerprint, Face ID), new-device sign-in alerts and browser security headers."] },
      { h: "7. Your rights", p: ["You have the right of access, rectification, erasure, restriction, portability (Profile → My data) and objection.", `Send requests to ${o.email}. You may also lodge a complaint with your data protection authority.`] },
      { h: "8. Cookies", p: ["Only strictly necessary cookies and browser storage – sign-in, language, appearance and app lock. No advertising or tracking cookies."] },
      { h: "9. Age", p: ["The app is intended for people aged 16 and over."] },
      { h: "10. Changes", p: ["We will notify you of material changes in the app or by email."] },
    ],
  };
}

export function terms(lang: string): LegalDoc {
  const sk = lang !== "en";
  const op = fill(OPERATOR.name, sk ? "[meno prevádzkovateľa – doplní sa]" : "[operator name – to be added]");
  const mail = fill(OPERATOR.email, sk ? "[kontaktný e-mail – doplní sa]" : "[contact email – to be added]");
  if (sk)
    return {
      title: "Podmienky používania",
      updated: `Platné od ${LEGAL_VERSION}`,
      intro: `Tieto podmienky upravujú používanie aplikácie LIFEFILE, ktorú prevádzkuje ${op}. Registráciou s nimi súhlasíš.`,
      sections: [
        { h: "1. Čo LIFEFILE robí", p: ["LIFEFILE pomáha evidovať platby, predplatné, poistky, vozidlá, záruky a dokumenty a pripomína termíny. Nie je to banka ani platobná služba – platby nespracúva, tlačidlo „Zaplatiť“ iba otvorí stránku poskytovateľa.", "LIFEFILE neposkytuje finančné, právne ani daňové poradenstvo."] },
        { h: "2. Účet a bezpečnosť", p: ["Za správnosť zadaných údajov a za utajenie hesla zodpovedáš ty. Odporúčame zapnúť dvojfaktorové overenie a zámok aplikácie.", "Do aplikácie nezadávaj čísla platobných kariet, PIN kódy ani heslá do bánk."] },
        { h: "3. Upozornenia", p: ["Upozornenia sú pomôcka. Hoci sa snažíme, aby prišli včas, nezaručujeme ich doručenie (napr. pri výpadku siete, e-mailovej služby či vypnutých upozorneniach v telefóne). Za dodržanie termínov a za platby zodpovedáš ty."] },
        { h: "4. Rodina a zdieľanie", p: ["Položky, ktoré zdieľaš s rodinou, uvidia všetci jej členovia. Pozývaj iba ľudí, ktorým dôveruješ."] },
        { h: "5. Zakázané použitie", p: ["Aplikáciu nesmieš zneužívať, obchádzať jej zabezpečenie, nahrávať nezákonný obsah ani ju používať na údaje iných osôb bez ich súhlasu."] },
        { h: "6. Dostupnosť a zmeny služby", p: ["Službu priebežne vylepšujeme a môžeme meniť jej funkcie. Občas môže byť dočasne nedostupná (údržba, výpadky)."] },
        { h: "7. Zrušenie účtu", p: ["Účet môžeš kedykoľvek zmazať v Profile. Pred zmazaním si môžeš stiahnuť svoje údaje (Profil → Moje údaje). Pri závažnom porušení podmienok môžeme účet zrušiť."] },
        { h: "8. Zodpovednosť", p: ["Službu poskytujeme „tak, ako je“. V rozsahu povolenom zákonom nezodpovedáme za nepriame škody, napr. zmeškaný termín, pokutu či úrok z omeškania. Tým nie sú dotknuté práva spotrebiteľa podľa zákona."] },
        { h: "9. Rozhodné právo", p: ["Platí právo Slovenskej republiky. Spotrebiteľ sa môže obrátiť aj na alternatívne riešenie sporov (Slovenská obchodná inšpekcia)."] },
        { h: "10. Kontakt a zmeny podmienok", p: [`Otázky posielaj na ${mail}. O podstatných zmenách podmienok ťa vopred upozorníme.`] },
      ],
    };
  return {
    title: "Terms of Use",
    updated: `Effective from ${LEGAL_VERSION}`,
    intro: `These terms govern the use of LIFEFILE, operated by ${op}. By registering you agree to them.`,
    sections: [
      { h: "1. What LIFEFILE does", p: ["LIFEFILE helps you keep track of payments, subscriptions, insurance, vehicles, warranties and documents and reminds you of deadlines. It is not a bank or payment service – it processes no payments; the Pay button only opens the provider's website.", "LIFEFILE does not provide financial, legal or tax advice."] },
      { h: "2. Account and security", p: ["You are responsible for the accuracy of your data and for keeping your password secret. We recommend enabling two-factor authentication and the app lock.", "Do not enter payment card numbers, PINs or bank passwords."] },
      { h: "3. Reminders", p: ["Reminders are a convenience. We do our best to deliver them on time but cannot guarantee delivery. You remain responsible for meeting deadlines and making payments."] },
      { h: "4. Family sharing", p: ["Items you share with your family are visible to all its members. Invite only people you trust."] },
      { h: "5. Prohibited use", p: ["Do not misuse the app, circumvent its security, upload unlawful content or store other people's data without their consent."] },
      { h: "6. Availability", p: ["We continuously improve the service and may change features. It may occasionally be unavailable."] },
      { h: "7. Closing your account", p: ["You can delete your account at any time in Profile, after downloading your data if you wish. We may close accounts for serious breaches of these terms."] },
      { h: "8. Liability", p: ["The service is provided “as is”. To the extent permitted by law we are not liable for indirect damage such as a missed deadline or late-payment fees. Statutory consumer rights are not affected."] },
      { h: "9. Governing law", p: ["The law of the Slovak Republic applies."] },
      { h: "10. Contact and changes", p: [`Questions: ${mail}. We will notify you of material changes in advance.`] },
    ],
  };
}
