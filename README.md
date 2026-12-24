# Kit's Dinoworld

A 3D browser game for children: explore a dinosaur island, collect eggs, feed dinosaurs and ride them, find alien technology, and make friends with a megalodon.

## Play

Play online at https://alexrabarts.github.io/kits-dinoworld/, or run `just run` and open http://localhost:8124. The page loads three.js 0.180.0 from jsDelivr, so it needs an internet connection. On a tablet, use "Add to Home Screen" for a full-screen game.

| Action | Tablet | Keyboard and mouse | Gamepad |
|---|---|---|---|
| Move or steer | Left thumb | Arrow keys or WASD | Left stick |
| Look round | Drag on the right side | Drag with the mouse | |
| Zoom | Pinch | Mouse wheel | |
| Jump, or go fast when riding or swimming | Jump / Fast button | Space or Shift | A |
| Swim or fly up and down | Up and Down buttons, or the stick | Up and down keys | Left stick |
| Feed, ride, use | Tap, or the action button | E | Y |
| Get off | Get off button | Q | B |
| Zap | Zap button | F or click | X |
| Dino book | Book button | B | |
| Pause / mute / invert up and down | Buttons | P / M / I | |

## Play together

Two devices can share one island. On the first, press **Play together**, then **Start a game**. On the second, press **Play together** and type the six-letter code, or open the link that **Send the link** makes. Eggs, friends and story steps are shared. The game saves on the first device only.

There are no names and no chat. The two devices connect directly to each other, so each can see the other's IP address. The public [PeerJS](https://peerjs.com) service introduces them, and nothing contacts it until someone starts or joins a game. Some school, office and mobile networks block direct connections; the same home Wi-Fi is the safest choice.

## The story

1. Find eggs, then feed a dinosaur to make a friend. At level 2 you can ride your friends.
2. Find the alien device in the old temple and call the mother ship.
3. Follow its light beams to five pieces of alien technology, in the jungle and under the sea. They give every friend lasers.
4. Zap space rocks. Dodge T. rex, feed it when it is dizzy, then do the same for the megalodon.

Hunters charge, miss and get dizzy. Feed them then. Level 3 unlocks most hunters, level 4 T. rex and level 5 the megalodon. The game saves in the browser.

The animals lived at different times. Most are from the Late Cretaceous. Megalodon lived long after the dinosaurs, and its fact card says so.

## Code

- `js/water.js`: one light model for air and sea. Every lit material goes through `uw()`.
- `js/post.js`: light shafts, sun rays, ambient occlusion, bloom and the colour grade.
- `js/beasts.js`: the animals. `SPECIES` holds their shape, colours, size, behaviour and facts.
- `js/hero.js`, `js/world.js`, `js/alien.js`, `js/fish.js`: the hero, the island and sea, the alien story and the small fish.
- `js/main.js`: input, rules, camera, HUD and saving. `GOALS` and `LEVELS` set the order and pace.
- `js/net.js`: two-player games. One player moves each animal at a time; progress only grows, so it merges in any order.
- `js/audio.js`: synthesised sound and spoken goals.

There are no model, texture or sound files. Render scale drops by itself on slow devices.

## Test

`just test` checks the syntax. To play the story automatically, run this in the browser console:

    await import('./bot.js').then(m => m.run())
