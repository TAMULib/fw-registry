/**
 * Read the upload definition and file IDs from the create upload definition response, and prepare the EDI payload
 * that is uploaded next.
 *
 * The payload is set as a transient variable because the engine cannot store string variables longer than 4000
 * characters. The Upload EDI File node runs in the same transaction (no asyncBefore), so it can still read it.
 */
const Variables = Java.type('org.operaton.bpm.engine.variable.Variables');

const varInv = execution.getVariable('inv');
const varUploadDefinitionResponse = execution.getVariable('uploadDefinitionResponse');

if (varInv == null || varUploadDefinitionResponse == null) {
  throw new Error('The invoice or the upload definition response is missing.');
}

const invoice = JSON.parse(String(varInv));
const response = JSON.parse(String(varUploadDefinitionResponse));

/**
 * The response may be the upload definition itself, or wrapped under uploadDefinition.
 */
const uploadDefinition = response.fileDefinitions ? response : (response.uploadDefinition || response);
const fileDefinition = uploadDefinition.fileDefinitions && uploadDefinition.fileDefinitions.length > 0
  ? uploadDefinition.fileDefinitions[0]
  : null;

if (!uploadDefinition.id || fileDefinition === null || !fileDefinition.id) {
  throw new Error('The upload definition response for ' + invoice.file_name + ' has no upload definition or file ID.');
}

execution.setVariable('uploadDefinitionId', uploadDefinition.id);
execution.setVariable('fileId', fileDefinition.id);
execution.setVariable('invoiceUploadBody', Variables.stringValue(invoice.edi, true));
