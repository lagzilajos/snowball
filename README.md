# Snow Attack

A chaotic 2D snowball fight. Open `index.html` in a browser, on a computer, phone or tablet. Nothing to install.

- **Solo waves:** you against more and better bots, 3 hearts, an upgrade card after each wave, and a boss every 5th wave that pays out a gold card. You can own 12 different cards (5 in matches with friends). Every card has a stronger version: bring the card to its top level, own the other card it needs, and its super card comes up. The cards and the pause screen show what goes together
- **1v1:** two players on one keyboard, one hit wins the round. You choose how many points win (3, 5, 7 or 10) and whether everyone picks an upgrade card after each round. The same goes for team battles and online
- **2 vs bots:** the same waves with a bot buddy
- **Team battle (2v2, 3v3, 4v4):** two players on one keyboard against each other or together, with bots in the other places
- **Waves together:** two players on one keyboard, or 2 to 4 friends online. Everybody has their own hearts and cards, friends can pull each other up, and more players means more bots
- **Mini games:** Capture the flag (2v2, first to 3: steal their flag and bring it home while yours is there), Target shoot (45 seconds, gold targets are worth 3), Snowman smash (break theirs, guard yours) and Snow rush (most hits in 60 seconds). Alone, on one keyboard or online
- **Online 1v1 to 4v4 (up to 8 players):** everyone on their own computer, aiming with the mouse. The host gets a 4-letter code, friends type it under Join a friend. On our own site the players' browsers connect straight to each other; the free public PeerJS service only introduces them, and the host can copy an invite link. On the game's claude.ai page it uses that page's `room` feature, for signed-in people who can open it

| | Solo and online | Player 1 | Player 2 |
|---|---|---|---|
| Move | WASD | WASD | Arrows |
| Throw (hold = farther) | Left click | F | J |
| Pick up snow (hold) | E or right click | G | K |
| Shovel (tap = wall, hold = pile) | Q | H | L |
| Dash | Space | Space | M |

**On a phone or tablet:** left thumb moves, buttons on the right do the rest. Throw aims by itself; drag the button to aim. Single player and online work; the local modes need a keyboard.

Dashing is a belly dive: nothing can hit you in the air, but you need a moment to get up.

**Full screen:** use the button in the menu. On an iPhone, add the page to the Home Screen and open it from there.

Esc or P pauses. Online keeps going while your pause menu is open.

Seven maps (Pine camp, Frozen lake, Snow village, Crystal cave, Snowy farm, Mountain top, Winter fair), each with hideouts. Capture the flag has four more of its own (Icy river, Two castles, Far corners, Snow maze). With "Always changing" the field turns into the next map every 25 seconds, in the middle of the match. Walls and hideouts lose a bite where a snowball hits; wood and ice last longer than snow.

## Changing things

- `js/sim.js`: the rules and basic numbers (`BASE`)
- `js/maps.js`: the maps and their hideouts
- `js/waves.js`: wave difficulty, bosses and the upgrade cards
- `js/bots.js`: how the computer players think
- `js/render.js`, `js/audio.js`, `js/main.js`: drawing, sounds, menus and controls
- `js/touch.js`: phone controls
- `js/menu.js`: the menu tree
- `js/net.js`, `js/online.js`, `js/direct.js`: online play (`js/vendor` holds PeerJS, MIT). The host's browser runs the match and shares it about 20 times a second
- `js/art.js`: the card and menu pictures, drawn with letters

Tests: `node --test`

## License

Copyright (c) 2026 lagzilajos

Snow Attack is free software under the GNU General Public License, version 3: see [LICENSE](LICENSE). You may use, change and share it, but keep the copyright notice, and share your own version under the same license with its source code. It comes without any warranty.

PeerJS, in `js/vendor`, was made by other people and has its own MIT license: see [peerjs.LICENSE.txt](js/vendor/peerjs.LICENSE.txt).
