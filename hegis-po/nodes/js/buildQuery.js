if (execution.getVariable('logLevel') === 'DEBUG') {
  print('\nlogLevel = ' + execution.getVariable('logLevel'));
  print('\nusername = ' + execution.getVariable('username'));
  print('\nemailTo = ' + execution.getVariable('emailTo'));
  print('\nhegisCodes = ' + execution.getVariable('hegisCodes'));
  print('\nsysUnitCodes = ' + execution.getVariable('sysUnitCodes'));
  print('\npoType = ' + execution.getVariable('poType'));
}

var varHegisCodes = execution.getVariable('hegisCodes');
var hCodes = varHegisCodes != null && hegisCodes.length > 0 ? hegisCodes.join('|') : '';

var varSysUnitCodes = execution.getVariable('sysUnitCodes');
var sysCodesArray = varSysUnitCodes == null
  ? []
  : Array.isArray(varSysUnitCodes) ? varSysUnitCodes : [ varSysUnitCodes ];

var sysCodes = sysCodesArray.length > 0 ? sysCodesArray.join('|') : '';

var hegisPattern = '\'(?i)^.*hegis<(' + hCodes + ')' + '(' + sysCodes + ')>.*$\'';

var poStatus = ( poType == '*' ) ? '' : ' AND po.workflowStatus IN (\'Pending\', \'Open\')';

var hegisPoQuery = 'WITH _payments AS ('
  + '\n\tSELECT'
  + '\n\t('
  + '\n\t\tSELECT fti.transaction_amount'
  + '\n\t\tFROM {{{schema_derived}}}.finance_transaction_invoices fti'
  + '\n\t\tLEFT JOIN folio_orders.order_invoice_relationship__t poir ON poir.invoice_id = fti.invoice_id'
  + '\n\t\tWHERE poir.invoice_id = agg.ii'
  + '\n\t\tAND fti.transaction_type = \'Payment\''
  + '\n\t\tORDER BY fti.invoice_payment_date DESC'
  + '\n\t\tLIMIT 1'
  + '\n\t), poir2.purchase_order_id'
  + '\n\tFROM ('
  + '\n\t\tSELECT fti.invoice_id AS ii'
  + '\n\t\tFROM {{{schema_derived}}}.finance_transaction_invoices fti'
  + '\n\t\tLEFT JOIN folio_orders.order_invoice_relationship__t poir ON poir.invoice_id = fti.invoice_id'
  + '\n\t\tGROUP BY fti.invoice_id'
  + '\n\t) agg'
  + '\n\tLEFT JOIN folio_orders.order_invoice_relationship__t poir2 ON poir2.invoice_id = agg.ii'
  + '\n),'
  + '\n_id AS ('
  + '\n\tSELECT *'
  + '\n\tFROM {{{schema_derived}}}.instance_identifiers'
  + '\n\tWHERE identifier_type_name in (\'ISSN\', \'Invalid ISSN\')'
  + '\n)'
  + '\nSELECT DISTINCT ON (po.jsonb ->> \'poNumber\', poi.title)'
  + '\n\tpo.jsonb ->> \'poNumber\' AS po_number,'
  + '\n\tsubstring(ce.jsonb ->> \'code\', 9) AS ship_to,'
  + '\n\tpoi.title AS title,'
  + '\n\tpo.jsonb ->> \'workflowStatus\' AS po_status,'
  + '\n\tpo.jsonb->\'notes\'->0 AS line_item_notes,'
  + '\n\tpo.jsonb->\'ongoing\'->>\'interval\' AS renewal_interval,'
  + '\n\tregexp_replace(po.jsonb->>\'notes\', \'(?i)^.*hegis<(.*?)>.*$\', \'\\1\') AS hegis,'
  + '\n\t\'\' AS problems,'
  + '\n\tpoi.pol_instance_hrid AS instance_hrid,'
  + '\n\tCASE WHEN transaction_amount IS NOT NULL THEN ('
  + '\n\t\tSELECT transaction_amount'
  + '\n\t\tFROM _payments'
  + '\n\t\tWHERE purchase_order_id = po.id'
  + '\n\t\tLIMIT 1'
  + '\n\t) ELSE \'0.00\' END AS last_payment,'
  + '\n\tpoi.vendor_code AS vendor_code,'
  + '\n\tpol.jsonb->\'vendorDetail\'->>\'vendorAccount\' AS vendor_account,'
  + '\n\tpol.jsonb->\'vendorDetail\'->\'referenceNumbers\'->0->>\'refNumber\' AS vendor_reference_number,'
  + '\n\t('
  + '\n\t\tSELECT array_to_string(array_agg(identifier), \' || \')'
  + '\n\t\tFROM _id'
  + '\n\t\tWHERE CAST (poi.pol_instance_id AS UUID) = CAST (instance_id AS UUID)'
  + '\n\t\tAND identifier_type_name = \'ISSN\''
  + '\n\t\tGROUP BY instance_id'
  + '\n\t) AS issn,'
  + '\n\t('
  + '\n\t\tSELECT array_to_string(array_agg(identifier), \' || \')'
  + '\n\t\tFROM _id'
  + '\n\t\tWHERE CAST (poi.pol_instance_id AS UUID) = CAST (instance_id AS UUID)'
  + '\n\t\tAND identifier_type_name = \'Invalid ISSN\''
  + '\n\t\tGROUP BY instance_id'
  + '\n\t) AS invalid_issn'
  + '\nFROM folio_orders.purchase_order po'
  + '\nLEFT JOIN folio_orders.po_line pol ON pol.purchaseorderid = po.id'
  + '\nLEFT JOIN _payments _p ON _p.purchase_order_id = po.id'
  + '\nLEFT JOIN folio_configuration.config_data ce ON ce.id = (po.jsonb ->> \'shipTo\') ::uuid'
  + '\nLEFT JOIN {{{schema_derived}}}.po_instance poi ON poi.po_number = po.jsonb ->> \'poNumber\' '
  + '\nWHERE po.jsonb->>\'notes\' ~ ' + hegisPattern
  + poStatus
  + '\nORDER BY po.jsonb ->> \'poNumber\', poi.title;';

if (execution.getVariable('logLevel') === 'DEBUG') {
  print('\n\n\n hegisPoQuery = ' + hegisPoQuery + '\n\n\n');
}

execution.setVariableLocal('hegisPoQuery', hegisPoQuery);
