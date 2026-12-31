# Kit's Dinoworld

A 3D browser game for children: explore a dinosaur island, travel through glowing caves to a volcano and a sunken city, collect eggs, feed dinosaurs and ride them, find alien technology, and make friends with a megalodon.

## Play

Play online at https://alexrabarts.github.io/kits-dinoworld/, or run `just run` and open http://localhost:8124. The page loads three.js 0.180.0 from jsDelivr, so the first visit needs an internet connection. It draws with WebGPU, and with WebGL 2 in Safari, on every iPad and iPhone, and on a browser that has no WebGPU. Add `?webgl` to the address to force WebGL.

The graphics adapt to the device. **Graphics: Auto** picks a first level from the kind of device, and then follows the frame time. When frames are late it first draws fewer pixels, then goes down a level: no grass far away, less grass close by, a smaller shadow map, no light shafts, no glow. When frames are fast it goes up again. The level that holds for 20 seconds is where the next visit starts. Press the button on the title or pause screen to fix **Low**, **Medium** or **High**.

On a tablet, use "Add to Home Screen" for a full-screen game with its own icon. After the first complete load the browser keeps a copy, so the game also starts with no internet. Games with friends still need a connection. On an iPad, the Home Screen game keeps its own saved game, apart from the one in Safari. Press **Move my game** to copy the saved game on one side and paste it on the other. It works between two devices too. Photos stay where they are.

| Action | Tablet | Keyboard and mouse | Gamepad |
|---|---|---|---|
| Move or steer | Left thumb | Arrow keys or WASD | Left stick |
| Look round | Drag on the right side | Drag with the mouse | |
| Zoom | Pinch | Mouse wheel | |
| Jump, or go fast when riding or swimming | Jump / Fast button | Space or Shift | A |
| Jump again in the air | Jump button again | Space or Shift again | A again |
| Swim or fly up and down | Up and Down buttons, or the stick | Up and down keys | Left stick |
| Ride, use | Tap, or the action button | E | Y |
| Throw food | Hold the action button or the mouth, let go on green | Hold E, let go on green | Hold Y, let go on green |
| Get off | Get off button | Q | B |
| Make the animal roar, toot or squawk | Yellow button | R | Left shoulder |
| Zap | Zap button | F or click | X |
| Open or close the camera | Camera button | T | Left trigger |
| Take the photo | Red button | E, or Space on foot | A or Y |
| Dino book | Book button | B | |
| Hear the goal again | Tap the goal | H or click the goal | |
| Pause / mute / invert up and down | Buttons | P / M / I | |

## VR

Open the game in the browser of a Meta Quest 3 and press **Enter VR**. The button shows only in a browser that says it can show VR; it is on the title and on the pause screen. You see the island through the eyes of the hero.

| Action | Controller |
|---|---|
| Move, swim, steer or fly | Left stick. You go where you look, up and down too |
| Turn | Right stick, in steps of 30 degrees |
| Run | Grip |
| Ride, use, zap | Trigger |
| Throw food | Hold the trigger, point at the mouth, let go on green |
| Jump, or go fast when riding or swimming | A |
| Call a friend, or get off | B |
| Hear the goal again, or roar | X |
| Pause | Y |
| Dino book | Press the left stick |

In a menu, point with a hand and press the trigger. With no controllers, hold a pinch with the left hand to go, and tap with the right hand to act. Film scenes stand still and cut with a short blink. The edges go dark when you move fast, which helps against feeling sick; the pause screen can turn that off. Photos, typing a name or a room code, and **Move my game** need the normal screen: do these first, then enter VR.

## Play together

Up to four devices can share one island. On the first, press **Play together**, then **Start a game**. On each of the others, point the camera at the QR code and open the link, then press **Join**. You can also press **Play together** and type the six-letter code, or open the link that **Send the link** makes. The first player is Kit. The second player is a girl, a little taller, with brown ringlets. The third is a boy with a blue shirt and dark hair, and the fourth is a girl with a purple shirt and red ringlets. Each has an arrow over the head in their own colour. Friends can join or leave at any time, but the game ends when the first device leaves. Eggs, friends and story steps are shared. The game saves on the first device only.

