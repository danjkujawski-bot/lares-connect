// Public settings for the live server (lares-prod, London). The key below is the project's publishable key, which is designed to be
// public. It is never a secret key. The test server's pages have their own config.js one folder up; neither ever names the other.
window.LARES_CONNECT = {
  supabaseUrl: 'https://qqrsrcypadeifgpwiznk.supabase.co',
  publishableKey: 'sb_publishable_UGlq30fBnMrdxXhMrc8Kjw_GhQz1vJt',
  // Only these apps can be approved here. An approval is matched on the exact address the app asks to be sent back to.
  // Add an assistant only when its address is the same for everyone and is published by its maker.
  knownApps: [
    { name: 'Claude', redirectUris: ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'] },
  ],
};
