using System.Reflection;
using Microsoft.Data.Sqlite;

namespace Dabbler.Discovery.Metadata;

public class MetadataDbBuilder(string dbPath)
{
    public string DbPath { get; } = dbPath;

    public SqliteConnection CreateConnection()
    {
        var connection = new SqliteConnection($"Data Source={DbPath}");
        connection.Open();

        using var pragma = connection.CreateCommand();
        pragma.CommandText = "PRAGMA foreign_keys = ON;";
        pragma.ExecuteNonQuery();

        return connection;
    }

    /// <summary>
    /// Creates the metadata database schema using the embedded SQL resource.
    /// Deletes any existing database at the configured path.
    /// </summary>
    public void CreateSchema()
    {
        var sql = LoadEmbeddedSchema();
        CreateSchemaFromSql(sql);
    }

    /// <summary>
    /// Creates the metadata database schema from an external SQL file.
    /// Deletes any existing database at the configured path.
    /// </summary>
    public void CreateSchema(string schemaScriptPath)
    {
        var sql = File.ReadAllText(schemaScriptPath);
        CreateSchemaFromSql(sql);
    }

    private void CreateSchemaFromSql(string sql)
    {
        var dir = Path.GetDirectoryName(DbPath);
        if (dir is not null && !Directory.Exists(dir))
            Directory.CreateDirectory(dir);

        if (File.Exists(DbPath))
            File.Delete(DbPath);

        using var connection = CreateConnection();
        using var cmd = connection.CreateCommand();
        cmd.CommandText = sql;
        cmd.ExecuteNonQuery();
    }

    internal static string LoadEmbeddedSchema()
    {
        var assembly = Assembly.GetExecutingAssembly();
        var resourceName = assembly.GetManifestResourceNames()
            .FirstOrDefault(n => n.EndsWith("metadata-schema.sql", StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException(
                "Embedded resource 'metadata-schema.sql' not found. " +
                "Available resources: " + string.Join(", ", assembly.GetManifestResourceNames()));

        using var stream = assembly.GetManifestResourceStream(resourceName)!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
