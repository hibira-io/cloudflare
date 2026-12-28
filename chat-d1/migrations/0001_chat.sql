-- The chat's tables. They are yours: query, export or change them as you
-- like. Times are ISO 8601 in UTC, except available_at (milliseconds).
-- Later changes go into a new file here; the deploy command applies it.

-- A room from ROOMS or PAGE_ROOMS (its row appears with the first message),
-- or a private conversation (PRIVATE_CHATS).
CREATE TABLE chat_conversations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'room' CHECK (type IN ('room', 'direct', 'group')),
  direct_key TEXT,
  title TEXT,
  metadata TEXT,
  last_seq INTEGER NOT NULL DEFAULT 0,
  rev INTEGER NOT NULL DEFAULT 0, -- goes up with every change
  last_message_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL
) WITHOUT ROWID;
CREATE UNIQUE INDEX chat_direct ON chat_conversations (direct_key) WHERE direct_key IS NOT NULL;

-- Members of private conversations. Rooms have none.
CREATE TABLE chat_conversation_members (
  conversation_id TEXT NOT NULL REFERENCES chat_conversations (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  last_read_seq INTEGER NOT NULL DEFAULT 0,
  muted_until TEXT,
  archived_at TEXT,
  joined_at TEXT NOT NULL,
  left_at TEXT, -- set: no access any more
  PRIMARY KEY (conversation_id, user_id)
) WITHOUT ROWID;
CREATE INDEX chat_member_conversations ON chat_conversation_members (user_id);

CREATE TABLE chat_messages (
  conversation_id TEXT NOT NULL REFERENCES chat_conversations (id) ON DELETE CASCADE,
  seq INTEGER NOT NULL, -- 1, 2, 3... in each conversation
  id TEXT NOT NULL,
  rev INTEGER NOT NULL,
  changed_rev INTEGER, -- set by an edit, a delete or a reaction
  sender_id TEXT,
  name TEXT,
  text TEXT NOT NULL, -- empty once deleted
  metadata TEXT,
  reply_to_seq INTEGER,
  client_id TEXT, -- makes a repeated send store one message
  created_at TEXT NOT NULL,
  edited_at TEXT,
  deleted_at TEXT,
  PRIMARY KEY (conversation_id, seq)
) WITHOUT ROWID;
CREATE UNIQUE INDEX chat_message_once ON chat_messages (conversation_id, sender_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX chat_message_changes ON chat_messages (conversation_id, changed_rev) WHERE changed_rev IS NOT NULL;

CREATE TABLE chat_reactions (
  conversation_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (conversation_id, seq, user_id, emoji),
  FOREIGN KEY (conversation_id, seq) REFERENCES chat_messages (conversation_id, seq) ON DELETE CASCADE
) WITHOUT ROWID;

CREATE TABLE chat_blocked_users (
  user_id TEXT PRIMARY KEY,
  blocked_by TEXT,
  created_at TEXT NOT NULL
) WITHOUT ROWID;

-- Live events still to publish. A row is stored together with the change it
-- announces and removed once Hibira has the event.
CREATE TABLE chat_outbox (
  id INTEGER PRIMARY KEY,
  channels TEXT NOT NULL,
  event TEXT NOT NULL,
  payload TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at INTEGER NOT NULL,
  dead_at TEXT
);
