using System.Data;
using System.Data.OleDb;
using Dabbler.Discovery.Models;

namespace Dabbler.Discovery.Inspectors;

public class OleDbSchemaInspector(string connectionString)
{
    public List<TableInfo> GetTables()
    {
        var tables = new List<TableInfo>();

        using var conn = new OleDbConnection(connectionString);
        conn.Open();

        var schemaTable = conn.GetOleDbSchemaTable(OleDbSchemaGuid.Tables, null);
        if (schemaTable is null) return tables;

        foreach (DataRow row in schemaTable.Rows)
        {
            var tableName = row["TABLE_NAME"]?.ToString() ?? "";
            var tableType = row["TABLE_TYPE"]?.ToString() ?? "";

            // Skip views — we handle queries separately
            if (tableType == "VIEW") continue;

            var isSystem = tableType == "SYSTEM TABLE"
                || tableType == "ACCESS TABLE"
                || tableName.StartsWith("MSys", StringComparison.OrdinalIgnoreCase)
                || tableName.StartsWith("~", StringComparison.Ordinal);

            var table = new TableInfo
            {
                Name = tableName,
                IsSystemTable = isSystem
            };

            tables.Add(table);
        }

        // Get columns for each table
        foreach (var table in tables)
        {
            table.Columns = GetColumns(conn, table.Name);
            table.ColumnCount = table.Columns.Count;

            if (!table.IsSystemTable)
            {
                table.RowCount = GetRowCount(conn, table.Name);
            }

            table.Indexes = GetIndexes(conn, table.Name);
        }

        return tables;
    }

    private static List<ColumnInfo> GetColumns(OleDbConnection conn, string tableName)
    {
        var columns = new List<ColumnInfo>();

        try
        {
            var schemaTable = conn.GetOleDbSchemaTable(
                OleDbSchemaGuid.Columns,
                [null, null, tableName, null]);

            if (schemaTable is null) return columns;

            foreach (DataRow row in schemaTable.Rows)
            {
                var flags = row["COLUMN_FLAGS"] is int f ? f : 0;
                // OleDb auto-increment flag: check if DATA_TYPE is integer and COLUMN_FLAGS has 0x20 bit
                var isAutoNumber = (flags & 0x20) != 0
                    && row["DATA_TYPE"] is int dt && dt == 3; // adInteger

                var col = new ColumnInfo
                {
                    Name = row["COLUMN_NAME"]?.ToString() ?? "",
                    DataType = MapOleDbType(row["DATA_TYPE"]),
                    DataTypeId = row["DATA_TYPE"] as int?,
                    IsNullable = row["IS_NULLABLE"] is bool b && b,
                    MaxLength = row["CHARACTER_MAXIMUM_LENGTH"] as long?,
                    DefaultValue = row["COLUMN_DEFAULT"]?.ToString(),
                    IsAutoNumber = isAutoNumber,
                    OrdinalPosition = row["ORDINAL_POSITION"] is int pos ? pos : 0,
                    NumericPrecision = row["NUMERIC_PRECISION"] as int?,
                    NumericScale = row["NUMERIC_SCALE"] as int?
                };

                columns.Add(col);
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not get columns for [{tableName}]: {ex.Message}");
        }

        return columns.OrderBy(c => c.OrdinalPosition).ToList();
    }

    private static List<IndexInfo> GetIndexes(OleDbConnection conn, string tableName)
    {
        var indexMap = new Dictionary<string, IndexInfo>();

        try
        {
            var schemaTable = conn.GetOleDbSchemaTable(
                OleDbSchemaGuid.Indexes,
                [null, null, null, null, tableName]);

            if (schemaTable is null) return [];

            foreach (DataRow row in schemaTable.Rows)
            {
                var indexName = row["INDEX_NAME"]?.ToString() ?? "";
                var columnName = row["COLUMN_NAME"]?.ToString() ?? "";

                if (!indexMap.TryGetValue(indexName, out var index))
                {
                    index = new IndexInfo
                    {
                        IndexName = indexName,
                        TableName = tableName,
                        IsUnique = row["UNIQUE"] is bool u && u,
                        IsPrimaryKey = row["PRIMARY_KEY"] is bool pk && pk
                    };
                    indexMap[indexName] = index;
                }

                index.Columns.Add(columnName);
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not get indexes for [{tableName}]: {ex.Message}");
        }

        return [.. indexMap.Values];
    }

    public List<RelationshipInfo> GetRelationships()
    {
        var relMap = new Dictionary<string, RelationshipInfo>();

        using var conn = new OleDbConnection(connectionString);
        conn.Open();

        try
        {
            var schemaTable = conn.GetOleDbSchemaTable(OleDbSchemaGuid.Foreign_Keys, null);
            if (schemaTable is null) return [];

            foreach (DataRow row in schemaTable.Rows)
            {
                var fkName = row["FK_NAME"]?.ToString() ?? "";
                var pkCol = row["PK_COLUMN_NAME"]?.ToString() ?? "";
                var fkCol = row["FK_COLUMN_NAME"]?.ToString() ?? "";

                if (!relMap.TryGetValue(fkName, out var rel))
                {
                    rel = new RelationshipInfo
                    {
                        RelationshipName = fkName,
                        ParentTable = row["PK_TABLE_NAME"]?.ToString() ?? "",
                        ChildTable = row["FK_TABLE_NAME"]?.ToString() ?? "",
                        UpdateRule = row["UPDATE_RULE"]?.ToString(),
                        DeleteRule = row["DELETE_RULE"]?.ToString()
                    };
                    relMap[fkName] = rel;
                }

                rel.ParentColumns.Add(pkCol);
                rel.ChildColumns.Add(fkCol);
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not get relationships: {ex.Message}");
        }

        return [.. relMap.Values];
    }

    private static int GetRowCount(OleDbConnection conn, string tableName)
    {
        try
        {
            using var cmd = new OleDbCommand($"SELECT COUNT(*) FROM [{tableName}]", conn);
            var result = cmd.ExecuteScalar();
            return result is int count ? count : Convert.ToInt32(result);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not count rows in [{tableName}]: {ex.Message}");
            return -1;
        }
    }

    internal static string MapOleDbType(object? typeId)
    {
        if (typeId is not int id) return "Unknown";

        return id switch
        {
            2 => "SmallInt",
            3 => "Integer",
            4 => "Single",
            5 => "Double",
            6 => "Currency",
            7 => "Date",
            11 => "Boolean",
            17 => "UnsignedTinyInt",
            72 => "GUID",
            128 => "Binary",
            130 => "Text",
            131 => "Decimal",
            200 => "VarChar",
            201 => "LongText",
            202 => "VarWChar",
            203 => "LongVarWChar",
            204 => "VarBinary",
            205 => "LongVarBinary",
            _ => $"OleDbType({id})"
        };
    }
}
