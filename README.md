# Spinfield

**[Play Spinfield on GitHub Pages](https://osmansiddiquer.github.io/Spinfield/)**

Spinfield is a 3D spinning-top simulator. Choose Xtreme or Infinity, set your launch and battle live. The default speed is **0.5×**. Choose any of the five speeds from 0.1× to 2× during play.

## Play

The public site opens in Player mode with two different random stock Beys. **Shuffle** redraws both. **Pick Bey** lets you choose from the 12 stock combinations. Launch controls return automatically after each finish. Keep your previous settings or edit them, then press **Launch** to start the next round. Both sides are limited to **8,500 RPM** and a **3 ft (914.4 mm)** release height above the local floor.

- **2P** lets two people set up their launches on one device. Each player can adjust RPM, tilt, release speed, placement and aim.
- **CPU** puts you on the left as P1. Choose a difficulty on the right and press **Launch**. The CPU keeps its launch private until the battle starts.
- **Lab** is available in the local build on `main`. Review replays, customize parts, stadium geometry, traction and rail grip, run batches, or explore the Guide. Try **Examples → Infinite Dash** to inspect the rail returns in slow motion.

## Tilt through contact

The launch tilt and direction set the initial spin axis. A collision changes its turning rate according to the impulse, contact height and remaining spin. The axis keeps moving through the impact and any hop that follows. Later hits can increase, redirect or reduce the lean. The 35 ms response time and contact heights are model estimates.

## Over finishes

A Bey must clear the rail, pass between the side posts and cross the diagonal mouth of the pocket by its full radius. The side entrances use the same coordinates as the visible trays. A direct exit after stadium contact counts even without an earlier clash. In Player mode, a collision or exit before both Beys have touched the stadium calls for a fresh launch.

## How the CPU plays

| Level | Power | Strategy |
| --- | --- | --- |
| Rookie | 5,600 RPM | Picks a random legal launch from 20 guide tactics. |
| Skilled | 7,000 RPM | Samples strong plans for this stadium and type matchup. |
| Expert | 8,400 RPM | Anticipates a repeat of your last opening and tests counters while the round plays. |

The CPU commits to a launch when you press **Launch**. Try changing your approach after it learns a pattern. The simulator applies the same physics and scoring to both players.

The strategy combines Spinfield’s launch guide, rally and win picks, power bands and five counter tables with **15,360 simulated rounds** on the current standard stadiums. Each of the 20 tactics faces 24 trials for each of 16 ordered type matchups on two fields. Defense uses the new trials because the original tables covered Attack, Stamina and Balance. We give a small preference to upright openings for Stamina and Defense and rail approaches for Attack. For background, see [launch techniques](https://bbxarena.com/blog/launch-techniques) and [Flat bit strategy](https://www.beybxdb.com/parts-system-guide/parts/bit/flat).

Expert runs a background worker with independent starting phases. It narrows the field from 20 candidate plans to eight and then four. A new round uses the latest completed pass or the guide ranking. The CPU checks for overlapping start positions but never uses your upcoming aim or the actual battle seed. A change of stadium or Bey clears its memory.

## Run locally

Serve the static directory over HTTP, then open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --directory dist
```

The browser needs WebGL. The static files include the runtime dependencies. To run the simulation checks with a recent Node.js release, use the following command.

```sh
node verify.mjs
node tools/test-live.mjs
```

### CPU checks

Run `node tools/test-cpu.mjs` for roster and launch checks. Use `node tools/check-counter.mjs` for a paired comparison of random guide launches, the guide policy and the full Expert search. This narrow benchmark gives both players equal power and repeats a known opponent opening. It measures counterplay under that assumption. Run `node tools/train-cpu.mjs` to regenerate `dist/cpu-data.mjs` from the playbook and simulation.

## Burst finishes

A hit can turn the ratchet relative to the blade. A partial slip can spring back. If the lock opens, the solver tracks the gap between the blade and the lower assembly. The opponent earns two points when the parts separate. A finish on an earlier physics step takes precedence. Opposing finishes on the same step give a scoreless draw. In Player mode, contact before both Beys touch the stadium calls for a fresh launch. See the [official rules](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation.pdf).

[Measured part masses](https://www.beybase.com/beyblade-part-weights-database/) and [small-sample burst tests](https://www.beybase.com/bx-15-leon-claw-beyblade-review/) are available. Those tests report outcomes rather than a torque curve. The 25° lock travel, 1 mm clearance and fraction of spring energy driving separation are estimates. The model keeps the bit attached to the ratchet. Independent bit ejection and real-world burst rates remain unverified. Motion after the decision illustrates the finish and has no effect on scoring.

## Model and assets

The solver uses a fixed time step of 1/4800 second. The simulation approximates contact, spin loss, rail engagement and burst mechanics. The larger bowls and high RPM settings are experimental. Read **Model notes** in Lab for assumptions and references. Older study tables in the guide predate the revised rail. The floor comparison uses the updated returns.

This is an independent fan project. Product names identify the modeled parts. The Three.js and Barlow license files are in `dist/`. The included audio is separate from those licenses.
