import { emptyLetter, normalize } from './model.js';
import { followCv, refreshLetter } from './letter.js';

// Påhittad person. Telefonnumret ligger i den serie som är reserverad för fiktiva nummer.
export const exampleCv = () => normalize({
  contact: {
    name: 'Sara Lindqvist', title: 'Undersköterska', email: 'sara.lindqvist@example.com', phone: '070-174 06 35',
    city: 'Örebro', linkedin: '', web: '', license: 'B',
  },
  profile: 'Undersköterska med åtta års erfarenhet av äldreomsorg och ortopedi. Van att leda arbetet på avdelningen, handleda elever och hålla lugnet när det kör ihop sig. Söker nu en tjänst inom rehabilitering.',
  work: [
    { title: 'Undersköterska, ortopedavdelning', org: 'Regionsjukhuset', city: 'Örebro', fromM: '9', fromY: '2021', now: true,
      desc: '- Omvårdnad och mobilisering av patienter efter höft- och knäoperationer\n- Handledare för sex elever från vård- och omsorgsprogrammet\n- Tog fram en checklista för utskrivning som nu används på hela avdelningen' },
    { title: 'Undersköterska', org: 'Äldreboendet Björkgården', city: 'Kumla', fromM: '6', fromY: '2018', toM: '8', toY: '2021',
      desc: '- Kontaktperson för fyra boende och deras anhöriga\n- Ansvarig för schema och beställningar under sommaren' },
    { title: 'Butiksbiträde, extra', org: 'Livsmedelshallen', city: 'Kumla', fromM: '8', fromY: '2016', toM: '5', toY: '2018',
      desc: '- Kassa, varupåfyllning och stängning' },
  ],
  education: [
    { title: 'Specialistundersköterska, ortopedi', org: 'Yrkeshögskolan', city: 'Örebro', fromM: '', fromY: '2022', toY: '2023', desc: '' },
    { title: 'Vård- och omsorgsprogrammet', org: 'Kumla gymnasium', city: 'Kumla', fromY: '2015', toY: '2018', desc: '' },
  ],
  skills: ['Mobilisering och förflyttning', 'Sårvård', 'Läkemedelsdelegering', 'Journalföring i Cosmic', 'Handledning', 'HLR'],
  languages: [{ name: 'Svenska', level: 'modersmal' }, { name: 'Engelska', level: 'goda' }, { name: 'Finska', level: 'grund' }],
  courses: [{ title: 'Förflyttningskunskap, instruktör', org: 'Regionen', year: '2022' }],
  references: { mode: 'request' },
});

/** Ett brev från samma person. */
export function exampleLetter() {
  const cv = exampleCv();
  const doc = { ...emptyLetter(), job: 'Undersköterska', company: 'Björklidens rehabilitering', person: 'Anna Berg' };
  followCv(doc, cv);
  Object.assign(doc.answers, {
    source: 'platsbanken', tasks: ['Mobilisering och förflyttning', 'Kontakt med anhöriga'], traits: ['Lugn', 'Noggrann'], reasons: ['hjalpa', 'rykte'], start: 'm2',
    proud: 'Förra året tog jag fram en checklista för utskrivning som nu används på hela avdelningen',
  });
  refreshLetter(doc);
  return normalize(doc);
}
