using System.Runtime.InteropServices;
using System.Xml.Linq;
using Dabbler.AccessIr.Macros;
using Dabbler.AccessIr.Vba;
using Dabbler.Discovery.Models;

namespace Dabbler.Discovery.Inspectors;

public class ComAutomationInspector(string databasePath) : IDisposable
{
    private dynamic? _accessApp;
    private bool _disposed;

    public bool Open()
    {
        try
        {
            var accessType = Type.GetTypeFromProgID("Access.Application");
            if (accessType is null)
            {
                Console.WriteLine("  [INFO] Access.Application COM class not found — COM inspection skipped.");
                return false;
            }

            _accessApp = Activator.CreateInstance(accessType);
            _accessApp!.Visible = false;
            _accessApp.OpenCurrentDatabase(databasePath);
            Console.WriteLine("  [COM] Access application opened successfully.");
            return true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not open Access via COM: {ex.Message}");
            _accessApp = null;
            return false;
        }
    }

    public void EnrichQueries(List<QueryInfo> queries, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            dynamic db = _accessApp.CurrentDb();
            dynamic queryDefs = db.QueryDefs;
            int count = queryDefs.Count;

            var queryMap = queries.ToDictionary(q => q.Name, StringComparer.OrdinalIgnoreCase);

            for (int i = 0; i < count; i++)
            {
                try
                {
                    dynamic qd = queryDefs[i];
                    string name = qd.Name;

                    // Skip system queries
                    if (name.StartsWith("~", StringComparison.Ordinal) ||
                        name.StartsWith("MSys", StringComparison.OrdinalIgnoreCase))
                        continue;

                    if (queryMap.TryGetValue(name, out var queryInfo))
                    {
                        queryInfo.SqlText = (string)qd.SQL;
                        queryInfo.QueryType = ClassifyQueryType((int)qd.Type);
                        queryInfo.Source = "COM";
                    }
                    else
                    {
                        // Query found by COM but not by MSysObjects
                        queries.Add(new QueryInfo
                        {
                            Name = name,
                            SqlText = (string)qd.SQL,
                            QueryType = ClassifyQueryType((int)qd.Type),
                            Source = "COM"
                        });
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not read query at index {i}: {ex.Message}");
                }
            }

            Console.WriteLine($"  [COM] Enriched {queries.Count(q => q.Source == "COM")} queries with SQL text.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate QueryDefs: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Query",
                Property = "SQL Text",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    public void EnrichForms(List<FormInfo> forms, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            dynamic allForms = _accessApp.CurrentProject.AllForms;
            int count = allForms.Count;

            var formMap = forms.ToDictionary(f => f.Name, StringComparer.OrdinalIgnoreCase);

            for (int i = 0; i < count; i++)
            {
                try
                {
                    dynamic formItem = allForms[i];
                    string name = formItem.Name;

                    if (!formMap.ContainsKey(name))
                    {
                        forms.Add(new FormInfo { Name = name, Source = "COM" });
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not read form at index {i}: {ex.Message}");
                }
            }

            // Open each form in design view to get record source and controls
            int controlTotal = 0;
            foreach (var form in forms)
            {
                try
                {
                    // acDesign = 1
                    _accessApp.DoCmd.OpenForm(form.Name, 1);
                    dynamic openForm = _accessApp.Forms[form.Name];
                    form.RecordSource = (string?)openForm.RecordSource;
                    form.Source = "COM";

                    // Enumerate controls
                    try
                    {
                        dynamic controls = openForm.Controls;
                        int controlCount = (int)controls.Count;
                        for (int j = 0; j < controlCount; j++)
                        {
                            try
                            {
                                dynamic ctl = controls[j];
                                var controlInfo = new FormControlInfo
                                {
                                    Name = (string)ctl.Name,
                                    ControlType = ClassifyControlType((int)ctl.ControlType)
                                };

                                // ControlSource — not all controls have one
                                try { controlInfo.ControlSource = (string?)ctl.ControlSource; } catch { }
                                try { controlInfo.DefaultValue = (string?)ctl.DefaultValue; } catch { }
                                try { controlInfo.ValidationRule = (string?)ctl.ValidationRule; } catch { }
                                try { controlInfo.InputMask = (string?)ctl.InputMask; } catch { }

                                // Subform-specific properties
                                if (controlInfo.ControlType == "SubForm")
                                {
                                    try { controlInfo.SourceObject = (string?)ctl.SourceObject; } catch { }
                                    try { controlInfo.LinkMasterFields = (string?)ctl.LinkMasterFields; } catch { }
                                    try { controlInfo.LinkChildFields = (string?)ctl.LinkChildFields; } catch { }
                                }

                                // Event procedures — check common events
                                controlInfo.EventProcedures = GetControlEvents(ctl);

                                form.Controls.Add(controlInfo);
                            }
                            catch (Exception ex)
                            {
                                Console.WriteLine($"  [WARN] Could not read control {j} on form '{form.Name}': {ex.Message}");
                            }
                        }
                        controlTotal += form.Controls.Count;
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"  [WARN] Could not enumerate controls on form '{form.Name}': {ex.Message}");
                    }

                    _accessApp.DoCmd.Close(2, form.Name, 0); // acForm=2, acSaveNo=0
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not inspect form '{form.Name}': {ex.Message}");
                }
            }

            Console.WriteLine($"  [COM] Inspected {forms.Count} forms, {controlTotal} controls total.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate forms: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Form",
                Property = "Record Source",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    public void EnrichReports(List<ReportInfo> reports, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            dynamic allReports = _accessApp.CurrentProject.AllReports;
            int count = allReports.Count;

            var reportMap = reports.ToDictionary(r => r.Name, StringComparer.OrdinalIgnoreCase);

            for (int i = 0; i < count; i++)
            {
                try
                {
                    dynamic reportItem = allReports[i];
                    string name = reportItem.Name;

                    if (!reportMap.ContainsKey(name))
                    {
                        reports.Add(new ReportInfo { Name = name, Source = "COM" });
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not read report at index {i}: {ex.Message}");
                }
            }

            // Open each report in design view for deep inspection
            int rptControlTotal = 0;
            foreach (var report in reports)
            {
                try
                {
                    // acDesign = 1
                    _accessApp.DoCmd.OpenReport(report.Name, 1);
                    dynamic openReport = _accessApp.Reports[report.Name];
                    report.RecordSource = (string?)openReport.RecordSource;
                    report.Source = "COM";

                    // Enumerate sections
                    EnumerateReportSections(openReport, report);

                    // Enumerate controls and assign to sections
                    try
                    {
                        dynamic controls = openReport.Controls;
                        int controlCount = (int)controls.Count;
                        for (int j = 0; j < controlCount; j++)
                        {
                            try
                            {
                                dynamic ctl = controls[j];
                                var controlInfo = new ReportControlInfo
                                {
                                    Name = (string)ctl.Name,
                                    ControlType = ClassifyControlType((int)ctl.ControlType)
                                };

                                try { controlInfo.ControlSource = (string?)ctl.ControlSource; } catch { }
                                try { controlInfo.FormatString = (string?)ctl.Format; } catch { }

                                // Determine which section this control belongs to
                                try
                                {
                                    int sectionIndex = (int)ctl.Section;
                                    controlInfo.SectionType = ClassifySectionType(sectionIndex);
                                }
                                catch { }

                                report.Controls.Add(controlInfo);
                            }
                            catch (Exception ex)
                            {
                                Console.WriteLine($"  [WARN] Could not read control {j} on report '{report.Name}': {ex.Message}");
                            }
                        }
                        rptControlTotal += report.Controls.Count;
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"  [WARN] Could not enumerate controls on report '{report.Name}': {ex.Message}");
                    }

                    // Enumerate grouping levels
                    EnumerateReportGroupings(openReport, report);

                    _accessApp.DoCmd.Close(3, report.Name, 0); // acReport=3, acSaveNo=0
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not inspect report '{report.Name}': {ex.Message}");
                }
            }

            Console.WriteLine($"  [COM] Inspected {reports.Count} reports, {rptControlTotal} controls total.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate reports: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Report",
                Property = "Record Source",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    public void EnrichMacros(List<MacroInfo> macros, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            dynamic allMacros = _accessApp.CurrentProject.AllMacros;
            int count = allMacros.Count;

            var macroMap = macros.ToDictionary(m => m.Name, StringComparer.OrdinalIgnoreCase);

            for (int i = 0; i < count; i++)
            {
                try
                {
                    dynamic macroItem = allMacros[i];
                    string name = macroItem.Name;

                    if (!macroMap.ContainsKey(name))
                    {
                        macros.Add(new MacroInfo { Name = name, Source = "COM" });
                        macroMap[name] = macros[^1];
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not read macro at index {i}: {ex.Message}");
                }
            }

            // Extract macro actions via SaveAsText → XML parsing
            int enrichedCount = 0;
            foreach (var macro in macros)
            {
                try
                {
                    var tempPath = Path.Combine(Path.GetTempPath(), $"macro_{Guid.NewGuid():N}.xml");
                    try
                    {
                        // acMacro = 4
                        _accessApp.SaveAsText(4, macro.Name, tempPath);
                        var xml = File.ReadAllText(tempPath);
                        ParseMacroXml(macro, xml);
                        macro.Source = "COM";
                        enrichedCount++;
                    }
                    finally
                    {
                        if (File.Exists(tempPath)) File.Delete(tempPath);
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not extract macro actions for '{macro.Name}': {ex.Message}");
                }
            }

            Console.WriteLine($"  [COM] Enriched {enrichedCount}/{macros.Count} macros with action data.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate macros: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Macro",
                Property = "Action Count",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    /// <summary>
    /// Extracts data macros (table-level triggers) from all user tables.
    /// Data macros are stored as table properties and exported via SaveAsText.
    /// </summary>
    public void EnrichDataMacros(List<DataMacroInfo> dataMacros, List<TableInfo> tables, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            int found = 0;
            foreach (var table in tables)
            {
                if (table.IsSystemTable) continue;

                try
                {
                    var tempPath = Path.Combine(Path.GetTempPath(), $"datamacro_{Guid.NewGuid():N}.xml");
                    try
                    {
                        // acTable = 0; SaveAsText exports table definition including data macros
                        _accessApp.SaveAsText(0, table.Name, tempPath);
                        var content = File.ReadAllText(tempPath);
                        var extracted = ParseDataMacroContent(table.Name, content);
                        dataMacros.AddRange(extracted);
                        found += extracted.Count;
                    }
                    finally
                    {
                        if (File.Exists(tempPath)) File.Delete(tempPath);
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not check data macros for table '{table.Name}': {ex.Message}");
                }
            }

            Console.WriteLine($"  [COM] Found {found} data macros across {tables.Count(t => !t.IsSystemTable)} tables.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate data macros: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Table",
                Property = "Data Macros",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    /// <summary>
    /// Extracts embedded macros from form/report control event properties.
    /// Checks for embedded macro XML (starts with "&lt;?xml") in event properties.
    /// </summary>
    /// <summary>
    /// Extracts embedded macros and macro name references from forms and reports
    /// using SaveAsText exports. Embedded macros appear as {EventName}EmMacro = Begin...End
    /// blocks containing _AXL XML. Macro references appear as {EventName} ="macroName.subMacroName".
    /// </summary>
    public void EnrichEmbeddedMacros(List<EmbeddedMacroInfo> embeddedMacros,
        List<FormInfo> forms, List<ReportInfo> reports, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            int embeddedCount = 0;
            int macroRefCount = 0;

            // Export and parse forms (acForm = 2)
            foreach (var form in forms)
            {
                try
                {
                    var tempPath = Path.Combine(Path.GetTempPath(), $"form_{Guid.NewGuid():N}.txt");
                    try
                    {
                        _accessApp.SaveAsText(2, form.Name, tempPath);
                        var content = File.ReadAllText(tempPath);
                        var (embedded, macroRefs) = ParseSaveAsTextForMacros(content, form.Name, "Form");
                        embeddedMacros.AddRange(embedded);
                        embeddedCount += embedded.Count;
                        macroRefCount += macroRefs.Count;
                        embeddedMacros.AddRange(macroRefs);
                    }
                    finally
                    {
                        if (File.Exists(tempPath)) File.Delete(tempPath);
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not export form '{form.Name}' for macro extraction: {ex.Message}");
                }
            }

            // Export and parse reports (acReport = 3)
            foreach (var report in reports)
            {
                try
                {
                    var tempPath = Path.Combine(Path.GetTempPath(), $"report_{Guid.NewGuid():N}.txt");
                    try
                    {
                        _accessApp.SaveAsText(3, report.Name, tempPath);
                        var content = File.ReadAllText(tempPath);
                        var (embedded, macroRefs) = ParseSaveAsTextForMacros(content, report.Name, "Report");
                        embeddedMacros.AddRange(embedded);
                        embeddedCount += embedded.Count;
                        macroRefCount += macroRefs.Count;
                        embeddedMacros.AddRange(macroRefs);
                    }
                    finally
                    {
                        if (File.Exists(tempPath)) File.Delete(tempPath);
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not export report '{report.Name}' for macro extraction: {ex.Message}");
                }
            }

            Console.WriteLine($"  [COM] Found {embeddedCount} embedded macros, {macroRefCount} macro name references.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate embedded macros: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Form/Report",
                Property = "Embedded Macros",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    /// <summary>
    /// Parses a SaveAsText form/report export to extract embedded macros and macro references.
    /// Tracks nested Begin/End blocks to determine control context.
    /// </summary>
    internal static (List<EmbeddedMacroInfo> Embedded, List<EmbeddedMacroInfo> MacroRefs)
        ParseSaveAsTextForMacros(string content, string parentName, string parentType)
    {
        var embedded = new List<EmbeddedMacroInfo>();
        var macroRefs = new List<EmbeddedMacroInfo>();
        var lines = content.Split('\n');

        // Track context: last-seen Name property for control identification
        string? currentName = null;

        // Known event property names that may hold embedded macros or macro references
        var eventNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "OnClick", "OnDblClick", "BeforeUpdate", "AfterUpdate",
            "OnOpen", "OnClose", "OnLoad", "OnUnload", "OnCurrent",
            "OnActivate", "OnDeactivate", "BeforeInsert", "AfterInsert",
            "BeforeDelConfirm", "AfterDelConfirm", "OnDelete",
            "OnEnter", "OnExit", "OnGotFocus", "OnLostFocus",
            "OnChange", "OnDirty", "OnUndo", "OnTimer",
            "OnMouseDown", "OnMouseUp", "OnMouseMove",
            "OnKeyDown", "OnKeyUp", "OnKeyPress",
            "OnFormat", "OnPrint", "OnRetreat"
        };

        for (int i = 0; i < lines.Length; i++)
        {
            var trimmed = lines[i].TrimStart();

            // Track Name property for control/section context
            if (trimmed.StartsWith("Name =\"", StringComparison.Ordinal))
            {
                var nameVal = trimmed["Name =\"".Length..].TrimEnd().TrimEnd('"');
                currentName = nameVal;
            }

            // Detect {EventName}EmMacro = Begin — start of embedded macro block
            if (trimmed.Contains("EmMacro = Begin", StringComparison.Ordinal))
            {
                var eventName = trimmed.Split("EmMacro")[0].Trim();
                // Collect the entire block content (up to matching End at same indentation)
                var blockContent = CollectEmMacroBlock(lines, i);

                var info = new EmbeddedMacroInfo
                {
                    ParentName = parentName,
                    ParentType = parentType,
                    ControlName = currentName,
                    EventName = eventName
                };

                // Try to parse _AXL XML from the block
                var axlXml = ReassembleAxlXml(blockContent);
                if (axlXml is not null)
                {
                    try
                    {
                        var doc = XDocument.Parse(axlXml);
                        var ns = doc.Root?.GetDefaultNamespace() ?? XNamespace.None;
                        var statements = doc.Root?.Elements()
                            .FirstOrDefault(e => e.Name.LocalName == "Statements") ?? doc.Root!;
                        info.Actions.AddRange(ParseMacroActionElements(statements, ns));
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"  [WARN] Could not parse embedded macro XML for '{parentName}.{currentName ?? "(form)"}.{eventName}': {ex.Message}");
                    }
                }

                embedded.Add(info);
            }

            // Detect macro name references: {EventName} ="macroName" (not [Event Procedure] or [Embedded Macro])
            foreach (var eventName in eventNames)
            {
                var prefix = $"{eventName} =\"";
                if (trimmed.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                {
                    var value = trimmed[prefix.Length..].TrimEnd().TrimEnd('"');
                    if (value != "[Event Procedure]" && value != "[Embedded Macro]" &&
                        !string.IsNullOrEmpty(value) && !value.StartsWith("[", StringComparison.Ordinal))
                    {
                        macroRefs.Add(new EmbeddedMacroInfo
                        {
                            ParentName = parentName,
                            ParentType = parentType,
                            ControlName = currentName,
                            EventName = eventName,
                            MacroRef = value
                        });
                    }
                    break; // Only one event per line
                }
            }
        }

        return (embedded, macroRefs);
    }

    /// <summary>
    /// Collects all lines within an EmMacro = Begin...End block (including nested blocks).
    /// </summary>
    private static string CollectEmMacroBlock(string[] lines, int startLine)
    {
        var sb = new System.Text.StringBuilder();
        int depth = 0;
        bool started = false;

        for (int i = startLine; i < lines.Length; i++)
        {
            var trimmed = lines[i].TrimStart().TrimEnd('\r', '\n');
            sb.AppendLine(lines[i]);

            if (trimmed == "Begin" || trimmed.EndsWith("= Begin", StringComparison.Ordinal))
            {
                if (!started) started = true;
                depth++;
            }
            else if (trimmed == "End")
            {
                depth--;
                if (started && depth <= 0) break;
            }
        }

        return sb.ToString();
    }

    public void EnrichModules(List<ModuleInfo> modules, GapAnalysis gap)
    {
        if (_accessApp is null) return;

        try
        {
            dynamic vbe = _accessApp.VBE;
            dynamic vbProject = vbe.VBProjects.Item(1);
            dynamic components = vbProject.VBComponents;
            int count = components.Count;

            var moduleMap = modules.ToDictionary(m => m.Name, StringComparer.OrdinalIgnoreCase);

            for (int i = 1; i <= count; i++) // VBComponents is 1-based
            {
                try
                {
                    dynamic component = components.Item(i);
                    string name = component.Name;
                    int type = (int)component.Type;
                    dynamic codeModule = component.CodeModule;
                    int lineCount = (int)codeModule.CountOfLines;

                    string moduleType = type switch
                    {
                        1 => "Standard",
                        2 => "Class",
                        100 => "Form",
                        _ => $"Unknown({type})"
                    };

                    ModuleInfo moduleInfo;
                    if (moduleMap.TryGetValue(name, out var existing))
                    {
                        existing.LineCount = lineCount;
                        existing.ModuleType = moduleType;
                        existing.Source = "COM";
                        moduleInfo = existing;
                    }
                    else
                    {
                        moduleInfo = new ModuleInfo
                        {
                            Name = name,
                            LineCount = lineCount,
                            ModuleType = moduleType,
                            Source = "COM"
                        };
                        modules.Add(moduleInfo);
                        moduleMap[name] = moduleInfo;
                    }

                    // Determine associated object for form/report modules
                    if (moduleType is "Form" or "Report")
                    {
                        // Form modules are typically named "Form_FormName"
                        if (name.StartsWith("Form_", StringComparison.OrdinalIgnoreCase))
                            moduleInfo.AssociatedObject = name[5..];
                        else if (name.StartsWith("Report_", StringComparison.OrdinalIgnoreCase))
                            moduleInfo.AssociatedObject = name[7..];
                        else
                            moduleInfo.AssociatedObject = name;
                    }

                    // Extract procedures and declarations
                    try
                    {
                        ExtractVbaModuleContent(codeModule, moduleInfo);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"  [WARN] Could not extract VBA content for '{name}': {ex.Message}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"  [WARN] Could not read VBA component at index {i}: {ex.Message}");
                }
            }

            // Enrich API Declare statements with migration mappings
            var apiDeclareCount = 0;
            var mappedCount = 0;
            foreach (var m in modules)
            {
                foreach (var decl in m.Declarations.Where(d => d.DeclarationType == "api_declare"))
                {
                    apiDeclareCount++;
                    WindowsApiMapper.Enrich(decl);
                    if (decl.MigrationClass is not null) mappedCount++;
                }
            }

            if (apiDeclareCount > 0)
                Console.WriteLine($"  [COM] Found {apiDeclareCount} API Declare statements, {mappedCount} mapped to .NET equivalents.");

            Console.WriteLine($"  [COM] Inspected {modules.Count} VBA modules, extracted {modules.Sum(m => m.Procedures.Count)} procedures.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not enumerate VBA modules: {ex.Message}");
            gap.Items.Add(new GapItem
            {
                ObjectType = "Module",
                Property = "Line Count / Type",
                OleDbCapability = "None",
                ComCapability = "Failed",
                Notes = ex.Message
            });
        }
    }

    private static void EnumerateReportSections(dynamic openReport, ReportInfo report)
    {
        // Access report section indexes:
        // 0=Detail, 1=ReportHeader, 2=ReportFooter, 3=PageHeader, 4=PageFooter
        // 5+=GroupHeader0, GroupFooter0, GroupHeader1, GroupFooter1, ...
        (int index, string name)[] standardSections =
        [
            (0, "Detail"),
            (1, "ReportHeader"),
            (2, "ReportFooter"),
            (3, "PageHeader"),
            (4, "PageFooter")
        ];

        foreach (var (index, name) in standardSections)
        {
            try
            {
                dynamic section = openReport.Section[index];
                report.Sections.Add(new ReportSectionInfo
                {
                    SectionType = name,
                    Height = (int)section.Height
                });
            }
            catch { /* Section doesn't exist */ }
        }

        // Group header/footer sections start at index 5
        for (int g = 0; g < 10; g++) // Access supports up to 10 grouping levels
        {
            int headerIndex = 5 + (g * 2);
            int footerIndex = 6 + (g * 2);

            bool found = false;
            try
            {
                dynamic section = openReport.Section[headerIndex];
                report.Sections.Add(new ReportSectionInfo
                {
                    SectionType = $"GroupHeader{g}",
                    Height = (int)section.Height
                });
                found = true;
            }
            catch { }

            try
            {
                dynamic section = openReport.Section[footerIndex];
                report.Sections.Add(new ReportSectionInfo
                {
                    SectionType = $"GroupFooter{g}",
                    Height = (int)section.Height
                });
                found = true;
            }
            catch { }

            if (!found) break; // No more group levels
        }
    }

    private static void EnumerateReportGroupings(dynamic openReport, ReportInfo report)
    {
        try
        {
            dynamic groupLevels = openReport.GroupLevel;
            // Access GroupLevel is 0-based; iterate until we get an error
            for (int g = 0; g < 10; g++)
            {
                try
                {
                    dynamic gl = groupLevels[g];
                    report.Groupings.Add(new ReportGroupingInfo
                    {
                        Level = g,
                        FieldName = (string?)gl.ControlSource,
                        GroupOn = (int?)gl.GroupOn,
                        GroupInterval = (int?)gl.GroupInterval,
                        SortOrder = (int?)gl.SortOrder
                    });
                }
                catch { break; }
            }
        }
        catch { /* No group levels */ }
    }

    internal static string ClassifySectionType(int sectionIndex)
    {
        return sectionIndex switch
        {
            0 => "Detail",
            1 => "ReportHeader",
            2 => "ReportFooter",
            3 => "PageHeader",
            4 => "PageFooter",
            _ when sectionIndex >= 5 && sectionIndex % 2 == 1 => $"GroupHeader{(sectionIndex - 5) / 2}",
            _ when sectionIndex >= 5 && sectionIndex % 2 == 0 => $"GroupFooter{(sectionIndex - 6) / 2}",
            _ => $"Unknown({sectionIndex})"
        };
    }

    internal static string ClassifyControlType(int acControlType)
    {
        return acControlType switch
        {
            100 => "Label",
            101 => "Rectangle",
            102 => "PageBreak",
            103 => "Line",
            104 => "CommandButton",
            105 => "OptionButton",
            106 => "CheckBox",
            107 => "OptionGroup",
            108 => "BoundObjectFrame",
            109 => "TextBox",
            110 => "ListBox",
            111 => "ComboBox",
            112 => "SubForm",
            114 => "ObjectFrame",
            118 => "Image",
            122 => "ToggleButton",
            123 => "TabControl",
            124 => "Page",
            126 => "CustomControl",
            _ => $"Unknown({acControlType})"
        };
    }

    internal static string ClassifyQueryType(int accessQueryType)
    {
        return accessQueryType switch
        {
            0 => "Select",
            32 => "Delete",
            48 => "Update",
            64 => "Append",
            80 => "MakeTable",
            96 => "CrossTab",
            112 => "DDL",
            128 => "SQLPassThrough",
            144 => "Union",
            _ => $"Unknown({accessQueryType})"
        };
    }

    // ============================================================
    // Macro XML Parsing
    // ============================================================

    /// <summary>
    /// Reassembles XML from _AXL comment blocks in Access SaveAsText exports.
    /// Access stores macro XML split across multiple Comment ="_AXL:..." lines
    /// with escaped quotes (\") and escaped newlines (\015\012). The XML is
    /// split into chunks that span continuation lines (indented "...").
    /// Returns null if no _AXL content is found.
    /// </summary>
    internal static string? ReassembleAxlXml(string saveAsTextContent)
    {
        const string axlPrefix = "_AXL:";
        var xmlParts = new List<string>();

        foreach (var line in saveAsTextContent.Split('\n'))
        {
            var trimmed = line.TrimStart();

            // Match: Comment ="_AXL:..." — start of an AXL chunk
            if (trimmed.StartsWith("Comment =\"" + axlPrefix, StringComparison.Ordinal))
            {
                var start = trimmed.IndexOf(axlPrefix, StringComparison.Ordinal) + axlPrefix.Length;
                var value = ExtractQuotedValue(trimmed, start);
                xmlParts.Add(value);
            }
            // Match: continuation line (indented "..." within same Begin/End block)
            else if (xmlParts.Count > 0 && trimmed.StartsWith("\"", StringComparison.Ordinal)
                     && !trimmed.StartsWith("\"_AXL:", StringComparison.Ordinal))
            {
                // Only append continuation lines that follow an _AXL comment
                // These are within the same Begin/End block
                var value = ExtractQuotedValue(trimmed, 0);
                xmlParts.Add(value);
            }
        }

        if (xmlParts.Count == 0) return null;

        var raw = string.Concat(xmlParts);
        // Unescape: \" → " and \015\012 → (ignored, just whitespace in XML)
        raw = raw.Replace("\\\"", "\"")
                 .Replace("\\015\\012", "\n")
                 .Replace("\\015", "\r")
                 .Replace("\\012", "\n");
        return raw;

        static string ExtractQuotedValue(string line, int startAfterQuote)
        {
            // Extract content from a quoted segment in Access SaveAsText format.
            // Escaped quotes appear as \" (backslash + quote). A bare " ends the string.
            // For continuation lines starting with ", skip the opening quote.
            var result = new System.Text.StringBuilder();
            int start = startAfterQuote;

            // If we're starting at a quote character, skip it (opening quote of continuation line)
            if (start < line.Length && line[start] == '"')
                start++;

            for (int i = start; i < line.Length; i++)
            {
                char c = line[i];
                if (c == '\\' && i + 1 < line.Length && line[i + 1] == '"')
                {
                    // Escaped quote: \" — include both characters (unescaping happens later)
                    result.Append('\\');
                    result.Append('"');
                    i++; // skip the quote
                }
                else if (c == '"')
                {
                    // Bare quote = end of this quoted segment
                    break;
                }
                else
                {
                    result.Append(c);
                }
            }
            return result.ToString();
        }
    }

    /// <summary>
    /// Parses macro XML exported via SaveAsText to extract actions and submacros.
    /// Access macro XML uses the namespace "http://schemas.microsoft.com/office/accessservices/2009/11/application".
    /// Access 2007+ exports use a dual format: legacy text (Begin/End blocks) plus
    /// _AXL comment blocks containing the modern XML representation.
    /// </summary>
    internal static void ParseMacroXml(MacroInfo macro, string xmlContent)
    {
        // Detect AutoExec/AutoKeys
        macro.IsAutoExec = macro.Name.Equals("AutoExec", StringComparison.OrdinalIgnoreCase);
        macro.IsAutoKeys = macro.Name.Equals("AutoKeys", StringComparison.OrdinalIgnoreCase);

        try
        {
            // Try to reassemble _AXL XML from comment blocks (Access 2007+ dual format)
            var axlXml = ReassembleAxlXml(xmlContent);
            if (axlXml is not null)
            {
                var doc = XDocument.Parse(axlXml);
                ParseMacroXmlDocument(macro, doc);
                return;
            }

            // Fall back to looking for inline XML (e.g., pure XML exports)
            var xmlStart = xmlContent.IndexOf("<?xml", StringComparison.Ordinal);
            if (xmlStart < 0)
            {
                // No XML content — older-format macro with text-based actions
                ParseLegacyMacroText(macro, xmlContent);
                return;
            }

            var doc2 = XDocument.Parse(xmlContent[xmlStart..]);
            ParseMacroXmlDocument(macro, doc2);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not parse macro XML for '{macro.Name}': {ex.Message}");
        }
    }

    /// <summary>
    /// Parses a macro XML document (already assembled) into actions and submacros.
    /// Handles both UserInterfaceMacro (standalone/embedded) root elements.
    /// </summary>
    private static void ParseMacroXmlDocument(MacroInfo macro, XDocument doc)
    {
        var ns = doc.Root?.GetDefaultNamespace() ?? XNamespace.None;

        // Handle both root element types: direct children or within Statements
        var root = doc.Root!;
        var statements = root.Elements().FirstOrDefault(e => e.Name.LocalName == "Statements") ?? root;

        // Parse top-level actions and submacros
        var actionElements = root.Elements()
            .Where(e => e.Name.LocalName is "Action" or "ConditionalBlock" or "Sub")
            .Concat(statements.Elements()
                .Where(e => e.Name.LocalName is "Action" or "ConditionalBlock" or "Sub"))
            .Distinct()
            .ToList();

        foreach (var element in actionElements)
        {
            if (element.Name.LocalName == "Sub")
            {
                var submacro = new SubmacroInfo
                {
                    Name = element.Attribute("Name")?.Value ?? ""
                };
                // Submacro actions are inside a Statements child
                var subStatements = element.Element(ns + "Statements")
                    ?? element.Elements().FirstOrDefault(e => e.Name.LocalName == "Statements")
                    ?? element;
                submacro.Actions.AddRange(ParseMacroActionElements(subStatements, ns));
                macro.Submacros.Add(submacro);
            }
            else
            {
                var actions = ParseMacroActionElement(element, ns);
                macro.Actions.AddRange(actions);
            }
        }

        macro.ActionCount = macro.Actions.Count +
            macro.Submacros.Sum(s => s.Actions.Count);
    }

    private static List<MacroAction> ParseMacroActionElements(XElement parent, XNamespace ns)
    {
        var actions = new List<MacroAction>();
        foreach (var element in parent.Elements()
            .Where(e => e.Name.LocalName is "Action" or "ConditionalBlock"))
        {
            actions.AddRange(ParseMacroActionElement(element, ns));
        }
        return actions;
    }

    private static List<MacroAction> ParseMacroActionElement(XElement element, XNamespace ns)
    {
        var actions = new List<MacroAction>();

        if (element.Name.LocalName == "ConditionalBlock")
        {
            // ConditionalBlock contains If/ElseIf/Else elements
            var ifElement = element.Element(ns + "If") ?? element.Elements()
                .FirstOrDefault(e => e.Name.LocalName == "If");
            if (ifElement is not null)
            {
                var condAction = new MacroAction
                {
                    Action = MacroActionTypes.Conditional,
                    Implementation = "direct"
                };

                // Condition may be an attribute or a child element
                var conditionAttr = ifElement.Attribute("Condition");
                var conditionElement = ifElement.Elements()
                    .FirstOrDefault(e => e.Name.LocalName == "Condition");
                var conditionText = conditionAttr?.Value ?? conditionElement?.Value;
                if (conditionText is not null)
                {
                    condAction.Condition = VbaExpressionParser.Parse(conditionText);
                    condAction.Args["condition"] = conditionText;
                }

                // Then-actions may be inside a <Statements> child or directly under <If>
                var thenStatements = ifElement.Elements()
                    .FirstOrDefault(e => e.Name.LocalName == "Statements") ?? ifElement;
                condAction.ThenActions = ParseMacroActionElements(thenStatements, ns);

                // Check for Else block — actions inside its <Statements> child
                var elseElement = element.Element(ns + "Else") ?? element.Elements()
                    .FirstOrDefault(e => e.Name.LocalName == "Else");
                if (elseElement is not null)
                {
                    var elseStatements = elseElement.Elements()
                        .FirstOrDefault(e => e.Name.LocalName == "Statements") ?? elseElement;
                    condAction.ElseActions = ParseMacroActionElements(elseStatements, ns);
                }

                actions.Add(condAction);
            }
        }
        else if (element.Name.LocalName == "Action")
        {
            var action = new MacroAction
            {
                Action = element.Attribute("Name")?.Value ?? ""
            };

            // Extract arguments from child elements
            foreach (var arg in element.Elements()
                .Where(e => e.Name.LocalName == "Argument"))
            {
                var argName = arg.Attribute("Name")?.Value ?? "";
                action.Args[argName] = arg.Value;
            }

            // Classify implementation and parse expression arguments
            action.Implementation = MacroActionClassifier.Classify(action);
            MacroExpressionEnricher.Enrich(action);

            actions.Add(action);
        }

        return actions;
    }

    /// <summary>
    /// Parses older-format macro text (Access 97-2003 style) for basic action extraction.
    /// </summary>
    private static void ParseLegacyMacroText(MacroInfo macro, string content)
    {
        // Legacy macros have a text-based format with Action and Argument lines
        var lines = content.Split('\n', StringSplitOptions.TrimEntries);
        MacroAction? currentAction = null;

        foreach (var line in lines)
        {
            if (line.StartsWith("Action =", StringComparison.OrdinalIgnoreCase))
            {
                currentAction = new MacroAction
                {
                    Action = line["Action =".Length..].Trim()
                };
                macro.Actions.Add(currentAction);
            }
            else if (line.StartsWith("Argument =", StringComparison.OrdinalIgnoreCase) && currentAction is not null)
            {
                currentAction.Args[$"arg{currentAction.Args.Count}"] = line["Argument =".Length..].Trim();
            }
            else if (line.StartsWith("Condition =", StringComparison.OrdinalIgnoreCase) && currentAction is not null)
            {
                currentAction.Args["condition"] = line["Condition =".Length..].Trim();
            }
        }

        macro.ActionCount = macro.Actions.Count;
    }

    // ============================================================
    // Data Macro Parsing
    // ============================================================

    /// <summary>
    /// Parses table export content to extract data macros.
    /// Data macros appear in the table definition as XML blocks for each event type.
    /// </summary>
    private static List<DataMacroInfo> ParseDataMacroContent(string tableName, string content)
    {
        var dataMacros = new List<DataMacroInfo>();

        // Quick check: does the content contain any data macro indicators?
        if (!content.Contains("DataMacro", StringComparison.OrdinalIgnoreCase) &&
            !content.Contains("dataMacro", StringComparison.Ordinal))
            return dataMacros;

        // Try _AXL reassembly first (Access 2007+ dual format)
        var axlXml = ReassembleAxlXml(content);
        XDocument? doc = null;

        if (axlXml is not null)
        {
            try { doc = XDocument.Parse(axlXml); }
            catch { /* fall through to inline XML attempt */ }
        }

        if (doc is null)
        {
            // Fall back to looking for inline XML
            var xmlStart = content.IndexOf("<?xml", StringComparison.Ordinal);
            if (xmlStart < 0) return dataMacros;

            try { doc = XDocument.Parse(content[xmlStart..]); }
            catch { return dataMacros; }
        }

        var ns = doc.Root?.GetDefaultNamespace() ?? XNamespace.None;

        // Find all DataMacro elements
        var dataMacroElements = doc.Descendants()
            .Where(e => e.Name.LocalName == "DataMacro")
            .ToList();

        foreach (var dm in dataMacroElements)
        {
            var eventType = dm.Attribute("Event")?.Value ?? "unknown";
            var info = new DataMacroInfo
            {
                TableName = tableName,
                Event = eventType
            };
            // Data macro actions are inside a Statements child
            var statements = dm.Elements()
                .FirstOrDefault(e => e.Name.LocalName == "Statements") ?? dm;
            info.Actions.AddRange(ParseMacroActionElements(statements, ns));
            dataMacros.Add(info);
        }

        return dataMacros;
    }

    // ============================================================
    // Embedded Macro Extraction
    // ============================================================

    // ============================================================
    // VBA Module Content Extraction
    // ============================================================

    /// <summary>
    /// Extracts VBA procedures and declarations from a CodeModule COM object.
    /// Uses the VBE CodeModule API to enumerate procedures, get line ranges,
    /// and read code lines.
    /// </summary>
    private static void ExtractVbaModuleContent(dynamic codeModule, ModuleInfo moduleInfo)
    {
        int totalLines = (int)codeModule.CountOfLines;
        if (totalLines == 0) return;

        // Extract declarations section (lines before the first procedure)
        int declLines = (int)codeModule.CountOfDeclarationLines;
        if (declLines > 0)
        {
            var declText = (string)codeModule.Lines[1, declLines];
            moduleInfo.HasOptionExplicit = declText.Split('\n')
                .Any(l => l.TrimStart().StartsWith("Option Explicit", StringComparison.OrdinalIgnoreCase));
            moduleInfo.Declarations.AddRange(ParseVbaDeclarations(declText));
        }

        // Enumerate procedures using VBE ProcOfLine API
        // Walk through lines to discover procedure boundaries
        int line = declLines + 1;
        var discoveredProcs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        while (line <= totalLines)
        {
            try
            {
                // vbext_pk_Proc = 0 (gets the name of the procedure containing this line)
                string? procName = null;
                try { procName = (string)codeModule.ProcOfLine[line, 0]; } catch { }

                if (string.IsNullOrEmpty(procName))
                {
                    line++;
                    continue;
                }

                if (discoveredProcs.Contains(procName))
                {
                    line++;
                    continue;
                }

                discoveredProcs.Add(procName);

                // Get the line range for this procedure
                // ProcStartLine gives the first line (including comments/blanks above)
                // ProcCountLines gives the total line count for the procedure block
                int procStartLine = (int)codeModule.ProcStartLine[procName, 0];
                int procCountLines = (int)codeModule.ProcCountLines[procName, 0];
                int procEndLine = procStartLine + procCountLines - 1;

                // Get the line of the actual body start (after Sub/Function declaration)
                int bodyLine = (int)codeModule.ProcBodyLine[procName, 0];

                // Read the procedure code
                string procCode = (string)codeModule.Lines[bodyLine, procEndLine - bodyLine + 1];
                var procInfo = ParseVbaProcedure(procName, procCode, bodyLine, procEndLine);
                moduleInfo.Procedures.Add(procInfo);

                line = procEndLine + 1;
            }
            catch
            {
                line++;
            }
        }
    }

    /// <summary>
    /// Parses module-level declaration lines into VbaDeclaration IR objects.
    /// </summary>
    internal static List<VbaDeclaration> ParseVbaDeclarations(string declText)
    {
        var declarations = new List<VbaDeclaration>();
        var rawLines = declText.Split('\n', StringSplitOptions.TrimEntries);

        // Join VBA continuation lines (trailing " _") before parsing
        var lines = JoinDeclarationContinuationLines(rawLines);

        foreach (var rawLine in lines)
        {
            var line = rawLine.TrimStart();
            if (string.IsNullOrEmpty(line) || line.StartsWith("'") || line.StartsWith("Option "))
                continue;

            // Determine scope and strip keyword
            string scope = "module";
            if (line.StartsWith("Public ", StringComparison.OrdinalIgnoreCase))
            {
                scope = "public";
                line = line[7..].TrimStart();
            }
            else if (line.StartsWith("Private ", StringComparison.OrdinalIgnoreCase))
            {
                scope = "module";
                line = line[8..].TrimStart();
            }
            else if (line.StartsWith("Global ", StringComparison.OrdinalIgnoreCase))
            {
                scope = "global";
                line = line[7..].TrimStart();
            }
            else if (line.StartsWith("Dim ", StringComparison.OrdinalIgnoreCase))
            {
                line = line[4..].TrimStart();
            }

            if (line.StartsWith("Const ", StringComparison.OrdinalIgnoreCase))
            {
                // Const Name As Type = Value
                line = line[6..].TrimStart();
                var parts = line.Split('=', 2);
                var nameType = ParseNameAsType(parts[0].Trim());
                declarations.Add(new VbaDeclaration
                {
                    DeclarationType = "constant",
                    Name = nameType.name,
                    DataType = nameType.dataType,
                    Scope = scope,
                    Value = parts.Length > 1 ? parts[1].Trim() : null
                });
            }
            else if (line.StartsWith("Declare ", StringComparison.OrdinalIgnoreCase))
            {
                // API declaration — parse full syntax:
                // Declare [PtrSafe] Sub|Function Name Lib "dll" [Alias "alias"] (params) [As ReturnType]
                declarations.Add(ParseApiDeclare(line[8..], scope));
            }
            else if (line.StartsWith("Type ", StringComparison.OrdinalIgnoreCase))
            {
                declarations.Add(new VbaDeclaration
                {
                    DeclarationType = "type_def",
                    Name = line[5..].Trim(),
                    DataType = "type",
                    Scope = scope
                });
            }
            else if (line.StartsWith("Enum ", StringComparison.OrdinalIgnoreCase))
            {
                declarations.Add(new VbaDeclaration
                {
                    DeclarationType = "enum_def",
                    Name = line[5..].Trim(),
                    DataType = "enum",
                    Scope = scope
                });
            }
            else
            {
                // Variable declaration: Name As Type or just Name
                var nameType = ParseNameAsType(line);
                if (!string.IsNullOrEmpty(nameType.name))
                {
                    declarations.Add(new VbaDeclaration
                    {
                        DeclarationType = "variable",
                        Name = nameType.name,
                        DataType = nameType.dataType,
                        Scope = scope
                    });
                }
            }
        }

        return declarations;
    }

    /// <summary>
    /// Joins VBA continuation lines (trailing " _") into single logical lines.
    /// </summary>
    private static List<string> JoinDeclarationContinuationLines(string[] rawLines)
    {
        var result = new List<string>();
        var current = new System.Text.StringBuilder();

        foreach (var rawLine in rawLines)
        {
            var trimmed = rawLine.TrimEnd();
            if (trimmed.EndsWith(" _"))
            {
                // Continuation — append without the trailing " _"
                current.Append(trimmed[..^2]);
                current.Append(' ');
            }
            else
            {
                current.Append(trimmed);
                result.Add(current.ToString());
                current.Clear();
            }
        }

        // Flush any remaining content
        if (current.Length > 0)
            result.Add(current.ToString());

        return result;
    }

    /// <summary>
    /// Parses a VBA API Declare statement into a fully populated VbaDeclaration.
    /// Input is the text after "Declare ", e.g.:
    /// "PtrSafe Function GetUserName Lib "advapi32" Alias "GetUserNameA" (ByVal lpBuffer As String, nSize As Long) As Long"
    /// </summary>
    internal static VbaDeclaration ParseApiDeclare(string text, string scope)
    {
        var decl = new VbaDeclaration
        {
            DeclarationType = "api_declare",
            DataType = "api",
            Scope = scope
        };

        text = text.TrimStart();

        // Check for PtrSafe keyword
        if (text.StartsWith("PtrSafe ", StringComparison.OrdinalIgnoreCase))
        {
            decl.IsPtrSafe = true;
            text = text[8..].TrimStart();
        }

        // Determine Sub vs Function
        if (text.StartsWith("Sub ", StringComparison.OrdinalIgnoreCase))
        {
            decl.DeclareKind = "sub";
            text = text[4..].TrimStart();
        }
        else if (text.StartsWith("Function ", StringComparison.OrdinalIgnoreCase))
        {
            decl.DeclareKind = "function";
            text = text[9..].TrimStart();
        }

        // Extract function name (up to first space, paren, or Lib keyword)
        var nameEnd = text.Length;
        foreach (var delim in new[] { ' ', '(' })
        {
            var idx = text.IndexOf(delim);
            if (idx >= 0 && idx < nameEnd) nameEnd = idx;
        }
        decl.Name = text[..nameEnd].Trim();
        text = text[nameEnd..].TrimStart();

        // Parse Lib "dllname"
        var libIdx = text.IndexOf("Lib ", StringComparison.OrdinalIgnoreCase);
        if (libIdx >= 0)
        {
            var afterLib = text[(libIdx + 4)..].TrimStart();
            decl.LibName = ExtractQuotedString(ref afterLib);
            text = afterLib.TrimStart();
        }

        // Parse optional Alias "aliasname"
        if (text.StartsWith("Alias ", StringComparison.OrdinalIgnoreCase))
        {
            var afterAlias = text[6..].TrimStart();
            decl.AliasName = ExtractQuotedString(ref afterAlias);
            text = afterAlias.TrimStart();
        }

        // Parse parameters between parentheses
        var openParen = text.IndexOf('(');
        var closeParen = text.LastIndexOf(')');
        if (openParen >= 0 && closeParen > openParen)
        {
            var paramText = text[(openParen + 1)..closeParen].Trim();
            decl.Parameters = ParseDeclareParameters(paramText);
            text = text[(closeParen + 1)..].TrimStart();
        }

        // Parse return type: "As Type"
        if (text.StartsWith("As ", StringComparison.OrdinalIgnoreCase))
        {
            decl.ReturnType = text[3..].Trim();
        }

        return decl;
    }

    /// <summary>
    /// Extracts a quoted string from the start of the text and advances past it.
    /// </summary>
    private static string? ExtractQuotedString(ref string text)
    {
        if (text.Length == 0 || text[0] != '"') return null;

        var closeQuote = text.IndexOf('"', 1);
        if (closeQuote < 0) return null;

        var value = text[1..closeQuote];
        text = text[(closeQuote + 1)..];
        return value;
    }

    /// <summary>
    /// Parses the parameter list of a Declare statement.
    /// </summary>
    private static List<VbaParameter> ParseDeclareParameters(string paramText)
    {
        var parameters = new List<VbaParameter>();
        if (string.IsNullOrWhiteSpace(paramText)) return parameters;

        foreach (var rawParam in paramText.Split(','))
        {
            var part = rawParam.Trim();
            if (string.IsNullOrEmpty(part)) continue;

            var param = new VbaParameter();

            // Check for ByVal / ByRef
            if (part.StartsWith("ByVal ", StringComparison.OrdinalIgnoreCase))
            {
                param.PassingMode = "byVal";
                part = part[6..].TrimStart();
            }
            else if (part.StartsWith("ByRef ", StringComparison.OrdinalIgnoreCase))
            {
                param.PassingMode = "byRef";
                part = part[6..].TrimStart();
            }

            // Check for Optional
            if (part.StartsWith("Optional ", StringComparison.OrdinalIgnoreCase))
            {
                param.IsOptional = true;
                part = part[9..].TrimStart();
            }

            var nameType = ParseNameAsType(part);
            param.Name = nameType.name;
            param.DataType = nameType.dataType;

            parameters.Add(param);
        }

        return parameters;
    }

    /// <summary>
    /// Parses VBA procedure code into a VbaProcedureInfo IR object.
    /// Extracts the procedure type, access modifier, return type, parameters, and raw body lines.
    /// Full statement-level parsing of the body is deferred to a later step.
    /// </summary>
    internal static VbaProcedureInfo ParseVbaProcedure(string procName, string procCode,
        int lineStart, int lineEnd)
    {
        var proc = new VbaProcedureInfo
        {
            Name = procName,
            LineStart = lineStart,
            LineEnd = lineEnd
        };

        var lines = procCode.Split('\n', StringSplitOptions.TrimEntries);
        if (lines.Length == 0) return proc;

        // Parse the declaration line
        var declLine = lines[0];

        // Determine access modifier
        if (declLine.StartsWith("Private ", StringComparison.OrdinalIgnoreCase))
        {
            proc.AccessModifier = "private";
            declLine = declLine[8..].TrimStart();
        }
        else if (declLine.StartsWith("Public ", StringComparison.OrdinalIgnoreCase))
        {
            proc.AccessModifier = "public";
            declLine = declLine[7..].TrimStart();
        }

        // Determine procedure type
        if (declLine.StartsWith("Sub ", StringComparison.OrdinalIgnoreCase))
        {
            proc.ProcedureType = "sub";
            declLine = declLine[4..];
        }
        else if (declLine.StartsWith("Function ", StringComparison.OrdinalIgnoreCase))
        {
            proc.ProcedureType = "function";
            declLine = declLine[9..];
        }
        else if (declLine.StartsWith("Property Get ", StringComparison.OrdinalIgnoreCase) ||
                 declLine.StartsWith("Property Let ", StringComparison.OrdinalIgnoreCase) ||
                 declLine.StartsWith("Property Set ", StringComparison.OrdinalIgnoreCase))
        {
            proc.ProcedureType = "function"; // Treat properties as functions for IR purposes
            declLine = declLine[(declLine.IndexOf(' ', 9) + 1)..];
        }

        // Parse parameters from parentheses
        var parenStart = declLine.IndexOf('(');
        var parenEnd = declLine.LastIndexOf(')');
        if (parenStart >= 0 && parenEnd > parenStart)
        {
            var paramText = declLine[(parenStart + 1)..parenEnd];
            proc.Parameters.AddRange(ParseVbaParameters(paramText));

            // Check for return type after the closing paren: ) As Type
            var afterParen = declLine[(parenEnd + 1)..].Trim();
            if (afterParen.StartsWith("As ", StringComparison.OrdinalIgnoreCase))
            {
                proc.ReturnType = afterParen[3..].Trim();
            }
        }

        // Parse procedure body into typed VBA statements
        var bodyLines = lines.Skip(1).ToArray();
        proc.Body.AddRange(VbaStatementParser.ParseBody(bodyLines, proc.Name));

        return proc;
    }

    /// <summary>
    /// Parses VBA parameter list text like "ByVal Cancel As Integer, Optional ByRef X As Long = 0".
    /// </summary>
    internal static List<VbaParameter> ParseVbaParameters(string paramText)
    {
        var parameters = new List<VbaParameter>();
        if (string.IsNullOrWhiteSpace(paramText)) return parameters;

        foreach (var paramPart in paramText.Split(','))
        {
            var part = paramPart.Trim();
            if (string.IsNullOrEmpty(part)) continue;

            var param = new VbaParameter();

            if (part.StartsWith("Optional ", StringComparison.OrdinalIgnoreCase))
            {
                param.IsOptional = true;
                part = part[9..].TrimStart();
            }

            if (part.StartsWith("ByVal ", StringComparison.OrdinalIgnoreCase))
            {
                param.PassingMode = "byVal";
                part = part[6..].TrimStart();
            }
            else if (part.StartsWith("ByRef ", StringComparison.OrdinalIgnoreCase))
            {
                param.PassingMode = "byRef";
                part = part[6..].TrimStart();
            }

            // Check for default value: Name As Type = Default
            var eqIdx = part.IndexOf('=');
            if (eqIdx >= 0)
            {
                param.DefaultValue = part[(eqIdx + 1)..].Trim();
                part = part[..eqIdx].Trim();
            }

            var nameType = ParseNameAsType(part);
            param.Name = nameType.name;
            param.DataType = nameType.dataType;

            parameters.Add(param);
        }

        return parameters;
    }

    private static (string name, string dataType) ParseNameAsType(string text)
    {
        text = text.Trim();
        var asIndex = text.IndexOf(" As ", StringComparison.OrdinalIgnoreCase);
        if (asIndex >= 0)
        {
            return (text[..asIndex].Trim(), text[(asIndex + 4)..].Trim());
        }
        return (text, "Variant");
    }

    private static string ExtractDeclaredName(string text)
    {
        // Extract the name from "Sub|Function Name Lib ..."
        text = text.TrimStart();
        if (text.StartsWith("Sub ", StringComparison.OrdinalIgnoreCase))
            text = text[4..];
        else if (text.StartsWith("Function ", StringComparison.OrdinalIgnoreCase))
            text = text[9..];

        var spaceIdx = text.IndexOf(' ');
        var parenIdx = text.IndexOf('(');
        var endIdx = spaceIdx >= 0 && parenIdx >= 0 ? Math.Min(spaceIdx, parenIdx) :
                     spaceIdx >= 0 ? spaceIdx : parenIdx >= 0 ? parenIdx : text.Length;
        return text[..endIdx].Trim();
    }

    private static List<string> GetControlEvents(dynamic ctl)
    {
        var events = new List<string>();
        string[] eventNames =
        [
            "OnClick", "OnDblClick", "OnMouseDown", "OnMouseUp", "OnMouseMove",
            "OnKeyDown", "OnKeyUp", "OnKeyPress",
            "OnEnter", "OnExit", "OnGotFocus", "OnLostFocus",
            "BeforeUpdate", "AfterUpdate",
            "OnChange", "OnDirty", "OnUndo"
        ];

        foreach (var eventName in eventNames)
        {
            try
            {
                string? value = null;
                // Access event properties return "[Event Procedure]" when VBA code is attached
                try { value = (string?)ctl.Properties[eventName].Value; } catch { }
                if (!string.IsNullOrEmpty(value) && value.Contains("Event Procedure", StringComparison.OrdinalIgnoreCase))
                {
                    events.Add(eventName);
                }
            }
            catch { /* property doesn't exist for this control type */ }
        }

        return events;
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;

        if (_accessApp is null) return;

        try
        {
            _accessApp.CloseCurrentDatabase();
        }
        catch { /* ignore on cleanup */ }

        try
        {
            _accessApp.Quit();
        }
        catch { /* ignore on cleanup */ }

        try
        {
            Marshal.ReleaseComObject(_accessApp);
        }
        catch { /* ignore on cleanup */ }

        _accessApp = null;
        GC.Collect();
        GC.WaitForPendingFinalizers();

        Console.WriteLine("  [COM] Access application closed.");
    }
}
