CREATE TABLE IF NOT EXISTS wallets (
  address        text PRIMARY KEY,
  chain          text NOT NULL,
  first_seen     timestamptz NOT NULL DEFAULT now(),
  last_refreshed timestamptz
);

CREATE TABLE IF NOT EXISTS bets (
  id             bigserial PRIMARY KEY,
  wallet         text NOT NULL,
  platform       text NOT NULL,
  category       text NOT NULL,
  ts             timestamptz NOT NULL,
  amount_in_usd  numeric(20, 2) NOT NULL DEFAULT 0,
  amount_out_usd numeric(20, 2) NOT NULL DEFAULT 0,
  outcome        text NOT NULL,
  label          text,
  raw_id         text NOT NULL UNIQUE,
  data           jsonb,
  inserted_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bets_wallet_platform_ts ON bets (wallet, platform, ts DESC);

CREATE TABLE IF NOT EXISTS sync_state (
  wallet    text NOT NULL,
  platform  text NOT NULL,
  cursor    jsonb,
  last_ts   timestamptz,
  status    text,
  result    jsonb,
  synced_at timestamptz,
  PRIMARY KEY (wallet, platform)
);

CREATE TABLE IF NOT EXISTS wrap_cache (
  wallet_key  text PRIMARY KEY,
  year        integer NOT NULL,
  version     integer NOT NULL,
  data        jsonb NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leaderboard (
  scope        text NOT NULL,
  key          text NOT NULL,
  sol          text,
  evm          text,
  bets         integer NOT NULL DEFAULT 0,
  volume_usd   numeric(20, 2) NOT NULL DEFAULT 0,
  pnl_usd      numeric(20, 2) NOT NULL DEFAULT 0,
  best_win_usd numeric(20, 2) NOT NULL DEFAULT 0,
  pulls        integer NOT NULL DEFAULT 0,
  categories   integer NOT NULL DEFAULT 0,
  platforms    integer NOT NULL DEFAULT 0,
  personality  text,
  entry        jsonb NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope, key)
);
CREATE INDEX IF NOT EXISTS leaderboard_scope_volume ON leaderboard (scope, volume_usd DESC);

CREATE TABLE IF NOT EXISTS app_meta (
  key        text PRIMARY KEY,
  value      jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
