// Frågeflödets svarsalternativ: yrken, arbetsuppgifter, kunskaper och utbildningar. Ingen DOM.
// Arbetsuppgifterna hamnar ordagrant som punkter i CV:t och används även efter ”Van vid …” i profilen.
// Skriv dem därför som substantiv: ”Kassaarbete”, inte ”Jobbade i kassan”.

export const FIELDS = {
  vard: {
    name: 'Vård och omsorg',
    skills: ['Omvårdnad', 'Dokumentation enligt SoL och HSL', 'Läkemedelsdelegering', 'Förflyttningsteknik', 'Demensvård', 'Palliativ vård', 'Basala hygienrutiner', 'Lågaffektivt bemötande', 'Hjälpmedel och lyftar', 'Matlagning'],
    certs: ['HLR', 'Legitimation som sjuksköterska', 'Skyddad yrkestitel undersköterska', 'Förflyttningskunskap', 'Basal hygien'],
    jobs: {
      Undersköterska: ['Omvårdnad och personlig hygien', 'Läkemedelsutdelning på delegering', 'Dokumentation i journalsystem', 'Mobilisering och förflyttning', 'Såromläggning och provtagning', 'Kontakt med anhöriga', 'Kontaktmannaskap', 'Samarbete med sjuksköterska och arbetsterapeut'],
      Vårdbiträde: ['Hjälp med personlig hygien', 'Matlagning och måltidsstöd', 'Städning och tvätt', 'Promenader och sociala aktiviteter', 'Dokumentation av dagliga insatser', 'Hemtjänstbesök efter schema', 'Kontakt med anhöriga'],
      'Personlig assistent': ['Stöd i vardagen utifrån brukarens önskemål', 'Hjälp med personlig hygien och måltider', 'Följeslagare på fritidsaktiviteter och resor', 'Förflyttningar med lyft', 'Kontakt med anhöriga och vårdgivare', 'Ensamarbete och jourpass', 'Inköp och hushållsarbete'],
      Stödassistent: ['Pedagogiskt stöd i vardagen', 'Planering av aktiviteter', 'Genomförandeplaner och dokumentation', 'Lågaffektivt bemötande', 'Kontakt med anhöriga och gode män', 'Stöd vid måltider och hygien', 'Läkemedelsutdelning på delegering'],
      Sjuksköterska: ['Bedömning av patienters vårdbehov', 'Läkemedelshantering', 'Provtagning och infarter', 'Arbetsledning på avdelningen', 'Journalföring', 'Patientsamtal och rådgivning', 'Samordning av utskrivning', 'Handledning av studenter'],
      'Medicinsk sekreterare': ['Journalskrivning', 'Tidsbokning och kallelser', 'Reception och telefonkontakt med patienter', 'Diagnoskodning', 'Remisshantering', 'Arkivering och statistik'],
    },
  },
  skola: {
    name: 'Skola och barnomsorg',
    skills: ['Läroplanen Lgr22', 'Läroplanen Lpfö 18', 'Konflikthantering', 'Tecken som stöd', 'Bildstöd', 'Särskilt stöd', 'Unikum', 'Skapande verksamhet', 'Föräldrakontakt', 'Gruppledning'],
    certs: ['Lärarlegitimation', 'HLR för barn', 'Livräddning i vatten', 'Första hjälpen'],
    jobs: {
      Barnskötare: ['Planering av aktiviteter för barngruppen', 'Hämtning, lämning och föräldrakontakt', 'Måltider, vila och blöjbyten', 'Utevistelse och utflykter', 'Pedagogisk dokumentation', 'Inskolning av nya barn', 'Skapande verksamhet och sagostunder'],
      Förskollärare: ['Ansvar för undervisningen i barngruppen', 'Planering utifrån läroplanen', 'Utvecklingssamtal', 'Pedagogisk dokumentation', 'Handledning av kollegor och studenter', 'Inskolning av nya barn', 'Samverkan med elevhälsa och förskoleklass'],
      Elevassistent: ['Stöd till enskilda elever i klassrummet', 'Anpassning av skoluppgifter', 'Rastvakt och konflikthantering', 'Samarbete med lärare och elevhälsa', 'Stöd vid måltider och förflyttningar', 'Föräldrakontakt', 'Bildstöd och tecken som stöd'],
      Lärare: ['Planering och genomförande av undervisning', 'Bedömning och betygssättning', 'Mentorskap', 'Utvecklingssamtal', 'Anpassningar för elever med särskilda behov', 'Föräldrakontakt', 'Ämnesarbete tillsammans med kollegor'],
      Fritidsledare: ['Planering av fritidsaktiviteter', 'Relationsskapande arbete med ungdomar', 'Lovaktiviteter och utflykter', 'Konflikthantering', 'Samarbete med skola och föräldrar', 'Öppning och stängning av fritidsgården'],
    },
  },
  butik: {
    name: 'Butik och försäljning',
    skills: ['Kassasystem', 'Kundbemötande', 'Merförsäljning', 'Varuexponering', 'Lagersaldo och beställning', 'Reklamationer', 'Egenkontroll av livsmedel', 'Sociala medier', 'Excel', 'Svinnhantering'],
    certs: ['Livsmedelshygien', 'Truckkort', 'Ansvarsfull försäljning av tobak och folköl', 'HLR'],
    jobs: {
      Butiksbiträde: ['Kassaarbete', 'Varupåfyllning', 'Kundservice i butiken', 'Skyltning och kampanjer', 'Beställning av varor', 'Inventering', 'Öppning och stängning av butiken', 'Kontroll av datum och temperaturer'],
      Kassabiträde: ['Kassaarbete', 'Kundservice', 'Kassaavstämning', 'Returer och reklamationer', 'Hjälp i självscanning', 'Paket- och ombudstjänster', 'Varupåfyllning'],
      Säljare: ['Försäljning till privatkunder', 'Försäljning till företag', 'Behovsanalys och rådgivning', 'Merförsäljning', 'Offerter och avtal', 'Uppföljning av kunder', 'Arbete mot säljmål', 'Mässor och event'],
      Butikschef: ['Personalansvar', 'Schemaläggning', 'Budget och uppföljning', 'Rekrytering och introduktion', 'Inköp och sortiment', 'Kampanjer och skyltning', 'Arbetsmiljöarbete', 'Förhandling med leverantörer'],
      Telefonförsäljare: ['Uppsökande försäljning per telefon', 'Bokning av kundmöten', 'Arbete mot säljmål', 'Registrering i kundsystem', 'Uppföljning av befintliga kunder', 'Avtalstecknande'],
    },
  },
  lager: {
    name: 'Lager och logistik',
    skills: ['Plock och pack', 'Lagersystem (WMS)', 'Handdator', 'Inleverans', 'Inventering', 'Godshantering', 'Pallbyggnad', '5S', 'SAP', 'Skiftarbete'],
    certs: ['Truckkort A', 'Truckkort B', 'Traverskort', 'Säkra lyft', 'ADR-intyg'],
    jobs: {
      Lagerarbetare: ['Plock och pack', 'Godsmottagning och inleverans', 'Truckkörning', 'Inventering', 'Lastning och lossning', 'Kvalitetskontroll av order', 'Arbete med handdator och lagersystem', 'Pallbyggnad och emballering'],
      Truckförare: ['Körning med motviktstruck', 'Körning med skjutstativtruck', 'Lastning och lossning av lastbilar', 'Inlagring på höglager', 'Daglig tillsyn av truck', 'Avvikelsehantering', 'Påfyllning av plockplatser'],
      Terminalarbetare: ['Sortering av gods och paket', 'Lastning och lossning', 'Scanning och registrering', 'Truckkörning', 'Hantering av skadat gods', 'Kontakt med chaufförer', 'Nattskift och tidspressat arbete'],
      Logistiker: ['Transportbokning', 'Lageroptimering', 'Beställningar och prognoser', 'Kontakt med leverantörer och speditörer', 'Uppföljning av leveransprecision', 'Tulldokument', 'Planering av in- och utleveranser'],
    },
  },
  transport: {
    name: 'Transport',
    skills: ['Digital färdskrivare', 'Kör- och vilotider', 'Ruttplanering', 'Lastsäkring', 'Sparsam körning', 'Kundbemötande', 'Fordonskontroll', 'Lokalkännedom', 'Bakgavellyft', 'Kranarbete'],
    certs: ['Yrkeskompetensbevis (YKB)', 'Förarkort', 'ADR-intyg', 'Truckkort', 'Taxiförarlegitimation', 'Arbete på väg'],
    jobs: {
      Lastbilschaufför: ['Distributionskörning', 'Fjärrkörning', 'Lastning, lossning och lastsäkring', 'Daglig tillsyn av fordon', 'Fraktsedlar och leveranskvitton', 'Kundkontakt vid leverans', 'Körning med släp', 'Planering av rutter'],
      Budbilsförare: ['Leveranser till privatpersoner och företag', 'Planering av rutter', 'Lastning och sortering av paket', 'Kundkontakt vid leverans', 'Hantering av handdator och kvittenser', 'Daglig tillsyn av fordon', 'Bärhjälp och inbärning'],
      Busschaufför: ['Linjetrafik enligt tidtabell', 'Biljettförsäljning och resenärsservice', 'Säkerhetskontroll av bussen', 'Hjälp till resenärer med rullstol och barnvagn', 'Skolskjuts', 'Rapportering av avvikelser', 'Beställningstrafik'],
      Taxiförare: ['Persontransporter', 'Färdtjänst och sjukresor', 'Hjälp vid i- och urstigning', 'Betalning och redovisning', 'Skolskjuts', 'Daglig tillsyn av bilen', 'Kundservice'],
    },
  },
  restaurang: {
    name: 'Restaurang och hotell',
    skills: ['Livsmedelshygien', 'Egenkontroll', 'Kassasystem', 'Allergener och specialkost', 'Menyplanering', 'Bordsservering', 'Bokningssystem', 'Dryckeskunskap', 'Råvarubeställning', 'Kaffe och latte art'],
    certs: ['Livsmedelshygien', 'Ansvarsfull alkoholservering', 'HLR', 'Brandskydd'],
    jobs: {
      Kock: ['Matlagning på löpande band under service', 'Förberedelser av råvaror', 'Menyplanering', 'Beställning av råvaror', 'Specialkost och allergener', 'Egenkontroll och livsmedelshygien', 'Ansvar för varm- eller kallkök', 'Lunchservering'],
      Servitör: ['Bordsservering', 'Beställningar och betalning', 'Dukning och förberedelser', 'Råd om mat och dryck', 'Bokningar och gästmottagande', 'Servering vid fester och konferenser', 'Stängning och kassaavstämning'],
      Restaurangbiträde: ['Kassaarbete och beställningar', 'Enklare matlagning', 'Disk och städning', 'Påfyllning av varor', 'Servering', 'Öppning och stängning', 'Kontroll av temperaturer och datum'],
      Barista: ['Kaffetillredning', 'Kassaarbete', 'Kundservice', 'Bakning och smörgåsberedning', 'Beställning av varor', 'Öppning och stängning av kaféet', 'Skötsel av espressomaskin'],
      Hotellreceptionist: ['In- och utcheckning', 'Bokningar per telefon och mejl', 'Gästservice', 'Kassa och fakturering', 'Hantering av klagomål', 'Samordning med städ och kök', 'Nattpass och ensamarbete'],
    },
  },
  service: {
    name: 'Städ, fastighet och säkerhet',
    skills: ['Städmetoder och kemikaliekunskap', 'Golvvård', 'Fönsterputs', 'Enklare reparationer', 'Trädgårdsskötsel', 'Nyckelhantering', 'Larmsystem', 'Rapportskrivning', 'Konflikthantering', 'Kundbemötande'],
    certs: ['SRY-certifikat', 'Väktarutbildning', 'Ordningsvaktsförordnande', 'Heta arbeten', 'Säkra lyft', 'HLR'],
    jobs: {
      Lokalvårdare: ['Daglig städning av kontor och lokaler', 'Golvvård med maskin', 'Fönsterputs', 'Storstädning och flyttstädning', 'Påfyllning av förbrukningsvaror', 'Städning enligt hygienrutiner', 'Kontakt med kunder', 'Ansvar för nycklar och larm'],
      Hotellstädare: ['Städning av hotellrum', 'Bäddning och byte av linne', 'Städning av allmänna ytor', 'Påfyllning av rumsartiklar', 'Rapportering av fel på rummen', 'Arbete enligt tidsschema', 'Kontroll av färdiga rum'],
      Vaktmästare: ['Enklare reparationer och underhåll', 'Felanmälningar', 'Möblering inför möten och event', 'Skötsel av utemiljö', 'Post- och godshantering', 'Kontakt med entreprenörer', 'Tillsyn av larm och brandskydd'],
      Fastighetsskötare: ['Rondering och tillsyn av fastigheter', 'Felavhjälpning hos hyresgäster', 'Skötsel av ventilation och värme', 'Snöröjning och gräsklippning', 'Besiktning av lägenheter', 'Kontakt med hyresgäster', 'Beställning av entreprenörer'],
      Väktare: ['Rondering', 'Larmutryckning', 'Stationär bevakning', 'Tillträdeskontroll', 'Rapportskrivning', 'Kundservice och bemötande', 'Butikskontroll'],
    },
  },
  bygg: {
    name: 'Bygg och anläggning',
    skills: ['Ritningsläsning', 'Handverktyg och maskiner', 'Egenkontroller', 'Säkerhet på byggarbetsplats', 'Mätning och utsättning', 'Materialberäkning', 'Kundkontakt', 'Ställningsbyggnad', 'AMA', 'Självständigt arbete'],
    certs: ['Heta arbeten', 'ID06', 'Fallskydd', 'Ställningsbyggarintyg', 'Våtrumsbehörighet', 'Säkra lyft', 'ECY-certifikat elektriker'],
    jobs: {
      Snickare: ['Nybyggnation av hus', 'Renovering och tillbyggnad', 'Stomresning', 'Montering av fönster och dörrar', 'Köks- och badrumsmontering', 'Arbete efter ritning', 'Inredning och finsnickeri', 'Kontakt med kunder och andra yrkesgrupper'],
      Elektriker: ['Elinstallationer i bostäder', 'Installationer i industri och kontor', 'Felsökning och service', 'Montering av elcentraler', 'Installation av laddboxar och solceller', 'Arbete efter ritning och elschema', 'Egenkontroll och dokumentation'],
      Målare: ['Invändig målning', 'Utvändig målning', 'Tapetsering', 'Spackling och slipning', 'Fönsterrenovering', 'Färgsättning tillsammans med kund', 'Skyddstäckning och förberedelser'],
      'VVS-montör': ['Installation av värme och sanitet', 'Service och felsökning', 'Byte av stammar', 'Montering av badrum och kök', 'Installation av värmepumpar', 'Svetsning och lödning av rör', 'Kontakt med kunder'],
      Anläggningsarbetare: ['Markarbete och schaktning', 'Rörläggning', 'Plattsättning och kantsten', 'Asfaltering', 'Betonggjutning', 'Körning av entreprenadmaskiner', 'Trafikavstängningar', 'Mätning med laser och GPS'],
    },
  },
  industri: {
    name: 'Industri och verkstad',
    skills: ['CNC', 'Ritningsläsning', 'Mätverktyg', 'Lean och 5S', 'Kvalitetskontroll', 'Förebyggande underhåll', 'Svetsning', 'Robotar och automation', 'Skiftarbete', 'Felsökning'],
    certs: ['Truckkort', 'Traverskort', 'Svetslicens', 'Heta arbeten', 'Säkra lyft', 'HLR'],
    jobs: {
      Maskinoperatör: ['Körning och övervakning av maskiner', 'Omställning av maskiner', 'Kvalitetskontroll', 'Felsökning vid driftstopp', 'Förebyggande underhåll', 'Materialförsörjning till linjen', 'Rapportering av produktion', 'Skiftarbete'],
      Montör: ['Montering efter ritning', 'Arbete vid monteringslinje', 'Provning och kvalitetskontroll', 'Arbete med skruvdragare och momentverktyg', 'Lödning och kabeldragning', 'Materialplock', 'Förbättringsarbete'],
      Svetsare: ['MIG- och MAG-svetsning', 'TIG-svetsning', 'Arbete efter ritning', 'Slipning och efterbearbetning', 'Kontroll av svetsar', 'Montering av konstruktioner', 'Skärning och kapning'],
      Fordonsmekaniker: ['Service enligt tillverkarens anvisningar', 'Felsökning med diagnosverktyg', 'Reparation av bromsar och hjulupphängning', 'Motor- och växellådsarbete', 'Däckbyten', 'Kundkontakt och kostnadsförslag', 'Förberedelser inför besiktning'],
    },
  },
  kontor: {
    name: 'Kontor och ekonomi',
    skills: ['Excel', 'Word och PowerPoint', 'Fortnox', 'Visma', 'SAP', 'CRM-system', 'Diarieföring', 'Protokoll', 'Ärendehantering', 'GDPR'],
    certs: ['Projektledningscertifiering', 'Excel, fortsättningskurs', 'Arbetsmiljöutbildning (BAM)'],
    jobs: {
      Administratör: ['Registrering och uppdatering av uppgifter', 'Posthantering och arkivering', 'Bokning av möten och resor', 'Protokoll och mötesanteckningar', 'Kontakt med kunder och leverantörer', 'Fakturahantering', 'Sammanställning av underlag och rapporter'],
      Receptionist: ['Mottagande av besökare', 'Telefonväxel och mejl', 'Bokning av konferensrum', 'Post och bud', 'Beställning av kontorsmaterial', 'Passerkort och nycklar', 'Administrativt stöd'],
      Ekonomiassistent: ['Löpande bokföring', 'Leverantörsreskontra', 'Kundreskontra och fakturering', 'Avstämningar', 'Momsredovisning', 'Löneunderlag', 'Stöd vid månads- och årsbokslut'],
      Kundtjänstmedarbetare: ['Kundservice per telefon', 'Kundservice via mejl och chatt', 'Ärendehantering i kundsystem', 'Reklamationer', 'Felsökning tillsammans med kunden', 'Merförsäljning', 'Uppföljning av kundnöjdhet'],
      Projektledare: ['Planering och uppföljning av projekt', 'Budgetansvar', 'Ledning av projektgrupp', 'Kontakt med beställare', 'Upphandling av leverantörer', 'Riskanalys', 'Rapportering till styrgrupp'],
      'HR-assistent': ['Rekryteringsadministration', 'Anställningsavtal', 'Introduktion av nyanställda', 'Stöd till chefer i personalfrågor', 'Löneunderlag', 'Uppdatering av personalregister', 'Frånvarouppföljning'],
    },
  },
  it: {
    name: 'IT och teknik',
    skills: ['JavaScript', 'Python', 'SQL', 'Git', 'Microsoft 365', 'Active Directory', 'Nätverk', 'Linux', 'Molntjänster', 'Agilt arbetssätt'],
    certs: ['ITIL Foundation', 'Microsoft-certifiering', 'AWS-certifiering', 'Cisco CCNA', 'Scrum Master'],
    jobs: {
      Systemutvecklare: ['Utveckling av nya funktioner', 'Kodgranskning', 'Automatiserade tester', 'Felsökning och buggrättning', 'Utveckling av API:er', 'Databasdesign', 'Drift och driftsättning', 'Kravarbete tillsammans med beställare'],
      Webbutvecklare: ['Utveckling av webbplatser', 'Responsiv design', 'Tillgänglighetsanpassning', 'Arbete i publiceringssystem', 'Integrationer mot andra system', 'Prestandaoptimering', 'Kontakt med kunder och designer'],
      'IT-tekniker': ['Installation av datorer och servrar', 'Användarsupport på plats och på distans', 'Hantering av konton och behörigheter', 'Nätverksunderhåll', 'Säkerhetskopiering', 'Inköp av utrustning', 'Dokumentation av system'],
      Supporttekniker: ['Användarsupport per telefon och chatt', 'Felsökning av program och hårdvara', 'Ärendehantering', 'Fjärrstyrning av datorer', 'Guider och instruktioner till användare', 'Eskalering till andra linjen', 'Lösenord och behörigheter'],
      Testare: ['Manuell testning', 'Automatiserad testning', 'Testfall och testplaner', 'Felrapportering', 'Regressionstester', 'Samarbete med utvecklare', 'Acceptanstester med användare'],
    },
  },
  skonhet: {
    name: 'Skönhet och hälsa',
    skills: ['Kundkonsultation', 'Bokningssystem', 'Produktförsäljning', 'Hygienrutiner', 'Färgkunskap', 'Anatomi', 'Träningsplanering', 'Kostrådgivning', 'Sociala medier', 'Kassasystem'],
    certs: ['Gesällbrev', 'Certifierad massör', 'Licens som personlig tränare', 'HLR'],
    jobs: {
      Frisör: ['Klippning', 'Färgning och slingor', 'Styling och uppsättningar', 'Konsultation med kunder', 'Produktförsäljning', 'Kassaarbete och bokningar', 'Ordning och hygien på salongen'],
      Hudterapeut: ['Ansiktsbehandlingar', 'Hudanalys', 'Vaxning och frans- och brynfärgning', 'Råd om hudvård', 'Produktförsäljning', 'Bokningar och kundregister', 'Hygienrutiner'],
      'Personlig tränare': ['Individuella träningsprogram', 'Gruppträning', 'Kostrådgivning', 'Uppföljning av mål', 'Försäljning av medlemskap', 'Instruktion i gymmet', 'Introduktion av nya medlemmar'],
      Massör: ['Klassisk massage', 'Idrottsmassage', 'Behandlingsplaner', 'Råd om rörlighet och stretching', 'Journalföring', 'Bokningar och betalning', 'Friskvård på företag'],
    },
  },
};

