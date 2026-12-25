import { Link } from 'react-router-dom'

export default function Terms() {
  return (
    <div className="page">
      <h1>Terms of Service</h1>
      <p>Last updated September 2026</p>

      <section>
          <h2>Using Tempo</h2>
          <p>
            Tempo is provided free of charge, without an account or subscription. You may use it for personal or
            professional timing needs, on any device with a supported browser.
          </p>
        </section>

        <section>
          <h2>No warranty</h2>
          <p>
            Tempo is provided "as is," without warranties of any kind. In particular, we do not guarantee that alerts,
            sounds, or notifications will fire at the exact intended moment, or at all, in every browser, device, or
            operating-system state — see How it works for the specific limitations around background tabs, closed
            browsers, and system notification settings. Do not rely on Tempo for safety-critical timing.
          </p>
        </section>

        <section>
          <h2>Limitation of liability</h2>
          <p>
            To the fullest extent permitted by law, Tempo's operators are not liable for any loss or damage arising
            from your use of, or inability to use, the app — including a missed or late alert.
          </p>
        </section>

        <section>
          <h2>Advertising</h2>
          <p>
            Where enabled, ads are supplied by a third-party network and are subject to that network's own terms. See
            the Privacy Policy for what this may involve.
          </p>
        </section>

        <section>
          <h2>Changes</h2>
          <p>
            We may update these terms as Tempo changes. Continued use after an update means you accept the revised
            terms.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <p>
            Questions can be sent through the <Link to="/contact">Contact page</Link>.
          </p>
        </section>
    </div>
  )
}
