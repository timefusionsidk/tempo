import { MiniT } from './Mark'

const MOVES = [
  { title: 'Upright, it runs', text: 'The sand left in the t is the time left. Half the sand gone means half the time gone.', t: <MiniT amount={0.55} /> },
  { title: 'On its side, it waits', text: 'Pause tips the t over. Nothing falls until you stand it up again.', t: <MiniT amount={0.55} tilt={90} /> },
  { title: 'Flipped, it starts over', text: 'Restart sends every grain back up and runs the same time again.', t: <MiniT amount={0.98} tilt={180} /> },
  { title: 'Layered, it counts laps', text: 'On the stopwatch the t fills instead, and each lap is poured in a new colour.', t: <MiniT layers={[0.22, 0.3, 0.14, 0.2]} /> }
]

const TOOLS = [
  ['ClearCut', 'clearcut'],
  ['ClipTurn', 'clipturn'],
  ['AudioLift', 'audiolift'],
  ['BodyMetric', 'bodymetric'],
  ['VectorMint', 'vectormint']
]

export default function About() {
  return (
    <section className="about">
      <h2>One t, four ways to stand</h2>
      <ul className="moves">
        {MOVES.map((m) => (
          <li key={m.title}>
            {m.t}
            <h3>{m.title}</h3>
            <p>{m.text}</p>
          </li>
        ))}
      </ul>
      <div className="facts">
        <p>
          <strong>It keeps going behind your back.</strong> Tempo works from the clock on your device, so a hidden tab or a sleeping
          phone does not throw it off.
        </p>
        <p>
          <strong>No account, no connection.</strong> Your timers are saved in this browser only. After the first visit Tempo opens
          offline too.
        </p>
      </div>
      <p className="more">
        More free tools from Timefusionsidk:{' '}
        {TOOLS.map(([name, host]) => (
          <a key={host} href={`https://${host}.timefusionsidk.com`}>
            {name}
          </a>
        ))}
      </p>
    </section>
  )
}