export const VOLUNTEER = {
  Tränare: ['Planering av träningar', 'Ledning av barn och ungdomar', 'Laguttagning och matcher', 'Kontakt med föräldrar', 'Cuper och resor', 'Schema och bokning av lokaler'],
  Ungdomsledare: ['Planering av aktiviteter', 'Ledning av gruppen', 'Läger och utflykter', 'Kontakt med föräldrar', 'Introduktion av nya ledare', 'Ansvar för säkerheten'],
  Styrelseledamot: ['Styrelsemöten och beslut', 'Planering av årsmöte', 'Bidragsansökningar', 'Medlemsvärvning', 'Kontakt med kommun och förbund', 'Protokoll'],
  Kassör: ['Föreningens bokföring', 'Budget och årsbokslut', 'Fakturor och utbetalningar', 'Medlemsavgifter', 'Bidragsansökningar', 'Rapportering till styrelsen'],
  Läxhjälpare: ['Läxhjälp i matematik och svenska', 'Stöd till elever i grundskolan', 'Språkträning', 'Studieteknik', 'Samarbete med skolan'],
  Volontär: ['Insamling och försäljning', 'Sortering av kläder och varor', 'Matutdelning', 'Samtal och socialt stöd', 'Mottagande av nyanlända', 'Planering av evenemang'],
  Funktionär: ['Entré och publikvärd', 'Försäljning i kiosk', 'Uppbyggnad och rivning', 'Information till besökare', 'Säkerhet och ordning', 'Samordning av andra funktionärer'],
};

