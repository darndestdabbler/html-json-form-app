using Dabbler.AccessIr.Macros;
using Dabbler.AccessIr.Vba;

namespace Dabbler.Discovery.Models;

public class AccessInventory
{
    public DateTime InspectedAt { get; set; } = DateTime.UtcNow;
    public string DatabasePath { get; set; } = "";
    public List<TableInfo> Tables { get; set; } = [];
    public List<RelationshipInfo> Relationships { get; set; } = [];
    public List<QueryInfo> Queries { get; set; } = [];
    public List<FormInfo> Forms { get; set; } = [];
    public List<ReportInfo> Reports { get; set; } = [];
    public List<MacroInfo> Macros { get; set; } = [];
    public List<ModuleInfo> Modules { get; set; } = [];
    public List<DataMacroInfo> DataMacros { get; set; } = [];
    public List<EmbeddedMacroInfo> EmbeddedMacros { get; set; } = [];
    public GapAnalysis GapAnalysis { get; set; } = new();
}

public class TableInfo
{
    public string Name { get; set; } = "";
    public bool IsSystemTable { get; set; }
    public int ColumnCount { get; set; }
    public int RowCount { get; set; } = -1;
    public List<ColumnInfo> Columns { get; set; } = [];
    public List<IndexInfo> Indexes { get; set; } = [];
}

public class ColumnInfo
{
    public string Name { get; set; } = "";
    public string DataType { get; set; } = "";
    public int? DataTypeId { get; set; }
    public bool IsNullable { get; set; }
    public long? MaxLength { get; set; }
    public string? DefaultValue { get; set; }
    public bool IsAutoNumber { get; set; }
    public int OrdinalPosition { get; set; }
    public int? NumericPrecision { get; set; }
    public int? NumericScale { get; set; }
}

public class IndexInfo
{
    public string IndexName { get; set; } = "";
    public string TableName { get; set; } = "";
    public List<string> Columns { get; set; } = [];
    public bool IsUnique { get; set; }
    public bool IsPrimaryKey { get; set; }
}

public class RelationshipInfo
{
    public string RelationshipName { get; set; } = "";
    public string ParentTable { get; set; } = "";
    public string ChildTable { get; set; } = "";
    public List<string> ParentColumns { get; set; } = [];
    public List<string> ChildColumns { get; set; } = [];
    public string? UpdateRule { get; set; }
    public string? DeleteRule { get; set; }
}

public class QueryInfo
{
    public string Name { get; set; } = "";
    public string? SqlText { get; set; }
    public string QueryType { get; set; } = "Unknown";
    public string Source { get; set; } = "MSysObjects";
}

public class FormInfo
{
    public string Name { get; set; } = "";
    public string? RecordSource { get; set; }
    public string Source { get; set; } = "MSysObjects";
    public List<FormControlInfo> Controls { get; set; } = [];
}

public class FormControlInfo
{
    public string Name { get; set; } = "";
    public string ControlType { get; set; } = "";
    public string? ControlSource { get; set; }
    public string? DefaultValue { get; set; }
    public string? ValidationRule { get; set; }
    public string? InputMask { get; set; }
    public List<string> EventProcedures { get; set; } = [];
    // Subform-specific
    public string? SourceObject { get; set; }
    public string? LinkMasterFields { get; set; }
    public string? LinkChildFields { get; set; }
}

public class ReportInfo
{
    public string Name { get; set; } = "";
    public string? RecordSource { get; set; }
    public string Source { get; set; } = "MSysObjects";
    public List<ReportSectionInfo> Sections { get; set; } = [];
    public List<ReportControlInfo> Controls { get; set; } = [];
    public List<ReportGroupingInfo> Groupings { get; set; } = [];
}

public class ReportSectionInfo
{
    public string SectionType { get; set; } = "";
    public int? Height { get; set; }
}

public class ReportControlInfo
{
    public string Name { get; set; } = "";
    public string ControlType { get; set; } = "";
    public string? ControlSource { get; set; }
    public string? FormatString { get; set; }
    public string? SectionType { get; set; }
}

public class ReportGroupingInfo
{
    public int Level { get; set; }
    public string? FieldName { get; set; }
    public int? GroupOn { get; set; }
    public int? GroupInterval { get; set; }
    public int? SortOrder { get; set; }
}

public class MacroInfo
{
    public string Name { get; set; } = "";
    public int? ActionCount { get; set; }
    public string Source { get; set; } = "MSysObjects";

    // Structured IR data (populated by COM extraction)
    public string MacroType { get; set; } = "standalone";
    public bool IsAutoExec { get; set; }
    public bool IsAutoKeys { get; set; }
    public List<MacroAction> Actions { get; set; } = [];
    public List<SubmacroInfo> Submacros { get; set; } = [];
}

public class SubmacroInfo
{
    public string Name { get; set; } = "";
    public List<MacroAction> Actions { get; set; } = [];
}

public class DataMacroInfo
{
    public string TableName { get; set; } = "";
    public string Event { get; set; } = "";
    public List<MacroAction> Actions { get; set; } = [];
}

public class EmbeddedMacroInfo
{
    public string ParentName { get; set; } = "";
    public string ParentType { get; set; } = "";  // "Form" or "Report"
    public string? ControlName { get; set; }
    public string EventName { get; set; } = "";
    public List<MacroAction> Actions { get; set; } = [];
    /// <summary>
    /// If set, this is a macro name reference (e.g., "mcrSwitchboardActions.OpenClients")
    /// rather than an inline embedded macro. Actions list will be empty.
    /// </summary>
    public string? MacroRef { get; set; }
}

public class ModuleInfo
{
    public string Name { get; set; } = "";
    public int? LineCount { get; set; }
    public string? ModuleType { get; set; }
    public string Source { get; set; } = "MSysObjects";

    // Structured IR data (populated by COM extraction)
    public string? AssociatedObject { get; set; }
    public bool HasOptionExplicit { get; set; }
    public List<VbaDeclaration> Declarations { get; set; } = [];
    public List<VbaProcedureInfo> Procedures { get; set; } = [];
}

public class VbaProcedureInfo
{
    public string Name { get; set; } = "";
    public string ProcedureType { get; set; } = "";
    public string AccessModifier { get; set; } = "public";
    public string? ReturnType { get; set; }
    public List<VbaParameter> Parameters { get; set; } = [];
    public List<VbaStatement> Body { get; set; } = [];
    public int? LineStart { get; set; }
    public int? LineEnd { get; set; }
    public string? Implementation { get; set; }
}

public class GapAnalysis
{
    public List<GapItem> Items { get; set; } = [];
}

public class GapItem
{
    public string ObjectType { get; set; } = "";
    public string Property { get; set; } = "";
    public string OleDbCapability { get; set; } = "";
    public string ComCapability { get; set; } = "";
    public string Notes { get; set; } = "";
}
