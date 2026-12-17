/**
 * Expose this invoice's file name as a plain string variable for the Create Upload Definition request.
 *
 * Request templates are given plain string variables, as in the 1.0.1 workflow, rather than reading fields of the
 * loop's JSON element directly.
 */
const varInv = execution.getVariable('inv');

if (varInv == null) {
  throw new Error('The invoice for this loop iteration is missing.');
}

const invoice = JSON.parse(String(varInv));

execution.setVariable('invoiceFileName', invoice.file_name);
