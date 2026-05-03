import Link from 'next/link'
import { Show } from '@clerk/nextjs'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
        <span className="font-bold text-xl">Mirmis</span>
        <div className="flex items-center gap-4">
          <Show when="signed-in">
            <Link
              href="/dashboard"
              className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
            >
              Go to dashboard
            </Link>
          </Show>
          <Show when="signed-out">
            <Link href="/sign-in" className="text-sm text-muted-foreground hover:text-foreground">
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
            >
              Start free
            </Link>
          </Show>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 py-24 text-center">
        <h1 className="text-5xl font-bold tracking-tight leading-tight">
          Your scattered business data,
          <br />
          unified and AI-ready in minutes
        </h1>
        <p className="mt-6 text-xl text-muted-foreground max-w-2xl mx-auto">
          Connect your Google Sheets. We organize it automatically. Then ask any AI tool questions
          about your business in plain English.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/sign-up"
            className="bg-primary text-primary-foreground px-8 py-3 rounded-md text-base font-medium hover:opacity-90"
          >
            Start free — no credit card required
          </Link>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">Works with Claude, Cursor, ChatGPT, Windsurf</p>
      </section>

      {/* How it works */}
      <section className="max-w-4xl mx-auto px-6 py-16 border-t">
        <h2 className="text-2xl font-semibold text-center mb-12">How it works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              step: '1',
              title: 'Connect your data',
              description: 'Connect Google Sheets with one click. Read-only access — we never modify your spreadsheets.',
            },
            {
              step: '2',
              title: 'AI organizes it',
              description: 'Our AI analyzes your data and proposes a clean, normalized database structure. You confirm it.',
            },
            {
              step: '3',
              title: 'Ask anything',
              description: 'Paste your MCP endpoint into Cursor or Claude. Ask questions about your business in plain English.',
            },
          ].map((item) => (
            <div key={item.step} className="text-center">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold mx-auto mb-4">
                {item.step}
              </div>
              <h3 className="font-semibold mb-2">{item.title}</h3>
              <p className="text-muted-foreground text-sm">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-6 py-16 border-t">
        <h2 className="text-2xl font-semibold text-center mb-12">Simple pricing</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              name: 'Starter',
              price: '$49',
              features: ['3 data sources', '50,000 rows', '4-hour sync', '60 queries/min'],
            },
            {
              name: 'Growth',
              price: '$99',
              highlight: true,
              features: ['8 data sources', '500,000 rows', '1-hour sync', '300 queries/min'],
            },
            {
              name: 'Business',
              price: '$249',
              features: ['Unlimited sources', '5M rows', '1-hour sync', '1,000 queries/min'],
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={`border rounded-lg p-6 ${tier.highlight ? 'border-primary shadow-md' : ''}`}
            >
              {tier.highlight && (
                <span className="text-xs font-medium bg-primary text-primary-foreground px-2 py-1 rounded mb-3 inline-block">
                  Most popular
                </span>
              )}
              <h3 className="font-semibold text-lg">{tier.name}</h3>
              <div className="mt-2 mb-4">
                <span className="text-3xl font-bold">{tier.price}</span>
                <span className="text-muted-foreground">/month</span>
              </div>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {tier.features.map((f) => (
                  <li key={f}>+ {f}</li>
                ))}
              </ul>
              <Link
                href="/sign-up"
                className={`mt-6 block text-center px-4 py-2 rounded-md text-sm font-medium ${
                  tier.highlight
                    ? 'bg-primary text-primary-foreground hover:opacity-90'
                    : 'border hover:bg-accent'
                }`}
              >
                Get started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t px-6 py-8 max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
        <span>Mirmis — Your data is never used to train AI models.</span>
        <div className="flex gap-6">
          <Link href="/privacy" className="hover:text-foreground">Privacy policy</Link>
        </div>
      </footer>
    </div>
  )
}
