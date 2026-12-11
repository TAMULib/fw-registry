/**
 * Split an EDIFACT interchange into one file per invoice, and prepare each invoice for Data Import.
 *
 * For each invoice message (UNH ... UNT) this:
 *   1. Finds the invoice number (BGM) and the vendor's account number for us (RFF+API under NAD+BY).
 *   2. Matches that account number against the vendor's FOLIO accounts (from MetaDB).
 *   3. Adds a 0 Service Charge (ALC + MOA+8) to every line that has none.
 *   4. Writes the matched FOLIO account number into every line as RFF+ZZZ:<account>, which the
 *      mapping profile reads with the expression RFF+ZZZ[2]. Unmatched invoices get no RFF+ZZZ, so
 *      their lines are imported with a blank account number.
 *
 * Segments are kept in their original (escaped) form and are only decoded to read values. Only the
 * segments this script creates are encoded, so data the vendor escaped is never re-encoded.
 */

const varInputFile = execution.getVariable('inputFile');
const varAccountNumbers = execution.getVariable('accountNumbers');
const varInvoiceNumbers = execution.getVariable('invoiceNumbers');

if (varInputFile == null || String(varInputFile).trim() === '') {
  throw new Error('The EDI input file is empty or could not be read.');
}

/**
 * FOLIO accounts for the vendor, from MetaDB: [{ acctname, acctno, account_digits }].
 */
const folioAccounts = varAccountNumbers == null ? [] : JSON.parse(String(varAccountNumbers));

/**
 * The qualifier of the line reference segment that carries the FOLIO account number.
 *
 * ZZZ is the EDIFACT code for "mutually defined", so it does not collide with a vendor's own references.
 */
const ACCOUNT_REFERENCE_QUALIFIER = 'ZZZ';

/**
 * The delimiters used when an interchange has no UNA (service string advice) segment.
 */
const DEFAULT_DELIMITERS = {
  component: ':',
  element: '+',
  decimal: '.',
  release: '?',
  segment: '\''
};

/**
 * Read the delimiters from the UNA segment, when the interchange starts with one.
 *
 * UNA is always exactly 9 characters: "UNA" followed by the component separator, element separator,
 * decimal mark, release character, a reserved character, and the segment terminator.
 */
const readDelimiters = text => {
  if (!text.startsWith('UNA') || text.length < 9) {
    return { delimiters: DEFAULT_DELIMITERS, una: '', body: text };
  }

  return {
    delimiters: {
      component: text.charAt(3),
      element: text.charAt(4),
      decimal: text.charAt(5),
      release: text.charAt(6),
      segment: text.charAt(8)
    },
    una: text.substring(0, 9),
    body: text.substring(9)
  };
};

/**
 * Split text on a separator, ignoring separators that are escaped by the release character.
 *
 * The returned parts keep their escapes; use unescape() to get the value.
 */
const splitEscaped = (text, separator, release) => {
  const parts = [];
  let current = '';

  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);

    if (c === release && i + 1 < text.length) {
      current += c + text.charAt(i + 1);
      i++;
    } else if (c === separator) {
      parts.push(current);
      current = '';
    } else {
      current += c;
    }
  }

  parts.push(current);

  return parts;
};

/**
 * Remove release characters, returning the plain value.
 */
const unescape = (text, release) => {
  let value = '';

  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);

    if (c === release && i + 1 < text.length) {
      i++;
      value += text.charAt(i);
    } else {
      value += c;
    }
  }

  return value;
};

/**
 * Add release characters in front of any delimiter in a value, so it can be written into a segment.
 */
const escape = (value, delimiters) => {
  const special = [delimiters.release, delimiters.component, delimiters.element, delimiters.segment];
  let text = '';

  for (const c of String(value)) {
    if (special.includes(c)) {
      text += delimiters.release;
    }

    text += c;
  }

  return text;
};

/**
 * Parse one raw segment into its tag and decoded values.
 *
 * elements[i][j] is component j of data element i (both counted from 0, after the tag).
 */
const parseSegment = (raw, delimiters) => {
  const parts = splitEscaped(raw, delimiters.element, delimiters.release);

  return {
    raw: raw,
    tag: parts[0],
    elements: parts.slice(1).map(element =>
      splitEscaped(element, delimiters.component, delimiters.release).map(component => unescape(component, delimiters.release))
    )
  };
};

/**
 * Build a new segment from plain values. Each element is either a value or an array of component values.
 */
const buildSegment = (tag, elements, delimiters) => {
  const encoded = elements.map(element =>
    Array.isArray(element)
      ? element.map(component => escape(component, delimiters)).join(delimiters.component)
      : escape(element, delimiters)
  );

  return parseSegment([tag].concat(encoded).join(delimiters.element), delimiters);
};

/**
 * Get a decoded value; returns '' when the element or component is not present.
 */
