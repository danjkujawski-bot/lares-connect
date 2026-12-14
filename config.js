// Public settings. The key below is the project's publishable key, which is designed to be public.
// It lets this page ask Supabase for a sign-in link and the details of one approval request, and nothing else.
window.LARES_CONNECT = {
  supabaseUrl: 'https://yfikbtpboxivnmopjbkb.supabase.co',
  publishableKey: 'sb_publishable_njlzsa_UQzvLueNDkhE7tQ_kccNAFhn',
  // Only these apps can be approved here. An approval is matched on the exact address the app asks to be sent back to.
  // Anything else is shown to the person and refused. Add an assistant here only after testing it.
  // End-to-end encryption (Lares row 0p): stays false until the encrypted build is released. While false, the approval page reads
  // exactly as before. Never set it true on main before the Lares app's switch E2E_ON is on in a released build.
  e2e: false,
  knownApps: [
    { name: 'Claude', redirectUris: ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'] },
    // Test only, on the test database (Dan, 10 December 20:32). This address is the one Gemini gave Dan's own connector; others would
    // each get their own. The Allow step inside the Lares app (decision 530) is not built yet, so this is for Dan's testing only.
    { name: 'Gemini', redirectUris: ['https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-b78c9cdb7ec76e8aeedc39a0'] },
  ],
};
