# Spinfield

**[Play Spinfield on GitHub Pages](https://osmansiddiquer.github.io/Spinfield/)**

Spinfield is a 3D spinning-top simulator. Choose Xtreme or Infinity, set your launch and battle live. The default speed is **0.5×**. Choose any of the five speeds from 0.1× to 2× during play.

## Play

The public site opens in Player mode with two different random stock Beys. **Shuffle** redraws both. **Pick Bey** lets you choose from the 12 stock combinations. The finish locks the score and match clock. The arena stays active for three seconds of real time before the controls return. The surviving Bey continues independently, with the eliminated Bey and loose pieces excluded from subsequent contacts. Keep your previous settings or edit them, then press **Launch** to start the next round. Both sides are limited to **8,500 RPM** and a **3 ft (914.4 mm)** release height above the local floor.

- **Friend** starts a private online series. Choose a stadium, click **Create link**, then **Copy link** and send it to one friend. Keep the tab open. Your friend clicks **Join series**. Each player sees the other’s Bey and can change their own Bey and launch before each game. Press **Ready** to commit, or **Unlock** to edit while waiting.
- **2P** lets two people set up their launches on one device. Each player can adjust RPM, tilt, release speed, placement and aim.
- **CPU** puts you on the left as P1. Choose a difficulty on the right and press **Launch**. The CPU keeps its launch private until the battle starts.
- **[Lab](https://spinfield-x-lab-74.prosperouscello32.chatgpt.site/lab/#lab)** is also available locally on `main`. Review replays, customize parts, stadium geometry, traction and rail grip, run batches, or explore the Guide. Try **Examples → Infinite Dash** to inspect the rail returns in slow motion.

### Online series

Each decisive game counts as one win regardless of finish type. Six wins take the series. A 5–5 split is a tie. Draws, restarts and overlapping placements repeat the game. Refresh the same tab to resume. Leaving closes the room, and invitations expire six hours after creation.

GitHub Pages serves the Player interface. The Spinfield Lab server stores two seats, selected builds, current releases and the score. It withholds the other launch until both players commit. Both browsers then receive the releases and a common seed to simulate the battle live. The interface hides the opposing settings. If the two winner reports disagree, the game repeats without a point. This is for friendly games and relies on both players reporting the result.

Changing your Bey clears the other player's Ready status. Selecting the same Bey keeps it. A delayed Ready click for the previous matchup is rejected. After the three-second finish, Friend shows a slow-motion replay from a second camera. Choose **Skip replay**, Space or Escape to skip on your screen. In CPU and local 2P, choose **Replay** after the finish. The replay reads recorded positions and cannot score again.

### Match history and data

Spinfield saves each online attempt when both launches lock. The archive contains the stadium, builds, both full release configurations, seed, solver version, start time and outcome. A game can remain unconfirmed if a browser disconnects. The archive outlives the room and excludes the invitation and seat credentials. Local 2P and CPU matches stay on the device.

After the series ends, choose **Lab** on the score bar or **Friend → Past series in Lab**. If you stop early, use **Leave series** before closing the tab. The browser remembers up to 50 review links. Keep them private. Anyone with a review link can see both launches. Games played before recording began cannot be recovered from a score.

In the Lab choose **Examples → Match history**. **Replay** runs the original Player rules and seed. Open **Model notes** to see whether the winner, finish and exact solver tick match. **Load settings** copies the releases into the editable Lab. **Save JSON** exports the series without access codes. Use **Import JSON** to open it on another device.

Run `node tools/analyze-games.mjs series.json > games.jsonl` for one row per reproducible game with both launches, impacts, self-exits, gear engagements, dashes and body contacts. The winner field uses 0 for P1, 1 for P2 and −1 for draws and restarts. The tool skips unverified results and reports them on standard error. Solver changes can alter a trajectory, so keep the matching code revision with any dataset.

Run `node --test rooms/test.mjs` with Node 22.13+ for room tests. For local development, serve the files in `dist/` and route `/api/*` on the same origin to `node rooms/dev.mjs` on port 9797. The deployed Worker uses `handleRooms` from `rooms/api.mjs` and a D1 binding named `DB` with the migrations in `rooms/0000_rooms.sql` and `rooms/0001_games.sql`, applied in order.

## Petal Flat · Lab prototype

In the [Lab](https://spinfield-x-lab-74.prosperouscello32.chatgpt.site/lab/#lab), choose **Edit Bey → Bit → Petal Flat (PF) → Apply both**. This Attack bit has a 4.2 mm diameter running ring, a 1 mm raised stack and 12 teeth. Its mass (2.33 g), traction coefficient (0.46) and spin loss are design estimates. The contact model uses the existing circular tip approximation. The narrower inner edge is visual detail. The bit has no steering, opponent tracking or special launch settings.

The table below records trials from before live rim contact. Run `node tools/check-petal.mjs 240 F PF` for a fresh comparison on the installed solver. They vary the launch and rotate through Dran Sword, Phoenix Wing and Dran Buster. Opening speed is the mean over up to two seconds of solo movement. A flower-like run requires three returns from outside 80 mm to within 24 mm of center, approaching from directions separated by more than 60° during seconds 6–18. The battle test starts Knight Shield or Knight Lance at center and lets it move. It counts separate hits at least 0.1 s apart from second four onward while the defender is within 55 mm of center.

| Stadium | Bit | Opening speed | Flower-like runs / 240 | Late center hits | Rounds with 2+ such hits |
| --- | --- | ---: | ---: | ---: | ---: |
| Xtreme | Flat | 1.47 m/s | 85 | 55 | 13 |
| Xtreme | Petal Flat | 1.37 m/s | 138 | 93 | 26 |
| Infinity | Flat | 1.16 m/s | 62 | 38 | 4 |
| Infinity | Petal Flat | 1.11 m/s | 76 | 56 | 10 |

Petal Flat stayed in play longer in those trials. On Xtreme, late center hits increased from 0.17 to 0.21 per second of play after four seconds. On Infinity, they were 0.13 and 0.12 respectively. Repeated center attacks remain sensitive to the stadium, launch and collisions.

## Player and Lab contact model

Open [the physics Lab](https://spinfield-x-lab-74.prosperouscello32.chatgpt.site/lab/#lab) or add `#lab` to the local address. Player, the CPU search and manual Lab launches use **Rigid body**. Select **Classic** to compare the same release, including the initial blade angles. Historical examples and batch studies still use Classic. The round log under **Model notes** shows signed lean toward the rail, tooth overlap and tangential slip at each initial engagement. CSV exports identify the solver.

The rigid-body model treats each assembled top as an axisymmetric rotor with an internal ratchet degree of freedom. It estimates the center of mass and transverse moment of inertia from component masses and heights. A contact impulse **J** at offset **r** changes angular momentum by **r × J**. The orientation stays continuous. Between impulses the axis rotates about angular momentum at a rate determined by transverse inertia. The model has no specified time for tilt to recover.

The solver rotates the blade and ratchet hulls separately and samples the bowl under their support vertices. A protruding lobe can strike as it rotates. A receding one receives no impulse. Supports within 0.01 mm of the deepest point can share the load with each other or the tip. Each impulse acts on the part that made contact and respects the ratchet stop. The gear and Disc Ball skirt use circular approximations. Rolling resistance uses estimated deformation lengths of 0.05 mm for the blade and 0.12 mm for the lower body.

Run `node tools/test-floor.mjs` to compare hull support with the detailed mesh, check impact direction and energy, and test simultaneous support and both stadium sizes. After changing the geometry, regenerate the hulls with `python tools/build-floor.py` using SciPy. Convex hulls are exact for the sampled vertices on a plane. A curved surface or a groove can touch between vertices. The drawn parts are estimates of real products.

Floor contact uses slip at the contact point. The tilted gear's pitch cylinder must intersect the vertical range of the rack teeth under compression to transmit drive. The impulse acts off center and can change tilt. The dimensions follow the rendered proxies. Contact uses an averaged tooth surface, so individual tooth phase, local flex, wear and skips are unresolved. The collision search samples horizontal directions and approximates vertical overlap. Restitution, friction, rolling loss, rack coupling and spin stoppage remain estimates. The rigid-body solver omits the scripted rail-release kicks or the special hop from Classic.

An Over attempt can strike a post and continue or rebound. The two posts bound a finite opening. The tray has its own floor. The model ends a round when the whole blade clears the mouth, assuming it cannot return after that. It does not simulate a bounce back from deep inside a pocket.

### Scaling the stadium

The Lab scales the clear guard, end panels and launch opening with the stadium diameter. At normal steepness, the underside of the circular lip rises from 100 to 600 mm above center on Xtreme and from 106 to 636 mm on Infinity as the scale increases from 1× to 6×. The opening stays clear. Changing steepness moves the cover with the rim. Its feet stay on the shell, and the gear teeth and Beys retain their physical heights.

### Spin, recovery and escape

A Spin finish requires the original direction of rotation to reach zero, following [Takara Tomy's rules](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation_en.pdf). The first solver step that reaches or crosses zero records the stop. A lean of 48° or even a scrape along the bowl can now lead to a recovery. The rigid solver checks support at the bit, gear, ratchet, blade and cap. It applies the floor impulse at the contact point, so normal force and sliding friction can change the tilt and spin. After a stop the body can continue rocking with its remaining transverse angular velocity.

The rack has a vertical face, a bevel and a top surface. Rail contact uses the rotating blade and ratchet hulls and the Disc Ball skirt. A skirt impact can lift a Bey without a gear engagement. The ring dimensions and bevel are estimates. A Bey clearing the rack can still strike the outer cover. Run `node tools/test-rail.mjs` to check contact selection, clearance, energy and finish replay timing in both stadiums.

The model checks the low side of the blade against the rail and uses the tilted crown normal when another top lands on it. It also checks the stadium shroud and circular launch lip. A Bey that clears the opening can fall back into play. Spinfield calls a no-point restart when an airborne Bey clears the outer guard outside the pockets. This is an automatic approximation of a judge's decision.

### Reproducing the checks

Run `node tools/test-rigid.mjs` for free rotation, isolated impulses, rail engagement, repeatability and pocket checks. Run `node tools/test-roll.mjs 264` for contact, recovery, precession and two passes over all 132 ordered pairs of different stock builds per stadium. The launch range is 5,500–8,500 RPM with 0–20° tilt. Each stadium also has a separate 55° recovery test.

In a controlled test on a flat, frictionless surface with a point tip at 12° lean, the measured precession over one second differed by at most 0.66% from the integral of the [fast-top estimate](https://openstax.org/books/university-physics-volume-1/pages/11-4-precession-of-a-gyroscope) mgℓ/(Iω) at 2,500, 4,000, 6,000 and 8,000 RPM. That comparison tests gyroscopic motion in a simple limit. It cannot establish the accuracy of a collision or exit rate.

The following results predate the rotating blade and ratchet hulls. They compare the earlier circular rim model to its predecessor.

| Stadium | Release | Spin | Over | Xtreme | Burst | Outside restart | Early restart |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Xtreme | [Previous](https://github.com/Osmansiddiquer/Spinfield/commit/1d36ef93c55be7810b7e91cef58ba6400df8f282) | 179 | 22 | 37 | 25 | — | 1 |
| Xtreme | Live rim contact | 153 | 18 | 62 | 16 | 14 | 1 |
| Infinity | Previous | 168 | 47 | 26 | 22 | — | 1 |
| Infinity | Live rim contact | 140 | 74 | 30 | 13 | 6 | 1 |

The same launches produced 47 recoveries on Xtreme and 39 on Infinity, counting at most one per round. A recovery here means the same Bey exceeded 0.84 radians of lean and later returned below 0.40 radians while spinning faster than 30 rad/s. These thresholds only measure the results. The previous solver had no separate outside restart category.

The contact surfaces are approximate. The assembly uses circular support rings, the guard uses panels and a radial cross-section, and the friction and restitution coefficients are estimates. The solver has no target exit rate. No matched physical trials establish how often real Beys would leave either arena.

## Player tilt through contact

The launch tilt and direction set the initial spin axis. A collision changes its turning rate according to the impulse, contact height and remaining spin. The axis keeps moving through the impact and any hop that follows. Later hits can increase, redirect or reduce the lean. The solver accounts for the one-way stop in the ratchet when calculating the rebound. It solves the gear drive and wall reaction together so that an off-center drive impulse cannot push the contacting point back into the wall.

## Over finishes

A Bey must clear the rail, pass between the side posts and cross the diagonal mouth of the pocket by its full radius. The side entrances use the same coordinates as the visible trays. A direct exit after stadium contact counts even without an earlier clash. In Player mode, a collision or exit before both Beys have touched the stadium calls for a fresh launch.

## How the CPU plays

| Level | Power | Strategy |
| --- | --- | --- |
| Rookie | 5,600 RPM | Picks a random legal launch from 20 guide tactics. |
| Skilled | 7,000 RPM | Chooses from the top three ranked legal openings. |
| Expert | 8,400 RPM | Tests counters to your two most recent openings while the round plays. |

The CPU commits to a launch when you press **Launch**. Try changing your approach after it learns a pattern. The simulator applies the same physics and scoring to both players.

Skilled and Expert rank 24 openings using **9,216 simulated battles** with the earlier rim and guard solver. The live search uses the current floor model. Each of the 12 stock Beys tries every opening against 16 opponent releases in each stadium. In a trial every candidate faces the same release and starting blade angles. Wins are worth four plus the finish points, losses cost the same, draws score zero and restarts cost three in the ranking. The ranking gives more weight to trials with the same stock build, bit type and opponent type. Expert also accounts for the last observed opening.

Expert runs a background search with independent starting angles. It reports a first pass after six candidates, tests the remaining legal candidates, then narrows the field to eight and finally four. When two releases are available it checks the older one in two of seven passes. A new round uses the latest completed ranking, with the trained policy available immediately. The CPU checks the current launch position only for overlap. It cannot see your next aim, tilt, speed or the battle seed. A change of stadium or Bey clears its memory.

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
node tools/test-ceiling.mjs
```

### What the collision checks establish

The tests compare head-on impacts with the closed-form solution for unequal masses. They check reversed body order, torque direction above and below the center, and contact separation. Another 2,388 randomized closing impacts check conservation of linear and angular momentum, the restitution condition and the kinetic energy bound. An additional 2,394 blade and ratchet impacts check the actual contact speed after applying the joint constraint. A sweep of 1,323 gear contacts checks the post-impact normal speed at the tilted pitch circle.

The restitution check compares the measured separation speed with the specified fraction of the closing speed. It verifies that the implementation honors the coefficient. It cannot tell us the coefficient for a physical part.

### CPU checks

Run `node tools/check-openings.mjs` to evaluate launch selection over 576 trials across both stadiums. To compare against another release, pass the path to its `dist/opponent.mjs` as the first argument. The simulation uses identical opponent launches, CPU power and starting phases across releases. Skilled chooses without history. Expert receives a classification of a repeated launch but no background search results. This measures the policy available when a player starts the next round immediately.

The matched opening test compared this release to [the prior CPU](https://github.com/Osmansiddiquer/Spinfield/commit/1cdc9fe7c718d4457409ad62172e07de61d63dd2) on 144 launches per row. A self-exit counts when the CPU enters a pocket before any clash. The results describe this sample of launches and seeds. They do not predict the win rate against a human.

| Stadium | Difficulty | Previous wins | New wins | Previous self-exits | New self-exits |
| --- | --- | ---: | ---: | ---: | ---: |
| Xtreme | Skilled | 67 | 66 | 0 | 3 |
| Xtreme | Expert | 58 | 70 | 4 | 0 |
| Infinity | Skilled | 61 | 77 | 10 | 6 |
| Infinity | Expert | 66 | 70 | 8 | 1 |
| Both | Overall | 252 | 283 | 22 | 10 |

Run `node tools/test-cpu.mjs` for roster and launch checks and `node tools/test-replies.mjs` to verify the background search on both stadiums. Use `node tools/check-counter.mjs` for a paired comparison of random guide launches, the trained policy and the full Expert search. This narrow benchmark gives both players equal power and repeats a known opponent opening. It measures counterplay under that assumption. Run `node tools/train-cpu.mjs` to regenerate `dist/cpu-data.mjs` from the playbook and simulation.

## Burst finishes

A hit can turn the ratchet relative to the blade. A partial slip can spring back. If the lock opens, the solver tracks the gap between the blade and the lower assembly. The opponent earns two points when the parts separate. A finish on an earlier physics step takes precedence. Opposing finishes on the same step give a scoreless draw. In Player mode, contact before both Beys touch the stadium calls for a fresh launch. See the [official rules](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation.pdf).

[Measured part masses](https://www.beybase.com/beyblade-part-weights-database/) and [small-sample burst tests](https://www.beybase.com/bx-15-leon-claw-beyblade-review/) are available. Those tests report outcomes rather than a torque curve. The 25° lock travel, 1 mm clearance and fraction of spring energy driving separation are estimates. The model keeps the bit attached to the ratchet. Independent bit ejection and real-world burst rates remain unverified. Motion after the decision illustrates the finish and has no effect on scoring.

## Model and assets

The solver uses a fixed time step of 1/4800 second. The simulation approximates contact, spin loss, rail engagement and burst mechanics. The larger bowls and high RPM settings are experimental. Read **Model notes** in Lab for assumptions and references. Older study tables in the guide predate the revised rail. The floor comparison uses the updated returns.

This is an independent fan project. Product names identify the modeled parts. The Three.js and Barlow license files are in `dist/`. The included audio is separate from those licenses.
