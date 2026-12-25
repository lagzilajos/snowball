# Snowball Chaos: design

**Why:** a quick, silly snowball fight to play with friends on one keyboard, or alone against waves of bots.

**Asked for:** two sides; pick up and throw snowballs; hits knock players down when it isn't 1v1; shovel for walls
and for a pile beside you; 1v1 on one keyboard with throws going at the opponent; dash to dodge; solo waves
(1 bot, then 1 stronger, then 2, 3, 4...) that get faster and more accurate; 3 hearts that regenerate;
upgrade cards between waves (quicker dash, faster pickup, ...). Online with cursor aim came on 2026-12-25 (see README).

**Our calls:** seen from above, with a middle line nobody crosses. Carry 3 snowballs; piles refill faster.
1v1: one hit wins a round, first to 5. 2v2: teammates revive you; both down loses the round; bots fill spots.
Shared keyboard throws auto-aim and curve when moving. Solo aims with the mouse (same as online will).
Hold throw = farther. Dash cannot be hit. Pick 1 of 3 cards. Chaos: giant snowballs, ice, blizzards.

**Not in this version:** phones/touch, accounts.

**Approaches considered:** plain browser canvas (picked: opens by double click, nothing to install);
a game library such as Phaser (more than needed); a downloadable engine game (harder to share and to put online).
The rules live apart from drawing and take plain inputs, so an online server can run them later.

**Added later (asked for):** pixel art with four-way characters; the dash is a belly dive with a moment to get up;
new menus and cards; boss waves; more cards; 3 maps with hideouts; walls that lose a bite where they are hit.
Our calls: a boss every 5th wave (Big Frosty, The Yeti, The Ice King), gold cards only from bosses, solo changes map
after each boss, hideouts can be destroyed too so nobody can hide forever.
