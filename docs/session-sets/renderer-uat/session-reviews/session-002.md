# Verification Round 1

Issue: The validation summary detail text when both validation errors and missing required fields are present is slightly clunky. The phrase 'fix errors' is ambiguous and the structure is inconsistent.
Location: renderer/index.html updateValidationSummary()
Fix: Use cleaner sentence: 'Save draft anytime. Resolve these errors and complete the N required field(s) before marking submitted.'

Resolution: Applied the suggested fix.
