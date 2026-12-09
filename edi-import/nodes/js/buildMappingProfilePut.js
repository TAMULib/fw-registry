/**
 * Point the mapping profile's invoice line account number rule at the account written into the EDI.
 *
 * splitInvoices.js writes the matched FOLIO account number into every invoice line as RFF+ZZZ:<account>, so the
 * rule reads it with the segment expression RFF+ZZZ[2]. The rule is the same for every invoice and every run, so
 * the profile does not change while Data Import jobs are running.
 *
 * The Data Import UI does not accept segment expressions in this field, which is why the workflow sets it here.
 * If someone edits the profile in the UI, the next run sets the rule again.
 *
 * mod-di-converter-storage expects PUT /mappingProfiles/{id} to be wrapped as
 * { profile, addedRelations, deletedRelations }.
 */
const ACCOUNT_NUMBER_RULE = 'RFF+ZZZ[2]';

const varMappingProfileResponse = execution.getVariable('mappingProfileResponse');

if (varMappingProfileResponse == null) {
  throw new Error('The mapping profile could not be retrieved.');
}

const fetched = JSON.parse(String(varMappingProfileResponse));
const profile = fetched.profile ? fetched.profile : fetched;

/**
 * Find the invoice line "accountNumber" rule, nested under the "invoiceLines" repeatable field.
 *
 * The invoice level accountingCode and accountNo rules are deliberately not touched.
 */
const findLineAccountNumberRule = mappingProfile => {
  const mappingFields = mappingProfile.mappingDetails && mappingProfile.mappingDetails.mappingFields
    ? mappingProfile.mappingDetails.mappingFields
    : [];

  for (const field of mappingFields) {
    if (field.name !== 'invoiceLines' || !Array.isArray(field.subfields)) {
      continue;
    }

    for (const subfield of field.subfields) {
      const rule = (subfield.fields || []).find(candidate => candidate.name === 'accountNumber');

      if (rule) {
        return rule;
      }
    }
  }

  return null;
};

const rule = findLineAccountNumberRule(profile);

if (rule === null) {
  throw new Error('The mapping profile ' + profile.id + ' has no invoice line accountNumber rule.');
}

if (execution.getVariable('logLevel') === 'DEBUG') {
  print('\naccountNumber rule was: ' + rule.value + ', now: ' + ACCOUNT_NUMBER_RULE + '\n');
}

rule.value = ACCOUNT_NUMBER_RULE;

const putBody = {
  profile: profile,
  addedRelations: [],
  deletedRelations: []
};

execution.setVariable('mappingProfilePutBody', S(JSON.stringify(putBody)));
