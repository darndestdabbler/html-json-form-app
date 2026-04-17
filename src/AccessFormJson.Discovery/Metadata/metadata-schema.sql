-- Access Database Metadata Repository Schema
-- Purpose: Queryable knowledge base for Access database migration

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ============================================================
-- Master Object Registry
-- ============================================================

CREATE TABLE IF NOT EXISTS AccessObjects (
    object_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    object_type     TEXT NOT NULL CHECK (object_type IN ('Table', 'Query', 'Form', 'Report', 'Macro', 'Module')),
    name            TEXT NOT NULL,
    source          TEXT NOT NULL DEFAULT 'Unknown' CHECK (source IN ('OleDb', 'COM', 'MSysObjects', 'Unknown')),
    migration_status TEXT NOT NULL DEFAULT 'NotStarted' CHECK (migration_status IN ('NotStarted', 'InProgress', 'Complete', 'Skipped')),
    migration_notes TEXT,
    UNIQUE (object_type, name)
);

CREATE INDEX IF NOT EXISTS idx_access_objects_type ON AccessObjects(object_type);
CREATE INDEX IF NOT EXISTS idx_access_objects_status ON AccessObjects(migration_status);

-- ============================================================
-- Schema Objects — Tables, Columns, Indexes, Relationships
-- ============================================================

