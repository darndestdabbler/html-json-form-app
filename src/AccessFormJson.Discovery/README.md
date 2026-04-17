# AccessFormJson.Discovery (reference only)

The `.cs` files in this project were copied unmodified from
`../../../AccessToAppDef/src/Dabbler.Discovery/`. They are here as
**reference material** for the `access-extractor` session set and
**do not compile** as-is:

- Namespaces still declare `Dabbler.Discovery.*`.
- Types reference models, options, and helpers from the source repository
  that are not present here.
- NuGet packages used by the originals (e.g. OleDb providers, SQLite)
  are not yet added to this project.

## Provenance

| File | Original location |
|------|-------------------|
| `Inspectors/ComAutomationInspector.cs` | `Dabbler.Discovery/Inspectors/` |
| `Inspectors/MsysObjectsInspector.cs` | `Dabbler.Discovery/Inspectors/` |
| `Inspectors/OleDbSchemaInspector.cs` | `Dabbler.Discovery/Inspectors/` |
| `Metadata/MetadataDbBuilder.cs` | `Dabbler.Discovery/Metadata/` |
| `Metadata/MetadataPopulator.cs` | `Dabbler.Discovery/Metadata/` |
| `Metadata/MacroDependencyExtractor.cs` | `Dabbler.Discovery/Metadata/` (extra reference) |
| `Metadata/metadata-schema.sql` | `Dabbler.Discovery/Metadata/` |
| `Models/AccessInventory.cs` | `Dabbler.Discovery/Models/` |

## What happens in the next session set

The `access-extractor` session set (see
[docs/session-sets/access-extractor/spec.md](../../docs/session-sets/access-extractor/spec.md))
creates new classes under
`src/AccessFormJson.Extractor/Extraction/` that **borrow the COM-interop
pattern** from `ComAutomationInspector.cs` and **extend the model** from
`AccessInventory.cs` with spatial, display, combo-box, option-group, and
`Tag` properties needed to generate `.form.json` files.

## Build status

`dotnet build src/AccessFormJson.Discovery/` is **expected to fail** until
the code is adapted. Solution-level builds that target the whole .sln will
therefore also fail. Verify the solution health by building the other two
projects directly:

```bash
dotnet build src/AccessFormJson.Contracts/
dotnet build src/AccessFormJson.Extractor/
```
