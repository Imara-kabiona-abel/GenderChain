/* GenderChain : configuration unique. À remplir une seule fois, puis ne plus y toucher. */
window.GC = {
  SUPABASE_URL: "COLLE_ICI_URL_SUPABASE",        // ex. https://abcdefgh.supabase.co  (Project Settings > API)
  SUPABASE_ANON_KEY: "COLLE_ICI_CLE_ANON",       // clé « anon / publishable » : publique par conception, protégée par les règles SQL
  TURNSTILE_SITEKEY: "",                         // facultatif : clé de site Cloudflare Turnstile (anti-robots à l'inscription)
  NETWORK: "Preprod"                             // "Preprod" pour tester l'ancrage ; "Mainnet" seulement pour la production
};
