# Snowball Chaos

A chaotic 2D snowball fight. Open `index.html` in a browser on a computer with a keyboard. Nothing to install.

- **Solo waves:** you against more and better bots, 3 hearts, an upgrade card after each wave, and a boss every 5th wave that pays out a gold card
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

Three maps, each with hideouts. Walls and hideouts lose a bite where a snowball hits; wood and ice last longer than snow.

## Changing things

- `js/sim.js`: the rules and basic numbers (`BASE`)
- `js/maps.js`: the maps and their hideouts
- `js/waves.js`: wave difficulty, bosses and the upgrade cards
- `js/bots.js`: how the computer players think
- `js/render.js`, `js/audio.js`, `js/main.js`: drawing, sounds, menus and controls
- `js/art.js`: the card and menu pictures, drawn with letters

Tests: `node --test`
