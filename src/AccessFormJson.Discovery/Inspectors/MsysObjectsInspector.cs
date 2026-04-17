using System.Data.OleDb;
using Dabbler.Discovery.Models;

namespace Dabbler.Discovery.Inspectors;

public class MsysObjectsInspector(string connectionString)
{
    // MSysObjects Type values
    private const int TypeQuery = 5;
    private const int TypeForm = -32768;
    private const int TypeReport = -32764;
    private const int TypeMacro = -32766;
    private const int TypeModule = -32761;

    public List<QueryInfo> GetQueries()
    {
        var queries = new List<QueryInfo>();

        try
        {
            using var conn = new OleDbConnection(connectionString);
            conn.Open();

            // First get query names from MSysObjects
            var names = GetObjectNames(conn, TypeQuery);

            foreach (var name in names)
            {
                var query = new QueryInfo { Name = name, Source = "MSysObjects" };
                queries.Add(query);
            }

            // Try to get SQL text via querying the saved queries directly
            foreach (var query in queries)
            {
                try
                {
                    using var cmd = new OleDbCommand(
                        $"SELECT TOP 1 * FROM [{query.Name}]", conn);
                    // We don't actually execute — we just want to confirm the query exists
                    // SQL text retrieval via OleDb is limited; COM is better for this
                }
                catch
                {
                    // Expected — some queries may not be directly queryable
                }
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not query MSysObjects for queries: {ex.Message}");
        }

        return queries;
    }

    public List<FormInfo> GetForms()
    {
        try
        {
            using var conn = new OleDbConnection(connectionString);
            conn.Open();
            return GetObjectNames(conn, TypeForm)
                .Select(name => new FormInfo { Name = name, Source = "MSysObjects" })
                .ToList();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not query MSysObjects for forms: {ex.Message}");
            return [];
        }
    }

    public List<ReportInfo> GetReports()
    {
        try
        {
            using var conn = new OleDbConnection(connectionString);
            conn.Open();
            return GetObjectNames(conn, TypeReport)
                .Select(name => new ReportInfo { Name = name, Source = "MSysObjects" })
                .ToList();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not query MSysObjects for reports: {ex.Message}");
            return [];
        }
    }

    public List<MacroInfo> GetMacros()
    {
        try
        {
            using var conn = new OleDbConnection(connectionString);
            conn.Open();
            return GetObjectNames(conn, TypeMacro)
                .Select(name => new MacroInfo { Name = name, Source = "MSysObjects" })
                .ToList();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not query MSysObjects for macros: {ex.Message}");
            return [];
        }
    }

    public List<ModuleInfo> GetModules()
    {
        try
        {
            using var conn = new OleDbConnection(connectionString);
            conn.Open();
            return GetObjectNames(conn, TypeModule)
                .Select(name => new ModuleInfo { Name = name, Source = "MSysObjects" })
                .ToList();
        }
        catch (Exception ex)
        {
            Console.WriteLine($"  [WARN] Could not query MSysObjects for modules: {ex.Message}");
            return [];
        }
    }

    private static List<string> GetObjectNames(OleDbConnection conn, int objectType)
    {
        var names = new List<string>();

        using var cmd = new OleDbCommand(
            """
            SELECT Name FROM MSysObjects
            WHERE Type = @type
              AND Name NOT LIKE '~*'
              AND Name NOT LIKE 'MSys*'
            ORDER BY Name
            """, conn);
        cmd.Parameters.AddWithValue("@type", objectType);

        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var name = reader.GetString(0);
            if (!string.IsNullOrWhiteSpace(name))
                names.Add(name);
        }

        return names;
    }
}