const valueOf = (segment, element, component) => {
  const found = segment.elements[element];

  return found && found[component] != null ? found[component] : '';
};

/**
 * Parse the interchange into its header (UNB), its messages (UNH ... UNT), and its trailer (UNZ).
 */
const parseInterchange = text => {
  const { delimiters, una, body } = readDelimiters(text.trim());

  const segments = splitEscaped(body, delimiters.segment, delimiters.release)
    .map(raw => raw.trim())
    .filter(raw => raw !== '')
    .map(raw => parseSegment(raw, delimiters));

  const header = [];
  const messages = [];
  let trailer = null;
  let message = null;

  segments.forEach(segment => {
    if (segment.tag === 'UNH') {
      message = [segment];
    } else if (message !== null) {
      message.push(segment);

      if (segment.tag === 'UNT') {
        messages.push(message);
        message = null;
      }
    } else if (segment.tag === 'UNZ') {
      trailer = segment;
    } else if (messages.length === 0) {
      header.push(segment);
    }
  });

  if (message !== null) {
    throw new Error('The EDI file ends inside a message: a UNH has no matching UNT.');
  }

  return { delimiters, una, header, messages, trailer };
};

/**
 * The invoice number is in BGM (BGM+380+<number>); fall back to the UNH message reference.
 */
const findInvoiceNumber = message => {
  const bgm = message.find(segment => segment.tag === 'BGM');
  const number = bgm ? valueOf(bgm, 1, 0) : '';

  return number !== '' ? number : valueOf(message[0], 0, 0);
};

/**
 * The account number the vendor holds for us is RFF+API in the buyer (NAD+BY) group.
 *
 * Search the NAD+BY group first (up to the next NAD or the first line); if it is not there, take the first
 * RFF+API before the first line.
 */
const findAccountNumber = message => {
  const firstLine = message.findIndex(segment => segment.tag === 'LIN');
  const headerEnd = firstLine < 0 ? message.length : firstLine;
  const isAccountReference = segment => segment.tag === 'RFF' && valueOf(segment, 0, 0) === 'API';

  const buyer = message.findIndex((segment, i) => i < headerEnd && segment.tag === 'NAD' && valueOf(segment, 0, 0) === 'BY');

  if (buyer >= 0) {
    for (let i = buyer + 1; i < headerEnd && message[i].tag !== 'NAD'; i++) {
      if (isAccountReference(message[i])) {
        return valueOf(message[i], 0, 1);
      }
    }
  }

  for (let i = 0; i < headerEnd; i++) {
    if (isAccountReference(message[i])) {
      return valueOf(message[i], 0, 1);
    }
  }

  return '';
};

const onlyDigits = value => String(value == null ? '' : value).replace(/\D/g, '');

/**
 * Match the invoice account number to one FOLIO account.
 *
 * The invoice account number must equal the FOLIO account's digits (account_digits, or all digits of acctno).
 * Only when there is no exact match fall back to a substring match. A match is used only when it is unique; an
 * ambiguous match is treated as unmatched rather than guessing.
 */
const matchFolioAccount = invoiceAccount => {
  const needle = onlyDigits(invoiceAccount);

  if (needle === '') {
    return null;
  }

  const exact = folioAccounts.filter(account =>
    onlyDigits(account.account_digits) === needle || onlyDigits(account.acctno) === needle
  );

  if (exact.length > 0) {
    return exact.length === 1 ? exact[0] : null;
  }

  const partial = folioAccounts.filter(account =>
    onlyDigits(account.acctno).includes(needle) || onlyDigits(account.account_digits).includes(needle)
  );

  return partial.length === 1 ? partial[0] : null;
};

/**
 * Split a message into its header segments, its lines (each starting at LIN), and its summary (UNS onward).
 */
const splitMessage = message => {
  const header = [];
  const lines = [];
  const summary = [];
  let line = null;

  message.forEach(segment => {
    if (summary.length > 0 || segment.tag === 'UNS' || segment.tag === 'UNT') {
      summary.push(segment);
    } else if (segment.tag === 'LIN') {
      line = [segment];
      lines.push(line);
    } else if (line !== null) {
      line.push(segment);
    } else {
      header.push(segment);
    }
  });

  return { header, lines, summary };
};

/**
 * The mapping profile maps a "Service Charge" line adjustment from MOA+8.
 *
 * Data Import fails on lines without MOA+8 (the adjustment is created with no type), so give every line that
 * lacks a service charge one of 0, using the same ALC and MOA+8 pair the vendor sends.
 *
 * Returns true when a service charge was added.
 */
const addMissingServiceCharge = (line, delimiters) => {
  if (line.some(segment => segment.tag === 'MOA' && valueOf(segment, 0, 0) === '8')) {
    return false;
  }

  line.push(buildSegment('ALC', ['C', '', '', '', ['G74', '', '28']], delimiters));
  line.push(buildSegment('MOA', [['8', '0']], delimiters));

  return true;
};