// När yrket inte finns i banken.
export const COMMON_TASKS = ['Kundkontakt', 'Planering av det dagliga arbetet', 'Dokumentation och rapportering', 'Samarbete med andra avdelningar', 'Kvalitetskontroll', 'Beställningar och inköp', 'Administration', 'Förbättring av rutiner'];

// Visar ansvar och passar i nästan alla jobb. Egna rader så att de syns i CV:t.
export const EXTRA_TASKS = ['Introduktion av nya kollegor', 'Handledning av elever eller praktikanter', 'Ansvar för schema och bemanning', 'Ansvar för arbetet under kvällar och helger', 'Ersättare för närmaste chef'];

export const COMMON_SKILLS = ['Excel', 'Word', 'Planering', 'Handledning', 'Problemlösning', 'Sociala medier'];

export const LICENSES = ['AM', 'A', 'B', 'BE', 'C', 'CE', 'D'];

export const LANGUAGES = ['Svenska', 'Engelska', 'Arabiska', 'Finska', 'Somaliska', 'Persiska', 'Dari', 'Kurdiska', 'Tigrinja', 'Polska', 'Ukrainska', 'Bosniska', 'Turkiska', 'Spanska', 'Tyska', 'Franska'];

export const GOALS = {
  fast: { name: 'Ett fast jobb', text: 'ett fast jobb' },
  forsta: { name: 'Mitt första jobb', text: 'mitt första jobb' },
  extra: { name: 'Ett extrajobb', text: 'ett extrajobb' },
  sommar: { name: 'Ett sommarjobb', text: 'ett sommarjobb' },
  vikariat: { name: 'Ett vikariat', text: 'ett vikariat' },
  praktik: { name: 'En praktikplats', text: 'en praktikplats' },
  oppen: { name: 'Jag är öppen för det mesta', text: 'jobb' },
};

