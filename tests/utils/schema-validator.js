// @ts-check
// Schema-validation helper. Compiles schemas/form-schema.json once with Ajv's
// draft 2020-12 class and validates parsed `.form.json` objects against it.
//
// Public API:
//   validateForm(form) -> { valid, errors }   errors as Ajv reports them ([] when valid)
//
// Strict mode stays on, so a mistake in the schema itself fails at compile
// time. Formats are annotations in draft 2020-12 and are not asserted: the
// date and time fields pair `format` with a `pattern` that also accepts an
// empty string, and the patterns carry the checks.

const path = require('path');
const Ajv2020 = require('ajv/dist/2020').default;
const schema = require(path.join(__dirname, '..', '..', 'schemas', 'form-schema.json'));

const ajv = new Ajv2020({ strict: true, allErrors: true, validateFormats: false });
const validate = ajv.compile(schema);

function validateForm(form) {
  const valid = validate(form);
  return { valid, errors: valid ? [] : [...(validate.errors || [])] };
}

module.exports = { validateForm };
