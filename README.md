# fw-registry

Copyright © 2019-2026 Texas A&M University Libraries under the [MIT license](LICENSE).


## Setup

This documentation's `curl` examples are based on the expectation that `mod-workflow` is started on port `9001` (via something like `SERVER_PORT=9001`).

The following are minimalistic examples on starting `mod-workflow` and `mod-camunda` and might likely require additional configuration.
See the specific [mod-workflow](https://github.com/folio-org/mod-workflow/blob/master/README.md) and [mod-camunda](https://github.com/folio-org/mod-camunda/blob/master/README.md) documentation for details on how to start these.

```sh
cd mod-workflow
mvn clean install
cd service
SERVER_PORT=9001 mvn clean spring-boot:run
```

```sh
cd mod-camunda
SERVER_PORT=9000 mvn clean spring-boot:run
```

The environment variable for the `FOLIO_TOKEN` needs to be populated for the `curl` requests described within this read me file.
This can be accomplished using the following (this requires the `jq` program):

```sh
fw login &&
export FOLIO_TOKEN="$(fw -C | jq .cliFolioToken -r)"
```


### Warnings

- Be sure to check and update the tenant header in all the curl requests documented below.


## Reserved Variables

The following is a list of reserved variables defined and controlled by `mod-camunda`:

| Variable Name    | Allowed Values | Short Description
| ---------------- | -------------- | -----------------
| logLevel         | [INFO,DEBUG]   | Desired log level


## Variable Substitution

The [Workflow](https://github.com/folio-org/mod-workflow/) JSON files are templates that are pre-processed by [fw-cli](https://github.com/TAMULib/fw-cli) using the [Handlebars template engine](https://handlebarsjs.com/). The Handlebars template engine follows the [Mustache Syntax](https://mustache.github.io/mustache.5.html). Some properties are also processed using the [Free Marker Template Utilities](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/ui/freemarker/FreeMarkerTemplateUtils.html) by the Workflow engine called [Camunda](https://github.com/folio-org/mod-camunda/). Camunda may then perform its own pre-processing of the templates while using the [BPMN](https://www.bpmn.org/) based on the [JUEL Syntax](https://jcp.org/aboutJava/communityprocess/mrel/jsr245/index.html). See also the [JUEL Project Page](http://juel.sourceforge.net/).

***These variables might be used to hold credentials/secrets in the fw-cli configurations within the home directory of the user using the fw-cli script.***

1. **Build time** arguments are processed and substituted during the use of `fw build` from the fw-cli project.
1. The fw-cli build-time arguments use the two braces `{{}}` or three braces `{{{}}}` and follows the Mustache Syntax.
1. The two braces `{{}}` will result in HTML encoding of the substituted values.
1. The three braces `{{{}}}` will result in raw values being substituted.
1. **Run time** arguments use the dollar and one brace syntax `${}` from the Workflow) engine.
1. The JUEL Syntax uses minus signs for mathematical interpretation of variables and therefore minus signs `-` and plus signs `+` should be avoided (avoid using *kabab-case* variable names).
1. Workflow) engines other than Camunda may or may not follow the JUEL Syntax.


## Workflows