// Vad för slags jobb det var. Läggs efter titeln: ”Butiksbiträde, sommarjobb”.
export const JOB_KINDS = { '': 'Vanlig anställning', extrajobb: 'Extrajobb', sommarjobb: 'Sommarjobb', vikariat: 'Vikariat', praktik: 'Praktik' };

const PROGRAMS = ['Vård- och omsorgsprogrammet', 'Barn- och fritidsprogrammet', 'Bygg- och anläggningsprogrammet', 'El- och energiprogrammet', 'Fordons- och transportprogrammet', 'Försäljnings- och serviceprogrammet', 'Hotell- och turismprogrammet', 'Industritekniska programmet', 'Restaurang- och livsmedelsprogrammet', 'VVS- och fastighetsprogrammet', 'Ekonomiprogrammet', 'Estetiska programmet', 'Naturvetenskapsprogrammet', 'Samhällsvetenskapsprogrammet', 'Teknikprogrammet', 'Introduktionsprogram'];

// titles: förslag att klicka på. title: ifyllt från början.
export const SCHOOLS = {
  gymnasium: { name: 'Gymnasiet', ask: 'Vilket program gick du?', titles: PROGRAMS },
  komvux: { name: 'Komvux', ask: 'Vad läste du på komvux?', titles: ['Gymnasieexamen', 'Undersköterskeutbildning', 'Barnskötarutbildning', 'Grundläggande behörighet', 'Svenska som andraspråk', 'Yrkesutbildning inom bygg', 'Yrkesutbildning inom transport', 'Yrkesutbildning inom restaurang'] },
  yh: { name: 'Yrkeshögskola', ask: 'Vad heter utbildningen?', titles: ['Medicinsk sekreterare', 'Redovisningsekonom', 'Webbutvecklare', 'Projektledare', 'Stödpedagog', 'Specialistundersköterska', 'Logistiker', 'Drifttekniker'] },
  hogskola: { name: 'Högskola eller universitet', ask: 'Vad läste du?', titles: ['Kandidatexamen', 'Masterexamen', 'Civilingenjörsexamen', 'Högskoleingenjörsexamen', 'Sjuksköterskeexamen', 'Lärarexamen', 'Förskollärarexamen', 'Socionomexamen', 'Fristående kurser'] },
  folkhogskola: { name: 'Folkhögskola', ask: 'Vilken kurs gick du?', titles: ['Allmän kurs', 'Fritidsledarutbildning', 'Skrivarkurs', 'Musikkurs', 'Behandlingspedagog'] },
  sfi: { name: 'Sfi', ask: 'Vad läste du?', title: 'Svenska för invandrare, sfi', titles: ['Sfi, kurs B', 'Sfi, kurs C', 'Sfi, kurs D', 'Svenska för invandrare, sfi'] },
  grundskola: { name: 'Grundskola', ask: 'Vad gick du?', title: 'Grundskola', titles: ['Grundskola'] },
  annan: { name: 'Något annat', ask: 'Vad heter utbildningen?', titles: [] },
};

