using Dabbler.AccessIr.Macros;
using Dabbler.Discovery.Models;

namespace Dabbler.Discovery.Metadata;

/// <summary>
/// Extracts cross-object dependencies from macro action sequences.
/// Scans standalone macros, submacros, data macros, and embedded macros
/// for references to other Access objects (forms, reports, macros, VBA procedures, queries).
/// </summary>
public static class MacroDependencyExtractor
{
    /// <summary>
    /// A dependency between two Access objects discovered from macro action analysis.
    /// </summary>
    public record Dependency(string SourceObject, string TargetObject, string DependencyType);

    /// <summary>
    /// Extracts all macro-based dependencies from an Access inventory.
    /// </summary>
    public static List<Dependency> Extract(AccessInventory inventory)
    {
        var deps = new List<Dependency>();

        // Standalone macros
        foreach (var macro in inventory.Macros)
        {
            ExtractFromActions(deps, macro.Name, macro.Actions);

            foreach (var sub in macro.Submacros)
                ExtractFromActions(deps, macro.Name, sub.Actions);
        }

        // Data macros (table-level triggers)
        foreach (var dm in inventory.DataMacros)
            ExtractFromActions(deps, dm.TableName, dm.Actions);

        // Embedded macros (form/report control events)
        foreach (var em in inventory.EmbeddedMacros)
            ExtractFromActions(deps, em.ParentName, em.Actions);

        return deps;
    }

    private static void ExtractFromActions(List<Dependency> deps, string sourceObject, IEnumerable<MacroAction> actions)
    {
        foreach (var action in actions)
        {
            var target = GetTargetObject(action);
            if (target is not null)
                deps.Add(new Dependency(sourceObject, target.Value.name, target.Value.type));

            if (action.ThenActions is { Count: > 0 })
                ExtractFromActions(deps, sourceObject, action.ThenActions);

            if (action.ElseActions is { Count: > 0 })
                ExtractFromActions(deps, sourceObject, action.ElseActions);
        }
    }

    private static (string name, string type)? GetTargetObject(MacroAction action)
    {
        return action.Action switch
        {
            MacroActionTypes.RunCode => GetStringArg(action, "Function Name") is { } fn
                ? (StripTrailingParens(fn), "VBACall") : null,

            MacroActionTypes.RunMacro => GetStringArg(action, "Macro Name") is { } mn
                ? (mn, "MacroCall") : null,

            MacroActionTypes.OpenForm => GetStringArg(action, "Form Name") is { } formName
                ? (formName, "Navigation") : null,

            MacroActionTypes.OpenReport => GetStringArg(action, "Report Name") is { } reportName
                ? (reportName, "Navigation") : null,

            MacroActionTypes.OpenQuery => GetStringArg(action, "Query Name") is { } queryName
                ? (queryName, "SQLReference") : null,

            _ => null
        };
    }

    private static string? GetStringArg(MacroAction action, string argName)
    {
        // Try exact match first, then case-insensitive
        if (action.Args.TryGetValue(argName, out var val) && val is string s && !string.IsNullOrWhiteSpace(s))
            return s;

        // Access XML argument names may vary in casing
        foreach (var (key, value) in action.Args)
        {
            if (key.Equals(argName, StringComparison.OrdinalIgnoreCase) && value is string str && !string.IsNullOrWhiteSpace(str))
                return str;
        }

        return null;
    }

    /// <summary>
    /// Strips trailing "()" from RunCode function references (e.g., "DoSomething()" → "DoSomething").
    /// </summary>
    private static string StripTrailingParens(string name)
    {
        var trimmed = name.Trim();
        return trimmed.EndsWith("()") ? trimmed[..^2] : trimmed;
    }
}
