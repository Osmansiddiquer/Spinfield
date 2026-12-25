# Spinfield

[Play Spinfield](https://spinfield-x-lab-74.prosperouscello32.chatgpt.site/)

A browser-based 3D spinning-top simulator. Pick two stock builds or assemble custom combinations, set the launches and watch a battle in the Xtreme or Infinity stadium.

## Play

- **Player** keeps the standard stadiums and the two launch setups on screen.
- **Lab** adds bowl geometry, traction, rail grip, spiral grooves, slow motion and batch tests.
- In **Lab → Examples**, try **Infinite Dash** for a repeatable exchange or **6× Spiral Rally** for the large stadium. The shortened pink returns aim clean dashes about four degrees inward. The simulation calculates collisions from the trajectories.

## Run locally

Serve the static directory over HTTP, then open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --directory dist
```

The browser needs WebGL. The static files include the runtime dependencies. To run the simulation checks with a recent Node.js release, use the following command.

```sh
node verify.mjs
```

## Model and assets

The solver uses a fixed time step of 1/4800 second. The simulation approximates contact, spin loss, rail engagement and burst mechanics. The larger bowls and high RPM settings are experimental. Read **Model notes** in Lab for assumptions and references. Older study tables in the guide predate the revised rail. The floor comparison uses the updated returns.

This is an independent fan project. Product names identify the modeled parts. The Three.js and Barlow license files are in `dist/`. The included audio is separate from those licenses.
