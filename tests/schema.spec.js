// @ts-check
// Validates every sample form against schemas/form-schema.json. Uses no browser:
// each test only calls the Ajv helper in tests/utils/schema-validator.js.
//
// No sample is deliberately invalid against the schema. The samples that exist
// to fail something else still validate: xss-regression.form.json carries
// malicious HTML the sanitizer must strip, broken-prefill.form.json carries
// pre-filled values that fail the form's own `validation`, and
// contrast-failing.form.json carries brand colors that fail contrast.

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { validateForm } = require('./utils/schema-validator');

const samplesDir = path.join(__dirname, '..', 'renderer', 'samples');
const samples = fs.readdirSync(samplesDir).filter((name) => name.endsWith('.form.json')).sort();

function readSample(name) {
  return JSON.parse(fs.readFileSync(path.join(samplesDir, name), 'utf8'));
}

function formWithField(field) {
  return {
    formTitle: 'Schema probe',
    sections: [
      { sectionId: 'probe', sectionTitle: 'Probe', sectionType: 'standard', fields: [field] },
    ],
  };
}

test.describe('form schema', () => {
  test('compiles and refuses an empty object', () => {
    // Requiring the helper compiles the schema in strict mode; a schema mistake throws here.
    const result = validateForm({});
    expect(result.valid).toBe(false);
  });

  test('accepts a minimal well-formed form', () => {
    const result = validateForm(formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text' }));
    expect(result.errors, JSON.stringify(result.errors, null, 2)).toEqual([]);
    expect(result.valid).toBe(true);
  });

  test('has samples to check', () => {
    expect(samples.length).toBeGreaterThan(0);
  });

  for (const name of samples) {
    test(`sample ${name} validates`, () => {
      const result = validateForm(readSample(name));
      expect(result.valid, `${name}:\n${JSON.stringify(result.errors, null, 2)}`).toBe(true);
    });
  }

  test('refuses an unknown property on a field', () => {
    const result = validateForm(
      formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text', colour: 'red' }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'unevaluatedProperties',
        params: { unevaluatedProperty: 'colour' },
      }),
    );
  });

  test('accepts HTML autofill token lists and refuses anything else as autocomplete', () => {
    const withAutocomplete = (fieldType, autocomplete) =>
      validateForm(formWithField({ fieldId: 'f', fieldLabel: 'F', fieldType, autocomplete }));

    for (const [fieldType, value] of [
      ['text', 'name'],
      ['text', 'given-name'],
      ['text', 'section-home shipping street-address'],
      ['text', 'off'],
      ['email', 'email'],
      ['email', 'work email'],
      ['phone', 'tel'],
      ['phone', 'billing mobile tel'],
      ['text', 'username webauthn'],
      // Tokens are ASCII case-insensitive and separated by ASCII whitespace.
      ['text', 'NAME'],
      ['text', 'name '],
      ['email', ' Work\tEmail '],
      ['text', 'section-a\nshipping street-address'],
    ]) {
      expect(withAutocomplete(fieldType, value).valid, `${fieldType} "${value}" should validate`).toBe(true);
    }

    for (const [fieldType, value] of [
      ['phone', 'phone'],
      ['text', ' '],
      ['text', ''],
      ['text', 'full-name'],
      ['text', 'work name'],
      ['email', 'email work'],
      ['text', 'on name'],
      // A tab separates tokens, so "phone" is its own (invalid) token here.
      ['text', 'section-home\tphone name'],
    ]) {
      expect(withAutocomplete(fieldType, value).valid, `${fieldType} "${value}" should be refused`).toBe(false);
    }
  });

  test('refuses a followUp missing its note', () => {
    const result = validateForm(
      formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text', followUp: { addressed: false } }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'required',
        instancePath: '/sections/0/fields/0/followUp',
        params: { missingProperty: 'note' },
      }),
    );
  });

  test('refuses a value on an html-block', () => {
    const result = validateForm(
      formWithField({
        fieldId: 'intro',
        fieldLabel: 'Intro',
        fieldType: 'html-block',
        questionHtml: '<p>Read this first.</p>',
        value: 'answer',
      }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'additionalProperties',
        instancePath: '/sections/0/fields/0',
        params: { additionalProperty: 'value' },
      }),
    );
  });

  test('accepts a full assignment and refuses one missing issuedTo or with an unknown property', () => {
    const assignment = { projectId: 3, assignmentId: 41, formId: 7, formVersion: 2, issuedTo: 'Avery Stone' };
    const withAssignment = (value) =>
      validateForm({
        ...formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text' }),
        assignment: value,
      });

    const full = withAssignment(assignment);
    expect(full.valid, JSON.stringify(full.errors, null, 2)).toBe(true);

    const { issuedTo, ...withoutIssuedTo } = assignment;
    const missing = withAssignment(withoutIssuedTo);
    expect(missing.valid).toBe(false);
    expect(missing.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'required',
        instancePath: '/assignment',
        params: { missingProperty: 'issuedTo' },
      }),
    );

    const unknown = withAssignment({ ...assignment, role: 'approver' });
    expect(unknown.valid).toBe(false);
    expect(unknown.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'additionalProperties',
        instancePath: '/assignment',
        params: { additionalProperty: 'role' },
      }),
    );
  });

  test('refuses an assignment id or version that is not an integer of at least 1, and an empty issuedTo', () => {
    const assignment = { projectId: 3, assignmentId: 41, formId: 7, formVersion: 2, issuedTo: 'Avery Stone' };
    for (const [property, value] of [
      ['projectId', 0],
      ['assignmentId', '41'],
      ['formId', 1.5],
      ['formVersion', '1.0'],
      ['issuedTo', ''],
    ]) {
      const result = validateForm({
        ...formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text' }),
        assignment: { ...assignment, [property]: value },
      });
      expect(result.valid, `${property} ${JSON.stringify(value)} should be refused`).toBe(false);
    }
  });
});
