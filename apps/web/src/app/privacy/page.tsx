export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-16 prose">
      <h1>Privacy Policy</h1>
      <p>Last updated: {new Date().getFullYear()}</p>

      <h2>What we collect</h2>
      <p>
        We collect your email address (via Google OAuth through Clerk) and the data you explicitly connect — your Google Sheets data. We do not collect any other personal information.
      </p>

      <h2>How we use your data</h2>
      <p>
        Your spreadsheet data is used solely to provide the Mirmis service — normalizing it into a structured database and making it queryable via MCP. <strong>Your data is never used to train AI models.</strong>
      </p>

      <h2>Data security</h2>
      <p>
        All OAuth tokens are encrypted at rest using AES-256-GCM. Customer data is stored in isolated database schemas. All AI queries are read-only.
      </p>

      <h2>Data deletion</h2>
      <p>
        You can delete your account and all associated data at any time from Settings. Deletion is completed within 24 hours.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email <a href="mailto:hello@mirmis.com">hello@mirmis.com</a>
      </p>
    </div>
  )
}