- [Books Checked Out By Call Number](#books-checked-out-by-call-number)
- [Ciculation Fines](#ciculation-fines)
- [Coral Extract](#coral-extract)
- [DivIT Patron](#divit-patron)
- [Duplicate Instance Report](#duplicate-instance-report)
- [EDI Import](#edi-import)
- [Electronic Resource](#electronic-resource)
- [Evans Pres Report](#evans-pres-report)
- [FOLIO Create Notes](#folio-create-notes)
- [FOLIO Create Tags](#folio-create-tags)
- [Gobi](#gobi)
- [HathiTrust Export](#hathitrust-export)
- [Hegis Purchase Order](#hegis-purchase-order)
- [Item History Update](#item-history-update)
- [Medical Science GPS Zone](#medical-science-gps-zone)
- [New Bookshelf Items Note](#new-bookshelf-items-note)
- [Orcid](#Orcid)
- [Purchase Orders](#purchase-orders)
- [Rapid ILS Electronics Monos Report](#rapid-ils-electronics-monos-report)
- [Rapid ILS Electronics Serials Report](#rapid-ils-electronics-serials-report)
- [Rapid ILS Electronics Monos Report](#rapid-ils-electronics-monos-report)
- [Rapid ILS Electronics Serials Report](#rapid-ils-electronics-serials-report)
- [Remove Books from New Bookshelf](#remove-books-from-new-bookshelf)
- [Shelf List Holdings Report](#shelf-list-holdings-report)
- [Shelf List Items Report](#shelf-list-items-report)


### Books Checked Out By Call Number

**Workflow Name**: `books-call-number`.

This workflow queries checked-out books within a specific call number range, generates a list, and emails this list to the specified recipient.

These variables are required when building and running the workflow:

| Variable Name           | Allowed Values | Brief Description
| ----------------------- | -------------- | -----------------
| bcnMailFrom             | e-mail address | The e-mail address of the sender.
| bcnMailTo               | e-mail address | The e-mail address of the recipient.
| endRange                | string         | End range of call number.
| metadb-password         | string         | MetaDb login password.
| metadb-url              | URL            | MetaDb URL.
| metadb-user             | string         | MetaDb login username.
| locationName            | string         | A JSON Array of location names from the reporting table `item_ext`.
| mis-catalog-reports-url | URL            | Catalog Reports URL (must not include a trailing slash).
| path                    | directory path | The directory on the system where the files, like the CSV file, are stored within on the server and contain the `tenantPath` (include trailing slash after the directory).
| schema_derived          | string         | Schema name for derived, such as `folio_derived`.
| startRange              | string         | Start Range of call number.

This utilizes **MetaDB** to get the query result which gets written to: */mnt/workflows/tamu/books-call-number* path.

```sh
fw config set bcnMailFrom ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set mis-catalog-reports-url https://localhost/catalog_reports/site
fw config set schema_derived ***
```

To build and activate:
```sh
fw deploy books-call-number
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/books-call-number/start' \
  --header 'Content-Type: application/json' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --data-raw '{ "bcnMailTo": "you@example.com", "endRange":"b9", "locationName": "[]", "path": "/mnt/workflows/diku/bcn", "startRange": "a0" }'
```


### Ciculation Fines

**Workflow Name**: `circ-fines`.

Circulation Fees/Fines Daily Report. (Scheduled)

These variables are required when building and running the workflow:

| Variable Name        | Allowed Values | Brief Description
| -------------------- | -------------- | -----------------
| circ-fines-mail-from | e-mail address | The e-mail address of the sender.
| circ-fines-mail-to   | e-mail address | The e-mail address of the recipient.
| metadb-password      | string         | MetaDB login password.
| metadb-url           | URL            | MetaDB URL.
| metadb-user          | string         | MetaDB login username.
| schema_audit         | string         | Schema name for inventory, such as `folio_audit`.
| schema_inventory     | string         | Schema name for inventory, such as `folio_inventory`.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set circ-fines-mail-from ***
fw config set circ-fines-mail-to ***
fw config set schema_audit ***
fw config set schema_inventory ***
```

To build and activate:
```sh
fw deploy circ-fines
```

To manually execute:
```sh
fw run circ-fines
```


### Coral Extract

**Workflow Name**: `coral-extract`.

Extract Coral Data and Import it into Folio (Scheduled).

This utilizes MetaDB, which must have tables `mis.coral_extract` and `mis.coral_instances` manually created.
Each execution of this workflow clears the MetaDB table `mis.coral_extract` near the start of the process.

```sql
CREATE SCHEMA mis AUTHORIZATION metadb;

GRANT USAGE ON SCHEMA mis TO meta_wf;
GRANT USAGE ON SCHEMA mis TO metadb;

ALTER DEFAULT PRIVILEGES IN SCHEMA mis GRANT ALL PRIVILEGES ON TABLES TO meta_wf;
ALTER DEFAULT PRIVILEGES IN SCHEMA mis GRANT ALL PRIVILEGES ON TABLES TO metadb;

CREATE TABLE mis.coral_extract (
coralid int2 NOT NULL,
contributor varchar(256) NULL,
title varchar(256) NULL,
publisher varchar(256) NULL,
summary varchar(4000) NULL,
natureofcontentterm varchar(200) NULL,
electronicaccess varchar(2000) NULL,
status varchar(8) NULL,
CONSTRAINT coral_extract_pkey PRIMARY KEY (coralid)
);

CREATE TABLE mis.coral_instances (
coralid int2 NOT NULL,
instanceid varchar(36) NULL,
CONSTRAINT coral_instances_pkey PRIMARY KEY (coralid)
);
```
> Its important to note that account: `meta_wf` must be granted ownership to `mis` schema for CRUD operations.

Ensure the two template files are located in the following path:`/mnt/workflows/<tenant>/coral_extract`.

These template files are used after the Okapi login step to build instance and holdings records. They include placeholders that are replaced at runtime using `replace()` method.


#### Template 1: instance_template.json

```json
{
  "statusId": "",
  "modeOfIssuanceId": "",
  "title": "[title]",
  "instanceTypeId": "",
  "source": "CORAL",
  "contributors": [
    {
      "name": "[contributor]",
      "primary": false,
      "contributorNameTypeId": ""
    }
  ],
  "publication": [
    {
      "role": "Publication",
      "publisher": "[publisher]"
    }
  ],
  "notes": [
    {
      "note": "[summary]",
      "staffOnly": false,
      "instanceNoteTypeId": ""
    }
  ],
  "electronicAccess": [
    {
      "uri": "http://proxy.library.tamu.edu/login?url=http://coral.library.tamu.edu/resourcelink.php?resource=[coralId]",
      "linkText": "Connect to the full text of this electronic resource",
      "relationshipId": ""
    }
  ]
}
```

Used in ScriptTask Node: [`buildInstance.json`](/coral-extract/nodes/buildInstance.json)
The script `buildInstance.js` replaces the following: `[title]`, `[contributor]`, `[publisher]`, `[summary]` and `[coralId]` using

```js
var instance = JSON.parse(
  instanceTemplate
    .replace(/\[title\]/i, safe(item.title))
    .replace(/\[contributor\]/i, safe(item.contributor))
    .replace(/\[publisher\]/i, safe(item.publisher))
    .replace(/\[summary\]/i, safe(item.summary))
    .replace(/\[coralId\]/i, item.coralid)
);
```


#### Template 2: holdings_template.json

```json
{
  "instanceId": "[instanceId]",
  "receiptStatus": "Received and complete or ceased",
  "holdingsTypeId": "",
  "retentionPolicy": "Unknown",
  "callNumberTypeId": "",
  "acquisitionMethod": "Unknown",
  "discoverySuppress": false,
  "permanentLocationId": ""
}
```

Used in ScriptTask Node: [`buildHoldings.json`](/coral-extract/nodes/buildHoldings.json).
The script `buildHoldings.js` replaces the following placeholder: `[instanceId]` using

```
var match = new RegExp('\\[instanceId\\]', 'i');
var holdings = JSON.parse(
  holdingsTemplate
    .replace(match, instanceId)
);
```

The following variables are required when building and running the workflow:

| Variable Name   | Allowed Values | Brief Description
| --------------- | -------------- | -----------------
| coral-url       | URL            | Coral server URL.
| gatewayUrl      | FOLIO Gateway  | The FOLIO Gateway URL.
| metadb-password | string         | MetaDB login password.
| metadb-url      | URL            | MetaDB URL.
| metadb-user     | string         | MetaDB login username.
| schema_mis      | string         | Schema name for mis, such as `mis`.

```sh
fw config set coral-url ***
fw config set gatewayUrl ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_mis ***
```

To build and activate:
```sh
fw deploy coral-extract
```

To manually execute:
```sh
fw run coral-extract
```


### DivIT Patron

**Workflow Name**: `patron`.

This is a scheduled workflow.

These variables are required when building and running the workflow:

| Variable Name          | Allowed Values | Brief Description
| ---------------------- | -------------- | -----------------
| divit-password         | string         | DivIt login password.
| divit-url              | URL            | DivIt URL.
| divit-user             | string         | DivIt login username.
| gatewayUrl             | URL            | The FOLIO Gateway URL.
| overridePatronEmail    | string or null | Forcibly replace all e-mails with this (for testing and debugging only).
| schema_itsql_crosswalk | string         | Schema name for itsql server crosswalk, such as `dbo`.
| schema_itsql_patron    | string         | Schema name for itsql server patron, such as `patron`.
| server_itsql           | string         | Schema name for itsql, such as `itsql`.

```sh
fw config set divit-password ***
fw config set divit-url ***
fw config set divit-user ***
fw config set gatewayUrl ***
fw config set overridePatronEmail ***
fw config set schema_itsql_crosswalk ***
fw config set schema_itsql_patron ***
fw config set server_itsql ***
```

To build and activate:
```sh
fw deploy patron
```

To manually execute:
```sh
fw run patron
```


### Duplicate Instance Report

**Workflow Name**: `duplicate-instance-report`.

This is a scheduled workflow.

This workflow emails a CSV report for Call Number, ISBN, LCCN, ISSN, and OCLC matches as well as a full instance duplication CSV report compressed with ZIP format.

The full instance duplication CSV has the following columns. The title and author columns are wrapped in double quotes.

```
HRID, HRID2, OCLC, ISBN, ISSN, CALL_NUMBER, LCCN, TITLE, TITLE2, AUTHOR, AUTHOR2
```

Requires following path `/mnt/workflows/${tenantId}/duplicate-instance-report`.

These variables are required when building and running the workflow:

| Variable Name                  | Allowed Values | Brief Description
| ------------------------------ | -------------- | -----------------
| duplicate-instance-report-from | e-mail address | The e-mail address of the report sender.
| duplicate-instance-report-to   | e-mail address | The e-mail address of the report recipient.
| metadb-url                     | URL            | MetaDB URL.
| metadb-user                    | string         | MetaDB login username.
| metadb-password                | string         | MetaDB login password.
| schema_derived                 | string         | Schema name for derived, such as `folio_derived`.

The scheduled event is for **12:00 AM UTC**, on the first of the month, only in January, April, July, and October.

```sh
fw config set duplicate-instance-report-from ***
fw config set duplicate-instance-report-to ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
```

To build and activate:
```sh
fw deploy duplicate-instance-report
```

To manually execute:
```sh
fw run duplicate-instance-report
```


### EDI Import

**Workflow Name**: `edi-import`.

This workflow imports an **EDIFACT** invoice file into **FOLIO** using **Data Import**.

1. The vendor's **FOLIO** account numbers are fetched from **MetaDB**.
1. The file is split into one file per invoice (optionally only the invoices given in `invoiceNumbers`).
1. Each invoice's account number (`RFF+API` under `NAD+BY`) is matched against the **FOLIO** account numbers. A match is used only when it is unique.
1. A `0` *Service Charge* (`ALC` and `MOA+8`) is added to every invoice line that has none.
1. The matched **FOLIO** account number is written into every invoice line as `RFF+ZZZ:<account number>`. Unmatched invoices are imported with a blank account number.
1. The *Mapping Profile* invoice line **Account number** rule is set to `RFF+ZZZ[2]`, so that the rule reads the account number written into each line.
1. Each invoice is uploaded and **Data Import** is started using the given *Job Profile*. The file name is `invoice_<account number>_<invoice number>.edi`, using the **FOLIO** account number when matched, or the invoice's own account number when not.

At the end of this process, an e-mail is sent to the given destination address and the input file is deleted.

The **Data Import** settings screen does not accept the `RFF+ZZZ[2]` expression in the invoice line **Account number** field, which is why the workflow sets it.
Use a *Mapping Profile* dedicated to this workflow.
If the *Mapping Profile* is edited in the settings screen, the **Account number** field must be given a valid value to save, and the next workflow run sets it back to `RFF+ZZZ[2]`.

These variables are required when building the workflow:

| Variable Name    | Allowed Values | Brief Description
| ---------------- | -------------- | -----------------
| gatewayUrl       | URL            | The FOLIO Gateway URL.
| metadb-password  | string         | MetaDB login password.
| metadb-url       | URL            | MetaDB URL.
| metadb-user      | string         | MetaDB login username.

These variables are required when running the workflow:

| Variable Name    | Allowed Values | Brief Description
| ---------------- | -------------- | -----------------
| emailFrom        | e-mail address | The e-mail address of the sender.
| emailTo          | e-mail address | The e-mail address of the recipient.
| file             | file name      | The EDI invoice file to process.
| invoiceNumbers   | string         | (Optional) Space or comma separated invoice numbers to import; all invoices are imported when not given.
| jobProfileId     | UUID           | The Data Import Job Profile UUID.
| jobProfileName   | string         | The Data Import Job Profile name.
| mappingProfileId | UUID           | The Data Import invoice Mapping Profile UUID used by the Job Profile.
| path             | directory path | The system directory where the EDI file is stored.

```sh
fw config set gatewayUrl ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
```

To build and activate:
```sh
fw deploy edi-import
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/edi-import/start' \
  --header 'Content-Type: multipart/form-data' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --form 'emailFrom="me@example.com"' \
  --form 'emailTo="you@example.com"' \
  --form 'file=@"invoices.edi"' \
  --form 'jobProfileId="2fdefaf6-e43c-41a9-89c9-61ce2ea3c38c"' \
  --form 'jobProfileName="Example EDI Invoice Job Profile"' \
  --form 'mappingProfileId="ca71f940-b493-4b85-b3c8-5a1c2c411e21"' \
  --form 'path="/mnt/workflows/diku/edi-import"'
```


### Electronic Resource

**Workflow Name**: `e-resource`.

These variables are required when building and running the workflow:

| Variable Name    | Allowed Values | Brief Description
| ---------------- | -------------- | -----------------
| divit-password   | string         | DivIt login password.
| divit-url        | URL            | DivIt URL.
| divit-user       | string         | DivIt login username.
| e-resource-view  | string         | The name of the resource view.
| schema_patron    | string         | Schema name for patron, such as `patron`.

```sh
fw config set divit-url ***
fw config set divit-user ***
fw config set divit-password ***
fw config set e-resource-view LIBRARY_ERESOURCES
fw config set schema_patron ***
```

To build and activate:
```sh
fw deploy e-resource
```

To manually execute:
```sh
fw run e-resource
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/e-resource/start' \
  --header 'Content-Type: application/json' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --data-raw '{}'
```


### Evans Pres Report

**Workflow Name**: `evans-pres-repr`.

This is a scheduled workflow.

This workflow sends a monthly email containing a list of all items with 'temporary location' set to "Evans Pres Repr" to a specifically configured email address `evansPresReprFrom`.

These variables are required when building and running the workflow:

| Variable Name     | Allowed Values | Brief Description
| ----------------- | -------------- | -----------------
| evansPresReprFrom | e-mail address | The e-mail address of the sender.
| evansPresReprTo   | e-mail address | The e-mail address of the recipient.
| metadb-url        | URL            | MetaDB URL.
| metadb-user       | string         | MetaDB login username.
| metadb-password   | string         | MetaDB login password.
| schema_derived    | string         | Schema name for derived, such as `folio_derived`.

This utilizes **MetaDB** to get the query result which gets written to: */mnt/workflows/tamu/evans-pres-repr* path.

The scheduled event is for **8:00AM UTC** on the first day of every month.

```sh
fw config set evansPresReprFrom ***
fw config set evansPresReprTo ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
```

To build and activate:
```sh
fw deploy evans-pres-repr
```

To manually execute:
```sh
fw run evans-pres-repr
```


### FOLIO Create Notes

**Workflow Name**: `create-notes`.

This workflow adds a given note, specified by the *Note Type UUID*, with the given *Note Text* message and the given *Staff Only* setting.
If a given Note already exists on an Item then that Note is not added multiple times to the Item.

This utilizes **MetaDB** in order to fine-tune the query in ways not normally allowed via the **FOLIO** **REST** end points.
These fetched *Items* are then used to fetch an up to date version using the appropriate **FOLIO** **REST** end point and updates the *Items* as appropriate using the appropriate **FOLIO** **REST** end point.

At the end of this process, an e-mail is set to the given destination address.

These variables are required when building and running the workflow:

| Variable Name    | Allowed Values | Brief Description
| ---------------- | -------------- | -----------------
| emailFrom        | e-mail address | The e-mail address of the sender.
| emailTo          | e-mail address | The e-mail address of the recipient.
| file             | file name      | The file path within the specified directory path representing the CSV file to process (do not prefix with a starting slash).
| gatewayUrl       | URL            | The FOLIO Gateway URL.
| itemNoteTypeId   | UUID           | The Item Note Type UUID to be used for the Note.
| noteText         | string         | A message used as the Note.
| metadb-password  | string         | MetaDB login password.
| metadb-url       | URL            | MetaDB URL.
| metadb-user      | string         | MetaDB login username.
| path             | directory path | The system directory where the CSV file is stored on the server that also contains the `tenantPath` (include trailing slash after the directory).
| schema_inventory | string         | Schema name for inventory, such as `folio_inventory`.
| schema_mis       | string         | Schema name for mis, such as `mis`.
| staffOnly        | boolean        | Designate whether or not this is a *Staff Only* note.

```sh
fw config set gatewayUrl ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_inventory ***
fw config set schema_mis ***
```

To build and activate:
```sh
fw deploy create-notes
```

Trigger the workflow using an **HTTP** request such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/create-notes/start' \
  --header 'Content-Type: multipart/form-data' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --form 'emailFrom="me@example.com"' \
  --form 'emailTo="you@example.com"' \
  --form 'file=@"itemBarcodes.csv"' \
  --form 'path="/mnt/workflows/diku/create-notes/"' \
  --form 'itemNoteTypeId="d5684236-e4ab-4a64-97b3-2aa7a595cfc4"' \
  --form 'noteText="This is a note text message."' \
  --form 'staffOnly=false'
```


### FOLIO Create Tags

**Workflow Name**: `create-tags`.

Create Tags Workflow.

These variables are required when building and running the workflow:

| Variable Name           | Allowed Values | Brief Description
| ----------------------- | -------------- | -----------------
| file                    | file name      | The file path within the specified directory path representing the CSV file to process (do not prefix with a starting slash).
| gatewayUrl              | URL            | The FOLIO Gateway URL.
| mis-catalog-reports-url | URL            | Catalog Reports URL (must not include a trailing slash).
| path                    | directory path | The system directory where the CSV file is stored on the server that also contains the `tenantPath` (include trailing slash after the directory).

```sh
fw config set gatewayUrl ***
```

To build and activate:
```sh
fw deploy create-tags
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/create-tags/start' \
  --header 'Content-Type: multipart/form-data' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --form 'file=@"FOLIOTags.csv"' \
  --form 'path="/mnt/workflows/diku/create-tags"'
```


### Gobi

**Workflow Name**: `gobi`.

ISBN report to GOBI workflow. (Scheduled)

These variables are required when building and running the workflow:

| Variable Name    | Allowed Values | Brief Description
| ---------------- | -------------- | -----------------
| gobi-mail-from   | e-mail address | The e-mail address of the sender.
| gobi-mail-to     | e-mail address | The e-mail address of the recipient.
| metadb-password  | string         | MetaDB login password.
| metadb-url       | URL            | MetaDB URL.
| metadb-user      | string         | MetaDB login username.
| schema_inventory | string         | Schema name for inventory, such as `folio_inventory`.

```sh
fw config set gobi-mail-from ***
fw config set gobi-mail-to ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_inventory ***
```

To build and activate:
```sh
fw deploy gobi
```

To manually execute:
```sh
fw run gobi
```


### HathiTrust Export

**Workflow Name**: `hathitrust`.

These variables are required when building and running the workflow:

| Variable Name   | Allowed Values | Brief Description
| --------------- | -------------- | -----------------
| metadb-password | string         | MetaDB login password.
| metadb-url      | URL            | MetaDB URL.
| metadb-user     | string         | MetaDB login username.
| schema_derived  | string         | Schema name for derived, such as `folio_derived`.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
```

To build and activate:
```sh
fw deploy hathitrust
```

To manually execute:
```sh
fw run hathitrust
```


### Hegis Purchase Order

**Workflow Name**: `hegis-purchase-order`.

The user initiates the form submission using the Catalog Reports Hegis Purchase Order Workflow.

Requires following path `/mnt/workflows/${tenantId}/hegis-po`.

These variables are required when building and running the workflow:

| Variable Name           | Allowed Values | Brief Description
| ----------------------- | -------------- | -----------------
| emailTo                 | e-mail address | The e-mail address of the recipient.
| hegis                   | string         | A JSON Array of Hegis codes.
| hegisPoEmailFrom        | e-mail address | The e-mail address of the sender.
| metadb-password         | string         | MetaDB login password.
| metadb-url              | URL            | MetaDB URL.
| metadb-user             | string         | MetaDB login username.
| mis-catalog-reports-url | URL            | Catalog Reports URL (must not include a trailing slash).
| poType                  | string         | The purchase order type.
| schema_derived          | string         | Schema name for derived, such as `folio_derived`.
| sysUnitCodes            | string         | A JSON Array of system unit codes.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set mis-catalog-reports-url https://localhost/catalog_reports/site
fw config set schema_derived ***
fw config set hegisPoEmailFrom ***
```

To build and activate:
```sh
fw deploy hegis-po
```

Trigger the workflow using an **HTTP** request such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/hegis-po/start' \
  --header 'Content-Type: application/json' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --data-raw '{ "emailTo": "you@example.com", "hegis": "[\"Example Hegis Code\"]", "sysUnitCodes": "[\"Example System Unit Code\"]", "poType": "[\"Example Purchase Order Type\"]" }'
```


### Item History Update

**Workflow Name**: `item-history-update`.

Item History Update Workflow.

These variables are required when building and running the workflow:

| Variable Name      | Allowed Values | Brief Description
| ------------------ | -------------- | -----------------
| metadb-password    | string         | MetaDB login password.
| metadb-url         | URL            | MetaDB URL.
| metadb-user        | string         | MetaDB login username.
| schema_circulation | string         | Schema name for circulation, such as `folio_circulation`.
| schema_derived     | string         | Schema name for derived, such as `folio_derived`.
| schema_mis         | string         | Schema name for mis, such as `mis`.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_circulation ***
fw config set schema_derived ***
fw config set schema_mis ***
```

To build and activate:
```sh
fw deploy item-history-update
```

To manually execute:
```sh
fw run item-history-update
```


### Medical Science GPS Zone

**Workflow Name**: `medsci-gps-zone`.

For the `medsci-gps-zone-file` setting, the file name (without the path part) should likely be `grad_access.txt`.

These variables are required when building and running the workflow:

| Variable Name        | Allowed Values | Brief Description
| -------------------- | -------------- | -----------------
| divit-password       | string         | DivIt login password.
| divit-url            | URL            | DivIt URL.
| divit-user           | string         | DivIt login username.
| medsci-gps-zone-from | e-mail address | The e-mail address of the sender.
| medsci-gps-zone-to   | e-mail address | The e-mail address of the recipient.
| schema_patron        | string         | Schema name for patron, such as `patron`.

```sh
fw config set divit-url ***
fw config set divit-user ***
fw config set divit-password ***
fw config set medsci-gps-zone-from ***
fw config set medsci-gps-zone-to ***
fw config set schema_patron ***
```

To build and activate:
```sh
fw deploy medsci-gps-zone
```

To manually execute:
```sh
fw run medsci-gps-zone
```


### New Bookshelf Items Note

**Workflow Name**: `nbs-items-note`.

This is a scheduled workflow.

This workflows adds a special check-in note for *New Bookshelf Items* for a specific temporary location **UUID**.
If the check-in note already exists, then the new note is not added.

This utilizes **MetaDB** in order to fine-tune the query in ways not normally allowed via the **FOLIO** **REST** end points.
These fetched *Items* are then used to fetch an up to date version using the appropriate **FOLIO** **REST** end point and updates the *Items* as appropriate using the appropriate **FOLIO** **REST** end point.

The scheduled event is for **12:00pm UTC**, which is **7:00am in CDT**.

These variables are required when building and running the workflow:

| Variable Name    | Allowed Values | Brief Description
| ---------------- | -------------- | -----------------
| gatewayUrl       | URL            | The Gateway URL.
| metadb-password  | string         | MetaDB login password.
| metadb-url       | URL            | MetaDB URL.
| metadb-user      | string         | MetaDB login username.
| schema_inventory | string         | Schema name for inventory, such as `folio_inventory`.

```sh
fw config set gatewayUrl ***
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_inventory ***
```

To build and activate:
```sh
fw deploy nbs-items-note
```

To manually execute:
```sh
fw run nbs-items-note
```


### Orcid

**Workflow Name**: `orcid`.

Extract for ORCID workflow.

These variables are required when building and running the workflow:

| Variable Name          | Allowed Values | Brief Description
| ---------------------- | -------------- | -----------------
| divit-password         | string         | DivIt login password.
| divit-url              | URL            | DivIt URL.
| divit-user             | string         | DivIt login username.
| orcid-mail-from        | e-mail address | The e-mail address of the sender.
| orcid-mail-to          | e-mail address | The e-mail address of the recipient.
| schema_itsql_crosswalk | string         | Schema name for itsql server crosswalk, such as `dbo`.
| schema_itsql_patron    | string         | Schema name for itsql server patron, such as `patron`.
| server_itsql           | string         | Schema name for itsql, such as `itsql`.

```sh
fw config set divit-url ***
fw config set divit-user ***
fw config set divit-password ***
fw config set orcid-mail-from ***
fw config set orcid-mail-to ***
fw config set schema_itsql_patron ***
fw config set server_itsql ***
```

To build and activate:
```sh
fw deploy orcid
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/orcid/start' \
  --header 'Content-Type: application/json' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --data-raw '{ "emailTo": "you@example.com" }'
```


### Purchase Orders

**Workflow Name**: `purchase-orders`.

These variables are required when building and running the workflow:

| Variable Name      | Allowed Values | Brief Description
| ------------------ | -------------- | -----------------
| callNumberTypeId   | string         | A call number type ID to use.
| eHoldingsType      | string         | An e-holdings type to use.
| emailFrom          | e-mail address | The e-mail address of the sender.
| emailTo            | e-mail address | The e-mail address of the recipient.
| eMaterialType      | string         | An e-material type to use.
| file               | file name      | The file path within the specified directory path representing the MARC file to process.
| fiscalYearCode     | string         | A fiscal year code to use.
| gatewayUrl         | URL            | The FOLIO Gateway URL.
| holdingsRecordKeys | JSON string    | An array of allowed holdings record keys (if not defined, then all keys are allowed).
| holdingsType       | string         | A holdings type to use.
| materialType       | string         | A material type to use.
| noteType           | string         | A Note type.
| path               | directory path | The directory on the system where the MARC file is stored.
| permELocation      | string         | A permanent e-location to use.
| permLoanType       | string         | A permanent Loan type to use.
| permLocation       | string         | A permanent location to use.
| statisticalCode    | string         | A statistical code to use.
| tempLoanType       | string         | A temporary Loan type to use.
| tempLocation       | string         | A temporary location to use.

The value for `holdingsRecordKeys` is generated from the [mod-inventory-storage holdingsRecord.json](https://github.com/folio-org/mod-inventory-storage/blob/master/ramls/holdings-storage/holdingsRecord.json).
Use the `jq` program as follows to extract the array of allowed keys along with the `fw` script to set assign the `holdingsRecordKeys` value:

```sh
fw config set holdingsRecordKeys $(jq -Mc '.properties | keys' holdingsRecord.json)
fw config set gatewayUrl ***
```

To build and activate:
```sh
fw deploy purchase-orders
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/purchase-orders/start' \
  --header 'Content-Type: multipart/form-data' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --form 'callNumberTypeId="95467209-6d7b-468b-94df-0f5d7ad2747d"' \
  --form 'eHoldingsType="Unknown"' \
  --form 'emailFrom="me@example.com"' \
  --form 'emailTo="you@example.com"' \
  --form 'eMaterialType="computer -- online resource"' \
  --form 'file=@"/example.mrc"' \
  --form 'fiscalYearCode="FY2021"' \
  --form 'holdingsType="Monograph"' \
  --form 'materialType="unmediated -- volume"' \
  --form 'noteType="General note"' \
  --form 'path="/mnt/po"' \
  --form 'permELocation="www_evans"' \
  --form 'permLoanType="normal"' \
  --form 'permLocation="Evans stk"' \
  --form 'statisticalCode="ybppapp"' \
  --form 'tempLoanType="newbook"' \
  --form 'tempLocation="Evans nbs"' \
```


### Rapid ILS Electronics Monos Report

**Workflow Name**: `rapid-electronic-monos`.

This is a scheduled workflow.

These variables are required when building and running the workflow:

| Variable Name   | Allowed Values | Brief Description
| --------------- | -------------- | -----------------
| metadb-password | string         | MetaDB login password.
| metadb-url      | URL            | MetaDB URL.
| metadb-user     | string         | MetaDB login username.
| schema_derived  | string         | Schema name for derived, such as `folio_derived`.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
```

To build and activate:
```sh
fw deploy rapid-electronic-monos
```

To manually execute:
```sh
fw run rapid-electronic-monos
```


### Rapid ILS Electronics Serials Report

**Workflow Name**: `rapid-electronic-serials`.

This is a scheduled workflow.

These variables are required when building and running the workflow:

| Variable Name   | Allowed Values | Brief Description
| --------------- | -------------- | -----------------
| metadb-password | string         | MetaDB login password.
| metadb-url      | URL            | MetaDB URL.
| metadb-user     | string         | MetaDB login username.

```sh
fw config set metadb-url ***
fw config set metadb-user ***
fw config set metadb-password ***
```

To build and activate:
```sh
fw deploy rapid-electronic-serials
```

To manually execute:
```sh
fw run rapid-electronic-monos
```


### Rapid ILS Print Monos Report

**Workflow Name**: `rapid-print-monos`.

This is a scheduled workflow.

These variables are required when building and running the workflow:

| Variable Name   | Allowed Values | Brief Description
| --------------- | -------------- | -----------------
| metadb-password | string         | MetaDB login password.
| metadb-url      | URL            | MetaDB URL.
| metadb-user     | string         | MetaDB login username.
| schema_derived  | string         | Schema name for derived, such as `folio_derived`.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
```

To build and activate:
```sh
fw deploy rapid-print-monos
```

To manually execute:
```sh
fw run rapid-print-monos
```

or wait for the cron job to be auto-triggered.


### Rapid ILS Print Serials Report

**Workflow Name**: `rapid-print-serials`.

This is a scheduled workflow.

These variables are required when building and running the workflow:

| Variable Name   | Allowed Values | Brief Description
| --------------- | -------------- | -----------------
| metadb-password | string         | MetaDB login password.
| metadb-url      | URL            | MetaDB URL.
| metadb-user     | string         | MetaDB login username.

```sh
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
```

To build and activate:
```sh
fw deploy rapid-print-serials
```

To manually execute:
```sh
fw run rapid-print-serials
```


### Remove Books from New Bookshelf

**Workflow Name**: `remove-books-from-nbs`.

For the uploaded CSV of call numbers, remove items that have been on the new bookshelf location for more than 30 days.

These variables are required when building and running the workflow:

| Variable Name  | Allowed Values | Brief Description
| -------------- | -------------- | -----------------
| emailTo        | e-mail address | The e-mail address of the recipient.
| file           | file name      | The file path within the specified directory path representing the CSV file to process (do not prefix with a starting slash).
| gatewayUrl     | URL            | The FOLIO Gateway URL.
| nbs-mail-from  | e-mail address | The e-mail address of the sender.
| path           | directory path | The system directory where the CSV file is stored on the server that also contains the `tenantPath` (include trailing slash after the directory).

```sh
fw config set gatewayUrl ***
fw config set nbs-mail-from ***
```

To build and activate:
```sh
fw deploy remove-books-from-nbs
```

Trigger the workflow using an **HTTP** request such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/remove-books-from-nbs/start' \
  --header 'Content-Type: multipart/form-data' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --form 'emailTo="you@example.com"' \
  --form 'file=@"itemBarcodes.csv"' \
  --form 'path="/mnt/workflows/diku/remove-books-from-nbs/"'
```


### Shelf List Holdings Report

**Workflow Name**: `shelflist-holdings`.

These variables are required when building and running the workflow:

| Variable Name                | Allowed Values | Brief Description
| ---------------------------- | -------------- | -----------------
| batchId                      | UUID           | A batch ID.
| createdDateEnd               | string         | A created end date.
| createdDateStart             | string         | A created start date.
| emailFrom                    | e-mail address | The e-mail address of the sender.
| emailTo                      | e-mail address | The e-mail address of the recipient.
| format                       | string         | A JSON Array of formats.
| issuance                     | string         | An issuance name.
| language                     | string         | A JSON Array of languages.
| libraryName                  | string         | A JSON Array of library names.
| locationDiscoveryDisplayName | string         | A JSON Array of location names.
| locationName                 | string         | A JSON Array of location names.
| metadb-password              | string         | MetaDB login password.
| metadb-url                   | URL            | MetaDB URL.
| metadb-user                  | string         | MetaDB login username.
| mis-catalog-reports-url      | URL            | Catalog Reports URL (must not include a trailing slash).
| resourceType                 | string         | A JSON Array of resource types.
| schema_derived               | string         | Schema name for derived, such as `folio_derived`.
| schema_inventory             | string         | Schema name for inventory, such as `folio_inventory`.
| schema_mis                   | string         | Schema name for mis, such as `mis`.
| suppressHoldings             | boolean        | Designate whether or not Holdings should be suppressed.
| suppressInstance             | boolean        | Designate whether or not Instances should be suppressed.
| updatedDateEnd               | string         | An updated end date.
| updatedDateStart             | string         | An updated start date.

```sh
fw config set mis-catalog-reports-url https://localhost/catalog_reports/site
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
fw config set schema_inventory ***
fw config set schema_mis ***
```

To build and activate:
```sh
fw deploy shelflist-holdings
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/shelflist-holdings/start' \
  --header 'Content-Type: application/json' \
  --header 'X-Okapi-Tenant: diku' \
  --header "X-Okapi-Token ${FOLIO_TOKEN}" \
  --data-raw '{ "emailFrom": "me@example.com", "emailTo": "you@example.com", "libraryName": "[\"Example Library\"]", "locationDiscoveryDisplayName": "[]", "locationName": "[]", "language": "[]", "resourceType": "[]", "format": "[]", "batchId": "", "issuance": "", "suppressInstance": false, "suppressHoldings": false, "createdDateStart": "", "createdDateEnd": "", "updatedDateStart": "", "updatedDateEnd": "" }'
```


### Shelf List Items Report

**Workflow Name**: `shelflist-items`.

These variables are required when building and running the workflow:

| Variable Name                | Allowed Values | Brief Description
| ---------------------------- | -------------- | -----------------
| batchId                      | UUID           | A batch ID.
| createdDateEnd               | string         | A created end date.
| createdDateStart             | string         | A created start date.
| emailFrom                    | e-mail address | The e-mail address of the sender.
| emailTo                      | e-mail address | The e-mail address of the recipient.
| itemStatus                   | string         | A JSON Array of Item statuses.
| libraryName                  | string         | A JSON Array of library names.
| loanType                     | string         | A JSON Array of loan types.
| locationDiscoveryDisplayName | string         | A JSON Array of location names.
| locationName                 | string         | A JSON Array of location names.
| materialType                 | string         | A JSON Array of material types.
| metadb-password              | string         | MetaDB login password.
| metadb-url                   | URL            | MetaDB URL.
| metadb-user                  | string         | MetaDB login username.
| mis-catalog-reports-url      | URL            | Catalog Reports URL (must not include a trailing slash).
| schema_derived               | string         | Schema name for derived, such as `folio_derived`.
| schema_inventory             | string         | Schema name for inventory, such as `folio_inventory`.
| schema_mis                   | string         | Schema name for mis, such as `mis`.
| updatedDateEnd               | string         | An updated end date.
| updatedDateStart             | string         | An updated start date.

```sh
fw config set mis-catalog-reports-url https://localhost/catalog_reports/site
fw config set metadb-password ***
fw config set metadb-url ***
fw config set metadb-user ***
fw config set schema_derived ***
fw config set schema_inventory ***
fw config set schema_mis ***
```

To build and activate:
```sh
fw deploy shelflist-items
```

Trigger the workflow using an **HTTP** request, such as with **Curl**:
```sh
curl -w '\n' --location --request POST 'http://gateway/workflow/events/shelflist-items/start' \
--header 'Content-Type: application/json' \
--header 'X-Okapi-Tenant: diku' \
--header "X-Okapi-Token ${FOLIO_TOKEN}" \
--data-raw '{ "emailFrom": "me@example.com", "emailTo": "you@example.com", "libraryName": "[\"Example Library\"]", "locationDiscoveryDisplayName": "[]", "locationName": "[]", "loanType": "[]", "materialType": "[]", "itemStatus": "[]", "createdDateStart": "", "createdDateEnd": "", "updatedDateStart": "", "updatedDateEnd": "" }'
```