CREATE TABLE IF NOT EXISTS Tables (
    object_id       INTEGER PRIMARY KEY REFERENCES AccessObjects(object_id),
    is_system_table INTEGER NOT NULL DEFAULT 0,
    row_count       INTEGER DEFAULT -1,
    column_count    INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS Columns (
    column_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    table_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    name            TEXT NOT NULL,
    access_data_type TEXT,
    data_type_id    INTEGER,
    is_nullable     INTEGER NOT NULL DEFAULT 0,
    max_length      INTEGER,
    numeric_precision INTEGER,
    numeric_scale   INTEGER,
    default_value   TEXT,
    is_auto_number  INTEGER NOT NULL DEFAULT 0,
    ordinal_position INTEGER DEFAULT 0,
    -- Type mappings
    dotnet_type     TEXT,
    ef_type         TEXT,
    sql_server_type TEXT,
    sqlite_type     TEXT,
    UNIQUE (table_object_id, name)
);

CREATE INDEX IF NOT EXISTS idx_columns_table ON Columns(table_object_id);

CREATE TABLE IF NOT EXISTS Indexes (
    index_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    table_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    index_name      TEXT NOT NULL,
    is_unique       INTEGER NOT NULL DEFAULT 0,
    is_primary_key  INTEGER NOT NULL DEFAULT 0,
    columns_json    TEXT NOT NULL DEFAULT '[]'  -- JSON array of column names
);

CREATE INDEX IF NOT EXISTS idx_indexes_table ON Indexes(table_object_id);

CREATE TABLE IF NOT EXISTS Relationships (
    relationship_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    relationship_name   TEXT,
    parent_table_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    child_table_object_id  INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    parent_columns_json TEXT NOT NULL DEFAULT '[]',
    child_columns_json  TEXT NOT NULL DEFAULT '[]',
    update_rule         TEXT,
    delete_rule         TEXT
);

CREATE INDEX IF NOT EXISTS idx_rel_parent ON Relationships(parent_table_object_id);
CREATE INDEX IF NOT EXISTS idx_rel_child ON Relationships(child_table_object_id);

-- ============================================================
-- Queries
-- ============================================================

CREATE TABLE IF NOT EXISTS Queries (
    object_id   INTEGER PRIMARY KEY REFERENCES AccessObjects(object_id),
    sql_text    TEXT,
    query_type  TEXT DEFAULT 'Unknown'
);

-- ============================================================
-- Forms & Reports
-- ============================================================

CREATE TABLE IF NOT EXISTS Forms (
    object_id       INTEGER PRIMARY KEY REFERENCES AccessObjects(object_id),
    record_source   TEXT
);

CREATE TABLE IF NOT EXISTS Reports (
    object_id       INTEGER PRIMARY KEY REFERENCES AccessObjects(object_id),
    record_source   TEXT
);

CREATE TABLE IF NOT EXISTS FormControls (
    control_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    form_object_id  INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    control_name    TEXT,
    control_type    TEXT,
    control_source  TEXT,
    default_value   TEXT,
    validation_rule TEXT,
    input_mask      TEXT,
    event_procedures TEXT  -- JSON array of event names
);

CREATE TABLE IF NOT EXISTS ReportSections (
    section_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    report_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    section_type    TEXT,  -- Header, Detail, Footer, GroupHeader, GroupFooter
    height          INTEGER
);

CREATE TABLE IF NOT EXISTS ReportControls (
    control_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    section_id      INTEGER REFERENCES ReportSections(section_id),
    report_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    control_name    TEXT,
    control_type    TEXT,
    control_source  TEXT,
    format_string   TEXT
);

-- ============================================================
-- VBA & Macros
-- ============================================================

CREATE TABLE IF NOT EXISTS Macros (
    object_id    INTEGER PRIMARY KEY REFERENCES AccessObjects(object_id),
    macro_type   TEXT NOT NULL DEFAULT 'standalone' CHECK (macro_type IN ('standalone', 'embedded')),
    is_auto_exec INTEGER NOT NULL DEFAULT 0,
    is_auto_keys INTEGER NOT NULL DEFAULT 0,
    action_count INTEGER,
    actions_json TEXT  -- Full macro action sequence as JSON (IR format)
);

CREATE TABLE IF NOT EXISTS MacroSubmacros (
    submacro_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    macro_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    name         TEXT NOT NULL,
    actions_json TEXT,  -- Submacro action sequence as JSON (IR format)
    UNIQUE (macro_object_id, name)
);

CREATE INDEX IF NOT EXISTS idx_submacro_macro ON MacroSubmacros(macro_object_id);

CREATE TABLE IF NOT EXISTS DataMacros (
    data_macro_id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    event        TEXT NOT NULL CHECK (event IN ('beforeChange', 'afterInsert', 'afterUpdate', 'afterDelete')),
    actions_json TEXT,  -- Data macro action sequence as JSON (IR format)
    UNIQUE (table_object_id, event)
);

CREATE INDEX IF NOT EXISTS idx_data_macro_table ON DataMacros(table_object_id);

CREATE TABLE IF NOT EXISTS EmbeddedMacros (
    embedded_macro_id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_object_id  INTEGER NOT NULL REFERENCES AccessObjects(object_id),  -- Form or Report
    control_name      TEXT,  -- Null if attached to the form/report itself
    event_name        TEXT NOT NULL,  -- OnClick, BeforeUpdate, OnOpen, etc.
    actions_json      TEXT,  -- Embedded macro action sequence as JSON (IR format)
    macro_ref         TEXT   -- Standalone macro reference (e.g., "mcrSwitchboardActions.OpenClients")
);

CREATE INDEX IF NOT EXISTS idx_embedded_macro_parent ON EmbeddedMacros(parent_object_id);

CREATE TABLE IF NOT EXISTS VBAModules (
    object_id    INTEGER PRIMARY KEY REFERENCES AccessObjects(object_id),
    module_type  TEXT CHECK (module_type IN ('Standard', 'Class', 'Form', 'Report')),
    associated_object TEXT,  -- For Form/Report modules, the associated form/report name
    line_count   INTEGER,
    declarations_json TEXT  -- Module-level declarations as JSON (IR format)
);

CREATE TABLE IF NOT EXISTS VBAProcedures (
    procedure_id    INTEGER PRIMARY KEY AUTOINCREMENT,
    module_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    name            TEXT NOT NULL,
    procedure_type  TEXT NOT NULL CHECK (procedure_type IN ('sub', 'function')),
    access_modifier TEXT NOT NULL DEFAULT 'public' CHECK (access_modifier IN ('private', 'public')),
    return_type     TEXT,  -- For functions only
    parameters_json TEXT,  -- JSON array of parameter definitions (IR format)
    body_json       TEXT,  -- JSON array of statement nodes (IR format)
    line_start      INTEGER,  -- Starting line number in the original module
    line_end        INTEGER,  -- Ending line number in the original module
    implementation  TEXT,  -- Implementation classification if whole procedure maps to a pattern
    UNIQUE (module_object_id, name)
);

CREATE INDEX IF NOT EXISTS idx_vba_proc_module ON VBAProcedures(module_object_id);

-- ============================================================
-- Cross-References
-- ============================================================

CREATE TABLE IF NOT EXISTS ObjectDependencies (
    dependency_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    source_object_id    INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    target_object_id    INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    dependency_type     TEXT  -- RecordSource, SQLReference, VBACall, SubformLink, etc.
);

CREATE INDEX IF NOT EXISTS idx_dep_source ON ObjectDependencies(source_object_id);
CREATE INDEX IF NOT EXISTS idx_dep_target ON ObjectDependencies(target_object_id);

CREATE TABLE IF NOT EXISTS FieldUsageMap (
    usage_id            INTEGER PRIMARY KEY AUTOINCREMENT,
    column_id           INTEGER NOT NULL REFERENCES Columns(column_id),
    referencing_object_id INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    usage_context       TEXT  -- FormControl, ReportControl, QueryField, VBACode
);

CREATE INDEX IF NOT EXISTS idx_field_usage_col ON FieldUsageMap(column_id);
CREATE INDEX IF NOT EXISTS idx_field_usage_obj ON FieldUsageMap(referencing_object_id);

-- ============================================================
-- Migration Tracking
-- ============================================================

CREATE TABLE IF NOT EXISTS MigrationSessions (
    session_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    session_number  INTEGER NOT NULL,
    date            TEXT NOT NULL,
    scope           TEXT,
    outcome         TEXT
);

CREATE TABLE IF NOT EXISTS MigrationStatus (
    status_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    object_id   INTEGER NOT NULL REFERENCES AccessObjects(object_id),
    status      TEXT NOT NULL CHECK (status IN ('NotStarted', 'InProgress', 'Complete', 'Skipped')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
    session_id  INTEGER REFERENCES MigrationSessions(session_id),
    notes       TEXT
);

CREATE INDEX IF NOT EXISTS idx_mig_status_obj ON MigrationStatus(object_id);
