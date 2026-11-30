declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    DISCORD_CLIENT_ID?: string;
    FIGHTER_FLOW_ADMIN_EMAIL?: string;
    DISCORD_CLIENT_SECRET?: string;
    BUCKET?: R2Bucket;
  }
}
