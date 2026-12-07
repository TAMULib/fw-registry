var FormatUtility = Java.type('org.folio.rest.camunda.utility.FormatUtility');
var MappingUtility = Java.type('org.folio.rest.camunda.utility.MappingUtility');
var UUID = Java.type('java.util.UUID');
var StringUtils = Java.type('org.apache.commons.lang3.StringUtils');

var varRowsCsv = execution.getVariable('rowsCsv');
var idsJson = MappingUtility.mapCsvToJson(varRowsCsv);
var idsMatrix = JSON.parse(idsJson);
var queryWrapper = {
  'noteText': null,
  'noteType': null,
  'noteTypeName': null,
  'staffOnly': false,
  'sql': ''
};
var idSql = null;
var idSqlFailure = false;
var changedItems = [];

var varItemNoteTypeId = execution.getVariable('inputFilePath');
var varNoteText = execution.getVariable('noteText');
var varStaffOnly = execution.getVariable('staffOnly');

if (execution.getVariable('logLevel') === 'DEBUG') {
  print('\ninputFilePath = ' + execution.getVariable('inputFilePath') + '\n');
  print('\nidsJson = ' + idsJson + '\n');
  print('\nitemNoteTypeId = ' + varItemNoteTypeId + '\n');
  print('\nitemNoteTypeName = ' + execution.getVariable('itemNoteTypeName') + '\n');
  print('\nnoteText = ' + varNoteText + '\n');
  print('\nstaffOnly = ' + varStaffOnly + '\n');
}

if (varItemNoteTypeId == null) {
  varItemNoteTypeId = '';
}

if (varNoteText == null) {
  varNoteText = '';
}

if (Array.isArray(idsMatrix) && idsMatrix.length > 0) {
  for (let i = 0; i < idsMatrix.length; i++) {
    let key = Object.keys(idsMatrix[i]);

    try {
      let value = FormatUtility.sanitizeSqlCode(idsMatrix[i][key]);

      if (!!idSql) {
        idSql += ', ';
      } else {
        idSql = '';
      }

      idSql += '\'';
      idSql += value;
      idSql += '\'';
    } catch (err) {
      print('\nERROR: Failed to SQL escape ID (key = ' + key + '): ' + idsMatrix[i][key] + '\n');
      idSqlFailure = true;
    }
  }
}


if (idSqlFailure) {
  throw new Error('No valid IDs have been provided in the CSV file, check to see if file is empty or check if the CSV file is missing the header line.');
}

try {
  queryWrapper.noteType = UUID.fromString(varItemNoteTypeId).toString();
} catch (err) {
  throw new Error('Invalid Item Type UUID: ' + varItemNoteTypeId + '!');
}

try {
  queryWrapper.noteText = FormatUtility.sanitizeSqlCode(varNoteText);
} catch (err) {
  throw new Error('Failed to escape SQL in noteText: ' + varNoteText + '!');
}

if (varStaffOnly !== true && varStaffOnly !== false && ('' + varStaffOnly).toLowerCase() !== 'true' && ('' + varStaffOnly).toLowerCase() !== 'false') {
  throw new Error('The staffOnly variable must be either \'true\' or \'false\' but is instead \'' + varStaffOnly + '\'.');
}

queryWrapper.staffOnly = (varStaffOnly === true || ('' + varStaffOnly).toLowerCase() === 'true') ? true : false;

queryWrapper.sql =  '( select item.id from {{{schema_inventory}}}.item item ';
queryWrapper.sql += '  where item.jsonb ->> \'barcode\' in (' + idSql + ') and jsonb_array_length(item.jsonb -> \'notes\') = 0';
queryWrapper.sql += ') union (';
queryWrapper.sql += '  select s.id from (';
queryWrapper.sql += '    select id, jsonb->\'notes\' as notes ';
queryWrapper.sql += '    from {{{schema_inventory}}}.item item where item.jsonb ->> \'barcode\' in (' + idSql + ')';
queryWrapper.sql += '  ) s';
queryWrapper.sql += '  where not s.notes @> \'[{"varItemNoteTypeId":"' + queryWrapper.noteType + '", "staffOnly":' + queryWrapper.staffOnly + ',"note":"' + queryWrapper.noteText + '"}]\'::jsonb';
queryWrapper.sql += ')';


print("\n\n\n queryWrapperSQL: "+ queryWrapper.sql + "\n\n\n");
execution.setVariable('changedItems', S(JSON.stringify(changedItems)));
execution.setVariableLocal('metadbSelectQuery', S(JSON.stringify(queryWrapper)));