Two players can ride one animal. The first one steers. The second one presses **Ride behind your friend**, sits behind, and can look round, zap and make the animal roar. When the first one gets off, the second one steers. Flyers and swimmers never stand still, so press **Pause**, then **Go to my friend** (or the colour of a friend), to get on one from anywhere. Nobody can sit behind on the mother ship or the robot T. rex.

There are no names and no chat. Every device connects directly to the first one, which passes messages on, so these two can see each other's IP address. On one Wi-Fi network the game data stays on that network. The internet is only needed to load the game and to join: the public [PeerJS](https://peerjs.com) service matches the code, and nothing contacts it until someone starts or joins a game. Some school, office and mobile networks block direct connections; the same home Wi-Fi is the safest choice.

## Making friends

Stand near an animal and it turns to face you. Hold the button to aim. A ring marks its mouth, and turns green when the mouth is open and the aim is right. Let go then. Slide your finger to move the aim.

- A catch fills one heart. A miss is not a failure: the animal eats the food from the ground, for half a heart.
- Each kind has a favourite food, which counts double. Ferns, melons, fish and meat lie near the animals, and you can carry six of each.
- The second animal of a kind trusts you twice as fast.
- Some animals are different. A Velociraptor runs around you and leaps for the food. An Alamosaurus must lower its head first. T. rex roars as it opens its mouth.

The first ride on each kind of animal is a wild one. It bucks, and you slide to one side. Push the other way, and stay in the green part until it is calm. A fall costs nothing: climb on again, and the next try is easier. After that, every animal of that kind lets you ride.

## The baby camp

Eggs hatch. At 3, 6, 9, 12, 16, 20, 24 and 32 eggs a baby comes out, and you choose its name. The babies live in a camp near the start. Two of them can walk with you, and they fetch favourite foods. A name tag with a leaf or a piece of meat means that the baby is hungry. After four meals it is grown up. The names stay on the device: the other player never gets them.

## Photos

Open the camera and look for an animal. A photo gets one to three stars: get near, put the animal in the middle with its head in the picture, and wait until it looks at you or does something. The dino book keeps the best photo of each kind, on the device only.

## The story

1. Find eggs, then throw food to a Triceratops to make a friend. At level 2 you can ride your friends.
2. Find the alien device in the old temple and call the mother ship.
3. Follow its light beams to five pieces of alien technology, in the jungle and under the sea. They give every friend lasers.
4. Zap space rocks.
5. Go on the journey. Walk through the glowing cave to the volcano land. Find the fire temple and climb the path to the crater. Dive into the lagoon and swim through the sea cave to the sunken city. It is dark there. Archelon knows the way, but it is hungry: ride it, follow the smell to five red ammonites, then catch the golden one. Its star light makes the star stones shine. The city's pyramid, stone heads and crashed star ship hide three star stones. With all five stones, the star gate opens and leads home.
6. Dodge T. rex, feed it when it is dizzy, then do the same for the megalodon.
7. Fill the dino book with all 16 kinds. The finale starts: a parade on the beach, a flight in the mother ship, a rock storm, and a crystal cave with a giant egg. The secret dinosaur that hatches grows up, and can run, swim and fly.
8. Beat the robot Pterodactyl in the air. Fly on Kitosaurus or Quetzalcoatlus and zap its engines, then the light on its tail, then its head. When it gets behind you, go fast or turn away. When it is beaten, it turns good and flies with you.
9. Beat the last boss: a huge robot T. rex. Zap its cannons, then its chest, then its head. Your friends come to help for the last part. When it is beaten, it turns good and you can ride it.

The star gate then works both ways. A second sea cave also joins the sunken city to the home sea, once a megalodon has broken the rocks in it. After the journey, flyers can go over the mountains. Lava hurts, but it always throws the player back out.

When the story is finished, three races open: one on land, one in the sea and one in the sky. Ride an animal of the right kind to the start and go through the rings against the clock. The game keeps the best time and the stars for each race. With friends, **Race your friends** at the start asks everybody. **Join the race!** puts them on a free animal at the start. The race starts when all have answered, or with **Start now**, and the best time wins.