// Alla passar efter ”Jag är …”. Meningen används i den personliga profilen.
export const TRAITS = {
  Noggrann: 'Jag gör klart det jag har börjat och kontrollerar hellre en gång för mycket.',
  Punktlig: 'Jag kommer i tid och går att lita på.',
  Social: 'Jag har lätt för att prata med människor, både kollegor och kunder.',
  Lugn: 'Jag behåller lugnet när det kör ihop sig.',
  Ansvarstagande: 'Jag ser vad som behöver göras och ser till att det blir gjort.',
  Självgående: 'Jag planerar mitt arbete själv och frågar när något är oklart.',
  Samarbetsvillig: 'Jag trivs i grupp och hjälper gärna till där det behövs.',
  Serviceinriktad: 'Jag tycker om att hjälpa andra och tar mig tid att lyssna.',
  Snabblärd: 'Jag sätter mig snabbt in i nya arbetsuppgifter och rutiner.',
  Flexibel: 'Jag kan jobba olika tider och ställer om när planen ändras.',
  Lösningsfokuserad: 'När något strular letar jag efter en lösning.',
  Strukturerad: 'Jag håller ordning och har koll på vad som ska göras härnäst.',
  Stresstålig: 'Jag trivs när det är högt tempo.',
  Tålmodig: 'Jag tar mig den tid som behövs, även när det går långsamt.',
  Lyhörd: 'Jag märker hur andra mår och anpassar mig efter det.',
  Kreativ: 'Jag kommer gärna med idéer och provar nya sätt att arbeta.',
};

