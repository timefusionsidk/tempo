import { Link } from 'react-router-dom'

export default function Privacy() {
  return (
    <div className="page">
      <h1>Privacy Policy</h1>
      <p>Last updated December 2026</p>

      <section>
          <h2>What Tempo stores</h2>
          <p>
            Tempo saves the following in your browser's local storage, on your device only: the timers you create and
            their names and durations, your custom presets, your stopwatch session and laps, and your settings
            (theme, sound, volume, reduced-motion, and whether you've responded to a notification prompt). None of
            this is transmitted to Tempo or to any server we operate. There is no account and no database — if you
            clear your browser's site data, or use a different browser or device, this information is gone.
          </p>
        </section>

        <section>
          <h2>Notifications</h2>
          <p>
            If you choose to enable browser notifications, Tempo asks your browser to show a system notification when
            a timer finishes. That permission and the notification itself are handled entirely by your browser and
            operating system — Tempo does not receive any data back from it.
          </p>
        </section>

        <section>
          <h2>Advertising</h2>
          <p>
            Tempo can optionally display ads served by a third-party ad network (such as Google AdSense) in
            informational areas of the site. When ads are enabled, the ad provider may use cookies, device
            identifiers, or similar technology to select and measure ads, and this may involve processing some
            information about your visit under its own privacy policy. If no ad publisher and slot are configured for
            a given deployment of Tempo, no ad script loads and no such data is collected. We do not claim Tempo
            collects zero data in deployments where ads are enabled — this section exists to be accurate about that.
          </p>
        </section>

        <section>
          <h2>Analytics</h2>
          <p>
            Tempo uses Google Analytics to count visits and see which pages are used. Google may set cookies and process
            details such as your browser, device type and approximate location under its own privacy policy. The names of
            your timers, your presets, your laps and your settings are never part of that.
          </p>
        </section>

        <section>
          <h2>Your choices</h2>
          <p>
            You can clear everything Tempo has stored at any time from Settings → Clear local data, or by clearing
            this site's data in your browser settings directly.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <p>
            Questions about this policy can be sent through the <Link to="/contact">Contact page</Link>.
          </p>
        </section>
    </div>
  )
}
