# Spinfield

**[Play Spinfield on GitHub Pages](https://osmansiddiquer.github.io/Spinfield/)**

Spinfield is a 3D spinning-top simulator. Choose Xtreme or Infinity, set your launch and battle live. The default speed is **0.5×**. Choose any of the five speeds from 0.1× to 2× during play.

## Play

The public site opens in Player mode with two different random stock Beys. **Shuffle** redraws both. **Pick Bey** lets you choose from the 12 stock combinations. The finish locks the score and match clock. The arena stays active for three seconds of real time before the controls return. The surviving Bey continues independently, with the eliminated Bey and loose pieces excluded from subsequent contacts. Keep your previous settings or edit them, then press **Launch** to start the next round. Both sides are limited to **8,500 RPM** and a **3 ft (914.4 mm)** release height above the local floor.

- **2P** lets two people set up their launches on one device. Each player can adjust RPM, tilt, release speed, placement and aim.
- **CPU** puts you on the left as P1. Choose a difficulty on the right and press **Launch**. The CPU keeps its launch private until the battle starts.
- **Lab** is available in the local build on `main`. Review replays, customize parts, stadium geometry, traction and rail grip, run batches, or explore the Guide. Try **Examples → Infinite Dash** to inspect the rail returns in slow motion.

## Petal Flat · Lab prototype

In the [Lab](https://spinfield-x-lab-74.prosperouscello32.chatgpt.site/lab/#lab), choose **Edit Bey → Bit → Petal Flat (PF) → Apply both**. This Attack bit has a 4.2 mm diameter running ring, a 1 mm raised stack and 12 teeth. Its mass (2.33 g), traction coefficient (0.46) and spin loss are design estimates. The contact model uses the existing circular tip approximation. The narrower inner edge is visual detail. The bit has no steering, opponent tracking or special launch settings.

Run `node tools/check-petal.mjs 240 F PF` to reproduce the matched trials for each stadium. They vary the launch and rotate through Dran Sword, Phoenix Wing and Dran Buster. Opening speed is the mean over up to two seconds of solo movement. A flower-like run requires three returns from outside 80 mm to within 24 mm of center, approaching from directions separated by more than 60° during seconds 6–18. The battle test starts Knight Shield or Knight Lance at center and lets it move. It counts separate hits at least 0.1 s apart from second four onward while the defender is within 55 mm of center.

| Stadium | Bit | Opening speed | Flower-like runs / 240 | Late center hits | Rounds with 2+ such hits |
| --- | --- | ---: | ---: | ---: | ---: |
| Xtreme | Flat | 1.47 m/s | 85 | 55 | 13 |
| Xtreme | Petal Flat | 1.37 m/s | 138 | 93 | 26 |
| Infinity | Flat | 1.16 m/s | 62 | 38 | 4 |
| Infinity | Petal Flat | 1.11 m/s | 76 | 56 | 10 |

Petal Flat stays in play longer. On Xtreme, late center hits increased from 0.17 to 0.21 per second of play after four seconds. On Infinity, they were 0.13 and 0.12 respectively. Repeated center attacks remain sensitive to the stadium, launch and collisions.

## Player and Lab contact model

Open [the physics Lab](https://spinfield-x-lab-74.prosperouscello32.chatgpt.site/lab/#lab) or add `#lab` to the local address. Player, the CPU search and manual Lab launches use **Rigid body**. Select **Classic** to compare the same release, including the initial blade angles. Historical examples and batch studies still use Classic. The round log under **Model notes** shows signed lean toward the rail, tooth overlap and tangential slip at each initial engagement. CSV exports identify the solver.

The rigid-body model treats each assembled top as an axisymmetric rotor with an internal ratchet degree of freedom. It estimates the center of mass and transverse moment of inertia from component masses and heights. A contact impulse **J** at offset **r** changes angular momentum by **r × J**. The orientation stays continuous. Between impulses the axis rotates about angular momentum at a rate determined by transverse inertia. The model has no specified time for tilt to recover.

Floor contact uses slip at the contact point. The tilted gear's pitch cylinder must intersect the vertical range of the rack teeth under compression to transmit drive. The impulse acts off center and can change tilt. The dimensions follow the rendered proxies. Contact uses an averaged tooth surface, so individual tooth phase, local flex, wear and skips are unresolved. The collision search samples horizontal directions and approximates vertical overlap. Restitution, friction, rolling loss, rack coupling and spin stoppage remain estimates. The rigid-body solver omits the scripted rail-release kicks or the special hop from Classic.

An Over attempt can strike a post and continue or rebound. The two posts bound a finite opening. The tray has its own floor. The model ends a round when the whole blade clears the mouth, assuming it cannot return after that. It does not simulate a bounce back from deep inside a pocket.

In the rigid model a Spin finish can mean exhausted spin or a grounded tilt beyond 0.84 radians (about 48°). The solver stores zero spin at elimination. This tilt cutoff is an approximation. The [official rules](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation_en.pdf) require the original spin to stop. In Spinfield the label **Tip-over** identifies the tilt cutoff. After scoring, an independent body uses the last recorded spin and estimated axis velocity to roll, skid or rock back upright against the bowl. Circular sections approximate the tip, ratchet and blade. The guard and rolling resistance are estimates. The motion and music ease to a stop in three real seconds. This presentation cannot change the score.

Run `node tools/test-roll.mjs` to compare all 132 ordered stock pairings per stadium with identical launch conditions across models. In these trials the rigid model had 45 Xtreme and 44 Infinity Spin finishes whose preceding recorded speed exceeded 3,000 RPM. Classic had zero. These are simulation diagnostics. Real-world rates remain unverified.

### Reproducing the checks

Run `node tools/test-rigid.mjs` for free rotation, momentum, restitution, slip, rail contact, matched repeatability and pocket regressions. Run `node tools/check-over.mjs 264` to compare the two models with two passes over all 132 ordered pairs of distinct stock builds. Both models use the same releases, blade phases and Player restart rule. Each stadium had one early restart in the 264 trials.

| Stadium | Classic Over | Rigid body Over | Rigid body Over after contact |
| --- | ---: | ---: | ---: |
| Xtreme | 0 | 22 | 19 |
| Infinity | 3 | 47 | 38 |

These counts describe this launch distribution, with 5,500–8,500 RPM and 0–20° tilt. No frequency or outcome target is used by the solver. Neither the rates nor the detailed trajectories have been validated against real battles. The checks for momentum and collision energy apply to isolated impulses, not to positional corrections, scoring or the entire battle.

## Player tilt through contact

The launch tilt and direction set the initial spin axis. A collision changes its turning rate according to the impulse, contact height and remaining spin. The axis keeps moving through the impact and any hop that follows. Later hits can increase, redirect or reduce the lean. The solver accounts for the one-way stop in the ratchet when calculating the rebound. It solves the gear drive and wall reaction together so that an off-center drive impulse cannot push the contacting point back into the wall.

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
node tools/test-collisions.mjs
node tools/test-rigid.mjs
node tools/test-tail.mjs
```

### What the collision checks establish

The tests compare head-on impacts with the closed-form solution for unequal masses. They check reversed body order, torque direction above and below the center, and contact separation. Another 2,388 randomized closing impacts check conservation of linear and angular momentum, the restitution condition and the kinetic energy bound. An additional 2,394 blade and ratchet impacts check the actual contact speed after applying the joint constraint. A sweep of 1,323 gear contacts checks the post-impact normal speed at the tilted pitch circle.

The restitution check compares the measured separation speed with the specified fraction of the closing speed. It verifies that the implementation honors the coefficient. It cannot tell us the coefficient for a physical part. Likewise, the model still treats escape beyond the outer guard away from a pocket as blocked.

### CPU checks

Run `node tools/test-cpu.mjs` for roster and launch checks. Use `node tools/check-counter.mjs` for a paired comparison of random guide launches, the guide policy and the full Expert search. This narrow benchmark gives both players equal power and repeats a known opponent opening. It measures counterplay under that assumption. Run `node tools/train-cpu.mjs` to regenerate `dist/cpu-data.mjs` from the playbook and simulation.

## Burst finishes

A hit can turn the ratchet relative to the blade. A partial slip can spring back. If the lock opens, the solver tracks the gap between the blade and the lower assembly. The opponent earns two points when the parts separate. A finish on an earlier physics step takes precedence. Opposing finishes on the same step give a scoreless draw. In Player mode, contact before both Beys touch the stadium calls for a fresh launch. See the [official rules](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation.pdf).

[Measured part masses](https://www.beybase.com/beyblade-part-weights-database/) and [small-sample burst tests](https://www.beybase.com/bx-15-leon-claw-beyblade-review/) are available. Those tests report outcomes rather than a torque curve. The 25° lock travel, 1 mm clearance and fraction of spring energy driving separation are estimates. The model keeps the bit attached to the ratchet. Independent bit ejection and real-world burst rates remain unverified. Motion after the decision illustrates the finish and has no effect on scoring.

## Model and assets

The solver uses a fixed time step of 1/4800 second. The simulation approximates contact, spin loss, rail engagement and burst mechanics. The larger bowls and high RPM settings are experimental. Read **Model notes** in Lab for assumptions and references. Older study tables in the guide predate the revised rail. The floor comparison uses the updated returns.

This is an independent fan project. Product names identify the modeled parts. The Three.js and Barlow license files are in `dist/`. The included audio is separate from those licenses.
