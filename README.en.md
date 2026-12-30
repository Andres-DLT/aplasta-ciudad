# Aplasta Ciudad

[Open the live site](https://andres-dlt.github.io/aplasta-ciudad/) · [Documentación en español](README.md) · [Portfolio](https://andres-dlt.github.io/?lang=en)

Explore how the location of a hit changes the way a city block collapses.

## Try it

Choose a monster and hit a building near its base. Restart the same scene and aim higher. Compare which floors lose support and how much remains standing.

## How it works

Buildings consist of smaller pieces, so removing a support changes what can remain upright. That gives players a reason to plan their target. The game logic and campaign data can be inspected separately.

## Verify locally

With Python 3, run `python -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000 in a WebGL browser. Repeat the comparison with the same character and level. See the browser checks below for further scenarios.

## Read the source

- [`game.js`](game.js)
- [`campaign.js`](campaign.js)
- [`pruebas/`](pruebas/)
