// @ts-check
// Schema-validation helper. Compiles schemas/form-schema.json once with Ajv's
// draft 2020-12 class and validates parsed `.form.json` objects against it.
//
// Public API:
//   validateForm(form) -> { valid, errors }   errors as Ajv reports them ([] when valid)
//
// One rule of the schema is prose, because JSON Schema has no keyword for it:
// a walkthrough uses each stepId once. It is checked here, after Ajv, and
// reported in the same shape with the keyword "uniqueStepId".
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
  const errors = validate(form) ? repeatedStepIds(form) : [...(validate.errors || [])];
  return { valid: errors.length === 0, errors };
}

/** An error for each stepId used again in its walkthrough. The form fits the schema. */
function repeatedStepIds(form) {
  const errors = [];
  const check = (fields, fieldsPath) => (fields || []).forEach((field, fieldIndex) => {
    if (field.fieldType !== 'walkthrough') return;
    const seen = new Set();
    field.steps.forEach(({ stepId }, stepIndex) => {
      if (seen.has(stepId)) {
        errors.push({
          keyword: 'uniqueStepId',
          instancePath: `${fieldsPath}/${fieldIndex}/steps/${stepIndex}/stepId`,
          params: { stepId },
          message: 'must not repeat a stepId of the same walkthrough',
        });
      }
      seen.add(stepId);
    });
  });
  form.sections.forEach((section, sectionIndex) => {
    const sectionPath = `/sections/${sectionIndex}`;
    check(section.fields, `${sectionPath}/fields`);
    (section.tabs || []).forEach((tab, tabIndex) => check(tab.fields, `${sectionPath}/tabs/${tabIndex}/fields`));
  });
  return errors;
}

module.exports = { validateForm };