**Things to wear** in the dino book opens the hats and the colours for the hero and the babies. Eggs and photos with three stars unlock more of them. A friend who plays along sees the clothes of the hero.

Hot springs in the volcano land bubble, then blow a jet of steam. Stand in the jet on foot and it throws the hero into the air, with no harm done.

On foot, the **Call** button (key C) brings a friend to the hero: the one that the story needs now, or the last one ridden.

Other baddies: egg thieves (zap or catch them), a giant crab that sleeps under the beach, and robot sharks in deep water. None of them can take away eggs or friends that you already have.

Things to zap, once the lasers are on and the player is riding: space rocks, crystals, robots, a golden comet (three hits) and cavemen. Cavemen with red paint throw spears at friendly dinosaurs. Cave people with flowers are friends: zap one and you get told off, and the lasers stop for three seconds.

Hunters charge, miss and get dizzy. Feed them then. Before the story makes a hunter ready to be a friend, it rests longer between attacks. Level 3 unlocks most hunters, level 4 T. rex and level 5 the megalodon. The game saves in the browser. A saved game from before the journey still loads: it goes on the journey next, then skips the steps that are done. A finished game gets the ammonite hunt before the last eggs, in the home sea or the sunken city.

The animals lived at different times. Most are from the Late Cretaceous. Megalodon lived long after the dinosaurs, and its fact card says so.

## What each animal can do

Animals become ready to be friends one kind at a time, as the story needs them. Each kind opens something that no other can. A sign with a picture shows which animal to bring.

| Animal | Ability | Opens |
|---|---|---|
| Triceratops | Pushes rocks | The old temple |
| Parasaurolophus | Toots a song | The singing stones |
| Alamosaurus | Reaches high | The tall tower |
| Ankylosaurus | Smashes with its tail | The glowing cave |
| Pachycephalosaurus | Breaks walls | The fire temple's star stone |
| Velociraptor | Jumps over lava | The path up the volcano |
| Archelon | Swims past jellyfish | The sea cave |
| Elasmosaurus, Xiphactinus, Cretoxyrhina | Lifts, races, bites | One star stone each in the sunken city |
| Quetzalcoatlus | Flies | Sky Rock. It comes after the journey, so nobody can fly past the story |
| T. rex, Carnotaurus, Spinosaurus, Mosasaurus | Roars, charges, digs, opens clams | One hidden egg each |
| Megalodon | Breaks the biggest rocks | The second sea cave, and a hidden egg |

## Code