/**
 * Write the FOLIO account number into the line, before the line's first allowance or charge (ALC) if there is
 * one, or else at the end of the line.
 */
const addAccountReference = (line, folioAccountNumber, delimiters) => {
  const reference = buildSegment('RFF', [[ACCOUNT_REFERENCE_QUALIFIER, folioAccountNumber]], delimiters);
  const firstCharge = line.findIndex(segment => segment.tag === 'ALC');

  if (firstCharge < 0) {
    line.push(reference);
  } else {
    line.splice(firstCharge, 0, reference);
  }
};

/**
 * UNT holds the number of segments in the message, from UNH to UNT inclusive.
 */
const updateMessageSegmentCount = (message, delimiters) => {
  const unt = message[message.length - 1];

  message[message.length - 1] = buildSegment('UNT', [String(message.length), unt.elements[1] || ['']], delimiters);
};

/**
 * Build a stand-alone interchange holding one message: UNA (if the source had one), UNB, the message, and UNZ.
 */
const buildInvoiceFile = (interchange, message) => {
  const { delimiters, una, header, trailer } = interchange;
  const unb = header.find(segment => segment.tag === 'UNB');
  const controlReference = trailer ? valueOf(trailer, 1, 0) : (unb ? valueOf(unb, 4, 0) : '');
  const unz = buildSegment('UNZ', controlReference === '' ? ['1'] : ['1', controlReference], delimiters);

  const segments = header.concat(message, [unz]);

  return una + segments.map(segment => segment.raw).join(delimiters.segment) + delimiters.segment;
};

/**
 * The file name shows the outcome of the account match: the FOLIO account when matched, or the invoice's own
 * account number when not.
 */
const buildFileName = (accountNumber, invoiceNumber) => {
  const clean = value => String(value).trim().replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
  const parts = ['invoice', accountNumber, invoiceNumber].map(clean).filter(part => part !== '');

  return parts.join('_') + '.edi';
};

/**
 * Optional subset filter: a JSON array, or a comma, space, or newline separated list. Blank means "all".
 */
const parseRequestedInvoiceNumbers = raw => {
  const text = raw == null ? '' : String(raw).trim();

  if (text === '') {
    return null;
  }

  const numbers = text.startsWith('[') ? JSON.parse(text).map(String) : text.split(/[\s,]+/);

  return numbers.map(number => number.trim()).filter(number => number !== '');
};

const interchange = parseInterchange(String(varInputFile));
const requestedInvoiceNumbers = parseRequestedInvoiceNumbers(varInvoiceNumbers);

const report = {
  total: interchange.messages.length,
  selected: [],
  skipped: [],
  matched: [],
  unmatched: [],
  serviceChargesAdded: []
};

const invoices = [];

interchange.messages.forEach((message, index) => {
  const invoiceNumber = findInvoiceNumber(message) || ('invoice_' + (index + 1));

  if (requestedInvoiceNumbers !== null && !requestedInvoiceNumbers.includes(invoiceNumber)) {
    report.skipped.push(invoiceNumber);
    return;
  }

  const invoiceAccountNumber = findAccountNumber(message);
  const folioAccount = matchFolioAccount(invoiceAccountNumber);
  const folioAccountNumber = folioAccount ? folioAccount.acctno : '';

  const { header, lines, summary } = splitMessage(message);
  let chargesAdded = 0;

  lines.forEach(line => {
    if (addMissingServiceCharge(line, interchange.delimiters)) {
      chargesAdded++;
    }

    if (folioAccountNumber !== '') {
      addAccountReference(line, folioAccountNumber, interchange.delimiters);
    }
  });

  const updated = header.concat(...lines, summary);
  updateMessageSegmentCount(updated, interchange.delimiters);

  invoices.push({
    invoice_number: invoiceNumber,
    invoice_account_number: invoiceAccountNumber,
    account_number: folioAccountNumber,
    file_name: buildFileName(folioAccountNumber || invoiceAccountNumber, invoiceNumber),
    edi: buildInvoiceFile(interchange, updated)
  });

  report.selected.push(invoiceNumber);

  if (chargesAdded > 0) {
    report.serviceChargesAdded.push({ invoice_number: invoiceNumber, lines: chargesAdded });
  }

  if (folioAccountNumber !== '') {
    report.matched.push({ invoice_number: invoiceNumber, account_number: folioAccountNumber });
  } else {
    report.unmatched.push({ invoice_number: invoiceNumber, invoice_account_number: invoiceAccountNumber });
  }
});

if (execution.getVariable('logLevel') === 'DEBUG') {
  print('\nediImportReport = ' + JSON.stringify(report) + '\n');
}

execution.setVariable('invoices', S(JSON.stringify(invoices)));
execution.setVariable('ediImportReport', S(JSON.stringify(report)));
