-- Tremox Desktop - Initial Database Schema
-- Version 1: Core tables for conversations, providers, settings, studio, consumption

-- ============================================
-- CONVERSAS
-- ============================================

CREATE TABLE conversations (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL DEFAULT 'Nova conversa',
    model_identity TEXT NOT NULL CHECK (model_identity IN ('vex', 'modus', 'nyx')),
    reasoning_level TEXT NOT NULL CHECK (reasoning_level IN ('flash', 'light', 'deep', 'ultra', 'studiomax')),
    project_path TEXT,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    message_count INTEGER NOT NULL DEFAULT 0,
    last_message_preview TEXT
);

CREATE INDEX idx_conversations_updated_at ON conversations(updated_at DESC);
CREATE INDEX idx_conversations_project_path ON conversations(project_path);

-- ============================================
-- MENSAGENS
-- ============================================

CREATE TABLE messages (
    id TEXT PRIMARY KEY NOT NULL,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'tool')),
    content TEXT NOT NULL,
    reasoning TEXT,
    model_used TEXT,
    provider_used TEXT,
    tokens_input INTEGER,
    tokens_output INTEGER,
    cost_nexos REAL,
    cost_exos_provider TEXT,
    cost_exos_amount REAL,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    is_streaming INTEGER NOT NULL DEFAULT 0,
    tool_calls TEXT, -- JSON
    tool_call_id TEXT,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id, created_at);
CREATE INDEX idx_messages_created_at ON messages(created_at);

-- ============================================
-- CONFIGURAÇÕES
-- ============================================

CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- ============================================
-- PROVEDORES
-- ============================================

CREATE TABLE providers (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (name IN ('openai', 'anthropic', 'gemini', 'nim', 'openrouter', 'groq', 'cloudflare')),
    display_name TEXT NOT NULL,
    api_key_credential_name TEXT NOT NULL,
    base_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    models_cache TEXT, -- JSON
    last_validated_at INTEGER,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX idx_providers_name ON providers(name);

-- ============================================
-- IDENTIDADES DE MODELO (Vex, Modus, Nyx)
-- ============================================

CREATE TABLE model_identities (
    identity TEXT PRIMARY KEY NOT NULL CHECK (identity IN ('vex', 'modus', 'nyx')),
    provider_id TEXT NOT NULL,
    model_id TEXT NOT NULL,
    reasoning_level TEXT NOT NULL CHECK (reasoning_level IN ('flash', 'light', 'deep', 'ultra', 'studiomax')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
);

-- ============================================
-- PROJETOS RECENTES (STUDIO)
-- ============================================

CREATE TABLE recent_projects (
    id TEXT PRIMARY KEY NOT NULL,
    path TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    language TEXT,
    framework TEXT,
    git_enabled INTEGER NOT NULL DEFAULT 0,
    last_opened_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX idx_recent_projects_last_opened ON recent_projects(last_opened_at DESC);

-- ============================================
-- CONSUMO NEXOS (CRÉDITOS INTERNOS)
-- ============================================

CREATE TABLE nexos_consumption (
    id TEXT PRIMARY KEY NOT NULL,
    conversation_id TEXT,
    message_id TEXT,
    model_identity TEXT NOT NULL CHECK (model_identity IN ('vex', 'modus', 'nyx')),
    model_name TEXT NOT NULL,
    provider_name TEXT NOT NULL,
    tokens_input INTEGER NOT NULL,
    tokens_output INTEGER NOT NULL,
    cost REAL NOT NULL,
    timestamp INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL
);

CREATE INDEX idx_nexos_consumption_timestamp ON nexos_consumption(timestamp DESC);
CREATE INDEX idx_nexos_consumption_model ON nexos_consumption(model_identity, model_name);
CREATE INDEX idx_nexos_consumption_provider ON nexos_consumption(provider_name);

-- ============================================
-- CONSUMO EXOS (PROVEDORES EXTERNOS)
-- ============================================

CREATE TABLE exos_consumption (
    id TEXT PRIMARY KEY NOT NULL,
    provider_name TEXT NOT NULL,
    balance_available REAL,
    balance_used REAL,
    limit_total REAL,
    percentage_used REAL,
    last_checked_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    raw_response TEXT,
    error TEXT
);

CREATE INDEX idx_exos_provider ON exos_consumption(provider_name);

-- ============================================
-- TARIFAS NEXOS (CONFIGURÁVEIS)
-- ============================================

CREATE TABLE nexos_rates (
    id TEXT PRIMARY KEY NOT NULL,
    provider_name TEXT NOT NULL,
    model_name TEXT NOT NULL,
    input_cost_per_1k REAL NOT NULL,
    output_cost_per_1k REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
    UNIQUE(provider_name, model_name)
);

CREATE INDEX idx_nexos_rates_provider ON nexos_rates(provider_name);

-- ============================================
-- TRIGGERS PARA UPDATED_AT
-- ============================================

CREATE TRIGGER update_conversations_timestamp
AFTER UPDATE ON conversations
BEGIN
    UPDATE conversations SET updated_at = (strftime('%s', 'now') * 1000) WHERE id = NEW.id;
END;

CREATE TRIGGER update_settings_timestamp
AFTER UPDATE ON settings
BEGIN
    UPDATE settings SET updated_at = (strftime('%s', 'now') * 1000) WHERE key = NEW.key;
END;

CREATE TRIGGER update_model_identities_timestamp
AFTER UPDATE ON model_identities
BEGIN
    UPDATE model_identities SET updated_at = (strftime('%s', 'now') * 1000) WHERE identity = NEW.identity;
END;

-- ============================================
-- VIEWS PARA CONSUMO
-- ============================================

CREATE VIEW nexos_summary AS
SELECT 
    SUM(cost) as total_spent,
    COUNT(*) as total_calls,
    SUM(tokens_input + tokens_output) as total_tokens,
    model_identity,
    model_name,
    provider_name
FROM nexos_consumption
GROUP BY model_identity, model_name, provider_name;

CREATE VIEW exos_latest AS
SELECT e1.*
FROM exos_consumption e1
WHERE e1.last_checked_at = (
    SELECT MAX(e2.last_checked_at)
    FROM exos_consumption e2
    WHERE e2.provider_name = e1.provider_name
);