// Pärmen: alla CV:n och brev som är sparade i webbläsaren, ett per nyckel i localStorage. Ingen DOM.
import { ID, docName, emptyCv, emptyLetter, isEmpty, isLetter, normalize } from './model.js';

const OLD = 'meritparmen.cv'; // Här låg det enda CV:t innan det gick att spara flera.
const LAST = 'meritparmen.senast';
export const TYPES = ['cv', 'brev'];
const keyOf = (type, id) => `meritparmen.${type}.${id}`;

function parse(text) {
  if (text === null) return null;
  try {
    return normalize(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Flyttar in CV:t från den gamla nyckeln. Den tas bort först när det nya är sparat. */
export function migrate() {
  const text = localStorage.getItem(OLD);
  if (text === null) return;
  const cv = parse(text);
  if (cv && !isEmpty(cv)) {
    if (!cv.id || localStorage.getItem(keyOf('cv', cv.id))) cv.id = crypto.randomUUID();
    put(cv);
    remember(cv);
  }
  localStorage.removeItem(OLD);
}

export function get(type, id) {
  const doc = ID.test(id ?? '') ? parse(localStorage.getItem(keyOf(type, id))) : null;
  return doc?.type === type ? { ...doc, id } : null;
}

/** Alla av en typ, den senast ändrade först. */
export function list(type) {
  const start = keyOf(type, '');
  return Object.keys(localStorage).filter((k) => k.startsWith(start)).map((k) => get(type, k.slice(start.length))).filter(Boolean)
    .sort((a, b) => b.updated - a.updated);
}

// Att bara bläddra bland frågorna räknas inte som en ändring.
const content = (doc) => JSON.stringify({ ...doc, updated: 0, answers: { ...doc.answers, step: '' } });

/** Sparar. Det som är tomt tas bort i stället. updated ändras bara när innehållet gör det. */
export function put(doc) {
  const key = keyOf(doc.type, doc.id);
  if (isEmpty(doc)) {
    localStorage.removeItem(key);
    return;
  }
  const before = get(doc.type, doc.id);
  if (before ? content(before) !== content(doc) : !doc.updated) doc.updated = Date.now();
  localStorage.setItem(key, JSON.stringify(doc));
}

export const remove = (doc) => localStorage.removeItem(keyOf(doc.type, doc.id));
export const has = (id) => TYPES.some((type) => localStorage.getItem(keyOf(type, id)) !== null);

export function clearAll() {
  for (const k of Object.keys(localStorage)) if (k === LAST || TYPES.some((type) => k.startsWith(keyOf(type, '')))) localStorage.removeItem(k);
}

function last() {
  try {
    return { ...JSON.parse(localStorage.getItem(LAST)) };
  } catch {
    return {};
  }
}
/** Det här är vad som öppnas nästa gång någon går till sidan utan att välja. */
export function remember(doc) {
  if (!isEmpty(doc)) localStorage.setItem(LAST, JSON.stringify({ ...last(), [doc.type]: doc.id }));
}
export const latest = (type) => get(type, last()[type]) ?? list(type)[0] ?? null;

export const blank = (type, id) => ({ ...(type === 'brev' ? emptyLetter() : emptyCv()), id });

/** En kopia med eget id. Den behöver därför ett eget köp. */
export function copy(doc, id) {
  const taken = new Set(list(doc.type).map(docName));
  const base = docName(doc).replace(/, kopia( \d+)?$/, '').slice(0, 65);
  let label = `${base}, kopia`;
  for (let n = 2; taken.has(label); n += 1) label = `${base}, kopia ${n}`;
  return { ...structuredClone(doc), id, label, updated: 0 };
}

/** Byter id, till exempel till det som ett köp gäller. Brev som hör till ett CV följer med. */
export function changeId(doc, id) {
  const old = doc.id;
  if (old === id) return;
  const letters = isLetter(doc) ? [] : list('brev').filter((b) => b.cv === old);
  doc.id = id;
  put(doc);
  remember(doc);
  localStorage.removeItem(keyOf(doc.type, old));
  for (const b of letters) put({ ...b, cv: id });
}
