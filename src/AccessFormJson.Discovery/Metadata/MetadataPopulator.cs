using System.Text.Json;
using Microsoft.Data.Sqlite;
using Dabbler.Discovery.Models;

namespace Dabbler.Discovery.Metadata;

public class MetadataPopulator(MetadataDbBuilder dbBuilder)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    /// <summary>
    /// Populates the metadata database from an AccessInventory object.
    /// </summary>
    public void Populate(AccessInventory inventory)
    {
        using var conn = dbBuilder.CreateConnection();
        using var tx = conn.BeginTransaction();

        var tableObjectIds = PopulateTables(conn, inventory.Tables);
        PopulateRelationships(conn, inventory.Relationships, tableObjectIds);
        PopulateQueries(conn, inventory.Queries);
        PopulateForms(conn, inventory.Forms);
        PopulateReports(conn, inventory.Reports);
        var macroObjectIds = PopulateMacros(conn, inventory.Macros);
        PopulateMacroSubmacros(conn, inventory.Macros, macroObjectIds);
        PopulateDataMacros(conn, inventory.DataMacros, tableObjectIds);
        PopulateEmbeddedMacros(conn, inventory.EmbeddedMacros);
        var moduleObjectIds = PopulateModules(conn, inventory.Modules);
        PopulateVbaProcedures(conn, inventory.Modules, moduleObjectIds);
        PopulateTypeMappings(conn);
        PopulateMacroDependencies(conn, inventory);

        tx.Commit();
    }

    /// <summary>
    /// Populates the metadata database from a JSON inventory file.
    /// </summary>
    public void Populate(string inventoryJsonPath)
    {
        var json = File.ReadAllText(inventoryJsonPath);
        var inventory = JsonSerializer.Deserialize<AccessInventory>(json, JsonOptions)
            ?? throw new InvalidOperationException("Failed to deserialize inventory JSON.");

        Populate(inventory);
    }

    private static Dictionary<string, long> PopulateTables(SqliteConnection conn, List<TableInfo> tables)
    {
        var objectIds = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);

        foreach (var table in tables)
        {
            var objectId = InsertAccessObject(conn, "Table", table.Name, "OleDb");
            objectIds[table.Name] = objectId;

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO Tables (object_id, is_system_table, row_count, column_count)
                VALUES (@oid, @sys, @rows, @cols)
                """;
            cmd.Parameters.AddWithValue("@oid", objectId);
            cmd.Parameters.AddWithValue("@sys", table.IsSystemTable ? 1 : 0);
            cmd.Parameters.AddWithValue("@rows", table.RowCount);
            cmd.Parameters.AddWithValue("@cols", table.ColumnCount);
            cmd.ExecuteNonQuery();

            foreach (var col in table.Columns)
            {
                using var colCmd = conn.CreateCommand();
                colCmd.CommandText = """
                    INSERT INTO Columns (table_object_id, name, access_data_type, data_type_id,
                        is_nullable, max_length, numeric_precision, numeric_scale,
                        default_value, is_auto_number, ordinal_position)
                    VALUES (@tid, @name, @dtype, @dtid, @null, @maxlen, @prec, @scale, @def, @auto, @ord)
                    """;
                colCmd.Parameters.AddWithValue("@tid", objectId);
                colCmd.Parameters.AddWithValue("@name", col.Name);
                colCmd.Parameters.AddWithValue("@dtype", col.DataType ?? (object)DBNull.Value);
                colCmd.Parameters.AddWithValue("@dtid", col.DataTypeId ?? (object)DBNull.Value);
                colCmd.Parameters.AddWithValue("@null", col.IsNullable ? 1 : 0);
                colCmd.Parameters.AddWithValue("@maxlen", col.MaxLength ?? (object)DBNull.Value);
                colCmd.Parameters.AddWithValue("@prec", col.NumericPrecision ?? (object)DBNull.Value);
                colCmd.Parameters.AddWithValue("@scale", col.NumericScale ?? (object)DBNull.Value);
                colCmd.Parameters.AddWithValue("@def", col.DefaultValue ?? (object)DBNull.Value);
                colCmd.Parameters.AddWithValue("@auto", col.IsAutoNumber ? 1 : 0);
                colCmd.Parameters.AddWithValue("@ord", col.OrdinalPosition);
                colCmd.ExecuteNonQuery();
            }

            foreach (var idx in table.Indexes)
            {
                using var idxCmd = conn.CreateCommand();
                idxCmd.CommandText = """
                    INSERT INTO Indexes (table_object_id, index_name, is_unique, is_primary_key, columns_json)
                    VALUES (@tid, @name, @uniq, @pk, @cols)
                    """;
                idxCmd.Parameters.AddWithValue("@tid", objectId);
                idxCmd.Parameters.AddWithValue("@name", idx.IndexName);
                idxCmd.Parameters.AddWithValue("@uniq", idx.IsUnique ? 1 : 0);
                idxCmd.Parameters.AddWithValue("@pk", idx.IsPrimaryKey ? 1 : 0);
                idxCmd.Parameters.AddWithValue("@cols", JsonSerializer.Serialize(idx.Columns));
                idxCmd.ExecuteNonQuery();
            }
        }

        return objectIds;
    }

    private static void PopulateRelationships(SqliteConnection conn, List<RelationshipInfo> relationships,
        Dictionary<string, long> tableObjectIds)
    {
        foreach (var rel in relationships)
        {
            if (!tableObjectIds.TryGetValue(rel.ParentTable, out var parentId) ||
                !tableObjectIds.TryGetValue(rel.ChildTable, out var childId))
            {
                Console.WriteLine($"  [WARN] Skipping relationship '{rel.RelationshipName}': table not found ({rel.ParentTable} → {rel.ChildTable})");
                continue;
            }

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO Relationships (relationship_name, parent_table_object_id, child_table_object_id,
                    parent_columns_json, child_columns_json, update_rule, delete_rule)
                VALUES (@name, @parent, @child, @pcols, @ccols, @urule, @drule)
                """;
            cmd.Parameters.AddWithValue("@name", rel.RelationshipName ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@parent", parentId);
            cmd.Parameters.AddWithValue("@child", childId);
            cmd.Parameters.AddWithValue("@pcols", JsonSerializer.Serialize(rel.ParentColumns));
            cmd.Parameters.AddWithValue("@ccols", JsonSerializer.Serialize(rel.ChildColumns));
            cmd.Parameters.AddWithValue("@urule", rel.UpdateRule ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@drule", rel.DeleteRule ?? (object)DBNull.Value);
            cmd.ExecuteNonQuery();
        }
    }

    private static void PopulateQueries(SqliteConnection conn, List<QueryInfo> queries)
    {
        foreach (var q in queries)
        {
            var objectId = InsertAccessObject(conn, "Query", q.Name, q.Source);

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO Queries (object_id, sql_text, query_type)
                VALUES (@oid, @sql, @type)
                """;
            cmd.Parameters.AddWithValue("@oid", objectId);
            cmd.Parameters.AddWithValue("@sql", q.SqlText ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@type", q.QueryType);
            cmd.ExecuteNonQuery();
        }
    }

    private static void PopulateForms(SqliteConnection conn, List<FormInfo> forms)
    {
        foreach (var f in forms)
        {
            var objectId = InsertAccessObject(conn, "Form", f.Name, f.Source);

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO Forms (object_id, record_source)
                VALUES (@oid, @rs)
                """;
            cmd.Parameters.AddWithValue("@oid", objectId);
            cmd.Parameters.AddWithValue("@rs", f.RecordSource ?? (object)DBNull.Value);
            cmd.ExecuteNonQuery();

            foreach (var ctl in f.Controls)
            {
                using var ctlCmd = conn.CreateCommand();
                ctlCmd.CommandText = """
                    INSERT INTO FormControls (form_object_id, control_name, control_type,
                        control_source, default_value, validation_rule, input_mask, event_procedures)
                    VALUES (@fid, @name, @type, @src, @def, @val, @mask, @events)
                    """;
                ctlCmd.Parameters.AddWithValue("@fid", objectId);
                ctlCmd.Parameters.AddWithValue("@name", ctl.Name ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@type", ctl.ControlType ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@src", ctl.ControlSource ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@def", ctl.DefaultValue ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@val", ctl.ValidationRule ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@mask", ctl.InputMask ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@events",
                    ctl.EventProcedures.Count > 0
                        ? JsonSerializer.Serialize(ctl.EventProcedures)
                        : (object)DBNull.Value);
                ctlCmd.ExecuteNonQuery();
            }
        }
    }

    private static void PopulateReports(SqliteConnection conn, List<ReportInfo> reports)
    {
        foreach (var r in reports)
        {
            var objectId = InsertAccessObject(conn, "Report", r.Name, r.Source);

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO Reports (object_id, record_source)
                VALUES (@oid, @rs)
                """;
            cmd.Parameters.AddWithValue("@oid", objectId);
            cmd.Parameters.AddWithValue("@rs", r.RecordSource ?? (object)DBNull.Value);
            cmd.ExecuteNonQuery();

            // Insert sections and build a map for control assignment
            var sectionIds = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
            foreach (var sec in r.Sections)
            {
                using var secCmd = conn.CreateCommand();
                secCmd.CommandText = """
                    INSERT INTO ReportSections (report_object_id, section_type, height)
                    VALUES (@rid, @type, @height)
                    RETURNING section_id
                    """;
                secCmd.Parameters.AddWithValue("@rid", objectId);
                secCmd.Parameters.AddWithValue("@type", sec.SectionType ?? (object)DBNull.Value);
                secCmd.Parameters.AddWithValue("@height", sec.Height ?? (object)DBNull.Value);
                var sectionId = (long)secCmd.ExecuteScalar()!;
                if (sec.SectionType is not null)
                    sectionIds[sec.SectionType] = sectionId;
            }

            // Insert controls with section_id linkage
            foreach (var ctl in r.Controls)
            {
                long? sectionId = null;
                if (ctl.SectionType is not null && sectionIds.TryGetValue(ctl.SectionType, out var sid))
                    sectionId = sid;

                using var ctlCmd = conn.CreateCommand();
                ctlCmd.CommandText = """
                    INSERT INTO ReportControls (section_id, report_object_id, control_name,
                        control_type, control_source, format_string)
                    VALUES (@sid, @rid, @name, @type, @src, @fmt)
                    """;
                ctlCmd.Parameters.AddWithValue("@sid", sectionId ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@rid", objectId);
                ctlCmd.Parameters.AddWithValue("@name", ctl.Name ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@type", ctl.ControlType ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@src", ctl.ControlSource ?? (object)DBNull.Value);
                ctlCmd.Parameters.AddWithValue("@fmt", ctl.FormatString ?? (object)DBNull.Value);
                ctlCmd.ExecuteNonQuery();
            }
        }
    }

    private static Dictionary<string, long> PopulateMacros(SqliteConnection conn, List<MacroInfo> macros)
    {
        var objectIds = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);

        foreach (var m in macros)
        {
            var objectId = InsertAccessObject(conn, "Macro", m.Name, m.Source);
            objectIds[m.Name] = objectId;

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO Macros (object_id, macro_type, is_auto_exec, is_auto_keys, action_count, actions_json)
                VALUES (@oid, @type, @autoExec, @autoKeys, @ac, @actions)
                """;
            cmd.Parameters.AddWithValue("@oid", objectId);
            cmd.Parameters.AddWithValue("@type", m.MacroType);
            cmd.Parameters.AddWithValue("@autoExec", m.IsAutoExec ? 1 : 0);
            cmd.Parameters.AddWithValue("@autoKeys", m.IsAutoKeys ? 1 : 0);
            cmd.Parameters.AddWithValue("@ac", m.ActionCount ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@actions",
                m.Actions.Count > 0
                    ? JsonSerializer.Serialize(m.Actions)
                    : (object)DBNull.Value);
            cmd.ExecuteNonQuery();
        }

        return objectIds;
    }

    private static void PopulateMacroSubmacros(SqliteConnection conn, List<MacroInfo> macros,
        Dictionary<string, long> macroObjectIds)
    {
        foreach (var m in macros)
        {
            if (m.Submacros.Count == 0) continue;
            if (!macroObjectIds.TryGetValue(m.Name, out var macroObjectId)) continue;

            foreach (var sub in m.Submacros)
            {
                using var cmd = conn.CreateCommand();
                cmd.CommandText = """
                    INSERT INTO MacroSubmacros (macro_object_id, name, actions_json)
                    VALUES (@mid, @name, @actions)
                    """;
                cmd.Parameters.AddWithValue("@mid", macroObjectId);
                cmd.Parameters.AddWithValue("@name", sub.Name);
                cmd.Parameters.AddWithValue("@actions",
                    sub.Actions.Count > 0
                        ? JsonSerializer.Serialize(sub.Actions)
                        : (object)DBNull.Value);
                cmd.ExecuteNonQuery();
            }
        }
    }

    private static void PopulateDataMacros(SqliteConnection conn, List<DataMacroInfo> dataMacros,
        Dictionary<string, long> tableObjectIds)
    {
        foreach (var dm in dataMacros)
        {
            if (!tableObjectIds.TryGetValue(dm.TableName, out var tableObjectId))
            {
                Console.WriteLine($"  [WARN] Skipping data macro for unknown table '{dm.TableName}'");
                continue;
            }

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO DataMacros (table_object_id, event, actions_json)
                VALUES (@tid, @event, @actions)
                """;
            cmd.Parameters.AddWithValue("@tid", tableObjectId);
            cmd.Parameters.AddWithValue("@event", dm.Event);
            cmd.Parameters.AddWithValue("@actions",
                dm.Actions.Count > 0
                    ? JsonSerializer.Serialize(dm.Actions)
                    : (object)DBNull.Value);
            cmd.ExecuteNonQuery();
        }
    }

    private static void PopulateEmbeddedMacros(SqliteConnection conn, List<EmbeddedMacroInfo> embeddedMacros)
    {
        foreach (var em in embeddedMacros)
        {
            // Look up the parent form/report object ID
            using var lookupCmd = conn.CreateCommand();
            lookupCmd.CommandText = """
                SELECT object_id FROM AccessObjects
                WHERE object_type = @type AND name = @name
                """;
            lookupCmd.Parameters.AddWithValue("@type", em.ParentType);
            lookupCmd.Parameters.AddWithValue("@name", em.ParentName);
            var parentId = lookupCmd.ExecuteScalar();

            if (parentId is null)
            {
                Console.WriteLine($"  [WARN] Skipping embedded macro for unknown {em.ParentType} '{em.ParentName}'");
                continue;
            }

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO EmbeddedMacros (parent_object_id, control_name, event_name, actions_json, macro_ref)
                VALUES (@pid, @ctl, @event, @actions, @macroRef)
                """;
            cmd.Parameters.AddWithValue("@pid", (long)parentId);
            cmd.Parameters.AddWithValue("@ctl", em.ControlName ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@event", em.EventName);
            cmd.Parameters.AddWithValue("@actions",
                em.Actions.Count > 0
                    ? JsonSerializer.Serialize(em.Actions)
                    : (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@macroRef", em.MacroRef ?? (object)DBNull.Value);
            cmd.ExecuteNonQuery();
        }
    }

    private static Dictionary<string, long> PopulateModules(SqliteConnection conn, List<ModuleInfo> modules)
    {
        var objectIds = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);

        foreach (var m in modules)
        {
            var objectId = InsertAccessObject(conn, "Module", m.Name, m.Source);
            objectIds[m.Name] = objectId;

            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO VBAModules (object_id, module_type, associated_object, line_count, declarations_json)
                VALUES (@oid, @type, @assoc, @lines, @decls)
                """;
            cmd.Parameters.AddWithValue("@oid", objectId);
            cmd.Parameters.AddWithValue("@type", m.ModuleType ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@assoc", m.AssociatedObject ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@lines", m.LineCount ?? (object)DBNull.Value);
            cmd.Parameters.AddWithValue("@decls",
                m.Declarations.Count > 0
                    ? JsonSerializer.Serialize(m.Declarations)
                    : (object)DBNull.Value);
            cmd.ExecuteNonQuery();
        }

        return objectIds;
    }

    private static void PopulateVbaProcedures(SqliteConnection conn, List<ModuleInfo> modules,
        Dictionary<string, long> moduleObjectIds)
    {
        foreach (var m in modules)
        {
            if (m.Procedures.Count == 0) continue;
            if (!moduleObjectIds.TryGetValue(m.Name, out var moduleObjectId)) continue;

            foreach (var proc in m.Procedures)
            {
                using var cmd = conn.CreateCommand();
                cmd.CommandText = """
                    INSERT INTO VBAProcedures (module_object_id, name, procedure_type, access_modifier,
                        return_type, parameters_json, body_json, line_start, line_end, implementation)
                    VALUES (@mid, @name, @procType, @access, @ret, @params, @body, @lineStart, @lineEnd, @impl)
                    """;
                cmd.Parameters.AddWithValue("@mid", moduleObjectId);
                cmd.Parameters.AddWithValue("@name", proc.Name);
                cmd.Parameters.AddWithValue("@procType", proc.ProcedureType);
                cmd.Parameters.AddWithValue("@access", proc.AccessModifier);
                cmd.Parameters.AddWithValue("@ret", proc.ReturnType ?? (object)DBNull.Value);
                cmd.Parameters.AddWithValue("@params",
                    proc.Parameters.Count > 0
                        ? JsonSerializer.Serialize(proc.Parameters)
                        : (object)DBNull.Value);
                cmd.Parameters.AddWithValue("@body",
                    proc.Body.Count > 0
                        ? JsonSerializer.Serialize(proc.Body)
                        : (object)DBNull.Value);
                cmd.Parameters.AddWithValue("@lineStart", proc.LineStart ?? (object)DBNull.Value);
                cmd.Parameters.AddWithValue("@lineEnd", proc.LineEnd ?? (object)DBNull.Value);
                cmd.Parameters.AddWithValue("@impl", proc.Implementation ?? (object)DBNull.Value);
                cmd.ExecuteNonQuery();
            }
        }
    }

    internal static void PopulateTypeMappings(SqliteConnection conn)
    {
        // Access OleDb type name → (C# type, EF Core type, SQL Server type, SQLite type)
        var mappings = new Dictionary<string, (string dotnet, string ef, string sqlServer, string sqlite)>(StringComparer.OrdinalIgnoreCase)
        {
            ["Boolean"]         = ("bool",             "bool",             "bit",                "INTEGER"),
            ["SmallInt"]        = ("short",            "short",            "smallint",           "INTEGER"),
            ["Integer"]         = ("int",              "int",              "int",                "INTEGER"),
            ["Single"]          = ("float",            "float",            "real",               "REAL"),
            ["Currency"]        = ("decimal",          "decimal(19,4)",    "money",              "REAL"),
            ["Date"]            = ("DateTime",         "DateTime",         "datetime2",          "TEXT"),
            ["Text"]            = ("string",           "string",           "nvarchar",           "TEXT"),
            ["Binary"]          = ("byte[]",           "byte[]",           "varbinary(max)",     "BLOB"),
            ["GUID"]            = ("Guid",             "Guid",             "uniqueidentifier",   "TEXT"),
            ["UnsignedTinyInt"] = ("byte",             "byte",             "tinyint",            "INTEGER"),
        };

        using var updateCmd = conn.CreateCommand();
        updateCmd.CommandText = """
            UPDATE Columns
            SET dotnet_type = @dotnet,
                ef_type = @ef,
                sql_server_type = @sqlserver,
                sqlite_type = @sqlite
            WHERE access_data_type = @accessType
            """;

        foreach (var (accessType, mapping) in mappings)
        {
            updateCmd.Parameters.Clear();
            updateCmd.Parameters.AddWithValue("@dotnet", mapping.dotnet);
            updateCmd.Parameters.AddWithValue("@ef", mapping.ef);
            updateCmd.Parameters.AddWithValue("@sqlserver", mapping.sqlServer);
            updateCmd.Parameters.AddWithValue("@sqlite", mapping.sqlite);
            updateCmd.Parameters.AddWithValue("@accessType", accessType);
            updateCmd.ExecuteNonQuery();
        }

        // Refine Text columns: nvarchar(max_length) or nvarchar(max) for memo fields
        using var refineCmd = conn.CreateCommand();
        refineCmd.CommandText = """
            UPDATE Columns
            SET sql_server_type = CASE
                    WHEN max_length IS NULL OR max_length <= 0 OR max_length > 4000 THEN 'nvarchar(max)'
                    ELSE 'nvarchar(' || max_length || ')'
                END,
                ef_type = CASE
                    WHEN max_length IS NULL OR max_length <= 0 OR max_length > 4000 THEN 'string'
                    ELSE 'string'
                END
            WHERE access_data_type = 'Text'
            """;
        refineCmd.ExecuteNonQuery();

        // Mark AutoNumber columns as int with identity
        using var autoCmd = conn.CreateCommand();
        autoCmd.CommandText = """
            UPDATE Columns
            SET dotnet_type = 'int',
                ef_type = 'int',
                sql_server_type = 'int',
                sqlite_type = 'INTEGER'
            WHERE is_auto_number = 1
            """;
        autoCmd.ExecuteNonQuery();
    }

    private static void PopulateMacroDependencies(SqliteConnection conn, AccessInventory inventory)
    {
        var dependencies = MacroDependencyExtractor.Extract(inventory);
        if (dependencies.Count == 0) return;

        // Build a name→object_id lookup from all AccessObjects rows
        var objectIds = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        using (var lookupCmd = conn.CreateCommand())
        {
            lookupCmd.CommandText = "SELECT object_id, name FROM AccessObjects";
            using var reader = lookupCmd.ExecuteReader();
            while (reader.Read())
                objectIds[reader.GetString(1)] = reader.GetInt64(0);
        }

        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT OR IGNORE INTO ObjectDependencies (source_object_id, target_object_id, dependency_type)
            VALUES (@source, @target, @type)
            """;
        var sourceParam = cmd.Parameters.Add("@source", Microsoft.Data.Sqlite.SqliteType.Integer);
        var targetParam = cmd.Parameters.Add("@target", Microsoft.Data.Sqlite.SqliteType.Integer);
        var typeParam = cmd.Parameters.Add("@type", Microsoft.Data.Sqlite.SqliteType.Text);

        foreach (var dep in dependencies)
        {
            if (!objectIds.TryGetValue(dep.SourceObject, out var sourceId)) continue;
            if (!objectIds.TryGetValue(dep.TargetObject, out var targetId)) continue;

            sourceParam.Value = sourceId;
            targetParam.Value = targetId;
            typeParam.Value = dep.DependencyType;
            cmd.ExecuteNonQuery();
        }
    }

    private static long InsertAccessObject(SqliteConnection conn, string objectType, string name, string source)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO AccessObjects (object_type, name, source, migration_status)
            VALUES (@type, @name, @source, 'NotStarted')
            RETURNING object_id
            """;
        cmd.Parameters.AddWithValue("@type", objectType);
        cmd.Parameters.AddWithValue("@name", name);
        cmd.Parameters.AddWithValue("@source", source);

        return (long)cmd.ExecuteScalar()!;
    }
}
