const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
const FLAGS = ['isVip', 'isLimitFree', 'isLock', 'unreadble', 'unreadable'];
const whitespace = value => /^[ \t\r\n]$/.test(value);
const invalid = message => { throw new Error('Zhuishu TOC: ' + message); };

function entity(value) {
  const name = value.slice(1, -1);
  if (Object.prototype.hasOwnProperty.call(ENTITIES, name)) return ENTITIES[name];
  if (!/^#(?:[0-9]+|x[0-9a-f]+)$/i.test(name)) invalid('unsupported HTML entity ' + value);
  const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  if (!code || code > 0x10ffff || code >= 0xd800 && code <= 0xdfff) invalid('invalid numeric HTML entity');
  return String.fromCodePoint(code);
}

function record(state, chapters, ids) {
  let value;
  try { value = JSON.parse(state.record); }
  catch (_) { invalid('malformed chapter JSON at entry ' + (state.count + 1)); }
  const id = value._id || value.id;
  if (typeof id !== 'string' || !id.trim() || typeof value.title !== 'string' || !value.title.trim()) {
    invalid('missing chapter ID or title at entry ' + (state.count + 1));
  }
  if (!Number.isSafeInteger(value.order) || value.order <= state.lastOrder) invalid('chapter order must increase');
  if (ids.has(id)) invalid('duplicate chapter ID in chunk: ' + id);
  const chapter = { id, title: value.title, order: value.order };
  for (const key of FLAGS) if (Object.prototype.hasOwnProperty.call(value, key)) {
    if (typeof value[key] !== 'boolean') invalid('invalid chapter flag ' + key);
    chapter[key] = value[key];
  }
  chapters.push(chapter); ids.add(id);
  state.lastOrder = value.order; state.count += 1; state.record = ''; state.phase = 'separator';
}

function jsonCharacter(state, character, chapters, ids) {
  if (state.phase !== 'record') {
    if (whitespace(character)) return;
    if (state.phase === 'array' && character === '[') { state.phase = 'first'; return; }
    if ((state.phase === 'first' || state.phase === 'separator') && character === ']') { state.phase = 'end'; return; }
    if (state.phase === 'separator' && character === ',') { state.phase = 'item'; return; }
    if (!['first', 'item'].includes(state.phase) || character !== '{') invalid('invalid chapter array structure');
    state.phase = 'record';
  }
  state.record += character;
  if (state.string) {
    if (state.escape) state.escape = false;
    else if (character === '\\') state.escape = true;
    else if (character === '"') state.string = false;
    return;
  }
  if (character === '"') state.string = true;
  else if (character === '{' || character === '[') state.stack += character;
  else if (character === '}' || character === ']') {
    if (state.stack.slice(-1) !== (character === '}' ? '{' : '[')) invalid('mismatched chapter JSON brackets');
    state.stack = state.stack.slice(0, -1);
    if (!state.stack) record(state, chapters, ids);
  }
}

// Input chunks contain complete UTF-8 characters. An empty chunk explicitly ends the stream.
// Only one unfinished record is retained; completed records and their heavy fields are released.
export function feedHTML(state, text, bookID) {
  if (typeof text !== 'string' || typeof bookID !== 'string' || !bookID) invalid('invalid stream input');
  const next = state ? { ...state } : { sourceBookId: bookID, html: 'text', prefix: '', attr: '', value: '',
    quote: '', type: '', target: false, complete: false, phase: 'array', record: '', entity: '',
    stack: '', string: false, escape: false, lastOrder: 0, count: 0 };
  if (next.sourceBookId !== bookID) invalid('book ID changed during stream');
  const chapters = [], ids = new Set();
  if (!text && next.html !== 'done') invalid('end of input before chapter array, attribute and tag were complete');
  for (let index = 0; index < text.length && next.html !== 'done'; index += 1) {
    const character = text[index];
    switch (next.html) {
      case 'text': {
        const opening = text.indexOf('<', index);
        if (opening < 0) { index = text.length; break; }
        next.prefix = ''; next.html = 'tag'; index = opening;
        break;
      }
      case 'tag':
        if (/[a-z]/i.test(character) && next.prefix.length < 5) next.prefix += character.toLowerCase();
        else if (next.prefix === 'input' && (whitespace(character) || character === '>' || character === '/')) {
          next.target = false; next.complete = false; next.type = ''; next.html = 'attr'; index -= 1;
        } else { next.html = character === '>' ? 'text' : 'skip'; next.quote = ''; }
        break;
      case 'skip':
        if (next.quote) { if (character === next.quote) next.quote = ''; }
        else if (character === '"' || character === "'") next.quote = character;
        else if (character === '>') next.html = 'text';
        break;
      case 'attr':
        if (whitespace(character) || character === '/') break;
        if (character === '>') {
          if (next.target && (!next.complete || next.type && next.type !== 'hidden')) invalid('invalid target input');
          next.html = next.target ? 'done' : 'text';
        } else { next.attr = character.toLowerCase(); next.html = 'name'; }
        break;
      case 'name':
        if (character === '=') next.html = 'quote';
        else if (whitespace(character)) next.html = 'equal';
        else if (character === '/' || character === '>') { next.html = 'attr'; index -= 1; }
        else {
          next.attr += character.toLowerCase();
          if (next.attr.length > 128) invalid('HTML attribute name too long');
        }
        break;
      case 'equal':
        if (whitespace(character)) break;
        if (character === '=') next.html = 'quote';
        else { next.html = 'attr'; index -= 1; }
        break;
      case 'quote':
        if (whitespace(character)) break;
        if (character !== '"' && character !== "'") invalid('HTML attributes must be quoted');
        next.quote = character; next.value = '';
        if (next.attr === 'value' && next.target) {
          if (next.complete) invalid('duplicate chapter value attribute');
          next.html = 'json';
        } else next.html = 'value';
        break;
      case 'value':
        if (character === next.quote) {
          if (next.attr === 'id') next.target = next.value === 'J_chapterList';
          if (next.attr === 'type') next.type = next.value.toLowerCase();
          next.html = 'attr'; next.quote = ''; next.value = '';
        } else if (next.attr === 'id' || next.attr === 'type') {
          next.value += character;
          if (next.value.length > 128) invalid('HTML input identity too long');
        }
        break;
      case 'json':
        if (character === next.quote) {
          if (next.entity || next.phase !== 'end') invalid('chapter value closed before JSON array was complete');
          next.complete = true; next.html = 'attr'; next.quote = '';
        } else if (next.entity) {
          next.entity += character;
          if (next.entity.length > 16) invalid('unfinished HTML entity');
          if (character === ';') {
            jsonCharacter(next, entity(next.entity), chapters, ids); next.entity = '';
          }
        } else if (character === '&') next.entity = '&';
        else jsonCharacter(next, character, chapters, ids);
        break;
      default: invalid('unknown stream state');
    }
  }
  return { state: next, chapters, done: next.html === 'done' };
}