- `js/water.js`: one light model for air and sea. Every lit material goes through `uw()`.
- `js/textures.js`: loads the pictures of grass, forest floor, sand, rock, bark, scales, ripples and leaves, and gives them to the graphics chip. `guard()` reads them back and sends wrong ones again: at the start, after the chip resets, and when the game comes back to the screen.
- `tex/`: those pictures, and `bake.js`, which draws them. After a change to `bake.js`, run `just textures` and then `just stamp`. The game must not draw them itself: slow chips drop the heavy steps, and a reset loses the result.
- `js/quality.js`: the graphics levels, the rules that move them and the first level for each kind of device. It has no DOM and no three.js, so `tests/quality.test.mjs` runs it against made-up devices. On WebGPU the number of samples stays the same until the page loads again.
- `js/post.js`: light shafts, sun rays, ambient occlusion, bloom and the colour grade.
- `js/beasts.js`: the animals. `SPECIES` holds their shape, colours, size, behaviour and facts.
- `js/feed.js`: throwing food, the ring, and favourite foods.
- `js/camp.js`: the babies, their camp, names and meals.
- `js/photo.js`: the camera, the stars and the album.
- `js/hats.js`: the models and pictures of the hats, and the colours. `js/wear.js`: the screen to put them on, what unlocks them, and where a hat sits on each baby.
- `index.html` holds the loading bar, because it must work before the scripts arrive. `stamp.py` gives it the number of scripts and the size of the models. `part()` in `js/main.js` moves it.
- `js/race.js`: the three races. The courses, the rings, the clock, the stars and the best times.
- `js/cliff.js`: the climb to call the mother ship. The rock, the pull-ups, the Carnotaurus that bites the seat of his shorts, and the scenes before and after.
- `js/night.js`: day and night. The clock, the fireflies, the camp lamps, sleep on the straw bed, and three animals that only come out at night (`just model beasts --night`).
- `js/carry.js`: turns a saved game into one line of text, and back.
- `sw.js`, `manifest.webmanifest`: the copy for play with no internet, and the Home Screen game. A new version replaces the old copy only when every file of it has arrived.
- `js/buck.js`: the first ride on each kind of animal. `g.buck.tame` holds one bit for each kind.
- `js/map.js`: the shape of the whole map: ground height, caves, limits, lava and the way from place to place. It draws nothing.
- `js/caverns.js`: the inside of the caves and their mouths.
- `js/journey.js`: the fire temple, the volcano shrine, the sunken city, the star stones and the star gate. `g.trip` holds one bit for each step.
- `js/jobs.js`: what each animal can do and the places that it opens. `g.jobs` holds one bit for each place.
- `js/hero.js`, `js/world.js`, `js/alien.js`, `js/fish.js`: the hero, the island and sea, the alien story and the small fish. A tree or a boulder has three versions, for close by, further off and far away, and fades from one to the next. Grass, plants and trees bend to the same gusts.
- `js/outfit.js`: the backpack, the boy's hair and the girl's ringlets.
- `js/tribe.js`: the cave people, their camp and the raids.
- `js/check.js`: the device check. Add `?check` to the address to see how a tablet draws the ground.
- `js/hunt.js`: the ammonite hunt with Archelon in the sunken city.
- `js/geyser.js`: the hot springs in the volcano land.
- `js/finale.js`: fireworks, the parade, the cave and the extra laser targets.
- `js/dogfight.js`: the robot Pterodactyl and the fight in the air.
- `js/baddies.js`: the robot T. rex, the egg thief, the crab and the robot sharks.
- `js/main.js`: input, rules, camera, HUD and saving. `GOALS` and `LEVELS` set the order and pace.
- `js/qr.js`: draws the QR code that joins a game. It needs no library.
- `js/net.js`: games for up to four players, with the first device in the middle. One player moves each animal at a time; progress only grows, so it merges in any order.
- `js/vr.js`: the headset. The view, the hands, the boards, the menus (it draws the page's own buttons on a board) and the levels that keep up the speed. A headset browser uses WebGL, because three.js has WebXR there, and draws straight to the headset without `js/post.js`, so `shader()` in `js/gfx.js` does the colours. Big models have simple copies for a distance.
- `js/audio.js`: synthesised sound and music, and the recorded voice.
- `js/words.js`: cuts a spoken line into sentences.

Only the voice is recorded sound.

## Test

Run `just stamp` after a change to a script or style file. It puts file versions in `index.html`, so a browser never mixes old and new files. `just test` checks the syntax, the graphics levels and the versions. To play the story automatically, run this in the browser console:

    await import('./bot.js').then(m => m.run())

To test VR with no headset, load Meta's emulator (IWER, the `iwer` package) before the page's own scripts, with `installRuntime({ forceInstall: true })`.

`m.finish()` plays the finale and the boss. It needs a game with a full book.

## Voice

`models/voice.bin` holds one recording of each sentence that the game can say. The voice is made on your own computer by [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0); the game sends no text to any service. A line with no recording uses the browser's own voice.

After a change to spoken text, run `just voice`, then `just stamp`. It records only the new sentences; `ALL=1 just voice` records everything again, which a change to the speed or the sounds of names needs. It needs macOS, Node and uv, and downloads the model (350 MB) the first time. `just test` fails when a sentence has no recording. `voice/voice.py` sets the voice, the speed and the sounds of the dinosaur names. To try another voice: `VOICE=bm_george just voice`.

## Models

Scripts for Blender 5 build the boy (`models/boy.py`), the girl's face (`models/girl.py`; she shares his body), the animals (`models/beasts.py`) and the cave people (`models/folk.py`). Run `just model boy`, `just model girl`, `just model beasts` or `just model folk`, then `just stamp`. Each script writes a `.bin` file, which the game loads. `models/species.json` is a copy of the sizes in `SPECIES` (`js/beasts.js`); update it when they change.
