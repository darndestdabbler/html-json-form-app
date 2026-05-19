ISSUES_FOUND

1.  **Severity**: Major
    **Issue**: The saved `.form.json` file from the "Export for archive" flow is not serialized deterministically, making the print footer's checksum impossible to verify from the file itself. This violates the core archival promise of the feature.
    **Location**: `renderer/index.html` Line 3185
    **Fix**: Use `deterministicStringify` when serializing the form data for saving to disk, ensuring the on-disk representation matches the representation used for the checksum calculation.
    ```javascript
    // In exportForArchive function, change:
    const serialized = `${JSON.stringify(outboundData, null, 2)}\n`;
    // to:
    const serialized = `${deterministicStringify(outboundData)}\n`;
    ```
2.  **Severity**: Minor
    **Issue**: A user-facing toast message contains a text encoding artifact (`â€¦`) which will display incorrectly for users.
    **Location**: `renderer/index.html` Line 3192
    **Fix**: Replace the problematic character with a simple three-period ellipsis to ensure correct rendering across all environments.
    ```javascript
    // In exportForArchive function, change:
    showSaveToast("Archived. Opening print dialogâ€¦");
    // to:
    showSaveToast("Archived. Opening print dialog...");
    ```