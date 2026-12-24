# Snowball Chaos

A chaotic 2D snowball fight. Open `index.html` in a browser on a computer with a keyboard. Nothing to install.

- **Solo waves:** you against more and better bots, 3 hearts, and an upgrade card after each wave
- **1v1:** two players on one keyboard, one hit wins the round, first to 5
- **2v2:** rivals with bot teammates, or two players together against bots

| | Solo | Player 1 | Player 2 |
|---|---|---|---|
| Move | WASD | WASD | Arrows |
| Throw (hold = farther) | Left click | F | J |
| Pick up snow (hold) | E or right click | G | K |
| Shovel (tap = wall, hold = pile) | Q | H | L |
| Dash | Space | Space | M |

Dashing is a belly dive: nothing can hit you in the air, but you need a moment to get up.

Esc or P pauses.

## Changing things

- `js/sim.js`: the rules and basic numbers (`BASE`)
- `js/waves.js`: wave difficulty and the upgrade cards
- `js/bots.js`: how the computer players think
- `js/render.js`, `js/audio.js`, `js/main.js`: drawing, sounds, menus and controls
- `js/art.js`: the card and menu pictures, drawn with letters

Tests: `node --test`