const known = new Set([...Object.values(FIELDS).flatMap((f) => Object.values(f.jobs)), ...Object.values(VOLUNTEER), COMMON_TASKS, EXTRA_TASKS].flat().map((t) => t.toLowerCase()));
/** Kommer raden från banken? Bara de är säkert skrivna så att de passar efter ”Van vid …”. */
export const isBankTask = (line) => known.has(line.toLowerCase());

const byTitle = new Map(Object.entries(FIELDS).flatMap(([field, f]) => Object.entries(f.jobs).map(([title, tasks]) => [title.toLowerCase(), { title, field, tasks }])));

/** ”Butiksbiträde, sommarjobb” delas i titel och typ. */
export function splitTitle(value) {
  const m = value.trim().match(/^(.*\S)\s*,\s*([^,]+)$/);
  return m && m[2] && Object.hasOwn(JOB_KINDS, m[2].trim().toLowerCase()) ? { title: m[1], kind: m[2].trim().toLowerCase() } : { title: value.trim(), kind: '' };
}
export const joinTitle = (title, kind) => (title.trim() && kind ? `${title.trim()}, ${kind}` : title.trim());

/** Slår upp ett yrke. Klarar tillägg som ”Undersköterska, natt” och ”Undersköterska ortopeden”. */
export function findJob(value) {
  const v = value.trim().toLowerCase();
  if (byTitle.has(v)) return byTitle.get(v);
  // Titeln ska följas av slut, mellanslag eller skiljetecken, så att ”Lärare” inte hittas i ”Lärarens”.
  const hit = [...byTitle.keys()].filter((t) => v.startsWith(t) && !/^[\p{L}\d-]/u.test(v.slice(t.length))).sort((a, b) => b.length - a.length)[0];
  return hit ? byTitle.get(hit) : null;
}

export function searchJobs(query, limit = 12) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const all = [...byTitle.values()];
  const starts = all.filter((j) => j.title.toLowerCase().startsWith(q));
  const has = all.filter((j) => !starts.includes(j) && (j.title.toLowerCase().includes(q) || FIELDS[j.field].name.toLowerCase().includes(q)));
  return [...starts, ...has].slice(0, limit).map((j) => j.title);
}

/** Förslag från alla aktuella områden: allt från det första, det vanligaste från resten. */
export const pickFrom = (areas, key, rest) => [...new Set(areas.flatMap((f, i) => (i ? FIELDS[f][key].slice(0, rest) : FIELDS[f][key])))];

/** Områden som är aktuella för personen: det sökta yrket först, sedan jobben. */
export const fieldsOf = (cv) => [...new Set([cv.contact.title, ...cv.work.map((e) => splitTitle(e.title).title)].map((t) => findJob(t)?.field).filter(Boolean))];
