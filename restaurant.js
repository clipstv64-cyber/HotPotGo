// Restaurant: while it is open, guests come in through the entrance door, sit down at
// their table, read the menu and order stew; when they have eaten and paid (or waited
// too long) they get up and leave. The chef fetches potatoes, carrots
// and onions from their crates in the kitchen's pantry corner, cuts them up on the
// chopping block with the knife (the mouse leads the knife: sideways to place it, down
// to cut) and puts the pieces into the big pot on the range. Broth is poured in from the
// jug by tipping it, the heat is set at the range, the stew is stirred with the ladle so
// it does not catch and burn, and seasoned from the shaker: one pot is 20 portions. With an empty bowl from the stack
// he ladles a portion, carries it to the guest and serves it; the guest eats, pays and
// tips for quick service. A guest who waits too long gives up.
//
// The day: in the morning the chef cooks in peace, the clock stands still. Opening the
// front door starts the opening hours; at closing time (or when he closes himself) nobody
// new comes in, the last guests finish, and "End the day" at the door shows the day's
// accounts.
//
// Supplies are ordered at the computer in the office. After a short while they arrive as
// a box in the storeroom; the chef carries it to the kitchen and unpacks it at the crates
// and at the broth shelf.
//
// The game saves itself (every few seconds, at every change of the day and when the
// window is closed) and offers to continue when it is started again.
//
// Keys (as in the game's concept): F picks things up and puts them down, E uses things,
// the left mouse button works with the tool in hand.
//
// Everything the rules know is in `state`, and every change to it goes through act():
// what is drawn (crates, bowls, the pot, bubbles, the money counter) only follows the
// state. That keeps the door open for playing together later, where the actions travel
// between the players and the host checks them.
//
// Used from index.html:
//   restaurant = HotPotRestaurant.build({ scene, camera, gameplay, getChef, getKitchen, getGuests, BACKROOMS, addBox })
//   restaurant.update(delta)   // every frame
(function(){
  'use strict';
  var T = THREE;

  // dishes: what goes into the pot, how many portions it gives, what a portion costs
  var RECIPES = {
    // cookTime: seconds of simmering; color: in the pot and the bowl; dot: on the guest's order bubble
    stew:   { name: 'Vegetable stew', short: 'stew', needs: { potato: 1, carrot: 1, onion: 1, sausage: 0 }, chunky: true, portions: 20, cookTime: 40, price: 9, color: 0x9a938c, dot: '#c8742c',
              lines: ['1 potato, cut into cubes', '1 carrot, cut into slices', '1 onion, chopped'] },
    potato: { name: 'Potato soup', short: 'potato soup', needs: { potato: 2, carrot: 0, onion: 1, sausage: 0 }, portions: 20, cookTime: 34, price: 8, color: 0xd8cca4, dot: '#e3cf8e',
              lines: ['2 potatoes, cut into cubes', '1 onion, chopped'] },
    carrot: { name: 'Carrot soup', short: 'carrot soup', needs: { potato: 0, carrot: 2, onion: 1, sausage: 0 }, portions: 20, cookTime: 34, price: 10, color: 0xd5641c, dot: '#e7792c',
              lines: ['2 carrots, cut into slices', '1 onion, chopped'] },
    // (the sausage comes out of the fridge)
    sausage: { name: 'Sausage stew', short: 'sausage stew', needs: { potato: 1, carrot: 0, onion: 1, sausage: 1 }, chunky: true, portions: 20, cookTime: 38, price: 12, color: 0x9c6a4a, dot: '#a5432c',
              lines: ['1 potato, cut into cubes', '1 onion, chopped', '1 sausage, cut into slices'] }
  };
  var RULES = {
    // restoring the restaurant, House Flipper style (docs/restore/SPEZIFIKATION.md)
    paint: { cell: 1 / 240,        // a dip of the roller paints this many cells (each 20 x 25 cm): 1 / cell (a whole wall piece)
             rate: 40, bigRate: 90 },      // cells a second while the button is held (small roller, large roller: R)
    restore: { scrubTime: 2.5,                 // seconds of scrubbing a grime spot off with the cloth
               grimeStart: { wall: 8, floor: 5 }, grimeDaily: 2, grimeMax: 20,
               trashStart: 10, trashChance: 0.3, trashMax: 25, bagHolds: 6,
               bin: { x: 11.25, z: -15.3, r: 0.26, h: 0.78 }, bagHome: { x: 10.75, z: -14.75 },
               windowCells: [16, 10], windowDone: 0.97, windowStart: 0.7, windowDaily: 0.25, wipeR: 0.14,
               reach: 2.4, tileTime: 3, tileCovers: 10, layRow: 0.55, floorSquare: 20,   // (layRow: seconds of holding for each row of boards or floor tiles; floorSquare: euros a square, picked on the tablet)   // (tileTime: seconds of holding for a whole panel, row by row)
               dirt: { grime: 0.5, trash: 0.5, window: 1 } },   // (how much each takes off "clean", like a floor stain = 1)
    // throwing what is held with the mouse button (docs/carry-system/SPEZIFIKATION.md)
    carry: { throwKinds: ['potato', 'carrot', 'onion', 'sausage', 'bowl', 'dirty'],   // (whole or cut)
             throwMin: 2, throwMax: 6,    // m/s at charge 0 .. 1
             lift: 8,                     // degrees above where he looks
             chargeTime: 0.7, minCharge: 0.15, cooldown: 0.4,
             hitPatience: 0.1,            // what a guest hit by it loses of his patience
             maxFlying: 12, landSound: 0.5 },   // (m/s of impact from which landing knocks)
    startMoney: 250,          // euros in the till at the start
    crateStock: 6,            // vegetables in each crate at the start (and what a kitchen crate holds)
    fridgeStock: 8,           // sausages the kitchen's fridge holds (it is empty at the start)
    washer: { holds: 6, time: 25 },   // the dishwasher (shop): bowls it takes at once, seconds a wash takes
    storeStock: 12,           // what each of the storeroom's crates holds (they are empty at the start)
    bowls: 10,                // clean bowls on the stack at the start
    firstGuest: 3,            // seconds after opening until the first guest comes in
    guestEvery: [14, 26],     // seconds between guests coming in
    decide: [4, 8],           // seconds a guest reads the menu before ordering
    patience: 120,            // seconds a guest waits for the food
    orderPatience: 75,        // ... and for the chef to come and take the order (the same patience, used up faster here)
    linger: 2.5,              // seconds a guest stays seated after paying (or giving up) before getting up
    rest: 25,                 // seconds until a guest who has left may come again
    eatTime: 14,              // seconds a guest eats
    tip: 3,                   // the tip shrinks with the waiting time
    // the opening hours (minutes of the day) and how many seconds of play they take;
    // before the restaurant is opened the clock stands at `opens`
    day: { opens: 11 * 60, closes: 21 * 60, length: 720 },
    // what supplies cost at the computer (euros): one vegetable, broth for one pot (about 35 a pot)
    cost: { potato: 8, carrot: 8, onion: 8, broth: 11, sausage: 14 },
    delivery: 30,             // seconds until an order arrives in the storeroom
    // Reviews: a guest rates the visit by these parts (each 0 .. 1; the weights are the game
    // concept's), and that gives 1 to 5 stars. The restaurant's stars are the average of the
    // latest reviews, so bad ones can be made good again.
    review: { weights: { food: 0.35, wait: 0.25, clean: 0.2, value: 0.1, mood: 0.1 },
              writes: 0.75,          // share of the served guests who write a review (who leaves hungry always does)
              keep: 30,              // the restaurant's stars: the average of this many latest reviews
              dirt: 0.25,            // each stain on the floor takes this much off "clean"
              dishes: 0.15,          // ... and each dirty bowl left on a table
              spills: 0.1,           // ... and each spill on a table
              mood: 0.45,            // the room as it is: shabby (better furniture will raise it)
              draw: [0.8, 1.25] },   // guests come this much less / more often at 1 star and at 5 stars
    autosave: 20,             // seconds between two automatic saves
    cleaner: { wage: 25,      // what the cleaner is paid at the end of each day
               sweep: 5,      // seconds he sweeps a stain away
               wipe: 4 },     // seconds he wipes a spill off a table
    staff: { wage: 30,        // what the waiter is paid at the end of each day
             wait: 0.8 },     // seconds he stays at a table to take an order or put a bowl down
    spill: { chance: 0.5,     // how often a guest leaves a spill on the table
             most: 24,        // (never more spills than this at once)
             wipe: 2.2 },     // metres the cloth has to go over it to wipe it off
    reach: 2.1,               // how close the chef has to be to a crate, the pot, the bowls
    cutReach: 1.75,           // ... to the chopping block to cut on it
    shelfReach: 1.75,         // ... to the shelf with jug and shaker
    itemReach: 1.9,           // ... to something lying on a work surface
    serveReach: 2.7           // ... and to a guest's chair (far enough to serve across the table from the aisle)
  };
  // The range and what happens in the pot (see tick): the heat sets where the pot's
  // temperature goes. It cooks from `slow` (at half speed), properly from `simmer`. From
  // `catchAt` it catches on the bottom unless it is stirred, and then it burns.
  var COOK = {
    heat: ['off', 'on'],                       // the stove is simply on or off
    target: [20, 97],                          // degrees the pot goes to
    warm: 0.16, cool: 0.08,                    // how fast (share of the difference per second)
    slow: 80, simmer: 90, hot: 108,
    catchAt: 86, catchTime: [[86, 34], [97, 24], [122, 6]],   // seconds without stirring until it catches, by temperature
    burnTime: 22,                              // seconds it may catch until it is burnt
    dry: 1.5, thick: 1.4,                      // it catches this much faster without broth / with too little
    hotBurn: 45,                               // above `hot` it burns slowly anyway (seconds)
    stirTurn: 0.75,                            // one full turn of the ladle loosens this much of the catching
    brothOk: [0.85, 1.2], brothMax: 1.45, jug: 1.6,   // broth: 1 = what the recipe needs; the jug holds a little more
    stock: 7,                                  // broth in the kitchen at the start (enough for about six pots)
    pour: 0.5,                                 // broth per second from the fully tipped jug
    spice: 3, spiceMax: 8                      // shakes of seasoning: just right, and at most
  };
  var HOME = { knife: true, broth: true, spice: true, roller: true, mallet: true, rag: true, bag: true };   // tools with a place of their own
  var VEG = ['potato', 'carrot', 'onion'];        // in crates
  var FOOD = VEG.concat(['sausage']);              // what is cut and goes into the pot (the sausage lives in the fridge)
  // what can be ordered at the computer (broth: one unit is what one pot needs)
  var GOODS = ['potato', 'carrot', 'onion', 'broth', 'sausage'];
  var GOOD = {
    potato: { name: 'Potatoes', one: 'potato', many: 'potatoes' },
    carrot: { name: 'Carrots', one: 'carrot', many: 'carrots' },
    onion:  { name: 'Onions', one: 'onion', many: 'onions' },
    broth:  { name: 'Broth', one: 'broth for 1 pot', many: 'broth for # pots' },
    sausage: { name: 'Sausages', one: 'sausage', many: 'sausages' }
  };
  // The shop at the computer, in sections. Everything does something in the game:
  //   kitchen  more bowls; a strong burner (the stew cooks in less time)
  //   room     candles and plants make the room nicer (the reviews' "mood")
  //   expand   the restaurant's own areas grow: a bigger dining room (room for furniture, more guests),
  //            bigger crates in the kitchen, more crates in the storeroom
  //   furniture  bought as often as you like and placed freely (each piece makes the room nicer)
  //   walls / floors  the dining room's paint and floor (a nicer look, switched freely once bought)
  var SHOP = [
    { key: 'bowls',   cat: 'kitchen', name: 'More bowls',    price: 45,  pic: 'bowl',   text: 'Ten more bowls on the stack, so you run out less often.' },
    { key: 'stove',   cat: 'kitchen', name: 'Strong burner', price: 220, pic: 'pot',    text: 'A stronger flame under the pot: every dish is done in less time.' },
    { key: 'pot2',    cat: 'kitchen', name: 'Second pot',    price: 180, pic: 'pot',    text: 'A second pot on the other burner: cook two dishes at once.' },
    { key: 'bigfridge', cat: 'kitchen', name: 'Bigger fridge shelves', price: 90, pic: 'sausage', text: 'More shelves in the kitchen’s fridge: it keeps 16 sausages instead of 8.' },
    { key: 'dishwasher', cat: 'kitchen', name: 'Dishwasher', price: 160, pic: 'textures/shop_dishwasher.webp', text: 'An old dish machine in the corner of the kitchen. Put up to six dirty bowls in it (E), then start it with empty hands; after a short wash they are back on the stack by themselves.' },
    { key: 'cleaver', cat: 'kitchen', name: 'Sharp cleaver',  price: 120, pic: 'knife',  text: 'A freshly ground cleaver: every cut comes out cleaner, and evenly cut vegetables make a better dish.' },
    { key: 'candles', cat: 'room',    name: 'Table candles', price: 60,  pic: 'candle', text: 'A candle on every table. Guests like the room better.' },
    { key: 'plants',  cat: 'room',    name: 'Potted plants', price: 110, pic: 'plant',  text: 'Three big plants for the dining room. Guests like the room better.' },
    { key: 'bigroom',    cat: 'expand', name: 'Bigger dining room', price: 450, pic: 'table',  text: 'The left wall moves back: more room for furniture, and more guests come.' },
    { key: 'bigkitchen', cat: 'expand', name: 'Bigger kitchen crates', price: 220, pic: 'crate', text: 'Each vegetable crate in the kitchen holds 12 instead of 6.' },
    { key: 'bigstore',   cat: 'expand', name: 'More storage',     price: 180, pic: 'crate', text: 'A second crate for each vegetable in the storeroom: 24 instead of 12.' },
    { key: 'kitchenext', cat: 'expand', name: 'Open up the kitchen', price: 350, pic: 'table', text: 'The tiled wall at the kitchen\u2019s far end comes down: four metres more kitchen.' },
    // recipes: a new dish on the menu (key: 'recipe_' + the dish)
    // staff: hired once, paid every day
    { key: 'cleaner', cat: 'staff', name: 'A cleaner', price: 120, pic: 'textures/shop_cleaner.webp', text: 'He sweeps the stains off the dining room floor and wipes the spills off the tables where nobody sits. Wage: 25 \u20ac a day.' },
    { key: 'waiter', cat: 'staff', name: 'A waiter', price: 150, pic: 'textures/shop_waiter.webp', text: 'He takes the orders at the tables and carries the bowls you put on the bar to the guests who ordered them. Wage: 30 \u20ac a day.' },
    { key: 'recipe_potato', cat: 'recipes', name: 'Potato soup', price: 70, pic: 'stew', text: 'Two potatoes and an onion. Cheap to cook, guests pay 8 \u20ac a bowl. Some guests will ask for it.' },
    { key: 'recipe_carrot', cat: 'recipes', name: 'Carrot soup', price: 120, pic: 'stew', text: 'Two carrots and an onion. Sweet and bright: guests pay 10 \u20ac a bowl. Some guests will ask for it.' },
    { key: 'recipe_sausage', cat: 'recipes', name: 'Sausage stew', price: 160, pic: 'sausage', text: 'A potato, an onion and a smoked sausage from the fridge. Hearty: guests pay 12 \u20ac a bowl. Order the sausages at the computer.' }
  ];
  // ---------- experience and skill trees ----------
  // The chef gains experience for what he does (XP); levels come with it. Each step of a tree needs a level and
  // the step before it, and costs money. Four trees: the dining room's look (from junk to luxury), the kitchen's
  // equipment, the staff, and his own craft. The kitchen's and the staff's steps are the shop's things.
  var LEVEL_XP = [0, 60, 170, 340, 580, 900, 1320, 1850, 2500, 3300, 4300];   // XP for level 1, 2, 3 ...
  var XP_FOR = { serve: 10, addToPot: 2, wash: 2, cut: 1, season: 1, loadWasher: 1, tile: 6, layPaid: 5, lay: 5,
                 bagTrash: 1, emptyBag: 3, endDay: 25, open: 4, unpack: 2, unpackStore: 2 };   // (painting and wiping: see xpFor)
  var TREES = [
    { key: 'look', name: 'Ambience', sub: 'From junk shop to luxury', icon: 'design', steps: [
      { key: 'amb1', name: 'Junk Shop Charm', level: 1, price: 0, text: 'Where it all begins: rickety chairs, a few old pictures on the wall and a lot of good will.' },
      { key: 'amb2', name: 'Second-Hand Comfort', level: 2, price: 150, mood: 0.04, text: 'Guests like the room a little better. Unlocks the coat rack, table candles and potted plants.' },
      { key: 'amb3', name: 'Cosy Tavern', level: 3, price: 400, mood: 0.05, text: 'A warm, homely room. Unlocks the leather sofa, the wood stove and the old piano.' },
      { key: 'amb4', name: 'Fine Bistro', level: 5, price: 900, mood: 0.07, text: 'Guests dress up to come. Unlocks the jukebox and the fish tank.' },
      { key: 'amb5', name: 'Grand Salon', level: 7, price: 2000, mood: 0.1, tip: 0.15, text: 'Pure luxury: guests tip 15 % more.' } ] },
    { key: 'kitchen', name: 'Kitchen', sub: 'Better equipment', icon: 'equip', steps: [
      { key: 'kit1', name: 'Bare Kitchen', level: 1, price: 0, text: 'A range, a sink, a table and a fridge.' },
      { key: 'bowls', level: 1, needs: 'kit1' }, { key: 'cleaver', level: 2, needs: 'kit1' }, { key: 'bigfridge', level: 2, needs: 'kit1' },
      { key: 'stove', level: 3, needs: 'cleaver' }, { key: 'dishwasher', level: 3, needs: 'bowls' },
      { key: 'pot2', level: 4, needs: 'stove' } ] },
    { key: 'staff', name: 'Staff', sub: 'Help for the restaurant', icon: 'staff', steps: [
      { key: 'staff1', name: 'On Your Own', level: 1, price: 0, text: 'You cook, serve and clean by yourself.' },
      { key: 'waiter', level: 2, needs: 'staff1' }, { key: 'cleaner', level: 3, needs: 'staff1' },
      { key: 'waiterFast', name: 'Quick Waiter', level: 5, price: 250, needs: 'waiter', text: 'The waiter walks a quarter faster.' },
      { key: 'cleanerFast', name: 'Thorough Cleaner', level: 6, price: 250, needs: 'cleaner', text: 'The cleaner walks a quarter faster.' } ] },
    { key: 'craft', name: 'Craft', sub: 'Your own hands', icon: 'craft', steps: [
      { key: 'craft0', name: 'Handyman', level: 1, price: 0, text: 'You can paint, tile, lay floors and scrub.' },
      { key: 'craft1', name: 'Steady Hand', level: 2, price: 120, needs: 'craft0', text: 'Painting, tiling, laying floors and scrubbing go a quarter faster.' },
      { key: 'craft2', name: 'Quick Hands', level: 4, price: 300, needs: 'craft1', text: 'All your handiwork goes a quarter faster again.' },
      { key: 'paintPro', name: 'Roller Pro', level: 3, price: 200, needs: 'craft1', only: 'paint', text: 'Painting walls goes half as fast again.' },
      { key: 'tilePro', name: 'Tile Setter', level: 3, price: 200, needs: 'craft1', only: 'tile', text: 'Tiling walls goes half as fast again.' },
      { key: 'floorPro', name: 'Floor Layer', level: 4, price: 220, needs: 'craft1', only: 'floor', text: 'Laying floors goes half as fast again.' },
      { key: 'scrubPro', name: 'Scrub Master', level: 4, price: 160, needs: 'craft1', only: 'scrub', text: 'Scrubbing grime and wiping windows goes half as fast again.' },
      { key: 'craft3', name: 'Master Builder', level: 6, price: 700, needs: 'craft2', text: 'And a quarter faster again. (More tools come later.)' } ] }
  ];
  // each tree on the board: [key, column, row, the step it hangs from]; 'item:' keys are the furniture and the room's things a step unlocks
  var BOARD = {
    look: [['amb1', 2, 0], ['amb2', 2, 1, 'amb1'], ['amb3', 2, 2, 'amb2'], ['amb4', 2, 3, 'amb3'], ['amb5', 2, 4, 'amb4'],
           ['item:coatrack', 0, 1, 'amb2'], ['item:candles', 1, 1.55, 'amb2'], ['item:plants', 3.1, 1.3, 'amb2'],
           ['item:sofa', 0, 2, 'amb3'], ['item:woodstove', 1, 2.55, 'amb3'], ['item:piano', 3.1, 2.3, 'amb3'],
           ['item:jukebox', 1, 3.55, 'amb4'], ['item:aquarium', 3.1, 3.3, 'amb4'],
           // (the newer pieces hang beside a piece of the same step, so that no line runs behind another piece)
           ['item:bookcase', 4.2, 1.75, 'item:plants'], ['item:grandclock', 4.2, 2.75, 'item:piano'], ['item:dresser', 5.3, 3.2, 'item:grandclock'],
           ['item:gramophone', 4.2, 3.75, 'item:aquarium'], ['item:wingchair', 5.3, 4.2, 'item:gramophone'], ['item:bust', 2.6, 4.8, 'amb5']],
    kitchen: [['kit1', 1.5, 0], ['bowls', 0, 1, 'kit1'], ['cleaver', 1.5, 1, 'kit1'], ['bigfridge', 3, 1, 'kit1'], ['dishwasher', 0, 2, 'bowls'], ['stove', 1.5, 2, 'cleaver'], ['pot2', 1.5, 3, 'stove']],
    staff: [['staff1', 0.75, 0], ['waiter', 0, 1, 'staff1'], ['cleaner', 1.5, 1, 'staff1'], ['waiterFast', 0, 2, 'waiter'], ['cleanerFast', 1.5, 2, 'cleaner']],
    craft: [['craft0', 2, 0], ['craft1', 2, 1, 'craft0'], ['paintPro', 0, 2, 'craft1'], ['tilePro', 1, 2.45, 'craft1'], ['craft2', 2, 2, 'craft1'], ['floorPro', 3, 2.45, 'craft1'], ['scrubPro', 4, 2, 'craft1'], ['craft3', 2, 3, 'craft2']]
  };
  var PICTURE = { amb1: 'crate', amb2: 'coatrack', amb3: 'woodstove', amb4: 'jukebox', amb5: 'piano', kit1: 'pot', bowls: 'bowl', cleaver: 'knife', bigfridge: 'sausage',
    stove: 'pot', pot2: 'pot', dishwasher: 'textures/shop_dishwasher.webp', staff1: 'ladle', waiter: 'textures/shop_waiter.webp', cleaner: 'textures/shop_cleaner.webp',
    waiterFast: 'textures/shop_waiter.webp', cleanerFast: 'textures/shop_cleaner.webp', craft0: 'mallet', craft1: 'rag', craft2: 'roller', craft3: 'boards',
    paintPro: 'paint', tilePro: 'tiles', floorPro: 'boards', scrubPro: 'rag', candles: 'candle', plants: 'plant' };
  var STEP = {};   // key -> { tree, step }
  TREES.forEach(function(t){ t.steps.forEach(function(s){ STEP[s.key] = { tree: t, step: s }; }); });
  var STARTS = { amb1: true, kit1: true, staff1: true, craft0: true };   // (owned from the start)
  // what the look's steps unlock: furniture and the room's things
  var NEEDS_LOOK = { coatrack: 'amb2', candles: 'amb2', plants: 'amb2', sofa: 'amb3', woodstove: 'amb3', piano: 'amb3', jukebox: 'amb4', aquarium: 'amb4',
                    bookcase: 'amb2', grandclock: 'amb3', dresser: 'amb3', gramophone: 'amb4', wingchair: 'amb4', bust: 'amb5' };
  // building out: the places around the restaurant and what can be built there
  var PLOTS = [
    { key: 'west', name: 'West lot', text: 'Beside the dining room, behind its left wall.', x0: -15.5, x1: -10, z0: -1, z1: 6, builds: ['bigroom'] },
    { key: 'kitend', name: 'Kitchen end', text: 'The closed-off end of the kitchen, behind its tiled wall.', x0: 3.9, x1: 10, z0: 5.8, z1: 10, builds: ['kitchenext', 'bigkitchen'] },
    { key: 'store', name: 'Storeroom', text: 'The storeroom behind the kitchen.', x0: 6.56, x1: 9.24, z0: -16.14, z1: -12.26, builds: ['bigstore'] },
    { key: 'yard', name: 'Back yard', text: 'Behind the dining room. Not ready to build on yet.', x0: -10, x1: 3.9, z0: -14.5, z1: -10.4, builds: [], later: true }
  ];
  var SHOP_EFFECT = { bigfridge: 2, cleaver: 0.35, bowls: 10, candles: 0.15, plants: 0.2, stove: 0.7, bigroom: 0.08, guests: 1.2 };   // more bowls; mood added; cooking time (share)
  // furniture: placed freely; size: its footprint is measured on the model; mood: what each piece adds
  var FURNITURE = [
    { key: 'sofa',     name: 'Leather sofa',  price: 140, mood: 0.06, text: 'An old leather sofa. Somewhere to wait in comfort.' },
    { key: 'jukebox',  name: 'Jukebox',       price: 190, mood: 0.08, text: 'An old jukebox with warm lights. The room comes alive.' },
    { key: 'piano',    name: 'Old piano',     price: 230, mood: 0.09, text: 'An old upright piano, a little out of tune. It makes the room feel like a real tavern.' },
    { key: 'woodstove', name: 'Wood stove',    price: 170, mood: 0.07, text: 'A cast-iron wood stove. The room looks warm and cosy.' },
    { key: 'aquarium', name: 'Fish tank',     price: 160, mood: 0.07, text: 'A fish tank on a cabinet. Guests love to watch the fish.' },
    { key: 'coatrack', name: 'Coat rack',     price: 35,  mood: 0.02, text: 'A wooden coat rack for the guests\u2019 coats.' },
    { key: 'bookcase', name: 'Bookcase',      price: 90,  mood: 0.04, text: 'An old bookcase full of worn books. Something to look at while the stew cooks.' },
    { key: 'grandclock', name: 'Grandfather clock', price: 150, mood: 0.05, text: 'A tall oak clock with a brass pendulum. It ticks the evening away.' },
    { key: 'dresser',  name: 'Kitchen dresser', price: 180, mood: 0.06, text: 'A farmhouse dresser with rows of plates and jugs, like at grandmother\u2019s.' },
    { key: 'gramophone', name: 'Gramophone',  price: 220, mood: 0.07, text: 'An old gramophone with a brass horn. A touch of the good old days.' },
    { key: 'wingchair', name: 'Wing chair',   price: 200, mood: 0.06, text: 'A deep green velvet wing chair. Waiting has never been so comfortable.' },
    { key: 'bust',     name: 'Marble bust',   price: 380, mood: 0.09, text: 'A marble bust on a fluted pedestal. Pure grandeur.' }
  ];
  var FURNITURE_MAX = 4;   // pieces of one kind at most
  // the tables' and chairs' looks: the five steps of the Ambience tree, each piece brought up one step at a time
  var FURN_TIERS = { table: [0, 0, 40, 100, 220, 500], chair: [0, 0, 25, 60, 140, 320], lamp: [0, 0, 30, 80, 180, 400], stool: [0, 0, 15, 40, 90, 200], bar: [0, 0, 150, 350, 700, 1500] };   // what bringing a piece up to step 1 .. 5 costs
  var FURN_KINDS = ['table', 'chair', 'lamp', 'stool', 'bar'];   // (everything with a look)
  var FURN_TIER_NAME = { table: ['', 'Wobbly table', 'Plain wooden table', 'Farmhouse table', 'Bistro pedestal table', 'Marble salon table'],
                         chair: ['', 'Rickety chair', 'Plain wooden chair', 'Cushioned farmhouse chair', 'Curled bistro chair', 'Velvet salon chair'],
                         lamp: ['', 'Dented tin lamp', 'Old pendant lamp', 'Tavern lantern', 'Bistro opal lamp', 'Brass chandelier'],
                         stool: ['', 'Rickety stool', 'Plain bar stool', 'Tavern stool', 'Bistro stool', 'Velvet salon stool'],
                         bar: ['', 'Plank bar on crates', 'Old wooden bar', 'Tavern bar', 'Bistro bar', 'Salon bar'] };
  var FURN_TIER_PIC = { table: [null, 'textures/tier_table1.webp', null, 'textures/tier_table3.webp', 'textures/tier_table4.webp', 'textures/tier_table5.webp'],
                        chair: [null, 'textures/tier_chair1.webp', null, 'textures/tier_chair3.webp', 'textures/tier_chair4.webp', 'textures/tier_chair5.webp'],
                        lamp: [null, 'textures/tier_lamp1.webp', null, 'textures/tier_lamp3.webp', 'textures/tier_lamp4.webp', 'textures/tier_lamp5.webp'],
                        stool: [null, 'textures/tier_stool1.webp', null, 'textures/tier_stool3.webp', 'textures/tier_stool4.webp', 'textures/tier_stool5.webp'],
                        bar: [null, 'textures/tier_bar1.webp', 'textures/tier_bar2.webp', 'textures/tier_bar3.webp', 'textures/tier_bar4.webp', 'textures/tier_bar5.webp'] };   // (none: drawn from the model; a lamp's step 2: the lamp it had)
  // the bought furniture's looks: from the Ambience step that unlocks it up to the Grand Salon, one step at a time
  var FURN_PIECE_PRICE = [0, 0, 0.5, 0.7, 1.2, 2.0];   // what bringing a piece up to step 1 .. 5 costs, as a share of its price
  var FURN_PIECE_MOOD = 0.3;
  var FURN_PIECE_NAME = { coatrack: { 3: 'Tavern coat stand', 4: 'Bentwood coat stand', 5: 'Mahogany coat stand' }, sofa: { 4: 'Green velvet sofa', 5: 'Velvet salon sofa' },
                          woodstove: { 4: 'Enamel stove', 5: 'Tiled stove' }, piano: { 4: 'Walnut piano', 5: 'Black salon piano' }, jukebox: { 5: 'Art deco jukebox' }, aquarium: { 5: 'Salon fish tank' } };    // each step above its first adds this share of the piece's own mood
  var CHAIR_BACK_SHARE = 0.15;  // (the backrest's share of a chair's depth, drawn on the tablet's plan)
  var FURN_TIER_MOOD = 0.12;   // added to the mood when every table, chair and lamp is in the top step (none in the first)
  // The dining room's walls and floor are done by hand: a bucket of paint is enough for PAINT_COVERS wall
  // panels, a pack of floor for FLOOR_COVERS squares. They are delivered to the storeroom like supplies,
  // carried to the dining room and put on panel by panel (E), square by square.
  var LOOK = {
    wall:  [{ key: 'cream', name: 'Cream plaster', price: 25, swatch: '#e9dcc0' }, { key: 'sage', name: 'Sage green', price: 30, swatch: '#a9bf96' },
            { key: 'terracotta', name: 'Terracotta', price: 30, swatch: '#d79a72' }, { key: 'blue', name: 'Faded blue', price: 30, swatch: '#a7b9d6' }],
    floor: [{ key: 'tiles', name: 'Old tiles', price: 30, img: 'textures/floor_color.jpg' }, { key: 'planks', name: 'Wooden planks', price: 50, img: 'textures/k_wood.webp' },
            { key: 'slate', name: 'Slate', price: 50, img: 'textures/k_floor.webp' },
            { key: 'checker', name: 'Checkered floor tiles', price: 60, swatch: 'repeating-conic-gradient(#23201e 0 25%, #ece8de 0 50%) 0 0/28px 28px' },
            { key: 'terracotta', name: 'Terracotta floor tiles', price: 55, swatch: '#b05c38' },
            { key: 'whitefloor', name: 'White floor tiles', price: 55, swatch: '#e8e5dd' }]
  };
  LOOK.tile = [{ key: 'white', name: 'White wall tiles', price: 40, swatch: '#f1efe9' }, { key: 'mint', name: 'Mint wall tiles', price: 45, swatch: '#cfe9da' },
               { key: 'cobalt', name: 'Cobalt wall tiles', price: 45, swatch: '#9db3e0' }];
  function isTile(v){ return typeof v === 'string' && v.slice(0, 5) === 'tile:' && !!lookItem('tile', v.slice(5)); }
  var PAINT_COVERS = 8, FLOOR_COVERS = 6;   // a bucket: paint for 8 wall panels (a dip of the roller each), a pack: boards for 6 floor squares
  // the roller: how wide its stroke is, how far it goes for a pixel of mouse movement (sideways, up), how
  // far from the wall he may stand; dipping takes this long; a square of floor is laid in this many rows
  var ROLL = { width: 0.27, side: 0.0032, up: 0.0055, near: 0.6, far: 2.7 }, DIP_TIME = 1.25, FLOOR_ROWS = 5;
  var DOCK_SLOTS = 3;   // places for deliveries in the storeroom: 0 the delivery box, 1 .. 2 buckets and packs
  var LOOK_MOOD = 0.08;   // a room done over completely, walls and floor (not with what it had), is this much nicer
  function shopItem(key){ for (var i = 0; i < SHOP.length; i++) if (SHOP[i].key === key) return SHOP[i]; return null; }
  function furnitureItem(key){ for (var i = 0; i < FURNITURE.length; i++) if (FURNITURE[i].key === key) return FURNITURE[i]; return null; }
  function lookItem(part, key){ var l = LOOK[part] || []; for (var i = 0; i < l.length; i++) if (l[i].key === key) return l[i]; return null; }
  // the guests' names, for their reviews
  var GUEST_NAMES = { woman: 'Greta', sailor: 'Hein', biker: 'Bruno', nerd: 'Milo', oldman: 'Walter', glamour: 'Lola', butcher: 'Otto', goth: 'Raven' };
  // Guest types: every regular has a way of their own. patience: how long they wait (times the usual);
  // weigh: what counts more (or less) in their review; tip: how freely they tip.
  var GUEST_TYPES = {
    hurry:   { label: 'always in a hurry', patience: 0.75, weigh: { wait: 1.8 }, tip: 1 },
    patient: { label: 'takes their time',  patience: 1.4,  weigh: { wait: 0.5 }, tip: 1 },
    picky:   { label: 'a picky eater',     patience: 1,    weigh: { food: 1.5 }, tip: 1.35 },
    thrifty: { label: 'counts every euro', patience: 1,    weigh: { value: 2.2 }, tip: 0.6 }
  };
  var GUEST_TYPE = { biker: 'hurry', nerd: 'hurry', oldman: 'patient', woman: 'patient', glamour: 'picky', goth: 'picky', butcher: 'thrifty', sailor: 'thrifty' };
  function guestType(id){ return GUEST_TYPES[GUEST_TYPE[id]] || { label: '', patience: 1, weigh: {}, tip: 1 }; }
  // What a guest writes. It follows from the visit: f = how the food, the wait and the
  // cleanliness were (0 .. 1), and the weakest of them is what the guest complains about.
  var REVIEW_TEXT = {
    5: { any: ['The place looks terrible, but the stew is incredible!', 'Wonderful stew, and it came quickly. I will be back.', 'Best stew in town. Do not let the furniture put you off.'] },
    4: { food: ['Quick and friendly. The stew was good, not great.'], wait: ['Really tasty. I just had to wait a little.'], clean: ['Lovely stew. The floor could do with a broom, though.'] },
    3: { food: ['It was okay. The stew was nothing special.'], wait: ['The stew was fine, but it took a long time.'], clean: ['Decent stew, but the floor was dirty.'] },
    2: { food: ['The stew was no good. I could not finish it.'], wait: ['I waited far too long for my stew.'], clean: ['It was filthy in there. I lost my appetite.'] },
    1: { food: ['Awful stew. Never again.'], wait: ['I waited ages, and then the stew was not even good.'], clean: ['Dirty floor, bad stew. Never again.'] },
    hungry: ['I waited and waited for a bowl of stew, then I went home hungry.', 'Nobody brought me anything. I left hungry.']
  };
  function reviewText(stars, f, served, n){
    if (!served) return REVIEW_TEXT.hungry[n % REVIEW_TEXT.hungry.length];
    var worst = f.wait < f.food ? (f.clean < f.wait ? 'clean' : 'wait') : (f.clean < f.food ? 'clean' : 'food');
    var list = REVIEW_TEXT[stars].any || REVIEW_TEXT[stars][worst];
    return list[n % list.length];
  }
  function esc(t){ return String(t).replace(/[&<>"']/g, function(c){ return '&#' + c.charCodeAt(0) + ';'; }); }   // for text that comes out of a saved game
  // "3 potatoes, 1 carrot and broth for 2 pots"
  function goodsText(goods){
    var words = GOODS.filter(function(k){ return goods[k] > 0; }).map(function(k){
      var n = Math.round(goods[k] * 10) / 10;
      return k === 'broth' ? (n === 1 ? GOOD.broth.one : GOOD.broth.many.replace('#', n)) : n + ' ' + (n === 1 ? GOOD[k].one : GOOD[k].many);
    });
    return words.length ? words.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'nothing';
  }
  // How each vegetable is cut: `a` cuts across its length, then (turned by a quarter)
  // `b` cuts across its width. from / to: the part of its length that is cut (shares,
  // from its thin end); dropEnd: what lies beyond the last cut is thrown away (the
  // carrot's leaves); cap: the colours of the cut faces.
  var CUTS = {
    carrot: { a: 5, b: 0, from: 0.04, to: 0.68, dropEnd: true, cap: ['#f9b25a', '#ee8f2e'] },
    potato: { a: 3, b: 3, from: 0.05, to: 0.95, cap: ['#f6e9b4', '#ecd98f'] },
    onion:  { a: 2, b: 3, from: 0.12, to: 0.9, cap: ['#fbf6e6', '#e6d9bd'] },
    sausage: { a: 5, b: 0, from: 0.08, to: 0.92, cap: ['#a8604a', '#7e3f30'] }
  };
  // what can be carried; carry: how the chef holds it (see gameplay.js)
  var KINDS = {
    potato: { a: 'a potato', the: 'the potato', many: 'potatoes', cutName: 'potato cubes', carry: { half: 0.105, fwd: 0.44, drop: -0.25, grip: 0.06, back: 0, curl: 0.45 } },
    carrot: { a: 'a carrot', the: 'the carrot', many: 'carrots', cutName: 'carrot slices', carry: { half: 0.115, fwd: 0.44, drop: -0.25, grip: 0.04, back: 0, curl: 0.45, yaw: 0.5 } },
    sausage: { a: 'a sausage', the: 'the sausage', many: 'sausages', cutName: 'sausage slices', carry: { half: 0.13, fwd: 0.44, drop: -0.25, grip: 0.05, back: 0, curl: 0.45, yaw: 0.5 } },
    onion:  { a: 'an onion', the: 'the onion', many: 'onions', cutName: 'chopped onion', carry: { half: 0.1, fwd: 0.44, drop: -0.25, grip: 0.07, back: 0, curl: 0.45 } },
    bowl:   { a: 'an empty bowl', the: 'the bowl', carry: { half: 0.17, fwd: 0.46, drop: -0.25, grip: 0.06, back: 0, curl: 0.4 } },
    dirty:  { a: 'a dirty bowl', the: 'the dirty bowl', carry: { half: 0.17, fwd: 0.46, drop: -0.25, grip: 0.06, back: 0, curl: 0.4 } },
    stew:   { a: 'a bowl of stew', the: 'the bowl of stew', carry: { half: 0.17, fwd: 0.46, drop: -0.25, grip: 0.06, back: 0, curl: 0.4 } },
    knife:  { a: 'the knife', the: 'the knife' },   // these three are held in one hand (see toolHold)
    broth:  { a: 'the jug of broth', the: 'the jug of broth' },
    spice:  { a: 'the spice shaker', the: 'the spice shaker' },
    roller: { a: 'the paint roller', the: 'the paint roller' },   // in the storeroom, held in both hands; item.color, item.load (0 .. 1: paint for a panel)
    mallet: { a: 'the rubber mallet', the: 'the rubber mallet' }, // in the storeroom, for laying the floor
    rag:    { a: 'the cleaning cloth', the: 'the cleaning cloth' }, // on the second prep table, for spills on the tables
    paint:  { a: 'a bucket of paint', the: 'the bucket of paint', carry: { half: 0.23, fwd: 0.46, drop: -0.26, grip: 0.12, back: 0, curl: 0.35 } },   // item.color, item.left (panels)
    boards: { a: 'a pack of flooring', the: 'the pack of flooring', carry: { half: 0.14, fwd: 0.5, drop: -0.26, grip: 0.14, back: 0, curl: 0.3, yaw: Math.PI / 2 } },   // item.floor, item.left (squares)
    tiles:  { a: 'a pack of wall tiles', the: 'the pack of wall tiles', carry: { half: 0.215, fwd: 0.46, drop: -0.4, grip: 0.12, back: 0, curl: 0.3 } },   // item.tile, item.left (panels)
    bag:    { a: 'the trash bag', the: 'the trash bag', carry: { half: 0.15, fwd: 0.85, drop: -0.3, grip: 0.08, back: 0, curl: 0.3 } },   // (a tool: item.load = pieces of trash in it)
    parcel: { a: 'a delivery box', the: 'the delivery box', carry: { half: 0.215, fwd: 0.46, drop: -0.4, grip: 0.12, back: 0, curl: 0.3 } }   // item.goods = what is in it
  };
  // Meshy models and parts cut out of the kitchen's own models; width (or height): size in the game
  var MODELS = {
    // align: laid along its own length (X), its thin end at -X, its flat side down
    potato: { file: 'models/d_potato.glb', width: 0.2, align: true },
    carrot: { file: 'models/d_carrot.glb', width: 0.32, align: true },
    onion:  { file: 'models/d_onion.glb', width: 0.17, align: true },
    sausage: { file: 'models/d_sausage.glb', width: 0.27, align: true },
    knife:  { file: 'models/d_knife.glb', width: 0.44, align: true },   // the cleaver from the kitchen's chopping block
    board:  { file: 'models/d_board.glb', width: 0.62 },                // ... and the block without it
    broth:  { file: 'models/d_broth_jug.glb', height: 0.36 },
    spice:  { file: 'models/d_spice.glb', height: 0.2 },
    shelf:  { file: 'models/d_wall_shelf.glb', width: 0.86 },             // on the wall beside the pot, for jug and shaker
    bowl:   { file: 'models/d_bowl_empty.glb', width: 0.4 },
    stew:   { file: 'models/d_stew_bowl.glb', width: 0.4 },
    crate:  { file: 'models/d_crate.glb', width: 0.66 },
    pot:    { file: 'models/d_cookpot.glb', width: 0.86 },
    ladle:  { file: 'models/d_ladle.glb', height: 0.56 },
    parcel: { file: 'models/d_parcel.glb', width: 0.44 },
    tiles:  { file: 'models/d_parcel.glb', width: 0.38 },               // (a pack of wall tiles: the delivery box, smaller)
    bag:    { made: true },                                              // (a trash bag: made below, no model file)
    paint:  { file: 'models/d_paintbucket.glb', height: 0.42 },          // an open bucket of paint
    roller: { file: 'models/d_roller.glb', width: 2.05, align: true },   // a paint roller on a long pole (its roller at +X)
    mallet: { file: 'models/d_mallet.glb', width: 0.4, align: true },    // a rubber mallet (its head at +X)
    boards: { file: 'models/d_floorboards.glb', width: 0.9 },                 // a bundle of planks tied with rope
    rag:    { file: 'models/d_rag.glb', width: 0.26 },                   // a folded cleaning cloth                   // a folded cleaning cloth
    candle: { file: 'models/d_candlebottle.glb', height: 0.4 },           // (the shop's pictures)
    plant:  { file: 'models/d_plant.glb', height: 1.75 },
    table:  { file: 'models/table.glb', width: 1.4 },
    // furniture (placed freely)
    sofa:     { file: 'models/d_sofa.glb', width: 1.75 },
    jukebox:  { file: 'models/d_jukebox.glb', height: 1.75 },
    piano:    { file: 'models/d_piano.glb', width: 1.55 },
    woodstove: { file: 'models/d_woodstove.glb', height: 1.3 },
    aquarium: { file: 'models/d_aquarium.glb', width: 1.2 },
    coatrack: { file: 'models/d_coatrack.glb', height: 1.9 },
    bookcase:  { file: 'models/d_bookcase.glb', height: 2.0 },
    grandclock: { file: 'models/d_grandclock.glb', height: 2.1 },
    dresser:   { file: 'models/d_dresser.glb', width: 1.5 },
    gramophone: { file: 'models/d_gramophone.glb', height: 1.35 },
    wingchair: { file: 'models/d_wingchair.glb', height: 1.15 },
    bust:      { file: 'models/d_bust.glb', height: 1.8, tint: [1, 0.93, 0.82] }   // (tint: the marble warmed a little, like the room)
  };
  // the furniture's finer looks (FURN_PIECE): loaded when a piece is first shown in one, fitted into the first model's size
  [['coatrack', 3], ['coatrack', 4], ['coatrack', 5], ['sofa', 4], ['sofa', 5], ['woodstove', 4], ['woodstove', 5], ['piano', 4], ['piano', 5], ['jukebox', 5], ['aquarium', 5]].forEach(function(p){
    MODELS[p[0] + '_t' + p[1]] = { file: 'models/d_' + p[0] + '_t' + p[1] + '.glb', lazy: true, fit: p[0], width: MODELS[p[0]].width, height: MODELS[p[0]].height };
  });

  function num(v){ return typeof v === 'number' && isFinite(v); }
  function isDish(k){ return typeof k === 'string' && Object.prototype.hasOwnProperty.call(RECIPES, k); }
  function clamp(v, a, b){ return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v)); }
  function smooth(x){ x = clamp(x); return x * x * (3 - 2 * x); }
  function rnd(a, b){ return a + (b - a) * Math.random(); }
  function angle(a){ return Math.atan2(Math.sin(a), Math.cos(a)); }   // -PI .. PI
  // eigenvectors of a symmetric 3x3 matrix [xx, xy, xz, yy, yz, zz], largest eigenvalue first
  function eigen3(c){
    var a = [[c[0], c[1], c[2]], [c[1], c[3], c[4]], [c[2], c[4], c[5]]], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], k;
    for (var sweep = 0; sweep < 24; sweep++){
      for (var p = 0; p < 2; p++) for (var q = p + 1; q < 3; q++){
        if (Math.abs(a[p][q]) < 1e-14) continue;
        var th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), cs = Math.cos(th), sn = Math.sin(th);
        for (k = 0; k < 3; k++){ var akp = a[k][p], akq = a[k][q]; a[k][p] = cs * akp - sn * akq; a[k][q] = sn * akp + cs * akq; }
        for (k = 0; k < 3; k++){ var apk = a[p][k], aqk = a[q][k]; a[p][k] = cs * apk - sn * aqk; a[q][k] = sn * apk + cs * aqk; }
        for (k = 0; k < 3; k++){ var vkp = v[k][p], vkq = v[k][q]; v[k][p] = cs * vkp - sn * vkq; v[k][q] = sn * vkp + cs * vkq; }
      }
    }
    return [0, 1, 2].map(function(i){ return { val: a[i][i], vec: new T.Vector3(v[0][i], v[1][i], v[2][i]) }; })
      .sort(function(x, y){ return y.val - x.val; });
  }
  // how even a row of cuts is: 1 = all pieces the same length .. 0 = very uneven
  function evenness(cuts, range, openEnd){
    var pts = [range[0]].concat(cuts); if (!openEnd) pts.push(range[1]);
    var len = [], mean = 0, sd = 0, i;
    for (i = 1; i < pts.length; i++){ len.push(pts[i] - pts[i - 1]); mean += pts[i] - pts[i - 1]; }
    mean /= len.length;
    for (i = 0; i < len.length; i++) sd += (len[i] - mean) * (len[i] - mean);
    sd = Math.sqrt(sd / len.length);
    return clamp(1 - 1.2 * sd / Math.max(1e-6, mean));   // small slips are forgiven
  }

  function build(ctx){
    var scene = ctx.scene, camera = ctx.camera, play = ctx.gameplay;
    var root = new T.Group(); root.name = 'restaurant'; scene.add(root);
    var V = function(x, y, z){ return new T.Vector3(x || 0, y || 0, z || 0); };

    // ---------- the state and the actions that change it ---------------------------------
    // the day: 'prep' (before opening) -> 'open' -> 'closed' (the last guests finish) -> 'done' (the accounts are shown)
    // (spent: euros for supplies ordered that day)
    // (reviewed, stars: how many reviews were written that day, and their stars added up)
    function newDay(n){ return { n: n, phase: 'prep', time: RULES.day.opens, served: 0, lost: 0, sales: 0, tips: 0, spent: 0, reviewed: 0, stars: 0, report: null }; }
    // a pot: 'empty' | 'filling' (things are put in, it cooks) | 'ready' | 'burnt'; dish: what it is becoming (once it has all of a recipe)
    function newPot(){
      return { phase: 'empty', has: { potato: 0, carrot: 0, onion: 0, sausage: 0 }, cut: {}, qs: [], broth: 0, spice: 0,
               heat: 0, temp: 20, cooked: 0, stick: 0, burn: 0, quality: 1, portions: 0, batch: 0, dish: null };
    }
    function newState(){
      var st = {
        money: RULES.startMoney, served: 0, lost: 0, nextId: 1,
        items: {},                                    // id -> { id, kind, at: 'hand' | 'surface' | 'board' | 'home' | 'table', x, y, z, rot, cut: { a, b, done, q }, batch, q, guest }
        board: null,                                  // id of the vegetable on the chopping block
        knife: null,                                  // id of the knife (at 'home' beside the block, or in the hand)
        tools: {},                                    // ids of the tools: knife, broth (the jug: item.left = what is in it), spice
        carry: null,                                  // id of the item in the chef's hands
        crates: { potato: RULES.crateStock, carrot: RULES.crateStock, onion: RULES.crateStock },
        store: { potato: 0, carrot: 0, onion: 0 },    // vegetables in the storeroom's crates
        fridge: 0,                                    // sausages in the kitchen's fridge
        bowls: RULES.bowls,                           // clean bowls on the stack
        // the pot: 'empty' | 'filling' (things are put in, it cooks) | 'ready' | 'burnt'
        pot: newPot(),                                // the pot the chef works at: one of pots (pots[potAt])
        // { id, phase, t, patience, pay, item, rest }; phase: 'away' -> 'coming' -> 'deciding' -> 'ready' (wants to order) -> 'waiting' -> 'eating' -> 'paid' -> 'leaving' -> 'away'
        // (from 'waiting' also -> 'angry' -> 'leaving' when the patience runs out)
        guests: [],
        open: false,                                  // guests come in (the same as day.phase === 'open')
        broth: 0,                                     // broth in stock (1 = what one pot needs), besides what is in the jug
        nextGuest: RULES.firstGuest,
        orders: [],                                   // supplies on their way: { id, goods: { potato, carrot, onion, broth }, cost, left (seconds) }
        delivered: 0,                                 // how many deliveries have arrived so far
        history: [],                                  // the accounts of the days that are over (see 'endDay')
        reviews: [],                                  // what guests wrote: { id, day, who, stars, text, food, wait, clean }
        owned: {},                                    // what was bought in the shop: { bowls: true, ... }
        decor: { walls: {}, floor: {}, part: {} },    // each wall panel's paint (part: panels painted in part: { color, cells '0'/'1' }) and each floor square's flooring (index.html: ctx.surfaces); none: as it was
        prices: {}, offer: {},                        // the menu: a dish's price when it is not the usual one; offer[dish] false: not on the menu today
        furniture: [],                                // { id, key, x, z, rot, placed } (not placed yet: it is being put somewhere)
        tables: {},                                   // tables moved somewhere else: index -> { x, z }
        chairs: {},                                   // single chairs moved somewhere else: chair number -> { x, z, rot }
        props: {},                                    // the decor moved somewhere else: key -> { x, y, z, q } (decor.js movables)
        spills: [],                                   // on the tables: { id, x, y, z, kind, size, rot, left (1 fresh .. 0 wiped off) }
        washer: { bowls: 0, left: 0 },                // the dishwasher (shop): dirty bowls in it, seconds left of the wash (0: not washing)
        grime: [],                                    // to be scrubbed off: { id, wall (panel id, or null on the floor), x, y, z, size, rot, kind, left (1 .. 0) }
        trash: [],                                    // lying about: { id, type (0 paper, 1 can, 2 bottle), x, z, rot }
        windows: {},                                  // the front windows: id -> cells, '1' dirty / '0' clean
        restored: false,                              // the first grime, trash and dirty windows of a new restaurant are there
        xp: 0,                                        // the chef's experience (levels: LEVEL_XP)
        looks: { base: 1, table: {}, chair: {}, lamp: {}, stool: {}, bar: {} },   // each table's, chair's, lamp's and bar stool's step, the bar's (1 junk .. 5 luxury); base: what the others are
        day: newDay(1)
      };
      ['knife', 'broth', 'spice', 'roller', 'mallet', 'rag', 'bag'].forEach(function(kind){
        var o = { id: st.nextId++, kind: kind, at: 'home' };
        if (kind === 'bag') o.load = 0;
        if (kind === 'broth'){ o.left = COOK.jug; st.broth = COOK.stock - COOK.jug; }
        st.items[o.id] = o; st.tools[kind] = o.id;
      });
      st.knife = st.tools.knife;
      st.pots = [st.pot]; st.potAt = 0;   // (a second pot comes from the shop)
      return st;
    }
    var state = newState();
    // the pot the chef works at, and doing something with another pot for a moment (all the pot code uses state.pot / place.pot)
    function usePot(i){ if (!state.pots[i]) return; state.pot = state.pots[i]; state.potAt = i; if (place.pots && place.pots[i]) place.pot = place.pots[i]; }
    function withPot(i, fn){
      var a = state.pot, ai = state.potAt, b = place.pot;
      state.pot = state.pots[i]; state.potAt = i; if (place.pots && place.pots[i]) place.pot = place.pots[i];
      try { return fn(); } finally { state.pot = a; state.potAt = ai; place.pot = b; }
    }
    function inside(){ return state.guests.some(function(g){ return g.phase !== 'away'; }); }   // is a guest still in the restaurant?
    // supplies: what is in the kitchen, what the kitchen holds, and how much more may be ordered
    function emptyGoods(){ return { potato: 0, carrot: 0, onion: 0, broth: 0, sausage: 0 }; }
    function parcels(){ return Object.keys(state.items).map(function(id){ return state.items[id]; }).filter(function(o){ return o.kind === 'parcel'; }); }
    // (a whole vegetable taken out and not cut yet still counts: it goes back into a crate)
    function loose(kind){ return Object.keys(state.items).filter(function(id){ var o = state.items[id]; return o.kind === kind && !o.cut; }).length; }
    function stockOf(kind){ return kind === 'broth' ? state.broth + state.items[state.tools.broth].left : kind === 'sausage' ? state.fridge + loose(kind) : state.crates[kind] + state.store[kind] + loose(kind); }
    function kitchenCap(){ return RULES.crateStock * (state.owned.bigkitchen ? 2 : 1); }
    function storeCap(){ return RULES.storeStock * (state.owned.bigstore ? 2 : 1); }
    function fridgeCap(){ return RULES.fridgeStock * (state.owned.bigfridge ? SHOP_EFFECT.bigfridge : 1); }
    function holds(kind){ return kind === 'broth' ? COOK.stock : kind === 'sausage' ? fridgeCap() : kitchenCap() + storeCap(); }
    function coming(kind){   // ordered or delivered, but not unpacked yet
      var n = 0;
      state.orders.forEach(function(o){ n += o.goods[kind] || 0; });
      parcels().forEach(function(p){ n += p.goods[kind] || 0; });
      return n;
    }
    function room(kind){ return Math.max(0, Math.floor(holds(kind) - stockOf(kind) - coming(kind) + 1e-6)); }
    // how nice the room is (0 .. 1): shabby to start with, better with what was bought
    function xpLevel(xp){ var n = 1; while (n < LEVEL_XP.length && (xp || 0) >= LEVEL_XP[n]) n++; return n; }
    function level(){ return xpLevel(state.xp); }
    function has(key){ return !!STARTS[key] || !!state.owned[key]; }
    function stepPrice(key){ var s = STEP[key], t = shopItem(key); return s && s.step.price !== undefined ? s.step.price : t ? t.price : 0; }
    function stepName(key){ var s = STEP[key], t = shopItem(key); return s && s.step.name ? s.step.name : t ? t.name : key; }
    // can it be had now: null if yes, else why not
    function stepBlock(key){
      var s = STEP[key];
      if (s){
        if (level() < s.step.level) return 'Level ' + s.step.level;
        if (s.step.needs && !has(s.step.needs)) return 'Needs ' + stepName(s.step.needs);
        var i = s.tree.steps.indexOf(s.step);
        if (!s.step.needs && i > 0 && !has(s.tree.steps[i - 1].key)) return 'Needs ' + stepName(s.tree.steps[i - 1].key);
      }
      if (NEEDS_LOOK[key] && !has(NEEDS_LOOK[key])) return 'Needs ' + stepName(NEEDS_LOOK[key]);
      return null;
    }
    function craftSpeed(work){   // (work: 'paint', 'tile', 'floor', 'scrub': its specialist adds half again)
      var s = 1 + 0.25 * ['craft1', 'craft2', 'craft3'].filter(has).length;
      if (work) TREES[3].steps.forEach(function(st){ if (st.only === work && has(st.key)) s += 0.5; });
      return s;
    }
    // the tables and chairs: how many there are, the step each is in
    function pieceCount(kind){ return ctx.tables && ctx.tables.count ? ctx.tables.count(kind) : 0; }
    function tierOf(kind, i){ var L = state.looks || {}, t = (L[kind] || {})[i] || L.base || 2; return t >= 1 && t <= 5 ? Math.floor(t) : 2; }   // (looked over: the host's state comes unchecked)
    function pieceBase(key){ var st = NEEDS_LOOK[key]; return st ? +st.slice(3) : 2; }   // (the step that unlocks it)
    function pieceLook(f){ var b = pieceBase(f.key); return f.look >= b && f.look <= 5 ? Math.floor(f.look) : b; }
    function pieceModel(f){ var k = f.key + '_t' + pieceLook(f); return MODELS[k] ? k : f.key; }   // (its look's model key)
    function piecePrice(f, t){ var it = furnitureItem(f.key); return it ? Math.round(it.price * FURN_PIECE_PRICE[t]) : 0; }
    function looksShare(){   // (0: all junk .. 1: all luxury; each kind counts the same, however many pieces it has)
      var kinds = 0, sum = 0;
      FURN_KINDS.forEach(function(k){ var n = pieceCount(k), t = 0; if (!n) return; for (var i = 0; i < n; i++) t += tierOf(k, i) - 1; sum += t / (n * 4); kinds++; });
      return kinds ? sum / kinds : 0;
    }
    function mood(){
      var m = RULES.review.mood + FURN_TIER_MOOD * looksShare() + TREES[0].steps.reduce(function(s, st){ return s + (st.mood && has(st.key) ? st.mood : 0); }, 0) + (state.owned.candles ? SHOP_EFFECT.candles : 0) + (state.owned.plants ? SHOP_EFFECT.plants : 0) + (state.owned.bigroom ? SHOP_EFFECT.bigroom : 0);
      state.furniture.forEach(function(f){ var it = furnitureItem(f.key); if (it && f.placed && !MODELS[f.key].failed) m += it.mood * (1 + FURN_PIECE_MOOD * (pieceLook(f) - pieceBase(f.key))); });
      m += LOOK_MOOD * (doneShare('walls', 'cream') + doneShare('floor', 'tiles')) / 2;
      return clamp(m);
    }
    // The restaurant's stars: the average of the latest reviews (0 = nobody has written one yet).
    function reputation(){
      var list = state.reviews.slice(-RULES.review.keep), sum = 0;
      list.forEach(function(r){ sum += r.stars; });
      return list.length ? sum / list.length : 0;
    }
    // how much of the walls / the floor was done over (0 .. 1)
    function doneShare(part, plain){
      var S2 = ctx.surfaces, list = !S2 ? [] : part === 'walls' ? S2.panels : S2.squares, n = 0, all = 0;
      list.forEach(function(p){ if (p.area === (state.owned.bigroom ? 'left' : 'ext') || p.area === 'kitchen' || p.area === 'store' || p.area === 'kitEnd' || p.area === 'kitExt') return; all++;   // (only what the guests can see: see index.html panelShown)
        var v = state.decor[part][p.id]; if (v && v !== plain) n++; });
      return all ? n / all : 0;
    }
    // where a delivered thing is put down: the first free place in a row along the storeroom's wall
    // (there are at most DOCK_SLOTS - 1 buckets and packs at a time, bought or on their way: see buyLook)
    function freeSlot(){
      var taken = {};
      Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (o.at === 'dock') taken[o.slot || 0] = true; });
      taken[0] = true;   // (slot 0 is the delivery box's)
      for (var i = 1; i < DOCK_SLOTS; i++) if (!taken[i]) return i;
      return DOCK_SLOTS - 1;
    }
    function thingsAround(){
      return Object.keys(state.items).filter(function(id){ var k = state.items[id].kind; return k === 'paint' || k === 'boards' || k === 'tiles'; }).length +
             state.orders.filter(function(o){ return !!o.thing; }).length;
    }
    function surfaceOf(list, id){ var S2 = ctx.surfaces; return S2 && S2[list].filter(function(p){ return p.id === id; })[0]; }
    function furniturePiece(id){ for (var i = 0; i < state.furniture.length; i++) if (state.furniture[i].id === id) return state.furniture[i]; return null; }
    function dirtyOnTables(){ return Object.keys(state.items).filter(function(id){ var o = state.items[id]; return o.kind === 'dirty' && o.at === 'table'; }).length; }
    // is a dirty bowl still standing at this guest's place? (nobody sits down there until it is cleared away)
    var MAX_SEATS = 64;   // (more chairs than the dining room could ever have: what a saved chair number may be)
    // the chairs nobody sits on (or is on the way to) and with no dirty bowl in front of them
    function bowlSpot(sp){
      var t = sp.table, f = V(Math.sin(sp.rot), 0, Math.cos(sp.rot));
      if (!t) return V(sp.x, 1, sp.z);
      var edge = ctx.tables && ctx.tables.edgeAlong ? ctx.tables.edgeAlong(t, sp.x, sp.z, f) : null;
      if (edge === null) edge = (t.x - sp.x) * f.x + (t.z - sp.z) * f.z - t.halfZ;
      return V(sp.x, t.top, sp.z).addScaledVector(f, edge + 0.34);
    }
    function freeSeats(){
      var info = ctx.getGuests()[0], n = info && info.chairs ? info.chairs() : 0, taken = {};
      state.guests.forEach(function(g){ if (g.phase !== 'away' && num(g.seat)) taken[g.seat] = true; });
      Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (o.kind === 'dirty' && o.at === 'table' && num(o.seat)) taken[o.seat] = true; });
      var out = []; for (var k = 0; k < n; k++) if (!taken[k] && (!ctx.tables || !ctx.tables.usable || ctx.tables.usable(k))) out.push(k);   // (a chair not at a table: nobody sits there)
      return out;
    }
    // A guest's visit is over: what it was like, the stars for it, and (if the guest writes one) the review.
    // served: the guest got the stew (g.q: how good it was, g.patience: the patience that was left when it came).
    function review(g, served){
      var W = RULES.review, stains = play.getStains ? play.getStains().length : 0;   // (the floor is gameplay.js's)
      var f = { food: served ? clamp(num(g.q) ? g.q : 1) : 0, wait: served ? clamp((num(g.patience) ? g.patience : 1) * 1.15) : 0,
                clean: clamp(1 - W.dirt * (stains + restoreDirt()) - W.dishes * dirtyOnTables() - W.spills * state.spills.length), value: 0, mood: mood() };
      f.value = served ? clamp(0.5 + 0.5 * f.food - PRICE_VALUE * ((num(g.price) ? g.price : dishOf(g.got).price) - dishOf(g.got).price)) : 0;   // a fair price for good food (dearer: worth less)
      var score = 0, weigh = guestType(g.id).weigh, sum = 0;   // (what matters more to this guest counts more)
      Object.keys(W.weights).forEach(function(k){ var w = W.weights[k] * (weigh[k] || 1); sum += w; score += w * f[k]; });
      score /= sum;
      var stars = served ? clamp(Math.round(1 + 4 * score), 1, 5) : 1;
      if (served && Math.random() > W.writes) return null;
      var r = { id: state.nextId++, day: state.day.n, who: g.id, stars: stars, text: '', food: +f.food.toFixed(2), wait: +f.wait.toFixed(2), clean: +f.clean.toFixed(2) };
      r.text = reviewText(stars, f, served, r.id);
      var ate = served && g.got && g.got !== 'stew' ? dishOf(g.got).short : null;   // (the sentences speak of stew: of what he had)
      if (ate) r.text = r.text.replace(/stew/g, ate);
      else if (!served && g.want && g.want !== 'stew') r.text = r.text.replace(/stew/g, dishOf(g.want).short);
      state.reviews.push(r);
      if (state.reviews.length > 60) state.reviews.shift();
      state.day.reviewed++; state.day.stars += stars; g.review = r.id; g.stars = stars;
      return r;
    }
    function priceOf(goods){ var c = 0; GOODS.forEach(function(k){ c += (goods[k] || 0) * RULES.cost[k]; }); return c; }
    function emptyPot(){
      var pot = state.pot;
      FOOD.forEach(function(k){ pot.has[k] = 0; });
      pot.cut = {}; pot.qs = []; pot.broth = 0; pot.spice = 0; pot.cooked = 0; pot.stick = 0; pot.burn = 0; pot.portions = 0; pot.phase = 'empty'; pot.dish = null;
    }
    function inPot(){ return state.pot.broth > 0.02 || FOOD.some(function(k){ return state.pot.has[k] > 0; }); }
    // how good the stew is: how well the vegetables were cut, the right amount of broth
    // and of seasoning, and whether it burnt
    function potQuality(){
      var pot = state.pot, q = pot.qs.length ? pot.qs.reduce(function(x, y){ return x + y; }, 0) / pot.qs.length : 1;
      var bf = pot.broth < COOK.brothOk[0] ? 0.8 : pot.broth > COOK.brothOk[1] ? 0.85 : 1;
      var d = Math.abs(pot.spice - COOK.spice), sf = d === 0 ? 1 : d === 1 ? 0.92 : d === 2 ? 0.8 : pot.spice < COOK.spice ? 0.7 : 0.6;
      return clamp(q * bf * sf * (1 - 0.8 * pot.burn));
    }
    // how fast it catches on the bottom (per second) at a temperature
    function catchRate(temp){
      var T0 = COOK.catchTime;
      if (temp < COOK.catchAt) return 0;
      for (var i = 1; i < T0.length; i++) if (temp <= T0[i][0]){
        var u = (temp - T0[i - 1][0]) / (T0[i][0] - T0[i - 1][0]);
        return 1 / (T0[i - 1][1] + (T0[i][1] - T0[i - 1][1]) * u);
      }
      return 1 / T0[T0.length - 1][1];
    }
    function guest(id){ for (var i = 0; i < state.guests.length; i++) if (state.guests[i].id === id) return state.guests[i]; return null; }
    function carried(){ return state.carry ? state.items[state.carry] : null; }
    function isVeg(kind){ return VEG.indexOf(kind) >= 0; }     // (kept in a crate)
    function isFood(kind){ return FOOD.indexOf(kind) >= 0; }   // (cut on the block, put into the pot)
    function hasFridge(){ var k = ctx.getKitchen && ctx.getKitchen(); return !!(k && k.fridgeAt) && !MODELS.sausage.failed; }
    function known(k){ return k === 'stew' || !!state.owned['recipe_' + k]; }   // (a recipe he has)
    function menu(){ var m = Object.keys(RECIPES).filter(function(k){ return known(k) && state.offer[k] !== false; }); return m.length ? m : ['stew']; }
    var PRICE_RANGE = [5, 16];
    function dishPrice(k){ var p = state.prices[k]; return num(p) ? p : dishOf(k).price; }
    // dearer than usual: each euro more makes it worth this much less to a guest, and guests come this much less often
    var PRICE_VALUE = 0.12, PRICE_GUESTS = 0.07;
    function dearer(){ var m = menu(), d = 0; m.forEach(function(k){ d += dishPrice(k) - dishOf(k).price; }); return d / m.length; }
    function dishOf(k){ return isDish(k) ? RECIPES[k] : RECIPES.stew; }
    // the dishes the pot can still become (what is in it fits their recipe), the closest first
    function fits(has){
      return Object.keys(RECIPES).filter(known).filter(function(k){ return FOOD.every(function(v){ return has[v] <= RECIPES[k].needs[v]; }); })
        .sort(function(a, b){ return lacking(a, has) - lacking(b, has); });
    }
    function lacking(k, has){ var n = 0; FOOD.forEach(function(v){ n += Math.max(0, RECIPES[k].needs[v] - has[v]); }); return n; }
    function potDish(){ var pot = state.pot; if (pot.dish) return pot.dish; var f = fits(pot.has); return f[0] || null; }
    function missing(){ var k = potDish(); return k ? FOOD.filter(function(v){ return state.pot.has[v] < RECIPES[k].needs[v]; }) : FOOD.slice(); }
    function newItem(kind){ var it = { id: state.nextId++, kind: kind, at: 'hand' }; state.items[it.id] = it; state.carry = it.id; return it; }
    function dropItem(it){ delete state.items[it.id]; if (state.carry === it.id) state.carry = null; }
    function cutCount(o){ return o.cut ? o.cut.a.length + o.cut.b.length : 0; }
    function isCut(o){ return !!(o.cut && o.cut.done); }
    // which way the next cut goes ('a' across the length, 'b' across the width), null when it is cut up
    function cutAxis(o){ var p = CUTS[o.kind], c = o.cut; if (!p || isCut(o)) return null; return !c || c.a.length < p.a ? 'a' : 'b'; }
    // where a cut may be made along that way: [lo, hi] in the vegetable's own frame, and how far cuts must be apart
    function cutLimits(o, ax){
      var p = CUTS[o.kind], rg = MODELS[o.kind].range[ax], gap = (rg[1] - rg[0]) * 0.09;
      return { lo: rg[0] + gap, hi: p.dropEnd && ax === 'a' ? rg[1] + gap * 0.5 : rg[1] - gap, gap: gap };
    }
    // Each action checks by itself whether it is allowed and changes nothing if it is not.
    var throwClock = 0, lastThrow = -1e9, lastHit = null;   // (game seconds, for the pause between throws)
    function act(type, arg){
      var pot = state.pot, it = carried(), day = state.day, g;
      switch (type){
        case 'take':       // a vegetable out of its crate
          if (it || !isVeg(arg) || state.crates[arg] <= 0) return false;
          state.crates[arg]--; newItem(arg); return true;
        case 'putBack':    // ... and back into it
          if (!it || !isVeg(it.kind) || it.cut || state.crates[it.kind] >= kitchenCap()) return false;
          state.crates[it.kind]++; dropItem(it); return true;
        case 'takeStore':  // a vegetable out of its crate in the storeroom
          if (it || !isVeg(arg) || state.store[arg] <= 0) return false;
          state.store[arg]--; newItem(arg); return true;
        case 'putStore':   // ... and back into it
          if (!it || !isVeg(it.kind) || it.cut || state.store[it.kind] >= storeCap()) return false;
          state.store[it.kind]++; dropItem(it); return true;
        case 'unpackStore':   // out of the delivery box into the storeroom's crate: arg = which vegetable
          if (!it || it.kind !== 'parcel' || !isVeg(arg) || !(it.goods[arg] > 0)) return false;
          var putS = Math.min(it.goods[arg], storeCap() - state.store[arg]);
          if (putS <= 0) return false;
          state.store[arg] += putS; it.goods[arg] -= putS;
          if (!GOODS.some(function(k){ return it.goods[k] > 0; })) dropItem(it);
          return true;
        case 'takeFridge': // a sausage out of the fridge
          if (it || state.fridge <= 0) return false;
          state.fridge--; newItem('sausage'); return true;
        case 'putFridge':  // ... and back into it
          if (!it || it.kind !== 'sausage' || it.cut || state.fridge >= fridgeCap()) return false;
          state.fridge++; dropItem(it); return true;
        case 'staffWipe':  // the cleaner wipes a spill: arg = { id, amount }
          var sp2 = null, si2 = -1;
          state.spills.forEach(function(s, i){ if (arg && s.id === arg.id){ sp2 = s; si2 = i; } });
          if (!state.owned.cleaner || !sp2 || !(arg.amount > 0)) return false;
          sp2.left -= arg.amount; if (sp2.left <= 0) state.spills.splice(si2, 1);
          return true;
        case 'wipe':       // the cloth over a spill: arg = { id, amount } (share of it wiped off)
          var sp = null, si = -1;
          state.spills.forEach(function(s, i){ if (arg && s.id === arg.id){ sp = s; si = i; } });
          if (!it || it.kind !== 'rag' || !sp || !(arg.amount > 0)) return false;
          sp.left -= arg.amount; if (sp.left <= 0) state.spills.splice(si, 1);
          return true;
        case 'startWasher':   // the bowls in it are washed (no more go in until it is done)
          if (!state.owned.dishwasher || !state.washer.bowls || state.washer.left > 0) return false;
          state.washer.left = RULES.washer.time; return true;
        case 'loadWasher':   // the dirty bowl in his hands into the dishwasher (while it is not washing)
          var wsh = state.washer;
          if (!it || it.kind !== 'dirty' || !state.owned.dishwasher || wsh.bowls >= RULES.washer.holds || wsh.left > 0) return false;
          wsh.bowls++;
          dropItem(it); return true;
        case 'wash':       // the dirty bowl in his hands, at the sink: clean again
          if (!it || it.kind !== 'dirty') return false;
          it.kind = 'bowl'; return true;
        case 'takeBowl':
          if (it || state.bowls <= 0) return false;
          state.bowls--; newItem('bowl'); return true;
        case 'returnBowl':   // (a dirty one only where the kitchen has no sink to wash it)
          if (!it || (it.kind !== 'bowl' && !(it.kind === 'dirty' && !(ctx.getKitchen() || {}).sinkAt))) return false;
          state.bowls++; dropItem(it); return true;
        case 'putDown':    // onto a work surface: arg = { x, y, z }
          if (!it || !arg || HOME[it.kind] || it.kind === 'paint' || it.kind === 'boards' || it.kind === 'tiles') return false;   // (those go back to the storeroom)
          if (!num(arg.x) || !num(arg.y) || !num(arg.z) || Math.abs(arg.x) > 20 || Math.abs(arg.z) > 20 || arg.y < 0 || arg.y > 3.5) return false;
          it.at = 'surface'; it.x = arg.x; it.y = arg.y; it.z = arg.z; it.rot = num(arg.rot) ? arg.rot : 0; state.carry = null; return true;
        case 'pickUp':     // arg = item id
          g = state.items[arg];
          if (it || !g || (g.at !== 'surface' && g.at !== 'board' && g.at !== 'home' && g.at !== 'dock' && g.at !== 'pass' && !(g.at === 'table' && g.kind === 'dirty'))) return false;
          if (g.at === 'pass') delete g.slot;
          delete g.tilt;
          if (g.at === 'table') delete g.guest;
          if (g.at === 'board'){
            if (!isCut(g) && cutCount(g) > 0) return false;   // half cut: it stays until it is done
            state.board = null;
          }
          g.at = 'hand'; state.carry = g.id; return true;
        case 'putKnife': case 'putHome':   // a tool back to its place (the jug is filled up again there)
          if (!it || !HOME[it.kind]) return false;
          it.at = 'home'; state.carry = null;
          if (it.kind === 'broth'){   // it is filled up from the stock
            var fillUp = Math.min(COOK.jug - it.left, state.broth);
            it.left += fillUp; state.broth -= fillUp;
          }
          return true;
        case 'toBoard':    // a vegetable (or a sausage) onto the chopping block: arg = which way it lies
          if (!it || !isFood(it.kind) || state.board) return false;
          it.at = 'board'; it.rot = +arg || 0; state.board = it.id; state.carry = null; return true;
        case 'turnBoard':  // turn what lies on the block
          g = state.items[state.board]; if (!g) return false;
          g.rot = +arg || 0; return true;
        case 'cut':        // arg = where along the vegetable (in its own frame, metres from its middle)
          g = state.items[state.board];
          if (!it || it.kind !== 'knife' || !g || typeof arg !== 'number') return false;
          var ax = cutAxis(g);
          if (!ax) return false;
          var lim = cutLimits(g, ax), cut = g.cut || { a: [], b: [], done: false, q: 0 };
          if (arg < lim.lo - 1e-6 || arg > lim.hi + 1e-6) return false;
          if (cut[ax].some(function(c){ return Math.abs(c - arg) < lim.gap; })) return false;
          cut[ax].push(arg); cut[ax].sort(function(x, y){ return x - y; }); g.cut = cut;
          var plan = CUTS[g.kind], md = MODELS[g.kind];
          if (cut.a.length >= plan.a && cut.b.length >= plan.b){
            cut.done = true;
            var qa = evenness(cut.a, md.range.a, plan.dropEnd);
            cut.q = plan.b ? (qa + evenness(cut.b, md.range.b, false)) / 2 : qa;
            if (state.owned.cleaver) cut.q += (1 - cut.q) * SHOP_EFFECT.cleaver;   // (a sharp blade: cleaner cuts)
          }
          return true;
        case 'addToPot':
          if (!it || !isFood(it.kind) || !isCut(it) || (pot.phase !== 'empty' && pot.phase !== 'filling') || pot.dish) return false;
          var more = {}; FOOD.forEach(function(v){ more[v] = pot.has[v] + (v === it.kind ? 1 : 0); });
          if (!fits(more).length) return false;   // (no dish on the menu has that much of it)
          pot.has[it.kind]++; pot.cut[it.kind] = it.cut; pot.qs.push(it.cut.q); dropItem(it); pot.phase = 'filling';
          return true;
        case 'pour':       // broth from the jug in his hand: arg = how much
          if (!it || it.kind !== 'broth' || !(arg > 0) || (pot.phase !== 'empty' && pot.phase !== 'filling')) return false;
          var amount = Math.min(arg, it.left, COOK.brothMax - pot.broth);
          if (amount <= 0) return false;
          it.left -= amount; pot.broth += amount; pot.phase = 'filling'; return true;
        case 'season':     // one shake from the shaker in his hand
          if (!it || it.kind !== 'spice' || !inPot() || (pot.phase !== 'filling' && pot.phase !== 'ready') || pot.spice >= COOK.spiceMax) return false;
          pot.spice++; return true;
        case 'stir':       // with the ladle: arg = how far it went round (radians)
          if (it || !(arg > 0) || !inPot() || pot.phase === 'burnt') return false;
          pot.stick = Math.max(0, pot.stick - arg / (Math.PI * 2) * COOK.stirTurn); return true;
        case 'open':       // the front door: the opening hours begin
          if (day.phase !== 'prep') return false;
          day.phase = 'open'; state.open = true; state.nextGuest = RULES.firstGuest; return true;
        case 'close':      // ... and end: nobody new comes in, who is inside finishes the meal
          if (day.phase !== 'open') return false;
          day.phase = 'closed'; state.open = false; return true;
        case 'dismiss':    // staff let go: no more wages (hired again, the shop's price is paid again)
          var st0 = shopItem(arg);
          if (!st0 || st0.cat !== 'staff' || !state.owned[arg]) return false;
          delete state.owned[arg];
          if (arg === 'waiter'){   // (what he carries and what stands on the bar for him: on the bar, for the chef to take)
            dropWaiterBowl(); job = null;
            if (ctx.getWaiter && ctx.getWaiter().ready()){ ctx.getWaiter().hold(null); var WP0 = ctx.getWaiter().place;
              Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (o.at !== 'pass') return; var ps = WP0.pass[o.slot] || WP0.pass[0]; o.at = 'surface'; o.x = ps.x; o.y = WP0.barTop; o.z = ps.z; o.rot = 0; delete o.slot; if (objs[id]) objs[id].placed = false; }); }
          }
          if (arg === 'cleaner') cjob = null;
          return true;
        case 'purchase':   // something from the shop: arg = its key
          var thing = shopItem(arg);
          if (arg === 'recipe_sausage' && !hasFridge()) return false;
          if (arg === 'pot2' && !(ctx.getKitchen && ctx.getKitchen() && ctx.getKitchen().potAt2)) return false;
          if (arg === 'waiter' && !(ctx.getWaiter && ctx.getWaiter().ready())) return false;
          if (!thing || state.owned[arg] || state.money < thing.price || stepBlock(arg)) return false;
          state.money -= thing.price; day.spent += thing.price; state.owned[arg] = true;
          if (arg === 'bowls') state.bowls += SHOP_EFFECT.bowls;
          if (arg === 'pot2' && state.pots.length < 2) state.pots.push(newPot());
          return true;
        case 'learn':      // a step of a skill tree that is not a thing of the shop: arg = its key
          var ls = STEP[arg];
          if (!ls || shopItem(arg) || has(arg) || stepBlock(arg) || state.money < stepPrice(arg)) return false;
          state.money -= stepPrice(arg); day.spent += stepPrice(arg); state.owned[arg] = true; return true;
        case 'lookUp':     // a table, chair or lamp brought up one step of the Ambience tree: arg = { kind: 'table' | 'chair' | 'lamp', i (its number) }
          if (arg && arg.kind === 'piece'){   // (a bought piece of furniture: i = its id)
            var lf = furniturePiece(arg.i), lpt = lf && pieceLook(lf) + 1;
            if (!lf || !lf.placed || lpt > 5 || !MODELS[lf.key + '_t' + lpt] || !has(TREES[0].steps[lpt - 1].key) || state.money < piecePrice(lf, lpt)) return false;
            state.money -= piecePrice(lf, lpt); day.spent += piecePrice(lf, lpt); lf.look = lpt; return true;
          }
          var lk = arg && FURN_KINDS.indexOf(arg.kind) >= 0 ? arg.kind : null, li = arg && arg.i;
          if (!lk || !(li >= 0 && li < pieceCount(lk) && Math.floor(li) === li)) return false;
          var lt = tierOf(lk, li) + 1, lp = FURN_TIERS[lk][lt];
          if (lt > 5 || !has(TREES[0].steps[lt - 1].key) || state.money < lp) return false;
          state.money -= lp; day.spent += lp; state.looks[lk][li] = lt; return true;
        case 'buyFurniture':   // a piece of furniture: it waits to be placed (arg = its key)
          var fi = furnitureItem(arg);
          if (!fi || stepBlock(arg) || state.money < fi.price || state.furniture.some(function(f){ return !f.placed; }) || state.furniture.filter(function(f){ return f.key === arg; }).length >= FURNITURE_MAX) return false;
          state.money -= fi.price; day.spent += fi.price;
          state.furniture.push({ id: state.nextId++, key: arg, x: 0, z: 0, rot: 0, placed: false });
          return true;
        case 'place':      // a piece put down: arg = { id, x, z, rot } (checked by the one who places it: placeOk)
          var pf = furniturePiece(arg && arg.id);
          if (!pf || pf.placed || !num(arg.x) || !num(arg.z) || !num(arg.rot)) return false;
          pf.x = arg.x; pf.z = arg.z; pf.rot = arg.rot; pf.placed = true; return true;
        case 'unplace':    // picked up again to be moved
          var uf = furniturePiece(arg);
          if (!uf || !uf.placed || state.furniture.some(function(f){ return !f.placed; })) return false;
          uf.placed = false; return true;
        case 'buyLook':    // a bucket of paint or a pack of flooring: arg = 'wall:sage' / 'floor:planks'; it is delivered
          var lp = String(arg).split(':'), li = lookItem(lp[0], lp[1]);
          if (!li || state.money < li.price || thingsAround() >= DOCK_SLOTS - 1) return false;
          state.money -= li.price; day.spent += li.price;
          state.orders.push({ id: state.nextId++, goods: emptyGoods(), cost: li.price, left: RULES.delivery,
                              thing: lookThing(lp[0], lp[1]) });
          return true;
        case 'price':      // the menu: arg = { dish, price } (whole euros)
          if (!arg || !isDish(arg.dish) || !known(arg.dish) || !num(arg.price) || arg.price !== Math.round(arg.price) || arg.price < PRICE_RANGE[0] || arg.price > PRICE_RANGE[1]) return false;
          state.prices[arg.dish] = arg.price; return true;
        case 'offer':      // a dish on / off the menu: arg = { dish, on } (one stays on)
          if (!arg || !isDish(arg.dish) || !known(arg.dish)) return false;
          if (!arg.on && menu().length <= 1 && menu()[0] === arg.dish) return false;
          state.offer[arg.dish] = !!arg.on; return true;
        case 'setDown':    // a bucket or a pack onto the floor where he works: arg = { x, z, rot }
          if (!it || (it.kind !== 'paint' && it.kind !== 'boards' && it.kind !== 'tiles') || !arg || !num(arg.x) || !num(arg.z)) return false;
          it.at = 'surface'; it.x = arg.x; it.y = 0; it.z = arg.z; it.rot = num(arg.rot) ? arg.rot : 0; state.carry = null; return true;
        case 'dip':        // the roller into a bucket of paint that stands somewhere: arg = the bucket's id
          g = state.items[arg];
          if (!it || it.kind !== 'roller' || !g || g.kind !== 'paint' || g.at === 'hand' || !(g.left > 0) || (it.color === g.color && it.load >= 0.999)) return false;
          it.color = g.color; it.load = 1;
          if (--g.left <= 0) dropItem(g);   // (the empty bucket is thrown away)
          return true;
        case 'roll':       // paint goes from the roller onto the wall: arg = how much (1 = a whole panel)
          if (!it || it.kind !== 'roller' || !it.color || !(arg > 0)) return false;
          it.load = Math.max(0, (it.load || 0) - arg); return true;
        case 'paint':      // a panel the roller has covered all over: arg = the panel's id
          if (!it || it.kind !== 'roller' || !it.color || !surfaceOf('panels', arg) || !ctx.panelShown(surfaceOf('panels', arg)) || (state.decor.walls[arg] || 'cream') === it.color) return false;
          state.decor.walls[arg] = it.color; return true;
        case 'pickFloor':  // a floor chosen on the tablet: arg = its key ('planks', 'checker', ...); the mallet into his hands
          var fl = lookItem('floor', arg), mal = state.items[state.tools.mallet];
          if (!fl || !mal || (it && it !== mal) || (!it && mal.at === 'hand')) return false;   // (in another cook's hands: not now)
          state.floorPick = arg;
          if (!it){ mal.at = 'hand'; state.carry = mal.id; }
          return true;
        case 'layPaid':    // a floor square laid with the mallet in the floor picked on the tablet: arg = square id; it costs RULES.restore.floorSquare
          var sqp = surfaceOf('squares', arg), fk = state.floorPick, price = RULES.restore.floorSquare;
          if (!it || it.kind !== 'mallet' || !fk || !lookItem('floor', fk) || !sqp || !ctx.squareShown(sqp) || (state.decor.floor[arg] || 'tiles') === fk || state.money < price) return false;
          state.decor.floor[arg] = fk; state.money -= price; day.spent += price; return true;
        case 'lay':        // a floor square laid with the mallet, the boards from a pack nearby: arg = { id, pack }
          var pk = arg && state.items[arg.pack], sq = arg && surfaceOf('squares', arg.id);
          if (!it || it.kind !== 'mallet' || !pk || pk.kind !== 'boards' || pk.at === 'hand' || !(pk.left > 0) || !sq || !ctx.squareShown(sq) || (state.decor.floor[arg.id] || 'tiles') === pk.floor) return false;
          state.decor.floor[arg.id] = pk.floor; if (--pk.left <= 0) dropItem(pk); return true;
        case 'buy':        // an order at the computer: arg = { potato, carrot, onion, broth, sausage } (how many of each)
          if (!arg) return false;
          var goods = emptyGoods(), any = false, inRoom = true;   // (not "fits": that is the function for the pot)
          GOODS.forEach(function(k){
            var n = arg[k] || 0;
            if (n !== Math.floor(n) || n < 0 || n > room(k)) inRoom = false;
            goods[k] = n; if (n > 0) any = true;
          });
          var price = priceOf(goods);
          if (!inRoom || !any || price > state.money) return false;
          state.money -= price; day.spent += price;
          state.orders.push({ id: state.nextId++, goods: goods, cost: price, left: RULES.delivery });
          return true;
        case 'unpack':     // out of the delivery box in his hands into the kitchen's stock: arg = which goods
          if (!it || it.kind !== 'parcel' || !(it.goods[arg] > 0)) return false;
          var put = arg === 'broth' ? it.goods.broth : arg === 'sausage' ? Math.min(it.goods.sausage, fridgeCap() - state.fridge) : Math.min(it.goods[arg], kitchenCap() - state.crates[arg]);
          if (put <= 0) return false;
          if (arg === 'broth'){
            var jug2 = state.items[state.tools.broth];
            state.broth += put;
            if (jug2.at === 'home'){ var top = Math.min(COOK.jug - jug2.left, state.broth); jug2.left += top; state.broth -= top; }
          } else if (arg === 'sausage') state.fridge += put;
          else state.crates[arg] += put;
          it.goods[arg] -= put;
          if (!GOODS.some(function(k){ return it.goods[k] > 0; })) dropItem(it);   // the empty box is thrown away
          return true;
        case 'toDock':     // a delivery back to where it was delivered
          if (!it || (it.kind !== 'parcel' && it.kind !== 'paint' && it.kind !== 'boards')) return false;
          if (it.kind === 'parcel' && parcels().some(function(p){ return p.at === 'dock'; })) return false;
          it.at = 'dock'; it.slot = it.kind === 'parcel' ? 0 : freeSlot(); state.carry = null; return true;
        case 'endDay':     // everybody has gone: the day's accounts
          if (day.phase !== 'closed' || inside()) return false;
          var wages = (state.owned.waiter && waiterHere() ? RULES.staff.wage : 0) + (state.owned.cleaner && cleanerHere() ? RULES.cleaner.wage : 0);   // (the waiter's and the cleaner's)
          state.money -= wages; day.spent += wages;
          day.report = { n: day.n, served: day.served, lost: day.lost, sales: day.sales, tips: day.tips, cost: day.spent, wages: wages, cleaned: day.cleaned || 0,
                         reviews: day.reviewed, stars: day.reviewed ? day.stars / day.reviewed : 0,
                         profit: day.sales + day.tips - day.spent, money: state.money };
          state.history.push(day.report);
          if (state.history.length > 60) state.history.shift();
          day.phase = 'done'; return true;
        case 'nextDay':    // the next morning
          if (day.phase !== 'done') return false;
          state.day = newDay(day.n + 1);
          state.guests.forEach(function(x){ x.rest = 0; }); state.nextGuest = RULES.firstGuest;
          if (state.restored) dirtyAgain();   // (a day of guests: new grime on the walls, the windows dusty again)
          return true;
        case 'heat':       // the stove: on / off (or arg = 0 / 1)
          pot.heat = typeof arg === 'number' ? clamp(Math.round(arg), 0, COOK.heat.length - 1) : (pot.heat + 1) % COOK.heat.length; return true;
        case 'dumpPot':    // throw away what burnt
          if (it || pot.phase !== 'burnt') return false;
          emptyPot(); return true;
        case 'ladle':      // one portion from the pot into the empty bowl in his hands
          if (!it || it.kind !== 'bowl' || pot.phase !== 'ready' || pot.portions <= 0) return false;
          it.kind = 'stew'; it.batch = pot.batch; it.q = pot.quality; it.dish = pot.dish || 'stew';
          if (--pot.portions <= 0) emptyPot();
          return true;
        case 'pourBack':
          if (!it || it.kind !== 'stew' || pot.phase !== 'ready' || it.batch !== pot.batch || pot.portions >= dishOf(pot.dish).portions) return false;
          it.kind = 'bowl'; delete it.batch; delete it.dish; pot.portions++; return true;
        case 'arrive':     // a guest comes in: arg = { id, seat } (a free chair)
          g = guest(arg && arg.id); if (!g || g.phase !== 'away' || !num(arg.seat) || freeSeats().indexOf(arg.seat) < 0) return false;
          g.phase = 'coming'; g.seat = arg.seat; return true;
        case 'seated':     // ... has sat down and reads the menu
          g = guest(arg); if (!g || g.phase !== 'coming') return false;
          g.phase = 'deciding'; g.t = rnd(RULES.decide[0], RULES.decide[1]); return true;
        case 'ready':      // ... has read the menu and wants to order
          g = guest(arg); if (!g || g.phase !== 'deciding') return false;
          g.phase = 'ready'; g.patience = 1; return true;
        case 'order':      // the chef takes the order at the table
          g = guest(arg); if (!g || g.phase !== 'ready') return false;
          var m = menu(), smelt = state.pots.filter(function(p){ return p.dish && m.indexOf(p.dish) >= 0 && p.phase !== 'burnt'; }),
              cooking = smelt.length ? smelt[Math.floor(Math.random() * smelt.length)].dish : null;
          var pick = m[Math.floor(Math.random() * m.length)] || 'stew', way = GUEST_TYPE[g.id];
          if (m.length > 1 && (way === 'picky' || way === 'thrifty') && Math.random() < 0.6){   // (a picky eater likes the dearest dish, a thrifty one the cheapest)
            var byPrice = m.slice().sort(function(a, b){ return dishPrice(a) - dishPrice(b); });
            pick = way === 'picky' ? byPrice[byPrice.length - 1] : byPrice[0];
          }
          g.want = cooking && Math.random() < 0.7 ? cooking : pick;   // (most like what they can smell)
          g.phase = 'waiting'; g.patience = Math.min(1, g.patience + 0.25); return true;   // (glad somebody came)
        case 'left':       // ... has gone out of the door
          g = guest(arg); if (!g || g.phase !== 'leaving') return false;
          g.phase = 'away'; g.rest = RULES.rest; return true;
        case 'serve':
          g = guest(arg); if (!g || g.phase !== 'waiting' || !it || it.kind !== 'stew') return false;
          state.carry = null; serveTo(g, it); return true;
        case 'serveBy':    // the waiter puts the bowl he carries in front of the guest: arg = { guest, item }
          g = guest(arg && arg.guest); var wb = arg && state.items[arg.item];
          if (!g || g.phase !== 'waiting' || !wb || wb.kind !== 'stew' || wb.at !== 'waiter') return false;
          serveTo(g, wb); return true;
        case 'paintCells':   // the roller over cells of a panel: arg = { id, cells: [indices] } (in its grid, see paintGrid)
          var pq = arg && surfaceOf('panels', arg.id);
          if (!it || it.kind !== 'roller' || !it.color || !(it.load > 0) || !pq || !ctx.panelShown(pq) || !Array.isArray(arg.cells)) return false;
          var grid = paintGrid(pq), part = state.decor.part[arg.id];
          if ((!part || part.color !== it.color) && state.decor.walls[arg.id] === it.color) return false;   // (that colour all over already)
          if (!part || part.color !== it.color) part = state.decor.part[arg.id] = { color: it.color, cells: new Array(grid.n + 1).join(state.decor.walls[arg.id] === it.color ? '1' : '0') };
          var pc2 = part.cells.split(''), got = 0;
          arg.cells.forEach(function(c){ if (num(c) && c >= 0 && c < grid.n && pc2[c] !== '1' && it.load > 1e-9){ pc2[c] = '1'; got++; it.load = Math.max(0, it.load - RULES.paint.cell); } });
          if (it.load < 1e-6) it.load = 0;   // (a rest too small to paint with: empty)
          if (!got) return false;
          part.cells = pc2.join('');
          if (pc2.filter(function(c){ return c === '1'; }).length >= Math.ceil(grid.n * 0.97)){ state.decor.walls[arg.id] = it.color; delete state.decor.part[arg.id]; }
          return true;
        case 'buyLookHere':   // bought on the tablet: the bucket / pack stands in front of him at once: arg = { id: 'wall:sage' | 'floor:planks' | 'tile:white', x, z, rot }
          var hp2 = arg && String(arg.id).split(':'), hl = hp2 && lookItem(hp2[0], hp2[1]);
          if (!hl || !num(arg.x) || !num(arg.z) || state.money < hl.price || thingsAround() >= DOCK_SLOTS - 1) return false;
          state.money -= hl.price; day.spent += hl.price;
          var nt = lookThing(hp2[0], hp2[1]); nt.id = state.nextId++; nt.at = 'surface'; nt.x = arg.x; nt.y = 0; nt.z = arg.z; nt.rot = num(arg.rot) ? arg.rot : 0;
          state.items[nt.id] = nt; return true;
        case 'tile':       // a wall panel covered with tiles from a pack nearby: arg = { id, pack }
          var tp = arg && state.items[arg.pack], tq = arg && surfaceOf('panels', arg.id);
          if (it || !tp || tp.kind !== 'tiles' || tp.at === 'hand' || !(tp.left > 0) || !tq || !ctx.panelShown(tq) || state.decor.walls[arg.id] === 'tile:' + tp.tile) return false;
          state.decor.walls[arg.id] = 'tile:' + tp.tile; if (--tp.left <= 0) dropItem(tp); return true;
        case 'scrub':      // the cloth on a grime spot: arg = { id, amount } (share scrubbed off)
          var gs = null; state.grime.forEach(function(s){ if (arg && s.id === arg.id) gs = s; });
          if (!it || it.kind !== 'rag' || !gs || !(arg.amount > 0) || arg.amount > 1) return false;
          gs.left = Math.max(0, gs.left - arg.amount);
          if (gs.left <= 0) state.grime = state.grime.filter(function(s){ return s !== gs; });
          return true;
        case 'bagTrash':   // a piece of trash into the bag: arg = its id
          var tr = null; state.trash.forEach(function(t){ if (t.id === arg) tr = t; });
          if (!it || it.kind !== 'bag' || !tr || (it.load || 0) >= RULES.restore.bagHolds) return false;
          it.load = (it.load || 0) + 1; state.trash = state.trash.filter(function(t){ return t !== tr; }); return true;
        case 'emptyBag':   // the bag into the bin (in his hands, or thrown in: arg = its id)
          var bg = arg !== undefined ? state.items[arg] : it;
          if (!bg || bg.kind !== 'bag' || !(bg.load > 0)) return false;
          bg.load = 0; if (arg !== undefined && bg.at !== 'hand'){ bg.at = 'home'; delete bg.x; delete bg.y; delete bg.z; delete bg.tilt; } return true;
        case 'wipeWindow':   // the cloth over a window: arg = { id, cells: [indices] }; nearly all clean: all clean
          var ws = arg && state.windows[arg.id], wn = RULES.restore.windowCells[0] * RULES.restore.windowCells[1];
          if (!it || it.kind !== 'rag' || typeof ws !== 'string' || !Array.isArray(arg.cells)) return false;
          var wa = ws.split(''); arg.cells.forEach(function(c){ if (num(c) && c >= 0 && c < wn) wa[c] = '0'; });
          var dirtyN = wa.filter(function(c){ return c === '1'; }).length;
          if (dirtyN <= wn * (1 - RULES.restore.windowDone)) wa = wa.map(function(){ return '0'; });
          state.windows[arg.id] = wa.join(''); return true;
        case 'throw':      // what he holds with the mouse button, thrown: arg = { dir (where he looks, length 1), charge }
          var TC = RULES.carry, td = arg && arg.dir;
          if (!it || (TC.throwKinds.indexOf(it.kind) < 0 && !(it.kind === 'bag' && it.load > 0)) || !td || !Array.isArray(td) || td.length !== 3 || !td.every(num)) return false;
          var tl = Math.hypot(td[0], td[1], td[2]);
          if (tl < 0.99 || tl > 1.01 || !num(arg.charge) || arg.charge < TC.minCharge || arg.charge > 1 || throwClock - lastThrow < TC.cooldown) return false;
          lastThrow = throwClock; return true;   // (it leaves his hands as it flies: letFall)
        case 'hit':        // a guest hit by something thrown: arg = guest id
          g = guest(arg);
          if (!g || (g.phase !== 'ready' && g.phase !== 'waiting')) return false;
          lastHit = { id: g.id, before: g.patience };
          g.patience = Math.max(0, g.patience - RULES.carry.hitPatience); lastHit.after = g.patience;
          return true;
        case 'toPass':     // a full bowl onto the bar for the waiter: arg = the place on the bar
          if (!it || it.kind !== 'stew' || !state.owned.waiter || typeof arg !== 'number' || arg !== Math.floor(arg) || !(arg >= 0 && arg < PASS_SLOTS) || passTaken(arg)) return false;
          it.at = 'pass'; it.slot = arg; state.carry = null; return true;
      }
      return false;
    }
    // a bowl put in front of a guest: what it is worth to him
    function serveTo(g, o){
      o.at = 'table'; o.guest = g.id; delete o.slot;
      g.phase = 'eating'; g.t = 0; g.item = o.id;
      var got = o.dish || 'stew', right = got === (g.want || 'stew');
      g.q = (o.q === undefined ? 1 : o.q) * (right ? 1 : 0.75);   // (the review will be about this, and about the patience that was left; not what he ordered: worth less)
      g.got = got; g.price = dishPrice(got);
      g.pay = g.price + Math.round(RULES.tip * guestType(g.id).tip * (1 + TREES[0].steps.reduce(function(s, st){ return s + (st.tip && has(st.key) ? st.tip : 0); }, 0)) * g.patience * (0.4 + 0.6 * g.q));   // quick service and a well made dish tip better (some tip more freely)
    }
    var PASS_SLOTS = 3, DIRTY_SLOTS = [3, 4];   // full bowls on the bar for the waiter; where he puts the dirty ones he cleared
    function passTaken(k){ return Object.keys(state.items).some(function(id){ var o = state.items[id]; return o.at === 'pass' && o.slot === k; }); }
    // a pot on the range as time passes (state.pot)
    function cookPot(dt){
      var pot = state.pot, C = COOK, target = C.target[pot.heat];
      // the temperature follows the heat
      pot.temp += (target - pot.temp) * Math.min(1, (target > pot.temp ? C.warm : C.cool) * dt);
      if (pot.phase === 'filling' || pot.phase === 'ready'){
        // it cooks once everything is in and it is hot enough
        if (pot.phase === 'filling' && !pot.dish && !missing().length && pot.broth >= 0.4 && pot.temp >= C.slow) pot.dish = potDish();
        if (pot.phase === 'filling' && pot.dish && pot.broth >= 0.4 && pot.temp >= C.slow){
          pot.cooked += dt / (dishOf(pot.dish).cookTime * (state.owned.stove ? SHOP_EFFECT.stove : 1)) * (pot.temp >= C.hot ? 1.25 : pot.temp >= C.simmer ? 1 : 0.5);
          if (pot.cooked >= 1){ pot.cooked = 1; pot.phase = 'ready'; pot.portions = dishOf(pot.dish).portions; pot.batch = state.nextId++; }
        }
        // unstirred it catches on the bottom (sooner with too little broth), then it burns
        if (FOOD.some(function(k){ return pot.has[k] > 0; })){
          var rate = catchRate(pot.temp) * (pot.broth < 0.05 ? C.dry : pot.broth < C.brothOk[0] ? C.thick : 1) * (pot.phase === 'ready' ? 0.5 : 1);
          pot.stick = Math.min(1, pot.stick + rate * dt);
          if (pot.stick >= 1) pot.burn += dt / C.burnTime;
          if (pot.temp > C.hot) pot.burn += dt / C.hotBurn;
          if (pot.burn >= 1){ pot.burn = 1; pot.phase = 'burnt'; pot.portions = 0; }
        }
      }
      pot.quality = potQuality();
    }
    // what happens by itself as time passes
    function tick(dt){
      var day = state.day;
      // the clock runs during the opening hours; at closing time the restaurant closes by itself
      if (day.phase === 'open'){
        day.time += dt * (RULES.day.closes - RULES.day.opens) / RULES.day.length;
        if (day.time >= RULES.day.closes){ day.time = RULES.day.closes; act('close'); }
      }
      // the dishwasher: when the wash is over, its bowls are back on the stack
      if (state.washer.left > 0){
        state.washer.left -= dt;
        if (state.washer.left <= 0){ state.washer.left = 0; state.bowls += state.washer.bowls; state.washer.bowls = 0; var wk0 = ctx.getKitchen && ctx.getKitchen(); if (wk0 && wk0.washerAt) dingSound(nearChef(wk0.washerAt, 14)); }
      }
      // orders arrive in the storeroom: a box (what comes while a box still stands there goes into that one)
      for (var oi = state.orders.length - 1; oi >= 0; oi--){
        var od = state.orders[oi];
        od.left -= dt;
        if (od.left > 0) continue;
        if (od.thing){   // a bucket or a pack: put down where deliveries arrive, beside what is there
          var th = od.thing; th.id = state.nextId++; th.at = 'dock'; th.slot = freeSlot(); state.items[th.id] = th;
          state.orders.splice(oi, 1); state.delivered++; continue;
        }
        var box = parcels().filter(function(p){ return p.at === 'dock'; })[0];
        if (!box){ box = { id: state.nextId++, kind: 'parcel', at: 'dock', slot: 0, goods: emptyGoods() }; state.items[box.id] = box; }
        for (var gi = 0; gi < GOODS.length; gi++) box.goods[GOODS[gi]] += od.goods[GOODS[gi]] || 0;
        state.orders.splice(oi, 1); state.delivered++;
      }
      state.pots.forEach(function(p, i){ withPot(i, function(){ cookPot(dt); }); });   // (each pot on its own)
      var away = [];
      state.guests.forEach(function(g){
        if (g.phase === 'deciding'){
          g.t -= dt;
          if (g.t <= 0) act('ready', g.id);
        } else if (g.phase === 'ready'){
          g.patience -= dt / (RULES.orderPatience * guestType(g.id).patience);
          if (g.patience <= 0){ g.phase = 'angry'; g.t = 0; state.lost++; day.lost++; review(g, false); }
        } else if (g.phase === 'waiting'){
          g.patience -= dt / (RULES.patience * guestType(g.id).patience);
          if (g.patience <= 0){ g.phase = 'angry'; g.t = 0; state.lost++; day.lost++; review(g, false); }
        } else if (g.phase === 'eating'){
          g.t += dt;
          if (g.t >= RULES.eatTime){
            g.phase = 'paid'; g.t = 0; state.money += g.pay; state.served++;
            var paidFor = num(g.price) ? g.price : RECIPES.stew.price;
            day.served++; day.sales += paidFor; day.tips += g.pay - paidFor;
            review(g, true);
            var used = state.items[g.item];
            if (used){   // the empty bowl stays on the table, dirty, where it stood
              var gv2 = views[g.id];
              used.kind = 'dirty'; delete used.batch; delete used.q; used.seat = g.seat;
              if (gv2){ used.x = gv2.bowlAt.x; used.y = gv2.bowlAt.y; used.z = gv2.bowlAt.z; }
              else { dropItem(used); state.bowls++; }   // (nowhere to show it: back on the stack)
              if (gv2 && state.spills.length < RULES.spill.most && Math.random() < RULES.spill.chance){   // (beside the bowl and toward the middle of the table, so it shows and stays on it)
                var tbl = gv2.info.spot.table, inw = tbl ? V(tbl.x - gv2.bowlAt.x, 0, tbl.z - gv2.bowlAt.z).normalize() : V(0, 0, 1), acr = V(inw.z, 0, -inw.x);
                var sx = (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.06), sz = 0.1 + Math.random() * 0.06;
                state.spills.push({ id: state.nextId++, x: gv2.bowlAt.x + acr.x * sx + inw.x * sz, y: gv2.bowlAt.y, z: gv2.bowlAt.z + acr.z * sx + inw.z * sz,
                                    kind: 3, size: 0.42 + Math.random() * 0.1, rot: Math.random() * 6.28, left: 1 });
              }
            }
            g.item = null;
          }
        } else if (g.phase === 'paid' || g.phase === 'angry'){
          g.t += dt;
          if (g.t >= RULES.linger){ g.phase = 'leaving'; leaveTrash(g); }
        } else if (g.phase === 'away'){
          g.rest = Math.max(0, (g.rest || 0) - dt);
          if (g.rest <= 0) away.push(g);
        }
      });
      // while the restaurant is open, guests come in one after the other
      if (!state.guests.length || !place.pot || !state.open) return;
      state.nextGuest -= dt;
      if (state.nextGuest <= 0){
        var seats = freeSeats();
        if (away.length && seats.length) act('arrive', { id: away[Math.floor(Math.random() * away.length)].id, seat: seats[Math.floor(Math.random() * seats.length)] });
        var stars = reputation(), draw = stars ? RULES.review.draw[0] + (RULES.review.draw[1] - RULES.review.draw[0]) * (stars - 1) / 4 : 1;
        state.nextGuest = rnd(RULES.guestEvery[0], RULES.guestEvery[1]) / draw / (state.owned.bigroom ? SHOP_EFFECT.guests : 1) * Math.max(0.7, 1 + PRICE_GUESTS * dearer());   // (cheaper: a few more come)   // a good name brings more guests
      }
    }

    // ---------- money counter and what the chef carries, on screen ------------------------
    var css = document.createElement('style');
    css.textContent =
      '.hp-money{position:fixed;right:22px;top:18px;display:flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;' +
      'background:rgba(15,12,10,.42);color:rgba(255,255,255,.92);font:600 17px/1.2 system-ui,"Segoe UI",sans-serif;letter-spacing:.3px;' +
      'pointer-events:none;user-select:none;backdrop-filter:blur(2px);transition:transform .25s ease}' +
      '.hp-money.bump{transform:scale(1.14)}' +
      '.hp-coin{width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe48a,#d79a1e);box-shadow:inset 0 0 0 1.5px rgba(120,70,0,.45)}' +
      '.hp-carry{position:fixed;left:50%;bottom:15.5%;transform:translateX(-50%);padding:4px 11px;border-radius:999px;background:rgba(15,12,10,.3);' +
      'color:rgba(255,255,255,.75);font:500 12.5px/1.2 system-ui,"Segoe UI",sans-serif;letter-spacing:.2px;opacity:0;transition:opacity .2s;pointer-events:none;user-select:none}' +
      '.hp-carry.on{opacity:1}' +
      '.hp-open{position:fixed;right:22px;top:58px;display:flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;background:rgba(15,12,10,.36);' +
      'color:rgba(255,255,255,.85);font:600 13px/1.2 system-ui,"Segoe UI",sans-serif;letter-spacing:.3px;pointer-events:none;user-select:none;white-space:pre}' +
      '.hp-stars{position:fixed;right:22px;top:92px;padding:5px 12px;border-radius:999px;background:rgba(15,12,10,.36);color:#ffd95a;' +
      'font:600 13px/1.2 system-ui,"Segoe UI",sans-serif;letter-spacing:.3px;pointer-events:none;user-select:none;white-space:pre;opacity:0;transition:opacity .3s}' +
      '.hp-stars.on{opacity:1}.hp-stars span{color:rgba(255,255,255,.85)}' +
      '.hp-open i{width:9px;height:9px;border-radius:50%;background:#9a9a9a}.hp-open.on i{background:#6fd24f;box-shadow:0 0 6px rgba(111,210,79,.8)}.hp-open.late i{background:#e0a23a}' +
      // the day's accounts: a slip of paper in the middle of the screen
      '.hp-paper{width:360px;padding:26px 30px 22px;background:#f4ead2;color:#4a3626;font:500 17px/1.5 Georgia,"Times New Roman",serif;' +
      'box-shadow:0 18px 50px rgba(0,0,0,.5);border-radius:2px;font-variant-numeric:lining-nums}' +
      '.hp-paper h2{margin:0;font:italic 700 30px/1.2 Georgia,"Times New Roman",serif;text-align:center}' +
      '.hp-paper .sub{text-align:center;font-style:italic;color:#8a6f55;margin:0 0 14px}' +
      '.hp-paper .row{display:flex;justify-content:space-between;gap:16px;border-bottom:1px dotted rgba(74,54,38,.4);padding:3px 0}' +
      '.hp-paper .row b{font-weight:700}.hp-paper .row.minus b{color:#b3321f}' +
      '.hp-paper .row.sum{border-bottom:none;border-top:2px solid #4a3626;margin-top:9px;padding-top:7px;font-size:19px;font-weight:700}' +
      '.hp-paper .row.plus b{color:#3f8a2c}' +
      '.hp-paper .small{font-size:13.5px;font-style:italic;color:#b3321f;padding:2px 0}' +
      '.hp-paper .go{margin-top:16px;text-align:center;font:600 14px/1.3 system-ui,"Segoe UI",sans-serif;letter-spacing:.3px;color:#6b513a}' +
      '.hp-paper.keys{width:470px}.hp-paper .keyrow{display:flex;gap:12px;align-items:baseline;border-bottom:1px dotted rgba(74,54,38,.35);padding:4px 0;font-size:15px;line-height:1.35}' +
      '.hp-paper .keyrow span{text-align:left}.hp-paper .keyrow span:first-child{flex:none;width:132px;font:700 12.5px/1.5 system-ui,"Segoe UI",sans-serif;color:#4a3626}' +
      '.hp-paper kbd{display:inline-block;min-width:22px;padding:2px 6px;margin-right:7px;border-radius:5px;background:#4a3626;color:#f4ead2;font:700 13px/1.3 system-ui,"Segoe UI",sans-serif}' +
      '.hp-day{position:fixed;left:50%;top:45%;transform:translate(-50%,-50%) rotate(-1.2deg) scale(.94);opacity:0;transition:opacity .35s,transform .35s;' +
      'pointer-events:none;user-select:none;z-index:15}' +
      '.hp-day.on{opacity:1;transform:translate(-50%,-50%) rotate(-1.2deg) scale(1)}' +
      // continue or start over, when the game starts with a saved restaurant
      '.hp-start{position:fixed;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;background:rgba(15,12,10,.5);z-index:20;user-select:none}' +
      '.hp-start .hp-paper{text-align:center;transform:rotate(-1deg)}' +
      '.hp-start h2{font-size:36px}.hp-start p{margin:6px 0 0;font-style:italic;color:#6b513a}.hp-start p.warn{color:#b3321f;font-size:14.5px}' +
      '.hp-start button{display:block;width:100%;margin-top:11px;padding:10px 12px;border:2px solid #4a3626;border-radius:3px;background:#4a3626;color:#f4ead2;' +
      'font:700 18px/1.2 Georgia,"Times New Roman",serif;cursor:pointer}' +
      '.hp-start button:first-of-type{margin-top:20px}.hp-start button.quiet{background:transparent;color:#4a3626}' +
      '.hp-start button:hover{background:#6b513a;color:#f4ead2}' +
      '.hp-hold .hp-money,.hp-hold .hp-open,.hp-hold .hp-stars,.hp-hold .hp-carry,.hp-hold .hp-hint{visibility:hidden}' +
      // the computer in the office: a flat monitor; on it paper notes on the kitchen's dark wood
      '.hp-pc{position:fixed;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;background:rgba(8,6,4,.6);z-index:18;' +
      'font:15px/1.4 Georgia,"Times New Roman",serif;font-variant-numeric:lining-nums;color:#4a3626;user-select:none;' +
      'opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s}' +
      '.hp-pc.on{opacity:1;visibility:visible}' +
      '.hp-pc.tablet .case{padding:20px;border-radius:30px;background:#18191c;box-shadow:0 30px 90px rgba(0,0,0,.65),0 0 0 2px #2c2f35,inset 0 0 0 1px #000;margin-bottom:0}' +
      '.hp-pc.tablet .case:before,.hp-pc.tablet .case:after{display:none}' +
      // ---- the tablet: blue-grey, rounded cream cards, blue buttons (its own look; the office computer keeps paper and wood) ----
      '.hp-pc.tablet .screen{width:min(1180px,calc(100vw - 90px));height:min(720px,calc(100vh - 90px));background:linear-gradient(180deg,#6389ad,#5a7ea2);border-radius:14px;font-family:"Segoe UI",system-ui,-apple-system,sans-serif;color:#2c3a48}' +
      '.hp-pc.tablet .side{width:212px;padding:14px 0 12px 16px;background:transparent;color:#fff;gap:6px;overflow-y:auto;scrollbar-width:none}' +
      '.hp-pc.tablet .logo{padding:2px 6px 12px 2px;color:#fff;font:800 22px/1.1 "Segoe UI",system-ui,-apple-system,sans-serif;text-shadow:0 2px 3px rgba(20,35,55,.35)}' +
      '.hp-pc.tablet .logo i{width:42px;height:42px;background:#f7f1e6;color:#4a3626;box-shadow:0 2px 4px rgba(20,35,55,.3)}' +
      '.hp-pc.tablet .logo i svg{width:28px;height:28px}' +
      '.hp-pc.tablet .logo small{font:600 12px/1.3 "Segoe UI",system-ui,-apple-system,sans-serif;color:rgba(255,255,255,.72)}' +
      '.hp-pc.tablet .nav{flex:none;margin-right:14px;padding:7px 14px;gap:12px;border-radius:12px;background:#3f5f80;color:#fff;font:700 16px/1.2 "Segoe UI",system-ui,-apple-system,sans-serif;box-shadow:0 2px 0 rgba(20,35,55,.28)}' +
      '.hp-pc.tablet .nav svg{width:22px;height:22px;stroke-width:2.2}' +
      '.hp-pc.tablet .nav:hover{background:#4a6d91}' +
      '.hp-pc.tablet .nav.on{background:#f4eee2;color:#2c3a48;box-shadow:0 3px 8px rgba(20,35,55,.3)}' +
      '.hp-pc.tablet .nav.out{background:rgba(63,95,128,.55)}' +
      '.hp-pc.tablet kbd{background:rgba(255,255,255,.22)}.hp-pc.tablet .nav.on kbd{background:rgba(44,58,72,.12)}' +
      '.hp-pc.tablet .top{height:66px;padding:0 20px 0 6px;border-bottom:1px solid rgba(255,255,255,.28);margin-bottom:12px}' +
      '.hp-pc.tablet .top h2{font:800 26px/1.1 "Segoe UI",system-ui,-apple-system,sans-serif;color:#fff;text-shadow:0 2px 3px rgba(20,35,55,.3)}' +
      '.hp-pc.tablet .top h2 small{font:600 13px/1.3 "Segoe UI",system-ui,-apple-system,sans-serif;color:rgba(255,255,255,.75)}' +
      '.hp-pc.tablet .chip{gap:8px;padding:8px 14px;border-radius:12px;background:#34506e;font:700 15px/1.1 "Segoe UI",system-ui,-apple-system,sans-serif;box-shadow:0 2px 4px rgba(20,35,55,.25)}' +
      '.hp-pc.tablet .chip svg{width:19px;height:19px}.hp-pc.tablet .chip .star{color:#f6c343;fill:#f6c343}' +
      '.hp-pc.tablet .chip.till i{width:22px;height:15px;border-radius:3px;background:linear-gradient(135deg,#9bd36f,#5c9b3c);box-shadow:inset 0 0 0 2px rgba(40,80,20,.4)}' +
      '.hp-pc.tablet .page{padding:2px 20px 18px 6px}' +
      '.hp-pc.tablet .col{scrollbar-color:rgba(255,255,255,.5) transparent}.hp-pc.tablet .col::-webkit-scrollbar-thumb{background:rgba(255,255,255,.45)}' +
      '.hp-pc.tablet .card{background:#f4eee2;border-radius:14px;box-shadow:0 3px 10px rgba(20,35,55,.25);padding:12px 16px;transform:none!important}' +
      '.hp-pc.tablet .card:before{display:none}' +
      '.hp-pc.tablet h4{border-bottom:1px solid rgba(44,58,72,.14);font:800 18px/1.2 "Segoe UI",system-ui,-apple-system,sans-serif;color:#2c3a48}' +
      '.hp-pc.tablet .muted,.hp-pc.tablet .price,.hp-pc.tablet .what small,.hp-pc.tablet .row.after,.hp-pc.tablet th{color:#6c7987}' +
      '.hp-pc.tablet .price,.hp-pc.tablet .what small,.hp-pc.tablet th{font-style:normal}' +
      '.hp-pc.tablet .what b{font-size:18px;font-weight:800}.hp-pc.tablet .pic{background:#e7dfcd}' +
      '.hp-pc.tablet .row{border-bottom:1px solid rgba(44,58,72,.12)}.hp-pc.tablet .row.total{border-top:2px solid #2c3a48}' +
      '.hp-pc.tablet .primary{border:none;border-radius:10px;background:#3f5f80;color:#fff;font:700 16px/1.2 "Segoe UI",system-ui,-apple-system,sans-serif;box-shadow:0 2px 0 rgba(20,35,55,.25)}' +
      '.hp-pc.tablet .primary:hover{background:#4a6d91}' +
      '.hp-pc.tablet .primary:disabled{background:transparent;border:2px dashed rgba(44,58,72,.3);color:rgba(44,58,72,.45);box-shadow:none}' +
      '.hp-pc.tablet .qty button{border-color:#3f5f80;color:#3f5f80;background:#f4eee2;font:700 18px/1 "Segoe UI",system-ui,-apple-system,sans-serif}.hp-pc.tablet .qty button:hover{background:#3f5f80;color:#fff}' +
      '.hp-pc.tablet .cat{border-radius:10px;background:rgba(255,255,255,.2);color:#fff;font:700 14px/1.2 "Segoe UI",system-ui,-apple-system,sans-serif}.hp-pc.tablet .cat.on{background:#f4eee2;color:#2c3a48}' +
      '.hp-pc.tablet .tag,.hp-pc.tablet .staff-act button{font-family:"Segoe UI",system-ui,-apple-system,sans-serif}' +
      '.hp-pc.tablet .stars{color:#f0b429}.hp-pc.tablet .stars i{color:rgba(44,58,72,.2)}' +
      // the skill trees
      '.hp-pc .sk-head{display:flex;align-items:center;gap:12px;padding:10px 14px}' +
      '.hp-pc .sk-lv{display:flex;flex-direction:column;align-items:center;justify-content:center;width:62px;height:62px;border-radius:50%;background:#3f5f80;color:#fff;font:800 28px/1 "Segoe UI",system-ui,sans-serif}' +
      '.hp-pc .sk-lv small{font:700 10px/1.2 "Segoe UI",system-ui,sans-serif;text-transform:uppercase;letter-spacing:1px}' +
      '.hp-pc .sk-bar{height:12px;border-radius:6px;background:rgba(44,58,72,.14);overflow:hidden;margin-bottom:5px}.hp-pc .sk-bar i{display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#f0b429,#e8892b)}' +
      '.hp-pc .col>.sk-view{position:relative;flex:1 1 auto;min-height:0;margin-top:2px;border-radius:14px;overflow:hidden;cursor:grab;background:radial-gradient(circle at 50% 40%,rgba(255,255,255,.16),rgba(255,255,255,.04));box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}' +
      '.hp-pc .sk-view.drag{cursor:grabbing}' +
      '.hp-pc .sk-board{position:absolute;left:0;top:0;transform-origin:0 0}' +
      '.hp-pc .sk-lines{position:absolute;left:0;top:0;pointer-events:none}' +
      '.hp-pc .sk-lines path{fill:none;stroke:rgba(255,255,255,.55);stroke-width:5;stroke-linecap:round;stroke-dasharray:2 10}' +
      '.hp-pc .sk-lines path.open{stroke:#f6c343;stroke-dasharray:none;opacity:.85}.hp-pc .sk-lines path.own{stroke:#9bd36f;stroke-dasharray:none;stroke-width:5}' +
      '.hp-pc .sk-title{position:absolute;top:14px;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;color:#fff;text-shadow:0 2px 3px rgba(20,35,55,.35)}' +
      '.hp-pc .sk-title svg{width:26px;height:26px}.hp-pc .sk-title b{font:800 22px/1.1 "Segoe UI",system-ui,sans-serif}.hp-pc .sk-title small{flex-basis:100%;text-align:center;font:600 13px/1.2 "Segoe UI",system-ui,sans-serif;color:rgba(255,255,255,.78)}' +
      '.hp-pc .sk-n{position:absolute;width:104px;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;text-align:center}' +
      '.hp-pc .sk-n .sk-pic{display:flex;align-items:center;justify-content:center;width:78px;height:78px;border-radius:50%;background:#f4eee2;box-shadow:0 4px 10px rgba(20,35,55,.35),inset 0 0 0 4px #9aa5b1;overflow:hidden;transition:transform .12s}' +
      '.hp-pc .sk-n .sk-pic img{width:70px;height:70px;object-fit:contain}.hp-pc .sk-n .sk-pic svg{width:34px;height:34px;color:#6c7987}' +
      '.hp-pc .sk-n img[src*="shop_"]{width:78px;height:78px;object-fit:cover}' +
      '.hp-pc .sk-n:hover .sk-pic{transform:scale(1.08)}' +
      '.hp-pc .sk-n b{padding:2px 7px;border-radius:8px;background:rgba(44,58,72,.72);color:#fff;font:700 12.5px/1.25 "Segoe UI",system-ui,sans-serif}' +
      '.hp-pc .sk-n.own .sk-pic{box-shadow:0 4px 10px rgba(20,35,55,.35),inset 0 0 0 4px #5cae3a}' +
      '.hp-pc .sk-n.open .sk-pic{box-shadow:0 0 0 4px rgba(246,195,67,.55),0 4px 12px rgba(20,35,55,.35),inset 0 0 0 4px #f0b429;animation:hpGlow 1.8s ease-in-out infinite}' +
      '@keyframes hpGlow{50%{box-shadow:0 0 0 9px rgba(246,195,67,.12),0 4px 12px rgba(20,35,55,.35),inset 0 0 0 4px #f0b429}}' +
      '.hp-pc .sk-n.locked .sk-pic{filter:grayscale(.85) brightness(.85)}.hp-pc .sk-n.locked b{background:rgba(44,58,72,.45)}' +
      '.hp-pc .sk-n.leaf{width:90px}.hp-pc .sk-n.leaf .sk-pic{width:58px;height:58px}.hp-pc .sk-n.leaf .sk-pic img{width:52px;height:52px}.hp-pc .sk-n.leaf b{font-size:11.5px}' +
      '.hp-pc .sk-n.sel .sk-pic{outline:4px solid #fff;outline-offset:3px}' +
      '.hp-pc .sk-badge{position:absolute;top:-4px;right:6px;min-width:22px;padding:2px 6px;border-radius:10px;background:#3f5f80;color:#fff;font:800 11.5px/1.3 "Segoe UI",system-ui,sans-serif;box-shadow:0 2px 4px rgba(20,35,55,.35)}' +
      '.hp-pc .sk-n.own .sk-badge{background:#3f8a2c}.hp-pc .sk-n.open .sk-badge{background:#d9890f}.hp-pc .sk-n.locked .sk-badge{background:#7b8794}' +
      '.hp-pc .sk-detail{display:flex;flex-direction:column}.hp-pc .sk-big{display:flex;align-items:center;justify-content:center;width:120px;height:120px;margin:2px auto 8px;border-radius:50%;background:#e7dfcd;overflow:hidden}' +
      '.hp-pc .sk-big img{width:108px;height:108px;object-fit:contain}.hp-pc .sk-big img[src*="shop_"]{width:120px;height:120px;object-fit:cover}.hp-pc .sk-big svg{width:50px;height:50px}' +
      '.hp-pc .sk-why{display:flex;align-items:center;gap:6px;margin-top:9px;color:#b3321f;font-weight:700;font-size:13.5px}.hp-pc .sk-why svg{width:16px;height:16px}' +
      '.hp-pc .sk-trees{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}' +
      '.hp-pc .sk-tree{display:flex;flex-direction:column;align-items:stretch;padding:10px 10px 12px}' +
      '.hp-pc .sk-tree h4{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:16px}.hp-pc .sk-tree h4 svg{width:20px;height:20px}.hp-pc .sk-tree h4 small{flex-basis:100%;font:600 11.5px/1.2 "Segoe UI",system-ui,sans-serif;color:#6c7987}' +
      '.hp-pc .sk-node{display:flex;flex-direction:column;align-items:center;gap:5px;padding:7px 6px;border-radius:10px;text-align:center;font-size:13px;border:2px solid transparent}' +
      '.hp-pc .sk-node b{font-size:13.5px;line-height:1.2}' +
      '.hp-pc .sk-node.own{background:rgba(63,138,44,.1);border-color:rgba(63,138,44,.35)}.hp-pc .sk-node.open{background:#fff;border-color:#3f5f80}.hp-pc .sk-node.locked{opacity:.62;background:rgba(44,58,72,.05)}' +
      '.hp-pc .sk-node .primary{margin:0;width:100%;padding:5px 6px;font-size:12.5px}' +
      '.hp-pc .sk-link{display:block;width:3px;height:10px;margin:0 auto;background:rgba(44,58,72,.25)}' +
      '.hp-pc .sk-ok{display:inline-flex;align-items:center;gap:4px;color:#3f8a2c;font-weight:700;font-size:13px}.hp-pc .sk-ok svg{width:18px;height:18px;stroke-width:3}' +
      '.hp-pc .sk-lock{display:inline-flex;align-items:center;gap:4px;color:#6c7987;font-weight:600;font-size:12px}.hp-pc .sk-lock svg{width:14px;height:14px}' +
      // the plan to build out
      '.hp-pc .plan{display:block;width:100%;height:auto;max-height:430px}' +
      '.hp-pc .plan .room{fill:#e7dfcd;stroke:#5a6b7c;stroke-width:3}.hp-pc .plan .room.back{fill:#ddd3bd}' +
      '.hp-pc .plan text{font:700 17px "Segoe UI",system-ui,sans-serif;fill:#2c3a48;text-anchor:middle;pointer-events:none}.hp-pc .plan text.small{font-size:13px}' +
      '.hp-pc .plan .plot{cursor:pointer}.hp-pc .plan .lot{fill:rgba(240,180,41,.22);stroke:#d99a12;stroke-width:2.5;stroke-dasharray:7 5}' +
      '.hp-pc .plan .plot:hover .lot{fill:rgba(240,180,41,.4)}.hp-pc .plan .plot.on .lot{fill:rgba(63,95,128,.3);stroke:#3f5f80;stroke-dasharray:none;stroke-width:3.5}' +
      '.hp-pc .plan .plot.done .lot{fill:rgba(63,138,44,.18);stroke:#3f8a2c}.hp-pc .plan .plot.later .lot{fill:rgba(44,58,72,.08);stroke:#9aa5b1}' +
      '.hp-pc .build-opt{padding:8px 0;border-top:1px solid rgba(44,58,72,.12)}.hp-pc .build-opt:first-of-type{border-top:none}.hp-pc .build-opt .primary{margin-top:6px}' +
      // the furniture page: the dining room's plan, each piece coloured by its look
      '.hp-pc .fplan{width:100%;max-height:60vh;display:block;margin:0 auto}.hp-pc .fplan text{font-size:30px}.hp-pc .fplan text.flabel{font-size:26px}.hp-pc .fp{cursor:pointer}.hp-pc .fp rect{stroke:#2c3a48;stroke-width:2}.hp-pc .fp rect.back{fill:rgba(44,58,72,.45);stroke:none}' +
      '.hp-pc .fp:hover rect:first-child{stroke:#f0b429;stroke-width:3.5}.hp-pc .fp.on rect:first-child{stroke:#3f5f80;stroke-width:5}.hp-pc .flamp circle{stroke:#2c3a48;stroke-width:2.5}.hp-pc .flamp path{fill:none;stroke:#2c3a48;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
      '.hp-pc .flamp:hover circle{stroke:#f0b429;stroke-width:3.5}.hp-pc .flamp.on circle{stroke:#3f5f80;stroke-width:5}' +
      '.hp-pc .ft1{fill:#8d8a86;background:#8d8a86}.hp-pc .ft2{fill:#d6bf94;background:#d6bf94}.hp-pc .ft3{fill:#d98b4a;background:#d98b4a}.hp-pc .ft4{fill:#5fa06a;background:#5fa06a}.hp-pc .ft5{fill:#e3c14d;background:#e3c14d}' +
      '.hp-pc .flegend{display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;margin-top:8px;font-size:13px;color:#2c3a48}.hp-pc .flegend i{display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:5px;vertical-align:-2px;border:1px solid #2c3a48}' +
      '.hp-pc .fpics{display:flex;align-items:center;justify-content:center;gap:6px;margin:6px 0 10px}.hp-pc .fpics figure{margin:0;text-align:center;flex:1}' +
      '.hp-pc .fpics i{display:flex;align-items:center;justify-content:center;width:104px;height:104px;margin:0 auto;border-radius:12px;background:#fff;overflow:hidden}.hp-pc .fpics img{width:100px;height:100px;object-fit:contain}' +
      '.hp-pc .fpics figcaption{font-size:12px;color:#5a6b7c;margin-top:4px}.hp-pc .fpics figcaption b{display:block;color:#2c3a48;font-size:13px}.hp-pc .farrow{font-size:30px;color:#5a6b7c}' +
      // the overview
      '.hp-pc .ov{flex:1;min-width:0;display:grid;grid-template-columns:1.55fr 1fr;grid-template-rows:auto 1fr;gap:16px}' +
      '.hp-pc .ov .card{display:flex;flex-direction:column;min-height:0}' +
      '.hp-pc .ov-stats{flex:1;display:flex;align-items:center}' +
      '.hp-pc .ov-stat{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 0}' +
      '.hp-pc .ov-stat+.ov-stat{border-left:2px solid rgba(44,58,72,.12)}' +
      '.hp-pc .ov-stat svg{width:40px;height:40px;stroke-width:1.8}' +
      '.hp-pc .ov-stat span{font:700 15px/1.2 "Segoe UI",system-ui,-apple-system,sans-serif;color:#4a5866}' +
      '.hp-pc .ov-stat b{font:800 32px/1.1 "Segoe UI",system-ui,-apple-system,sans-serif;color:#2c3a48;font-variant-numeric:lining-nums}' +
      '.hp-pc .ov-rate{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}' +
      '.hp-pc .ov-rate .score{display:flex;align-items:center;gap:12px;font:800 50px/1 "Segoe UI",system-ui,-apple-system,sans-serif;color:#2c3a48}' +
      '.hp-pc .ov-rate .score svg{width:56px;height:56px;color:#f0b429;fill:#f6c343;stroke:#c98a12;stroke-width:1.5}' +
      '.hp-pc .ov-rate .stars{font-size:30px;letter-spacing:3px}' +
      '.hp-pc .todo{display:flex;align-items:center;gap:14px;width:100%;padding:9px 2px;border-bottom:1px solid rgba(44,58,72,.12);background:none;color:#2c3a48;font:600 16px/1.25 "Segoe UI",system-ui,-apple-system,sans-serif;text-align:left}' +
      '.hp-pc .todo:last-child{border-bottom:none}.hp-pc button.todo:hover{background:rgba(63,95,128,.08)}' +
      '.hp-pc .todo i{width:22px;height:22px;flex:none;border:2.5px solid #4a5866;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center}' +
      '.hp-pc .todo.done{color:#6c7987}.hp-pc .todo.done i{border-color:#3f8a2c;background:#3f8a2c}.hp-pc .todo.done i:after{content:"";width:6px;height:11px;margin-top:-3px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}' +
      '.hp-pc .todo em{margin-left:auto;font-style:normal;font-size:13px;color:#3f5f80;font-weight:700}' +
      '.hp-pc .ov-pic{padding:0;overflow:hidden;position:relative;background:radial-gradient(circle at 50% 70%,#8a4a22,#3b1f10 75%)!important}' +
      '.hp-pc .ov-pic img{position:absolute;left:50%;top:56%;width:82%;transform:translate(-50%,-50%);filter:drop-shadow(0 8px 10px rgba(0,0,0,.5))}' +
      '.hp-pc .ov-pic .steam{position:absolute;left:50%;top:18%;width:60%;height:40%;transform:translateX(-50%);pointer-events:none}' +
      '.hp-pc .ov-pic .steam i{position:absolute;bottom:0;width:26%;height:70%;border-radius:50%;background:radial-gradient(ellipse at 50% 60%,rgba(255,250,240,.55),rgba(255,250,240,0) 70%);animation:hpSteam 3.2s ease-in infinite}' +
      '.hp-pc .ov-pic .steam i:nth-child(1){left:12%;animation-delay:0s}.hp-pc .ov-pic .steam i:nth-child(2){left:40%;animation-delay:1.1s}.hp-pc .ov-pic .steam i:nth-child(3){left:66%;animation-delay:2.1s}' +
      '@keyframes hpSteam{0%{transform:translateY(30%) scale(.6);opacity:0}30%{opacity:.9}100%{transform:translateY(-70%) scale(1.4);opacity:0}}' +
      '.hp-tab{position:fixed;right:16px;bottom:14px;display:flex;align-items:center;gap:7px;padding:6px 10px 6px 8px;border-radius:12px;background:rgba(20,16,12,.55);color:rgba(255,255,255,.9);font:600 12.5px/1 system-ui,"Segoe UI",sans-serif;pointer-events:none;user-select:none;z-index:14;backdrop-filter:blur(2px);transition:opacity .2s}' +
      '.hp-tab i{display:block;width:16px;height:21px;border:2px solid rgba(255,255,255,.85);border-radius:4px;box-sizing:border-box;position:relative}' +
      '.hp-tab i:after{content:"";position:absolute;left:50%;bottom:1px;width:3px;height:3px;margin-left:-1.5px;border-radius:50%;background:rgba(255,255,255,.85)}' +
      '.hp-tab kbd{font:700 11px/1 system-ui,sans-serif;padding:3px 5px;border-radius:4px;background:rgba(255,255,255,.18)}' +
      '.hp-tab.off{opacity:0}' +
      '.hp-pc .case{position:relative;flex:none;margin-bottom:40px;padding:10px;background:#111317;border-radius:16px;box-shadow:0 30px 90px rgba(0,0,0,.65),0 0 0 1px #2a2e36}' +
      '.hp-pc .case:before{content:"";position:absolute;left:50%;bottom:-30px;width:110px;height:30px;margin-left:-55px;background:linear-gradient(90deg,#1a1d22,#3a3f49,#1a1d22)}' +
      '.hp-pc .case:after{content:"";position:absolute;left:50%;bottom:-40px;width:300px;height:11px;margin-left:-150px;border-radius:6px 6px 3px 3px;background:#2a2e36;box-shadow:0 6px 14px rgba(0,0,0,.5)}' +
      '.hp-pc .screen{width:920px;height:570px;display:flex;overflow:hidden;border-radius:8px;background:#3a2414 url(textures/k_wood.webp) center/560px}' +
      '.hp-pc svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
      '.hp-pc button{font:inherit;cursor:pointer;border:none}' +
      '.hp-pc button:disabled{cursor:default}' +
      // the side: the program's name and its pages, as paper tabs on the wood
      '.hp-pc .side{width:186px;flex:none;display:flex;flex-direction:column;gap:6px;padding:18px 0 14px 12px;background:linear-gradient(90deg,rgba(14,8,4,.62),rgba(14,8,4,.4));color:#ead9b8}' +
      '.hp-pc .logo{display:flex;align-items:center;gap:10px;padding:0 6px 16px;color:#f4ead2;font:italic 700 19px/1.15 Georgia,"Times New Roman",serif;text-shadow:0 2px 0 rgba(0,0,0,.45)}' +
      '.hp-pc .logo i{display:flex;align-items:center;justify-content:center;width:36px;height:36px;flex:none;border-radius:50%;background:#f4ead2;color:#4a3626;box-shadow:0 2px 0 rgba(0,0,0,.4)}' +
      '.hp-pc .logo i svg{width:22px;height:22px}' +
      '.hp-pc .logo small{display:block;font:italic 400 13px/1.2 Georgia,"Times New Roman",serif;color:#c9b48f;text-shadow:none}' +
      '.hp-pc .nav{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:4px 0 0 4px;background:transparent;color:#ead9b8;font:700 16px/1.2 Georgia,"Times New Roman",serif;text-align:left}' +
      '.hp-pc .nav:hover{background:rgba(244,234,210,.14)}' +
      '.hp-pc .nav.on{background:#f4ead2;color:#4a3626;box-shadow:0 2px 0 rgba(0,0,0,.35)}' +
      '.hp-pc .nav.out{margin-right:12px;border-radius:4px}' +
      '.hp-pc kbd{font:700 11px/1 system-ui,"Segoe UI",sans-serif;padding:3px 6px;margin-left:auto;border-radius:5px;background:rgba(244,234,210,.2);color:inherit}' +
      // the top: the page's name on the wood, and the day and the till as in the game's own display
      '.hp-pc .main{flex:1;min-width:0;display:flex;flex-direction:column}' +
      '.hp-pc .top{display:flex;align-items:center;gap:10px;height:64px;flex:none;padding:0 20px}' +
      '.hp-pc .top h2{margin:0;font:italic 700 28px/1.1 Georgia,"Times New Roman",serif;color:#f4ead2;text-shadow:0 2px 0 rgba(0,0,0,.45)}' +
      '.hp-pc .top h2 small{display:block;font:italic 400 13.5px/1.3 Georgia,"Times New Roman",serif;color:#d2bf9b;text-shadow:none}' +
      '.hp-pc .grow{flex:1}' +
      '.hp-pc .chip{display:flex;align-items:center;gap:7px;padding:6px 13px;border-radius:999px;background:rgba(15,12,10,.55);color:rgba(255,255,255,.92);' +
      'font:600 13px/1.2 system-ui,"Segoe UI",sans-serif;letter-spacing:.3px;white-space:nowrap}' +
      '.hp-pc .chip i{width:9px;height:9px;border-radius:50%;background:#9a9a9a}.hp-pc .chip.open i{background:#6fd24f;box-shadow:0 0 6px rgba(111,210,79,.8)}' +
      '.hp-pc .chip.late i{background:#e0a23a}' +
      '.hp-pc .chip.till{font-size:15px}.hp-pc .chip.till i{width:14px;height:14px;background:radial-gradient(circle at 35% 30%,#ffe48a,#d79a1e);box-shadow:inset 0 0 0 1.5px rgba(120,70,0,.45)}' +
      '.hp-pc .page{flex:1;min-height:0;display:flex;gap:16px;padding:4px 22px 18px 20px}' +
      '.hp-pc .col{display:flex;flex-direction:column;gap:11px;min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:7px 6px 6px 2px;margin-top:-7px;scrollbar-width:thin;scrollbar-color:rgba(244,234,210,.55) transparent}' +
      '.hp-pc .col>*{flex:none}' +   // (a long column scrolls; the cards keep their height)
      '.hp-pc .col::-webkit-scrollbar{width:8px}.hp-pc .col::-webkit-scrollbar-thumb{background:rgba(244,234,210,.5);border-radius:4px}.hp-pc .col::-webkit-scrollbar-track{background:transparent}' +
      // a note: a slip of paper
      '.hp-pc .card{position:relative;background:#f4ead2;border-radius:2px;box-shadow:0 3px 9px rgba(0,0,0,.45);padding:11px 15px}' +
      // (pinned, like the recipe on the kitchen wall)
      '.hp-pc .card:before{content:"";position:absolute;left:50%;top:-5px;width:11px;height:11px;margin-left:-5px;border-radius:50%;' +
      'background:radial-gradient(circle at 35% 30%,#ff9a85,#b3321f 60%,#7a1d12);box-shadow:0 2px 2px rgba(0,0,0,.45)}' +
      '.hp-pc .good:before{left:16px;margin-left:0}' +
      '.hp-pc .col:first-child .note{transform:rotate(-.5deg)}' +
      '.hp-pc .col:last-child .card:nth-child(odd){transform:rotate(.5deg)}.hp-pc .col:last-child .card:nth-child(even){transform:rotate(-.4deg)}' +
      '.hp-pc h4{margin:0 0 7px;padding-bottom:4px;border-bottom:1px dotted rgba(74,54,38,.45);font:italic 700 17px/1.2 Georgia,"Times New Roman",serif;color:#4a3626}' +
      '.hp-pc p{margin:0}.hp-pc .muted{color:#8a6f55}.hp-pc .small{font-size:13px}' +
      '.hp-pc .warn{color:#b3321f;font-weight:700}.hp-pc .ok{color:#3f8a2c;font-weight:700}' +
      // one thing to order
      '.hp-pc .good{flex:1;display:flex;align-items:center;gap:16px;padding:8px 16px}' +
      '.hp-pc .good:nth-child(odd){transform:rotate(-.25deg)}.hp-pc .good:nth-child(even){transform:rotate(.2deg)}' +
      '.hp-pc .pic{width:76px;height:76px;flex:none;border-radius:50%;background:#e9dab6;box-shadow:inset 0 0 0 2px rgba(74,54,38,.18);display:flex;align-items:center;justify-content:center}' +
      '.hp-pc .pic img{width:70px;height:70px}' +
      '.hp-pc .tight .good{padding:3px 16px;gap:12px}.hp-pc .tight .pic{width:50px;height:50px}.hp-pc .tight .pic img{width:46px;height:46px}.hp-pc .tight .stock{margin:2px 0}.hp-pc .tight small{line-height:1.15}' +   // (five kinds of goods)
      '.hp-pc .what{flex:1;min-width:0}.hp-pc .what b{font-size:20px}.hp-pc .price{margin-left:9px;font-style:italic;color:#8a6f55}' +
      '.hp-pc .stock{display:flex;gap:4px;margin:6px 0 4px}' +
      '.hp-pc .stock i{width:15px;height:15px;border:2px solid #4a3626;border-radius:2px}' +
      '.hp-pc .stock.many{gap:2px}.hp-pc .stock.many i{width:8px;height:15px;border-width:1.5px}' +
      '.hp-pc .stock i.full{background:#c9641f}.hp-pc .stock i.half{background:linear-gradient(90deg,#c9641f 50%,transparent 50%)}' +
      '.hp-pc .stock i.way{border-style:dashed;border-color:#a0591c;background:repeating-linear-gradient(135deg,rgba(201,100,31,.4) 0 3px,transparent 3px 6px)}' +
      '.hp-pc .what small{font-style:italic;color:#8a6f55;font-size:13px}' +
      '.hp-pc .qty{display:flex;align-items:center;gap:6px;flex:none}' +
      '.hp-pc .qty b{min-width:26px;text-align:center;font-size:20px}' +
      '.hp-pc .qty button{width:32px;height:32px;border-radius:50%;background:#f4ead2;border:2px solid #4a3626;color:#4a3626;font:700 18px/1 Georgia,"Times New Roman",serif}' +
      '.hp-pc .qty button:hover{background:#4a3626;color:#f4ead2}' +
      '.hp-pc .qty button:disabled{background:transparent;border-color:rgba(74,54,38,.28);color:rgba(74,54,38,.28)}' +
      // the order and the deliveries
      '.hp-pc .row{display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px dotted rgba(74,54,38,.4)}' +
      '.hp-pc .row.total{margin-top:8px;padding-top:7px;border-bottom:none;border-top:2px solid #4a3626;font-size:19px;font-weight:700}' +
      '.hp-pc .row.after{border-bottom:none;font-style:italic;color:#8a6f55}' +
      '.hp-pc .note .row{padding:4px 0}.hp-pc .note .row.total{padding-top:7px}.hp-pc .row.minus b{color:#b3321f}.hp-pc .row.plus b{color:#3f8a2c}.hp-pc .row.till{border-bottom:none}' +
      '.hp-pc .primary{display:block;width:100%;margin:9px 0 7px;padding:9px;border:2px solid #4a3626;border-radius:3px;background:#4a3626;color:#f4ead2;font:700 18px/1.2 Georgia,"Times New Roman",serif}' +
      '.hp-pc .primary:hover{background:#6b513a}' +
      '.hp-pc .primary:disabled{background:transparent;border:2px dashed rgba(74,54,38,.35);color:rgba(74,54,38,.45)}' +
      '.hp-pc .ship{padding:6px 0;border-top:1px dotted rgba(74,54,38,.4)}.hp-pc .ship:first-of-type{border-top:none;padding-top:0}' +
      '.hp-pc .ship .bar{height:6px;margin-top:5px;border-radius:3px;background:rgba(74,54,38,.16);overflow:hidden}.hp-pc .ship .bar i{display:block;height:100%;background:#3f8a2c}' +
      '.hp-pc .cats{display:flex;gap:6px;flex-wrap:wrap}' +
      '.hp-pc .cat{padding:5px 12px;border-radius:3px;background:rgba(244,234,210,.16);color:#f4ead2;font:700 14px/1.2 Georgia,"Times New Roman",serif}' +
      '.hp-pc .cat:hover{background:rgba(244,234,210,.3)}.hp-pc .cat.on{background:#f4ead2;color:#4a3626}' +
      '.hp-pc .swatch{display:block;width:62px;height:62px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(74,54,38,.25)}' +
      '.hp-pc .small-btn{width:auto;margin:0;padding:6px 16px;font-size:16px;flex:none}' +
      '.hp-pc .cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      // the reviews
      '.hp-pc .stars{color:#c9641f;letter-spacing:2px;font-size:17px}.hp-pc .stars i{font-style:normal;color:rgba(74,54,38,.22)}' +
      '.hp-pc .big{font-size:44px;font-weight:700;line-height:1.1}.hp-pc .big .stars{font-size:22px;vertical-align:middle}' +
      '.hp-pc .rev{padding:8px 15px}.hp-pc .quote{font-style:italic;font-size:16px;line-height:1.3;margin:2px 0}' +
      '.hp-pc .one .cut{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
      // (a rubber stamp)
      '.hp-pc .pic img[src*="shop_waiter"],.hp-pc .pic img[src*="shop_cleaner"]{border-radius:50%}' +
      '.hp-pc .staff-act{display:flex;flex-direction:column;align-items:center;gap:7px}.hp-pc .staff-act .tag{margin-right:0}' +
      '.hp-pc .staff-act button{background:transparent;color:#4a3626;border:2px solid #4a3626;border-radius:3px;font:italic 600 14px/1.3 Georgia,"Times New Roman",serif;padding:4px 12px}.hp-pc .staff-act button:hover{background:#4a3626;color:#f4ead2}' +
      '.hp-pc .tag{display:inline-block;padding:1px 7px;margin-right:8px;border:2px solid currentColor;border-radius:3px;transform:rotate(-2deg);opacity:.9;' +
      'font:700 12px/1.3 Georgia,"Times New Roman",serif;letter-spacing:1.2px;text-transform:uppercase;color:#a0591c}.hp-pc .tag.here{color:#3f8a2c}' +
      // the accounts
      '.hp-pc table{width:100%;border-collapse:collapse}.hp-pc td,.hp-pc th{padding:4px 5px;text-align:right;white-space:nowrap;border-bottom:1px dotted rgba(74,54,38,.4)}' +
      '.hp-pc th{font:italic 700 13.5px/1.2 Georgia,"Times New Roman",serif;color:#8a6f55}' +
      '.hp-pc td:first-child,.hp-pc th:first-child{text-align:left}.hp-pc tr:last-child td{border-bottom:none}.hp-pc td.neg{color:#b3321f}.hp-pc td.pos{color:#3f8a2c}';
    document.head.appendChild(css);
    var moneyEl = document.createElement('div'); moneyEl.className = 'hp-money';
    moneyEl.innerHTML = '<span class="hp-coin"></span><span class="hp-amount"></span>'; document.body.appendChild(moneyEl);
    var amountEl = moneyEl.querySelector('.hp-amount');
    var carryEl = document.createElement('div'); carryEl.className = 'hp-carry'; document.body.appendChild(carryEl);
    function euro(n){ return '€' + n; }
    var openEl = document.createElement('div'); openEl.className = 'hp-open'; openEl.innerHTML = '<i></i><span></span>'; document.body.appendChild(openEl);
    var starsEl = document.createElement('div'); starsEl.className = 'hp-stars'; document.body.appendChild(starsEl);   // the restaurant's stars, once there are reviews
    var shown = { money: null, carry: null, hud: null };
    function signed(n){ return (n < 0 ? '\u2212' : '') + euro(Math.abs(n)); }
    // the day's accounts (null: put the slip away)
    var dayEl = document.createElement('div'); dayEl.className = 'hp-day hp-paper'; document.body.appendChild(dayEl);
    function dayPanel(r){
      dayEl.classList.toggle('on', !!r);
      if (!r) return;
      function row(name, value, cls){ return '<div class="row' + (cls ? ' ' + cls : '') + '"><span>' + name + '</span><b>' + value + '</b></div>'; }
      dayEl.innerHTML = '<h2>Day ' + r.n + '</h2><div class="sub">The day\u2019s accounts</div>' +
        row('Guests served', r.served) + row('Guests who left hungry', r.lost, r.lost ? 'minus' : '') + (r.cleaned ? row('Cleaned up by the cleaner', r.cleaned) : '') +
        row('Reviews', r.reviews ? r.stars.toFixed(1) + ' \u2605 (' + r.reviews + ')' : 'none') +
        row('Food sold', euro(r.sales)) + row('Tips', euro(r.tips)) + row('Bought', signed(-(r.cost - (r.wages || 0))), r.cost - (r.wages || 0) ? 'minus' : '') + (r.wages ? row('Wages', signed(-r.wages), 'minus') : '') +
        row('Profit today', signed(r.profit), 'sum ' + (r.profit < 0 ? 'minus' : 'plus')) + row('In the till', signed(r.money)) +
        '<div class="go"><kbd>E</kbd>Start day ' + (r.n + 1) + '</div>';
    }

    // ---------- models ------------------------------------------------------------------------
    var gltf = new T.GLTFLoader();
    if (window.MeshoptDecoder) gltf.setMeshoptDecoder(MeshoptDecoder);
    Object.keys(MODELS).forEach(function(key){ if (!MODELS[key].lazy) loadModel(key); });
    function needModel(key){ var md = MODELS[key]; if (md && md.lazy && !md.asked){ md.asked = true; loadModel(key); } return !!(md && md.obj); }   // (a finer look: loaded once it is wanted)
    function loadModel(key){
      var md = MODELS[key];
      if (md.made){ madeModel(key, md); return; }
      fetch(md.file).then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function(buf){ gltf.parse(buf, '', function(g){
          var obj = g.scene, pts = pointsOf(obj), n = pts.length / 3, i, al = new T.Group();
          al.add(obj);
          if (md.align){   // turn it so its length runs along X, its width along Z and its flat side is down
            var fix = alignment(pts);
            al.quaternion.setFromRotationMatrix(fix);
            var v = V();
            for (i = 0; i < n; i++){ v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]).applyMatrix4(fix); pts[i * 3] = v.x; pts[i * 3 + 1] = v.y; pts[i * 3 + 2] = v.z; }
          }
          var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], a;
          for (i = 0; i < n; i++) for (a = 0; a < 3; a++){ mn[a] = Math.min(mn[a], pts[i * 3 + a]); mx[a] = Math.max(mx[a], pts[i * 3 + a]); }
          var sx = mx[0] - mn[0], sy = mx[1] - mn[1], sz = mx[2] - mn[2], cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
          var k = md.height ? md.height / sy : md.width / Math.max(sx, sz), fb = md.fit && MODELS[md.fit].size;
          if (fb) k = Math.min(fb.x / sx, fb.y / sy, fb.z / sz);   // (a finer look: inside the first model's box)
          al.position.set(-cx, -mn[1], -cz);   // standing on the origin
          for (i = 0; i < n; i++){ pts[i * 3] = (pts[i * 3] - cx) * k; pts[i * 3 + 1] = (pts[i * 3 + 1] - mn[1]) * k; pts[i * 3 + 2] = (pts[i * 3 + 2] - cz) * k; }
          obj.traverse(function(m){ if (m.isMesh){ m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; if (md.tint && m.material && m.material.color) m.material.color.multiply(new T.Color(md.tint[0], md.tint[1], md.tint[2])); } });
          var sized = new T.Group(); sized.add(al); sized.scale.setScalar(k);
          var holder = new T.Group(); holder.add(sized);
          md.size = V(sx * k, sy * k, sz * k);
          md.pts = pts;   // its vertices in the game's size, standing on the origin
          if (CUTS[key]){
            var plan = CUTS[key], x0 = -md.size.x / 2, z0 = -md.size.z / 2;
            md.range = { a: [x0 + plan.from * md.size.x, x0 + plan.to * md.size.x], b: [z0 + 0.07 * md.size.z, z0 + 0.93 * md.size.z] };
          }
          if (key === 'knife') md.tool = measureKnife(md);
          if (key === 'broth') md.tool = measureJug(md);
          if (key === 'rag') md.tool = { grip: V(0, md.size.y, 0), dir: V(0, -1, 0), up: V(1, 0, 0) };   // (held from above, lying flat)
          if (key === 'spice') md.tool = { grip: V(0, md.size.y * 0.45, 0), dir: V(0, 1, 0), up: V(1, 0, 0) };
          if (key === 'roller' || key === 'mallet') md.tool = measureLong(md, key === 'roller' ? 0.2 : 0.15, key === 'roller');
          if (key === 'ladle') md.tool = { grip: V(0, md.size.y * 0.88, 0), dir: V(0, -1, 0), up: V(1, 0, 0) };   // held near the top, the bowl down
          md.obj = holder;
        }, function(e){ md.failed = true; console.error('Could not load ' + md.file + ':', e); }); })
        .catch(function(e){ md.failed = true; console.error('Could not load ' + md.file + ':', e); });
    }
    // a long tool lying along X, its working end at +X: where the hands hold it (grip near the other end,
    // grip2 further along for the second hand), the middle of its head, which way the head runs (axis)
    // and how thick it is
    function measureLong(md, head, twoHands){
      var p = md.pts, n = p.length / 3, hx = md.size.x / 2, i;
      function mid(x0, x1){
        var s = V(), k = 0;
        for (i = 0; i < n; i++) if (p[i * 3] >= x0 && p[i * 3] <= x1){ s.x += p[i * 3]; s.y += p[i * 3 + 1]; s.z += p[i * 3 + 2]; k++; }
        return k ? s.multiplyScalar(1 / k) : V((x0 + x1) / 2, md.size.y / 2, 0);
      }
      var c = mid(hx - head, hx + 1), lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
      for (i = 0; i < n; i++) if (p[i * 3] >= hx - head){ var v = V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); lo.min(v); hi.max(v); }
      var ey = hi.y - lo.y, ez = hi.z - lo.z, axis = ey > ez ? V(0, 1, 0) : V(0, 0, 1);
      // the very end (the roller itself, the mallet's head): the middle and the radius of its box
      var lo2 = V(1e9, 1e9, 1e9), hi2 = V(-1e9, -1e9, -1e9), endX = hx - head * 0.85;
      for (i = 0; i < n; i++) if (p[i * 3] >= endX){ var w = V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); lo2.min(w); hi2.max(w); }
      // (the roller's cylinder may lie at a slant: its middle and its direction from the points themselves)
      var endC = V(), k2 = 0, cv = [0, 0, 0, 0, 0, 0];
      for (i = 0; i < n; i++) if (p[i * 3] >= endX){ endC.x += p[i * 3]; endC.y += p[i * 3 + 1]; endC.z += p[i * 3 + 2]; k2++; }
      endC.multiplyScalar(1 / Math.max(1, k2));
      for (i = 0; i < n; i++) if (p[i * 3] >= endX){ var ax = p[i * 3] - endC.x, ay = p[i * 3 + 1] - endC.y, az = p[i * 3 + 2] - endC.z; cv[0] += ax * ax; cv[1] += ax * ay; cv[2] += ax * az; cv[3] += ay * ay; cv[4] += ay * az; cv[5] += az * az; }
      var endAxis = eigen3(cv)[0].vec.normalize(), across = Math.min(hi2.y - lo2.y, 0.3);
      // (once more, only with the points close to that line: the frame holding it is left out)
      // (the cover's surface: points about a radius away from that line, not the thin axle along it)
      var rel = V(), pa = 1e9, pb = -1e9, k3 = 0;
      for (i = 0; i < n; i++) if (p[i * 3] >= endX){
        rel.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(endC);
        var along2 = rel.dot(endAxis), off2 = rel.clone().addScaledVector(endAxis, -along2).length();
        if (off2 > across * 0.32 && off2 < across * 0.62){ pa = Math.min(pa, along2); pb = Math.max(pb, along2); k3++; }
      }
      var coverLen = 0.3;
      if (k3 > 20){ endC = endC.clone().addScaledVector(endAxis, (pa + pb) / 2); coverLen = pb - pa; }
      return { grip: mid(-hx + 0.05, -hx + 0.14), grip2: twoHands ? mid(-hx + 0.62, -hx + 0.72) : null, head: c, axis: axis,
               long: Math.max(ey, ez), thick: Math.min(ey, ez, hi.x - lo.x), end: endC, endAxis: endAxis, endR: across / 2, endLen: coverLen, dir: V(1, 0, 0), up: axis };
    }
    function instance(key){ var md = MODELS[key]; return (md.obj || (md.failed && MODELS.parcel.obj) || new T.Group()).clone(true); }   // (a missing model: a box)
    // all vertices of a model as [x, y, z, x, y, z, ...] (packed models store whole numbers that stand for fractions)
    function pointsOf(obj){
      var out = [], v = V();
      obj.updateMatrixWorld(true);
      obj.traverse(function(m){
        if (!m.isMesh) return;
        var pos = m.geometry.attributes.position, arr = pos.array;
        var f = !pos.normalized ? 1 : 1 / (arr instanceof Int16Array ? 32767 : arr instanceof Uint16Array ? 65535 : arr instanceof Int8Array ? 127 : arr instanceof Uint8Array ? 255 : 1);
        for (var i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i).multiplyScalar(f).applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z); }
      });
      return new Float32Array(out);
    }
    // the turn that lays a model along its own length: longest direction -> X (thin end
    // at -X), second -> Z, flattest -> Y
    function alignment(pts){
      var n = pts.length / 3, m = [0, 0, 0], c = [0, 0, 0, 0, 0, 0], i, x, y, z;
      for (i = 0; i < n; i++){ m[0] += pts[i * 3]; m[1] += pts[i * 3 + 1]; m[2] += pts[i * 3 + 2]; }
      m[0] /= n; m[1] /= n; m[2] /= n;
      for (i = 0; i < n; i++){
        x = pts[i * 3] - m[0]; y = pts[i * 3 + 1] - m[1]; z = pts[i * 3 + 2] - m[2];
        c[0] += x * x; c[1] += x * y; c[2] += x * z; c[3] += y * y; c[4] += y * z; c[5] += z * z;
      }
      var e = eigen3(c), e1 = e[0].vec.normalize(), e2 = e[1].vec.normalize(), e3 = e[2].vec.normalize();
      // which end is the thin one: how far the points near each end lie from the axis
      var lo = 1e9, hi = -1e9, t = new Float32Array(n);
      for (i = 0; i < n; i++){ t[i] = (pts[i * 3] - m[0]) * e1.x + (pts[i * 3 + 1] - m[1]) * e1.y + (pts[i * 3 + 2] - m[2]) * e1.z; lo = Math.min(lo, t[i]); hi = Math.max(hi, t[i]); }
      var sum = [0, 0], cnt = [0, 0];
      for (i = 0; i < n; i++){
        var u = (t[i] - lo) / (hi - lo), end = u < 0.14 ? 0 : u > 0.86 ? 1 : -1;
        if (end < 0) continue;
        x = pts[i * 3] - m[0] - e1.x * t[i]; y = pts[i * 3 + 1] - m[1] - e1.y * t[i]; z = pts[i * 3 + 2] - m[2] - e1.z * t[i];
        sum[end] += x * x + y * y + z * z; cnt[end]++;
      }
      if (sum[0] / Math.max(1, cnt[0]) > sum[1] / Math.max(1, cnt[1])){ e1.negate(); e2.negate(); }
      if (V().crossVectors(e1, e3).dot(e2) < 0) e3.negate();   // keep it a turn, not a mirror image
      return new T.Matrix4().set(e1.x, e1.y, e1.z, 0, e3.x, e3.y, e3.z, 0, e2.x, e2.y, e2.z, 0, 0, 0, 0, 1);
    }
    // the outline of a model where a cut goes through it: the middle and half-sizes of
    // its cross-section at `at` along X ('a') or along Z ('b')
    function section(md, axis, at){
      var pts = md.pts, n = pts.length / 3, ia = axis === 'a' ? 0 : 2, ib = axis === 'a' ? 2 : 0;
      var tol = (axis === 'a' ? md.size.x : md.size.z) * 0.06, lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (var i = 0; i < n; i++){
        if (Math.abs(pts[i * 3 + ia] - at) > tol) continue;
        var u = pts[i * 3 + ib], y = pts[i * 3 + 1];
        if (u < lo[0]) lo[0] = u; if (u > hi[0]) hi[0] = u; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y;
      }
      if (lo[0] > hi[0]) return { cu: 0, cy: md.size.y / 2, ru: 0.001, ry: 0.001 };
      return { cu: (lo[0] + hi[0]) / 2, cy: (lo[1] + hi[1]) / 2, ru: (hi[0] - lo[0]) / 2 * 0.97, ry: (hi[1] - lo[1]) / 2 * 0.97 };
    }
    // the jug stands upright: its handle is where it reaches out furthest from its axis,
    // its spout is at the top on the other side
    function measureJug(md){
      var pts = md.pts, n = pts.length / 3, H = md.size.y, ax = 0, az = 0, c = 0, i, x, y, z, d;
      for (i = 0; i < n; i++) if (pts[i * 3 + 1] < H * 0.15){ ax += pts[i * 3]; az += pts[i * 3 + 2]; c++; }   // its axis: the middle of its base
      ax /= Math.max(1, c); az /= Math.max(1, c);
      var far = 0, hx = 1, hz = 0;
      for (i = 0; i < n; i++){
        y = pts[i * 3 + 1]; if (y < H * 0.3 || y > H * 0.75) continue;
        x = pts[i * 3] - ax; z = pts[i * 3 + 2] - az; d = Math.hypot(x, z);
        if (d > far){ far = d; hx = x / d; hz = z / d; }
      }
      var spout = V(ax, H, az), best = -1e9, body = 0;
      for (i = 0; i < n; i++){
        x = pts[i * 3] - ax; z = pts[i * 3 + 2] - az; y = pts[i * 3 + 1];
        var t = -(x * hx + z * hz);
        if (y > H * 0.82 && t > best){ best = t; spout.set(pts[i * 3], y, pts[i * 3 + 2]); }
        if (y < H * 0.5 && t > body) body = t;   // the body's radius, measured away from the handle
      }
      return { grip: V(ax + hx * far * 0.86, H * 0.52, az + hz * far * 0.86), dir: V(0, 1, 0), up: V(-hx, 0, -hz),   // up: the way the spout points
               handle: far, body: body, spout: spout };
    }
    // the knife lies along X, handle at -X: where to hold it, where its blade and its edge are
    function measureKnife(md){
      var pts = md.pts, n = pts.length / 3, N = 24, L = md.size.x, x0 = -L / 2, i, k;
      var zlo = new Array(N).fill(1e9), zhi = new Array(N).fill(-1e9), ylo = new Array(N).fill(1e9), yhi = new Array(N).fill(-1e9);
      for (i = 0; i < n; i++){
        k = clamp(Math.floor((pts[i * 3] - x0) / L * N), 0, N - 1);
        zlo[k] = Math.min(zlo[k], pts[i * 3 + 2]); zhi[k] = Math.max(zhi[k], pts[i * 3 + 2]);
        ylo[k] = Math.min(ylo[k], pts[i * 3 + 1]); yhi[k] = Math.max(yhi[k], pts[i * 3 + 1]);
      }
      var wide = 0; for (k = 0; k < N; k++) wide = Math.max(wide, zhi[k] - zlo[k]);
      var first = 0; while (first < N - 1 && zhi[first] - zlo[first] < wide * 0.55) first++;   // the first slice of the blade
      var h0 = Math.max(0, Math.round(first * 0.3)), h1 = Math.max(h0 + 1, Math.round(first * 0.85));   // the part of the handle the fist closes around
      var gz = 0, gy = 0, cnt = 0;
      for (k = h0; k < h1; k++){ gz += (zlo[k] + zhi[k]) / 2; gy += (ylo[k] + yhi[k]) / 2; cnt++; }
      gz /= cnt; gy /= cnt;
      var bz0 = 1e9, bz1 = -1e9; for (k = first; k < N; k++){ bz0 = Math.min(bz0, zlo[k]); bz1 = Math.max(bz1, zhi[k]); }
      var edge = (bz0 + bz1) / 2 >= gz ? 1 : -1;   // the blade hangs below the handle's line: that side is its edge
      var gx = x0 + (h0 + h1) / 2 / N * L, bx = x0 + (first + N) / 2 / N * L;
      return { grip: V(gx, gy, gz), dir: V(1, 0, 0), up: V(0, 0, -edge),
               edgeDrop: Math.abs((edge > 0 ? bz1 : bz0) - gz),     // from the handle's line down to the edge
               bladeMid: bx - gx, bladeLen: (N - first) / N * L };  // from the fist to the middle of the blade
    }
    function allLoaded(){ return Object.keys(MODELS).every(function(k){ return MODELS[k].obj || MODELS[k].failed || MODELS[k].lazy; }); }   // (a model that cannot be loaded does not hold up the game)

    // ---------- cut vegetables ------------------------------------------------------------------
    // A cut vegetable is drawn as its own model once per piece, each clipped to its piece
    // and moved a little apart, with a flat face where a cut went through.
    var capGeo = new T.CircleGeometry(1, 24), capTexs = {};
    function capTex(kind){
      if (capTexs[kind]) return capTexs[kind];
      var cv = document.createElement('canvas'); cv.width = cv.height = 64;
      var g = cv.getContext('2d'), col = CUTS[kind].cap, gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = kind === 'onion' ? 'rgba(170,150,110,.5)' : 'rgba(120,70,20,.22)'; g.lineWidth = kind === 'onion' ? 1.6 : 1.2;
      (kind === 'onion' ? [8, 14, 20, 26] : kind === 'carrot' ? [11] : []).forEach(function(r){ g.beginPath(); g.arc(32, 32, r, 0, Math.PI * 2); g.stroke(); });
      var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding;
      return (capTexs[kind] = t);
    }
    // the clipping planes are kept in the piece's own frame and brought into the world right before it is drawn
    function clipTo(mesh, cell, local){
      if (!local.length) return;
      var world = local.map(function(){ return new T.Plane(); });
      mesh.material = mesh.material.clone(); mesh.material.clippingPlanes = world;
      mesh.onBeforeRender = function(){ for (var k = 0; k < local.length; k++) world[k].copy(local[k]).applyMatrix4(cell.matrixWorld); };
    }
    function capFace(kind, axis, at, side, cell, clip){
      var sc = section(MODELS[kind], axis, at);
      var m = new T.Mesh(capGeo, new T.MeshStandardMaterial({ map: capTex(kind), roughness: 0.78, metalness: 0, side: T.DoubleSide }));
      if (axis === 'a'){ m.rotation.y = Math.PI / 2; m.position.set(at - side * 0.0005, sc.cy, sc.cu); }
      else m.position.set(sc.cu, sc.cy, at - side * 0.0005);
      m.scale.set(sc.ru, sc.ry, 1); m.receiveShadow = true; m.userData.noOutline = true;
      clipTo(m, cell, clip);
      return m;
    }
    // apart: the pieces have fallen apart (cut up completely): slices lean on one another
    // like fallen dominoes, cubes and chunks spread out and turn a little
    function makeCut(kind, cut, apart){
      var plan = CUTS[kind], md = MODELS[kind], grp = new T.Group();
      if (!cut || !(cut.a.length + cut.b.length)){ grp.add(instance(kind)); return grp; }
      var xs = [-Infinity].concat(cut.a, [Infinity]), zs = [-Infinity].concat(cut.b, [Infinity]);
      var nx = xs.length - 1 - (plan.dropEnd && cut.done ? 1 : 0), nz = zs.length - 1, gap = 0.007;
      var hx = md.size.x / 2, hz = md.size.z / 2, slices = !plan.b;
      for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++){
        // each piece hangs in a pivot at its own middle, so it can turn and lean there
        var cx = (Math.max(xs[i], -hx) + Math.min(xs[i + 1], hx)) / 2, cz = (Math.max(zs[j], -hz) + Math.min(zs[j + 1], hz)) / 2;
        var pivot = new T.Group(), cell = new T.Group(), px = [], pz = [];
        cell.position.set(-cx, 0, -cz); pivot.add(cell);
        pivot.position.set(cx + (i - (nx - 1) / 2) * gap, 0, cz + (j - (nz - 1) / 2) * gap);
        if (apart && slices){
          var sec = section(md, 'a', cx), low = Math.max(0, sec.cy - sec.ry);
          cell.position.y = -low; pivot.position.y = low;                       // it leans around its lowest point
          pivot.rotation.z = -(0.5 + rnd(-0.08, 0.08)); pivot.rotation.y = rnd(-0.12, 0.12);
          pivot.position.x += (i - (nx - 1) / 2) * 0.006; pivot.position.z += rnd(-0.006, 0.006);
        } else if (apart){
          pivot.position.x += cx * 0.42 + rnd(-0.004, 0.004); pivot.position.z += cz * 0.42 + rnd(-0.004, 0.004);   // spread out from the middle
          pivot.rotation.y = rnd(-0.3, 0.3);
        }
        if (isFinite(xs[i])) px.push(new T.Plane(V(1, 0, 0), -xs[i]));
        if (isFinite(xs[i + 1])) px.push(new T.Plane(V(-1, 0, 0), xs[i + 1]));
        if (isFinite(zs[j])) pz.push(new T.Plane(V(0, 0, 1), -zs[j]));
        if (isFinite(zs[j + 1])) pz.push(new T.Plane(V(0, 0, -1), zs[j + 1]));
        var body = instance(kind), all = px.concat(pz), firstCell = i === 0 && j === 0;
        body.traverse(function(m){ if (m.isMesh){ clipTo(m, cell, all); m.castShadow = firstCell; } });
        cell.add(body);
        if (isFinite(xs[i])) cell.add(capFace(kind, 'a', xs[i], -1, cell, pz));
        if (isFinite(xs[i + 1])) cell.add(capFace(kind, 'a', xs[i + 1], 1, cell, pz));
        if (isFinite(zs[j])) cell.add(capFace(kind, 'b', zs[j], -1, cell, px));
        if (isFinite(zs[j + 1])) cell.add(capFace(kind, 'b', zs[j + 1], 1, cell, px));
        grp.add(pivot);
      }
      return grp;
    }

    // ---------- signs above heads and above the pot --------------------------------------------
    // small pictures drawn on a canvas, always facing the camera
    function sign(size){
      var cv = document.createElement('canvas'); cv.width = cv.height = 128;
      var tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
      var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      sp.scale.set(size, size, 1); sp.visible = false; sp.renderOrder = 6; root.add(sp);
      return { sp: sp, g: cv.getContext('2d'), tex: tex, drawn: '' };
    }
    function bubbleShape(g, fill){
      g.clearRect(0, 0, 128, 128);
      g.beginPath();
      var x = 10, y = 6, w = 108, h = 96, r = 26;
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.lineTo(74, y + h); g.lineTo(64, 124); g.lineTo(54, y + h);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
      g.fillStyle = fill; g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(40,28,20,.55)'; g.stroke();
    }
    function bowlIcon(g, cx, cy, s, dot){
      g.fillStyle = dot || '#c8742c'; g.beginPath(); g.ellipse(cx, cy - 4 * s, 27 * s, 9 * s, 0, 0, Math.PI * 2); g.fill();          // the stew
      g.fillStyle = '#7a4a2a'; g.beginPath(); g.moveTo(cx - 30 * s, cy - 3 * s);                                             // the bowl
      g.bezierCurveTo(cx - 28 * s, cy + 26 * s, cx + 28 * s, cy + 26 * s, cx + 30 * s, cy - 3 * s);
      g.bezierCurveTo(cx + 14 * s, cy + 5 * s, cx - 14 * s, cy + 5 * s, cx - 30 * s, cy - 3 * s); g.fill();
      g.strokeStyle = 'rgba(90,70,60,.75)'; g.lineWidth = 3 * s; g.lineCap = 'round';                                       // steam
      [-11, 0, 11].forEach(function(dx){
        g.beginPath(); g.moveTo(cx + dx * s, cy - 15 * s);
        g.bezierCurveTo(cx + (dx - 6) * s, cy - 22 * s, cx + (dx + 6) * s, cy - 27 * s, cx + dx * s, cy - 34 * s); g.stroke();
      });
    }
    // a guest's order: a bowl of the dish (in its colour) and a bar that runs out with the guest's patience
    // a guest's way (GUEST_TYPE), as a small sign in the bubble, left of the picture
    function typeSign(g, kind){
      if (kind !== 'hurry' && kind !== 'picky' && kind !== 'thrifty') return;
      g.save(); g.translate(25, 46); g.scale(1.25, 1.25);   // (inside the bubble, left of the picture)
      g.fillStyle = '#efe2c2'; g.strokeStyle = 'rgba(74,54,38,.55)'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill(); g.stroke();
      if (kind === 'hurry'){   // an hourglass
        g.fillStyle = '#6b513a'; g.fillRect(-7, -9, 14, 2.5); g.fillRect(-7, 6.5, 14, 2.5);
        g.fillStyle = '#c98a3a'; g.beginPath(); g.moveTo(-6, -6.5); g.lineTo(6, -6.5); g.lineTo(0, 0); g.lineTo(6, 6.5); g.lineTo(-6, 6.5); g.lineTo(0, 0); g.closePath(); g.fill();
      } else if (kind === 'picky'){   // a star
        g.fillStyle = '#d9a21f'; g.beginPath();
        for (var i = 0; i < 10; i++){ var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4 : 9.5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fill();
      } else {   // a coin
        g.fillStyle = '#d9a21f'; g.beginPath(); g.arc(0, 0, 8.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#8a5a14'; g.font = 'bold 12px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u20ac', 0, 1);
      }
      g.restore();
    }
    function drawOrder(s, patience, want, kind){
      var key = 'o' + Math.round(patience * 40) + (want || '') + (kind || '');
      if (s.drawn === key) return; s.drawn = key;
      var g = s.g; bubbleShape(g, 'rgba(255,252,244,.96)'); bowlIcon(g, 64, 50, 1, dishOf(want).dot); typeSign(g, kind);
      g.fillStyle = 'rgba(60,45,35,.18)'; g.fillRect(28, 80, 72, 9);
      g.fillStyle = patience > 0.5 ? '#5aa046' : patience > 0.25 ? '#d9a21f' : '#cf4a32';
      g.fillRect(28, 80, 72 * clamp(patience), 9);
      s.tex.needsUpdate = true;
    }
    function drawDeciding(s){
      if (s.drawn === 'deciding') return; s.drawn = 'deciding';
      var g = s.g; bubbleShape(g, 'rgba(255,252,244,.96)');
      g.fillStyle = 'rgba(70,52,40,.75)';
      [40, 64, 88].forEach(function(x){ g.beginPath(); g.arc(x, 54, 8, 0, Math.PI * 2); g.fill(); });
      s.tex.needsUpdate = true;
    }
    function drawReady(s, patience, kind){
      var key = 'r' + Math.round(patience * 40) + (kind || '');
      if (s.drawn === key) return; s.drawn = key;
      var g = s.g; bubbleShape(g, 'rgba(255,252,244,.96)'); typeSign(g, kind);
      g.fillStyle = '#f3e7c4'; g.strokeStyle = 'rgba(70,52,40,.8)'; g.lineWidth = 3;
      g.fillRect(40, 20, 40, 52); g.strokeRect(40, 20, 40, 52);                                   // the pad
      g.fillStyle = 'rgba(70,52,40,.55)'; [32, 42, 52, 62].forEach(function(y){ g.fillRect(46, y, 28, 3); });
      g.save(); g.translate(86, 30); g.rotate(0.6); g.fillStyle = '#d9a21f'; g.fillRect(-4, 0, 8, 40);   // the pencil
      g.fillStyle = '#5a4230'; g.beginPath(); g.moveTo(-4, 40); g.lineTo(4, 40); g.lineTo(0, 48); g.fill(); g.restore();
      g.fillStyle = 'rgba(60,45,35,.18)'; g.fillRect(28, 80, 72, 9);
      g.fillStyle = patience > 0.5 ? '#5aa046' : patience > 0.25 ? '#d9a21f' : '#cf4a32';
      g.fillRect(28, 80, 72 * clamp(patience), 9);
      s.tex.needsUpdate = true;
    }
    function drawAngry(s){
      if (s.drawn === 'angry') return; s.drawn = 'angry';
      var g = s.g; bubbleShape(g, 'rgba(255,236,230,.96)');
      g.strokeStyle = '#c63a28'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(40, 30); g.lineTo(88, 78); g.moveTo(88, 30); g.lineTo(40, 78); g.stroke();
      s.tex.needsUpdate = true;
    }
    // eating: the bowl in a ring that closes as the guest finishes
    function drawEating(s, done){
      var key = 'e' + Math.round(done * 40);
      if (s.drawn === key) return; s.drawn = key;
      var g = s.g; g.clearRect(0, 0, 128, 128);
      g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.fillStyle = 'rgba(255,252,244,.9)'; g.fill();
      g.lineWidth = 9; g.strokeStyle = 'rgba(60,45,35,.15)'; g.beginPath(); g.arc(64, 64, 38, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#5aa046'; g.lineCap = 'round';
      g.beginPath(); g.arc(64, 64, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(done)); g.stroke();
      bowlIcon(g, 64, 72, 0.7);
      s.tex.needsUpdate = true;
    }
    // The recipe: a sheet of paper on the wall behind the range. What is done is ticked off.
    function drawRecipe(rc){
      var pot = state.pot, okBroth = pot.broth >= COOK.brothOk[0] - 0.02, cooking = pot.phase === 'filling' && pot.cooked > 0;
      var dk = potDish() || 'stew', D = dishOf(dk), others = menu().filter(function(k){ return k !== dk; });
      var lines = FOOD.filter(function(v){ return D.needs[v] > 0; }).map(function(v, n){
        return [D.lines[n] || (D.needs[v] + ' ' + v), pot.has[v] >= D.needs[v]];
      }).concat([
        ['Broth up to the line', okBroth],
        ['3 shakes of seasoning' + (pot.spice > 0 && pot.spice !== COOK.spice ? '  (' + pot.spice + ')' : ''), pot.spice === COOK.spice, pot.spice > COOK.spice],
        ['Stove on, stir now and then', cooking || pot.phase === 'ready']
      ]);
      var done = pot.phase === 'ready' || pot.phase === 'burnt';
      var key = (state.pots.length > 1 ? state.potAt : '') + dk + others.join() + lines.map(function(l){ return (l[1] ? 1 : 0) + (l[2] ? 'x' : '') + l[0].length; }).join('') + pot.phase;
      if (rc.drawn === key) return; rc.drawn = key;
      var g = rc.g, W = 512, H = 640;
      g.fillStyle = '#f4ead2'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(120,90,40,.10)'; for (var i = 0; i < 40; i++) g.fillRect(Math.random() * W, Math.random() * H, 30 + Math.random() * 90, 1.5);   // a little worn
      g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
      g.fillStyle = '#9a2f22'; g.beginPath(); g.arc(W / 2, 30, 13, 0, Math.PI * 2); g.fill();   // the pin
      if (state.pots.length > 1){   // which pot: the one he stands at
        g.font = 'italic 700 24px Georgia,"Times New Roman",serif'; g.fillStyle = '#9a2f22'; g.textAlign = 'right'; g.textBaseline = 'middle';
        g.fillText(state.potAt ? 'right pot' : 'left pot', W - 34, 34);
      }
      g.fillStyle = '#3b2a1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'italic 700 50px Georgia,"Times New Roman",serif'; g.fillText(D.name, W / 2, 96);
      g.font = 'italic 400 25px Georgia,"Times New Roman",serif'; g.fillStyle = '#6b513a';
      g.fillText('one pot gives ' + D.portions + ' portions' + (!pot.dish && fits(pot.has).length > 1 ? '  \u00b7  or: ' + fits(pot.has).filter(function(k){ return k !== dk; }).map(function(k){ return RECIPES[k].short; }).join(', ') : ''), W / 2, 142);
      g.strokeStyle = 'rgba(90,60,30,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 172); g.lineTo(W - 60, 172); g.stroke();
      g.textAlign = 'left';
      lines.forEach(function(l, n){
        var y = 222 + n * 62;
        g.strokeStyle = '#5a4230'; g.lineWidth = 3; g.strokeRect(44, y - 17, 34, 34);
        if (l[1]){ g.strokeStyle = '#3f8a2c'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(49, y); g.lineTo(60, y + 12); g.lineTo(84, y - 20); g.stroke(); }
        g.font = '400 31px Georgia,"Times New Roman",serif'; g.fillStyle = l[2] ? '#b3321f' : l[1] ? '#7b6a58' : '#3b2a1c';
        g.fillText(l[0], 98, y + 1);
      });
      g.textAlign = 'center'; g.font = 'italic 700 31px Georgia,"Times New Roman",serif';
      g.fillStyle = pot.phase === 'burnt' ? '#b3321f' : done ? '#3f8a2c' : '#6b513a';
      g.fillText(pot.phase === 'burnt' ? 'Burnt! Throw it away.' : done ? 'Ready: ladle it into bowls.' : 'It is ready when it is thick.', W / 2, 600);
      rc.tex.needsUpdate = true;
    }
    // how the pot is doing, in a few words (shown when he stands at it with free hands)
    function potStatus(){
      var pot = state.pot, chef = ctx.getChef(), P = place.pot;
      if (!chef || !P || Math.hypot(chef.position.x - P.pos.x, chef.position.z - P.pos.z) > 2.6) return '';
      var veg = FOOD.some(function(k){ return pot.has[k] > 0; });
      var dn = dishOf(potDish()).name;
      if (pot.phase === 'burnt') return 'The ' + dn.toLowerCase() + ' is burnt';
      if (pot.stick >= 0.6 && veg) return pot.broth < 0.05 ? 'It is catching \u2013 add broth!' : 'It is catching \u2013 stir!';
      if (pot.phase === 'ready') return dn + ' is ready \u2013 ' + pot.portions + (pot.portions === 1 ? ' portion' : ' portions') + ' left' + (pot.heat ? '   \u00b7   turn the stove off' : '');
      if (pot.phase !== 'filling') return '';
      if (missing().length || pot.broth < COOK.brothOk[0] - 0.02) return '';   // the recipe on the wall says what is missing
      if (!pot.heat) return 'Everything is in \u2013 turn the stove on';
      if (pot.temp < COOK.slow) return 'Heating up\u2026';
      return 'Cooking\u2026 ' + Math.round(pot.cooked * 100) + '%';
    }
    // "+€11" floating up from a table
    var pops = [];
    function popMoney(pos, amount){ popText(pos, '+' + euro(amount), 44); }
    // ... and the stars of a review floating up over the guest who wrote it
    // (five stars: the ones given in gold, the others dark)
    function popStars(pos, stars){
      var s = popText(pos, '', 23), g = s.g, five = '\u2605\u2605\u2605\u2605\u2605';
      g.textAlign = 'left';
      var x = 64 - g.measureText(five).width / 2;
      g.lineWidth = 5; g.strokeStyle = 'rgba(30,22,10,.85)'; g.strokeText(five, x, 64);
      g.fillStyle = '#5a4a3a'; g.fillText(five, x, 64);
      g.fillStyle = '#ffd95a'; g.fillText(five.slice(0, stars), x, 64);
      s.tex.needsUpdate = true;
    }
    function popText(pos, text, px){
      var s = sign(0.8), g = s.g;
      g.clearRect(0, 0, 128, 128);
      g.font = '800 ' + px + 'px system-ui,"Segoe UI","Segoe UI Symbol",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = px > 30 ? 8 : 5; g.strokeStyle = 'rgba(30,22,10,.85)'; g.strokeText(text, 64, 64);
      g.fillStyle = '#ffd95a'; g.fillText(text, 64, 64);
      s.tex.needsUpdate = true; s.sp.visible = true; s.sp.position.copy(pos);
      pops.push({ s: s, t: 0, y: pos.y });
      return s;
    }
    // steam over the pot: soft puffs that rise and fade
    var puffTex = (function(){
      var cv = document.createElement('canvas'); cv.width = cv.height = 64;
      var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(225,222,218,.5)'); gr.addColorStop(0.7, 'rgba(150,146,142,.2)'); gr.addColorStop(1, 'rgba(140,136,132,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(cv);
    })();
    function makePuffs(){
      var puffs = [];
      for (var i = 0; i < 8; i++){
        var p = new T.Sprite(new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
        p.visible = false; root.add(p); puffs.push({ sp: p, t: i / 8, dx: rnd(-1, 1), dz: rnd(-1, 1) });
      }
      return puffs;
    }
    // flames under the pot
    var flameTex = (function(){
      var cv = document.createElement('canvas'); cv.width = 32; cv.height = 64;
      var g = cv.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
      gr.addColorStop(0, 'rgba(80,140,255,.95)'); gr.addColorStop(0.45, 'rgba(120,190,255,.8)'); gr.addColorStop(0.8, 'rgba(255,190,90,.55)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(16, 0); g.bezierCurveTo(30, 30, 30, 52, 16, 64); g.bezierCurveTo(2, 52, 2, 30, 16, 0); g.fill();
      return new T.CanvasTexture(cv);
    })();
    // the stew in the pot: a glossy surface with bits of carrot, potato and onion
    var stewTex = (function(){
      var cv = document.createElement('canvas'); cv.width = cv.height = 256;
      var g = cv.getContext('2d'), gr = g.createRadialGradient(128, 128, 16, 128, 128, 128);
      gr.addColorStop(0, '#b8652a'); gr.addColorStop(0.8, '#9c5120'); gr.addColorStop(1, '#6f3613');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      var bits = ['#e08a2c', '#e08a2c', '#e2c98a', '#e2c98a', '#d9d2b4', '#7d8f3c'];
      for (var n = 0; n < 150; n++){
        var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
        g.save(); g.translate(x, y); g.rotate(Math.random() * 3.14);
        g.fillStyle = bits[n % bits.length];
        if (n % 3 === 0){ g.beginPath(); g.arc(0, 0, 5 + Math.random() * 3, 0, Math.PI * 2); g.fill(); }
        else g.fillRect(-5, -4, 9 + Math.random() * 4, 7 + Math.random() * 3);
        g.fillStyle = 'rgba(255,240,210,.2)'; g.fillRect(-3, -3, 4, 2);
        g.restore();
      }
      var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; return t;
    })();

    // ---------- the places: crates in the storeroom, pot on the range, bowls on the island ------
    // built once the models and the kitchen are there
    var place = { pot: null, crates: {}, stacks: null, board: null, knifeHome: null, recipe: null };
    var knifeHold = null, toolHold = {};   // how the tools are held (see gameplay.js: a tool)
    var BURNT_COL = new T.Color(0x1d1612);
    var STORE_X = [7.85, 8.4, 8.95], STORE_Z = -14.75, STORE_Z2 = -14.15;   // (second crates: bought)   // the storeroom's crates (in front of the rack, see decor.js)
    var STORE_GRID = null;   // (CRATE_GRID with a second layer: set below)
    var CRATE_GRID = [[-0.19, -0.075], [0, -0.075], [0.19, -0.075], [-0.19, 0.085], [0, 0.085], [0.19, 0.085]];
    STORE_GRID = CRATE_GRID.concat(CRATE_GRID.map(function(g){ return [g[0] + 0.09, g[1] + 0.04, 1]; }));
    function buildPlaces(){
      var k = ctx.getKitchen();
      if (place.pot || !allLoaded() || !k || !k.potAt || !k.bowlsAt || !k.board) return;
      // the chopping block is the cutting station; the cleaver that lay on it is the knife.
      // (the kitchen's own block model has the cleaver fixed to it: ours replaces it)
      k.board.obj.visible = false;
      var bo = instance('board'); bo.position.copy(k.board.pos); bo.rotation.y = 0.6; root.add(bo);
      place.board = { obj: bo, r: MODELS.board.size.x / 2, pos: V(k.board.pos.x, k.board.pos.y + MODELS.board.size.y, k.board.pos.z) };
      if (ctx.getMovables) ctx.getMovables().push({ key: 'k_board', name: 'k_board', holder: bo, box: null, big: false, upright: true,
        canMove: function(){ return !state.board && !Object.keys(state.items).some(function(id){ var o = state.items[id]; return o.at === 'surface' && Math.hypot(o.x - place.board.pos.x, o.z - place.board.pos.z) < place.board.r; }); },   // (not with something on it)
        kitchenTop: true,
        onPut: function(){
          var was = place.board.pos.clone();
          place.board.pos.set(bo.position.x, bo.position.y + MODELS.board.size.y, bo.position.z);
          if (place.knifeHome){ place.knifeHome.x += place.board.pos.x - was.x; place.knifeHome.y += place.board.pos.y - was.y; place.knifeHome.z += place.board.pos.z - was.z; }   // (the knife lies beside it)
        } });
      place.knifeHome = V(k.board.pos.x, k.board.pos.y, k.board.pos.z - place.board.r - 0.17);
      // the wall behind the range (x = WALL): a shelf to the right of the pot for jug and
      // shaker, and the recipe above the pot
      var WALL = 9.97, SHELF_Y = 1.6, ss = MODELS.shelf.size, shelfX = WALL - ss.z / 2, shelfZ = k.potAt.z - 0.93;   // (left of the pots: the camera of a chef at the second pot would be in it on the right)
      var sh = instance('shelf'); sh.position.set(shelfX, SHELF_Y - ss.y, shelfZ); sh.rotation.y = -Math.PI / 2; root.add(sh);
      var rcv = document.createElement('canvas'); rcv.width = 512; rcv.height = 640;
      var rtex = new T.CanvasTexture(rcv); rtex.encoding = T.sRGBEncoding; rtex.anisotropy = 4;
      var sheet = new T.Mesh(new T.PlaneGeometry(0.52, 0.65), new T.MeshStandardMaterial({ map: rtex, roughness: 1, metalness: 0 }));
      sheet.position.set(WALL - 0.012, 1.95, k.potAt2 ? (k.potAt.z + k.potAt2.z) / 2 : k.potAt.z + 0.54);   // at eye level, between the two burners
      sheet.rotation.set(0, -Math.PI / 2, 0.02); sheet.receiveShadow = true; root.add(sheet);
      place.recipe = { mesh: sheet, g: rcv.getContext('2d'), tex: rtex, drawn: '' };
      // where the tools lie: the knife beside the block, jug and shaker on that shelf
      var jt = MODELS.broth.tool;
      place.home = { knife: { pos: place.knifeHome, rot: 0.25 },
                     broth: { pos: V(shelfX, SHELF_Y, shelfZ - 0.17), rot: Math.atan2(jt.up.z, jt.up.x) },   // its handle toward the aisle
                     spice: { pos: V(shelfX, SHELF_Y, shelfZ + 0.24), rot: 0.4 },
                     // in the storeroom, by its door: the roller leaning against the wall, the mallet on the floor below it
                     rag: { pos: k.ragAt || V(6.72, k.bowlsAt.y, 4.22), rot: 0.3 },   // (between the block and the stock pot on the second prep table)
                     roller: leaning('roller', V(9.02, 0.01, -12.62), V(0.12, 1, 0), V(0, 0, 1)), mallet: { pos: V(8.72, 0, -12.45), rot: 0.15 },
                     bag: { pos: V(RULES.restore.bagHome.x, 0, RULES.restore.bagHome.z), rot: 0.4 } };   // (in the cleaning closet, by the bin)
      function leaning(kind, foot, dir, axis){   // a long tool standing on its end
        var t = MODELS[kind].tool; if (!t) return { pos: foot, rot: 0 };
        var o = { pos: V(), dir: V(), up: V() }, d = dir.clone().normalize(), u = axis.clone().addScaledVector(d, -axis.dot(d)).normalize();
        rotA.makeBasis(d, u, V().crossVectors(d, u)); rotB.makeBasis(t.dir, t.up, V().crossVectors(t.dir, t.up));
        var q = new T.Quaternion().setFromRotationMatrix(rotA.multiply(rotB.transpose()));
        return { pos: foot.clone().addScaledVector(d, 0.9), q: q, at: foot.clone().sub(V(-MODELS[kind].size.x / 2, 0, 0).applyQuaternion(q)) };
      }
      function holdOf(kind, pose, more){
        var t = MODELS[kind].tool, o = { tool: true, grip: t.grip, dir: t.dir, up: t.up, lean: 0.3, pose: pose };
        Object.keys(more || {}).forEach(function(key){ o[key] = more[key]; });
        return o;
      }
      knifeHold = holdOf('knife', knifePose, { lean: 0.34 });
      toolHold = { knife: knifeHold, broth: holdOf('broth', jugPose, { upright: true }), spice: holdOf('spice', spicePose, { upright: true }), ladle: holdOf('ladle', ladlePose),
                   roller: MODELS.roller.tool && holdOf('roller', rollerPose, { grip2: MODELS.roller.tool && MODELS.roller.tool.grip2, pole: true, lean: 0.12 }),
                   mallet: MODELS.mallet.tool && holdOf('mallet', malletPose, { lean: 0.3 }),
                   rag: MODELS.rag.tool && holdOf('rag', ragPose, { lean: 0.3 }) };
      // the pantry corner: three crates side by side at the kitchen's back wall, between
      // the door to the back rooms and the side counter, right beside the range
      var cs = MODELS.crate.size, wallZ = -10;
      VEG.forEach(function(kind, i){
        var grp = new T.Group(), model = instance('crate');
        grp.position.set(7.62 + i * 0.52, 0, wallZ + 0.06 + cs.x / 2); grp.rotation.y = Math.PI / 2;   // short side to the wall
        grp.add(model); root.add(grp);
        var crateBox = ctx.addBox ? ctx.addBox(grp.position.x, grp.position.z, cs.z, cs.x, cs.y) : null;
        if (crateBox && ctx.getMovables) ctx.getMovables().push({ key: 'k_crate' + i, name: 'k_crate', holder: grp, box: crateBox, big: true, liftWithE: true, boxOff: { x: 0, z: 0 }, half: { x: cs.z / 2, z: cs.x / 2, yaw: grp.rotation.y } });
        var inside = STORE_GRID.map(function(g){   // (a second layer once the crates are bigger)
          var v = instance(kind);
          v.position.set(g[0] + rnd(-0.015, 0.015), g[2] ? 0.13 : 0.045, g[1] + rnd(-0.01, 0.01));
          v.rotation.y = kind === 'carrot' ? 1.57 + rnd(-0.25, 0.25) : rnd(0, 6.28);
          grp.add(v); return v;
        });
        place.crates[kind] = { grp: grp, model: model, inside: inside, pos: grp.position };
      });
      // the storeroom: three crates in front of the big rack, up to twelve in each (two layers)
      place.store = {};

      VEG.forEach(function(kind, i){
        var grp = new T.Group(), model = instance('crate');
        grp.position.set(STORE_X[i], 0, STORE_Z); grp.rotation.y = Math.PI / 2;
        grp.add(model); root.add(grp);
        var storeBox = ctx.addBox ? ctx.addBox(grp.position.x, grp.position.z, cs.z, cs.x, cs.y) : null;

        var inside = STORE_GRID.map(function(g){
          var v = instance(kind);
          v.position.set(g[0] + rnd(-0.015, 0.015), g[2] ? 0.13 : 0.045, g[1] + rnd(-0.01, 0.01));
          v.rotation.y = kind === 'carrot' ? 1.57 + rnd(-0.25, 0.25) : rnd(0, 6.28);
          grp.add(v); return v;
        });
        // the second crate (bought): in front of the first one, hidden until then
        var grp2 = new T.Group(), model2 = instance('crate');
        grp2.position.set(STORE_X[i], 0, STORE_Z2); grp2.rotation.y = Math.PI / 2; grp2.visible = false;
        grp2.add(model2); root.add(grp2);
        var inside2 = STORE_GRID.map(function(g){
          var v = instance(kind);
          v.position.set(g[0] + rnd(-0.015, 0.015), g[2] ? 0.13 : 0.045, g[1] + rnd(-0.01, 0.01));
          v.rotation.y = kind === 'carrot' ? 1.57 + rnd(-0.25, 0.25) : rnd(0, 6.28);
          grp2.add(v); return v;
        });
        place.store[kind] = { grp: grp, model: model, inside: inside.concat(inside2), pos: grp.position, second: grp2, box2: null };
      });
      // the clean bowls: two stacks side by side
      var st = new T.Group(); st.position.copy(k.bowlsAt); root.add(st);
      if (ctx.getMovables) ctx.getMovables().push({ key: 'k_bowls', name: 'k_bowls', holder: st, box: null, big: false, upright: true, kitchenTop: true, liftWithE: true });   // (held like a small thing; it lands the right way up; lifted with E: a click takes a bowl)
      place.stacks = { grp: st, pos: st.position, bowls: [] };
      for (var n = 0; n < RULES.bowls + SHOP_EFFECT.bowls; n++){   // (room for the bowls from the shop)
        var b = instance('bowl');
        // (four towers of five: the first ten bowls in front, the ten from the shop behind them)
        var m = n % 10, back = n >= 10 ? 1 : 0;
        b.position.set(back ? 0.44 : 0, Math.floor(m / 2) * 0.062, (m % 2 ? 0.23 : -0.23)); b.rotation.y = rnd(0, 6.28);
        st.add(b); place.stacks.bowls.push(b);
      }
      // the pots on the range (the second one shows once it is bought)
      place.pots = [makePot(k.potAt)].concat(k.potAt2 ? [makePot(k.potAt2)] : []);
      if (!place.pots[state.potAt]) usePot(0);
      place.pot = place.pots[state.potAt];
    }

    // a pot on a burner: the stew in it, the vegetables lying in it before it cooks, the ladle, its steam
    var flameMat = null;
    function makePot(at){
      var pg = new T.Group(), pm = instance('pot'), size = MODELS.pot.size;
      pg.position.copy(at); pg.add(pm); root.add(pg);
      var inner = size.x * 0.37;    // the pot's inside radius (measured on the model; its width includes the handles)
      var stew = new T.Mesh(new T.CircleGeometry(inner, 40), new T.MeshStandardMaterial({ map: stewTex, color: 0x9a938c, roughness: 0.62, metalness: 0 }));
      stew.rotation.x = -Math.PI / 2; stew.visible = false; stew.receiveShadow = true; stew.material.transparent = true; pg.add(stew);
      // the broth before it has turned into stew, the line it should reach, the seasoning on top
      var liquid = new T.Mesh(new T.CircleGeometry(inner, 40), new T.MeshStandardMaterial({ color: new T.Color(0xc79a3a).convertSRGBToLinear(), roughness: 0.6, metalness: 0, transparent: true, opacity: 0.9 }));
      liquid.rotation.x = -Math.PI / 2; liquid.visible = false; liquid.receiveShadow = true; pg.add(liquid);
      var line = new T.Mesh(new T.TorusGeometry(inner * 0.985, 0.004, 6, 56), new T.MeshBasicMaterial({ color: 0xfff1c4 }));
      line.rotation.x = Math.PI / 2; line.visible = false; pg.add(line);
      var scv = document.createElement('canvas'); scv.width = scv.height = 128;
      var stex = new T.CanvasTexture(scv);
      var specks = new T.Mesh(new T.CircleGeometry(inner * 0.96, 32), new T.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false }));
      specks.rotation.x = -Math.PI / 2; specks.visible = false; pg.add(specks);
      var flames = [];
      for (var fi = 0; fi < 10; fi++){
        var fs2 = new T.Sprite(flameMat || (flameMat = new T.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false })));   // (one material for all the flames)
        var fa = fi / 10 * Math.PI * 2;
        fs2.position.set(Math.cos(fa) * size.x * 0.415, 0, Math.sin(fa) * size.x * 0.415); fs2.visible = false;   // just outside the pot's wall
        pg.add(fs2); flames.push(fs2);
      }
      var veg = {};
      FOOD.forEach(function(kind, i){
        var v = new T.Group(), a = i * 1.6;   // filled with the cut pieces when they are put in
        v.position.set(Math.cos(a) * inner * 0.45, size.y * 0.23, Math.sin(a) * inner * 0.45); v.rotation.y = a; v.visible = false;
        pg.add(v); veg[kind] = v;
      });
      var ladle = instance('ladle'); pg.add(ladle);
      return { grp: pg, puffs: makePuffs(), model: pm, pos: pg.position, size: size, inner: inner, stew: stew, veg: veg, ladle: ladle,
                    liquid: liquid, line: line, specks: { mesh: specks, g: scv.getContext('2d'), tex: stex, drawn: -1 }, flames: flames,
                    floor: size.y * 0.24, level: size.y * 0.24, spin: 0,
                    ladleTool: instance('ladle'),                                    // the same ladle in the chef's hand while he stirs
                    knob: V(at.x - 0.6, 0, at.z),                          // the range's knobs are at its front
                    stream: (function(){   // the broth running from the jug
                      var geo = new T.CylinderGeometry(0.011, 0.016, 1, 8); geo.translate(0, -0.5, 0);
                      var m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: new T.Color(0xc79a3a).convertSRGBToLinear(), roughness: 0.4, transparent: true, opacity: 0.92 }));
                      m.visible = false; root.add(m); return m;
                    })(),
                    low: size.y * 0.27, high: size.y * 0.8,                         // the stew's level: nearly empty .. full (the inside floor is at 0.22)
                    rest: { x: inner * 0.3, y: size.y * 0.24, z: -inner * 0.35, tilt: 0.42 } };   // the ladle leaning in the pot
    }

    // what the chef can do at the pot (state.pot); out: the list the choices are added to (see interactables)
    function potChoices(it, free, out){
      var pot = state.pot;
      function add(e){ out.push(e); }
      // the pot: E puts things in and ladles, the left button works with the tool in hand
      // (jug, shaker) or, with free hands, stirs with the ladle
      var pe = { pos: place.pot.pos, reach: RULES.reach, key: 'E' }, ready = pot.phase === 'ready', burnt = pot.phase === 'burnt', some = inPot();
      if (scoop) pe = null;
      else if (burnt){
        if (free){ pe.label = 'Throw the burnt ' + dishOf(potDish()).short + ' away'; pe.use = function(){ act('dumpPot'); }; pe.obj = place.pot.model; }
        else pe.label = 'The ' + dishOf(potDish()).short + ' is burnt';
      } else if (it && isFood(it.kind)){
        if (!isCut(it)) pe.label = 'Cut ' + KINDS[it.kind].the + ' up first';
        else if (ready) pe.label = 'The pot is done already';
        else if (pot.dish) pe.label = 'Everything for the ' + dishOf(pot.dish).short + ' is in';
        else if (!fits((function(){ var m = {}; FOOD.forEach(function(v){ m[v] = pot.has[v] + (v === it.kind ? 1 : 0); }); return m; })()).length) pe.label = 'No dish you can cook needs more ' + KINDS[it.kind].many;
        else { pe.label = 'Put ' + nameOf(it, 'the') + ' in the pot'; pe.use = function(){ act('addToPot'); }; pe.obj = place.pot.model; }
      } else if (it && it.kind === 'bowl'){
        if (ready){ pe.label = 'Ladle a portion'; pe.use = function(){ if (act('ladle')) scoop = { t: 0, item: it.id }; }; pe.obj = place.pot.model; }
        else pe.label = some ? 'It is not ready yet' : 'The pot is empty';
      } else if (it && it.kind === 'stew'){
        if (ready && it.batch === pot.batch && pot.portions < dishOf(pot.dish).portions){ pe.label = 'Pour it back'; pe.use = function(){ act('pourBack'); }; }
        else pe = null;
      } else if (it && it.kind === 'broth'){
        pe.key = 'LMB';
        if (ready) pe.label = 'The pot is done already';
        else if (it.left <= 0.01) pe.label = state.broth > 0.01 ? 'The jug is empty \u2013 fill it up at its place' : 'There is no broth left';
        else if (pot.broth >= COOK.brothMax - 0.01) pe.label = 'The pot is full';
        else { pe.label = 'Pour broth'; pe.use = startPour; pe.obj = place.pot.model; }
      } else if (it && it.kind === 'spice'){
        pe.key = 'LMB';
        if (!some) pe.label = 'Nothing in the pot to season';
        else { pe.label = 'Season'; pe.use = seasonOnce; pe.obj = place.pot.model; }
      } else if (free && some){ pe.key = 'LMB'; pe.label = 'Stir'; pe.use = startStir; pe.obj = place.pot.grp; }
      else if (free) pe = null;
      else pe = null;
      if (pe) add(pe);
      // the heat (with free hands, or with jug or shaker in hand)
      if (!burnt && !scoop && (free || (it && (it.kind === 'broth' || it.kind === 'spice')))){
        add({ pos: place.pot.knob, reach: RULES.reach, key: 'E', label: pot.heat ? 'Turn the stove off' : 'Turn the stove on', use: function(){ act('heat'); } });
      }
    }

    // ---------- the guests' side ------------------------------------------------------------
    var views = {};   // per guest: { info, sign, bowlAt, review (the last one whose stars were shown) }
    function view(info){
      var v = views[info.id];
      if (!v){
        v = views[info.id] = { info: info, sign: sign(0.62), bowlAt: bowlSpot(info.spot) };
      }
      if (!guest(info.id)){   // (a saved game brings what its guests were doing)
        state.guests.push({ id: info.id, phase: 'away', t: 0, patience: 0, pay: 0, rest: 0, item: null });
      }
      return v;
    }
    var headPos = V();
    // The bowl goes on the table in front of the guest where it is clear of the hands
    // lying there: between them if they are far enough apart, else just beyond them.
    function placeBowl(v){
      var sp = v.info.spot, t = sp.table, R = MODELS.stew.width / 2;
      if (!t) return;
      var fw = V(Math.sin(sp.rot), 0, Math.cos(sp.rot)), rt = V(fw.z, 0, -fw.x), half = ctx.tables && ctx.tables.halfAlong ? ctx.tables.halfAlong(t, fw) : t.halfZ;
      var edge = ctx.tables && ctx.tables.edgeAlong ? ctx.tables.edgeAlong(t, sp.x, sp.z, fw) : null;   // (from the chair to the table's near edge)
      if (edge === null) edge = (t.x - sp.x) * fw.x + (t.z - sp.z) * fw.z - half;
      var segs = (v.info.hands || []).map(function(h){
        if (!h) return null;
        var a = V(); h.getWorldPosition(a);
        var b = a.clone(), kid = h.children[0];
        if (kid){ kid.getWorldPosition(b); b.sub(a).setY(0); if (b.lengthSq() > 1e-6) b.setLength(0.2); b.add(a); }
        return [a, b];
      }).filter(Boolean);
      var best = null, p = V();
      for (var d = 0.2; d <= half - R + 0.001; d += 0.03){
        for (var side = -0.18; side <= 0.181; side += 0.06){
          p.set(sp.x, 0, sp.z).addScaledVector(fw, edge + d).addScaledVector(rt, side);   // (on the table in front of him)
          var clear = 0.3;
          segs.forEach(function(sg){   // distance from the bowl's middle to the hand (wrist to fingertips)
            var ab = V(sg[1].x - sg[0].x, 0, sg[1].z - sg[0].z), ap = V(p.x - sg[0].x, 0, p.z - sg[0].z);
            var u = Math.max(0, Math.min(1, ap.dot(ab) / Math.max(1e-6, ab.lengthSq())));
            clear = Math.min(clear, ap.addScaledVector(ab, -u).length());
          });
          var score = Math.min(clear, R + 0.07) - Math.abs(side) * 0.25 - d * 0.06;
          if (!best || score > best.score) best = { score: score, x: p.x, z: p.z };
        }
      }
      if (best) v.bowlAt.set(best.x, t.top, best.z);
    }

    // ---------- putting things down: the spot on a work surface the player looks at -----------
    var aimFrom = V(), aimDir = V();
    function aimSpot(){
      var k = ctx.getKitchen(), chef = ctx.getChef();
      if (!k || !chef) return null;
      camera.getWorldPosition(aimFrom); camera.getWorldDirection(aimDir);
      if (aimDir.y > -0.08) return null;
      for (var i = 0; i < k.surfaces.length; i++){
        var s = k.surfaces[i], t = (s.y - aimFrom.y) / aimDir.y, x = aimFrom.x + aimDir.x * t, z = aimFrom.z + aimDir.z * t;
        if (x < s.minX - 0.15 || x > s.maxX + 0.15 || z < s.minZ - 0.15 || z > s.maxZ + 0.15) continue;
        x = clamp(x, s.minX, s.maxX); z = clamp(z, s.minZ, s.maxZ);
        if (Math.hypot(x - chef.position.x, z - chef.position.z) > 2.3) continue;
        return { x: x, y: s.y, z: z, rot: chef.rotation.y, free: roomAt(x, z) };
      }
      return null;
    }
    var aim = null;   // refreshed every frame
    // is there room to put something down at this spot of a work surface?
    function roomAt(x, z){
      var k = ctx.getKitchen(), ok = true;
      (k.taken || []).forEach(function(c){ if (Math.hypot(c.x - x, c.z - z) < c.r + 0.1) ok = false; });
      if (place.stacks && Math.abs(x - place.stacks.pos.x) < 0.34 && Math.abs(z - place.stacks.pos.z) < 0.55) ok = false;   // the bowl stacks
      if (place.board && Math.hypot(place.board.pos.x - x, place.board.pos.z - z) < place.board.r + 0.12) ok = false;      // the chopping block
      if (place.knifeHome && Math.abs(place.knifeHome.x - x) < 0.34 && Math.abs(place.knifeHome.z - z) < 0.2) ok = false;   // the knife's place
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id];
        if (o.at === 'surface' && Math.hypot(o.x - x, o.z - z) < (o.kind === 'parcel' ? 0.45 : o.kind === 'bowl' || o.kind === 'stew' || o.kind === 'dirty' ? 0.36 : 0.24)) ok = false;
      });
      return ok;
    }

    // ---------- ladling: the ladle lifts a portion out of the pot into the bowl ---------------
    var scoop = null;   // { t: 0..1, item }
    var SCOOP_TIME = 1.25, POUR_AT = 0.68;

    // ---------- cutting: the mouse leads the knife over the vegetable on the block --------------
    // Sideways it moves the knife along the vegetable, pulling it down brings the blade
    // down through it: that is a cut. The vegetable lies across in front of the chef;
    // when the cuts across its length are done it is turned by a quarter for the others.
    var cutting = null;   // { look (where he faces), th, f, r (the knife's direction and the vegetable's, see below), x (along the vegetable), h (blade height 1..0), armed, cool, end }
    var CUT = { side: 0.00075, down: 0.0055, lift: 0.14, slant: 0.42 };   // slant: the knife is held a little across, so its blade can be seen
    var note = { text: '', t: 0 };   // a short message, e.g. how well it was cut
    function say(text, secs){
      if (mp && mp.sayTo && mp.role === 'host'){ mpSend(mp.sayTo, { t: 'say', text: String(text).slice(0, 160), secs: secs || 3.2 }); return; }   // (about what a cook who joined did: told to them)
      note.text = text; note.t = secs || 3.2;
    }
    function lieAcross(){   // the next cuts go across what lies left to right in front of him
      var o = state.items[state.board], ax = o && cutAxis(o);
      if (ax) act('turnBoard', ax === 'b' ? cutting.th - Math.PI / 2 : cutting.th + Math.PI);
    }
    function startCutting(){
      var chef = ctx.getChef(), o = state.items[state.board];
      if (cutting || !o || !cutAxis(o)) return;
      var f0 = V(place.board.pos.x - chef.position.x, 0, place.board.pos.z - chef.position.z).normalize(), look = Math.atan2(f0.x, f0.z);
      // the blade points away from him and a little to the left (he holds it in his right
      // hand); the vegetable lies square to the blade
      var th = look + CUT.slant;
      cutting = { look: look, th: th, f: V(Math.sin(th), 0, Math.cos(th)), r: V(-Math.cos(th), 0, Math.sin(th)), x: 0, h: 1, armed: true, cool: 0.15, end: -1 };
      lieAcross();
      var lim = cutLimits(o, cutAxis(o)); cutting.x = clamp(0, lim.lo, lim.hi);
    }
    function stopCutting(){ cutting = null; }
    function chop(){
      var o = state.items[state.board], before = cutAxis(o), ok = act('cut', cutting.x);
      chopSound(ok);
      if (!ok){ cutting.cool = 0.22; say('Too close to another cut'); return; }
      cutting.cool = 0.3;
      if (isCut(o)){
        cutting.end = 0.75;
        say(o.cut.q >= 0.75 ? 'Evenly cut – very good!' : o.cut.q >= 0.45 ? 'Decently cut' : 'Roughly cut');
      } else if (cutAxis(o) !== before){   // turn it for the cuts the other way
        lieAcross(); cutting.cool = 0.65;
        var lim = cutLimits(o, cutAxis(o)); cutting.x = clamp(0, lim.lo, lim.hi);
      }
    }
    // the mouse while cutting (called from index.html; true = the movement was used here)
    function mouse(dx, dy){
      if (toolMouse(dx, dy)) return true;
      if (pouring){ pouring.tilt = clamp(pouring.tilt + dy * 0.0045); return true; }   // pulled down it tips further
      if (wiping){   // the cloth goes where the mouse moves it, over the spill and round it
        var W = wiping, x0 = W.x, z0 = W.z, wl = 0.2;
        W.x += (W.r.x * dx - W.f.x * dy) * 0.0011; W.z += (W.r.z * dx - W.f.z * dy) * 0.0011;
        var wr = Math.hypot(W.x, W.z); if (wr > wl){ W.x *= wl / wr; W.z *= wl / wr; }
        var went = Math.hypot(W.x - x0, W.z - z0);
        if (went > 0) act('wipe', { id: W.id, amount: went / RULES.spill.wipe });
        if (!spillOf(W.id)){ stopWipe(); note.text = 'Clean again'; note.t = 1.6; }
        return true;
      }
      if (stirring){
        var S = stirring, P = place.pot, k = 0.0011, lim = P.inner * 0.7;
        var r0 = Math.hypot(S.x, S.z), a0 = Math.atan2(S.z, S.x);
        S.x += (S.r.x * dx - S.f.x * dy) * k; S.z += (S.r.z * dx - S.f.z * dy) * k;   // sideways and away from him / toward him
        var r1 = Math.hypot(S.x, S.z);
        if (r1 > lim){ S.x *= lim / r1; S.z *= lim / r1; r1 = lim; }
        if (r0 > P.inner * 0.15 && r1 > P.inner * 0.15){   // going round the middle is what stirs
          var da = angle(Math.atan2(S.z, S.x) - a0);
          if (Math.abs(da) > 1e-4 && act('stir', Math.abs(da))) P.spin += da * 3.2;
        }
        return true;
      }
      if (!cutting) return false;
      var o = state.items[state.board];
      if (!o || cutting.cool > 0 || cutting.end >= 0 || !cutAxis(o)) return true;
      var lim = cutLimits(o, cutAxis(o));
      if (cutting.h > 0.55) cutting.x = clamp(cutting.x + dx * CUT.side, lim.lo, lim.hi);   // the blade is clear of the vegetable
      cutting.h = clamp(cutting.h - dy * CUT.down);
      if (cutting.h >= 0.6) cutting.armed = true;
      if (cutting.h <= 0.03 && cutting.armed){ cutting.armed = false; chop(); }
      return true;
    }
    window.addEventListener('mousedown', function(e){ if (e.button === 2){ if (cutting) stopCutting(); if (pouring) stopPour(); if (stirring) stopStir(); if (wiping) stopWipe(); stopRolling(); stopLaying(); stopTiling(); dipping = null; } });
    // where the knife is while it is led (see knifeHold): its blade above the cut, the handle toward the chef
    function knifePose(out){
      if (!cutting || !place.board) return false;
      var kt = MODELS.knife.tool, B = place.board.pos;
      out.pos.copy(B).addScaledVector(cutting.r, cutting.x).addScaledVector(cutting.f, -kt.bladeMid);
      out.pos.y = B.y + 0.004 + cutting.h * CUT.lift + kt.edgeDrop;
      out.dir.copy(cutting.f); out.dir.y = 0.12 * cutting.h; out.dir.normalize();   // the tip a little up while it is lifted
      out.up.set(0, 1, 0);
      return true;
    }
    // ---------- at the pot: pouring broth, stirring, seasoning ------------------------------------
    // Pouring: pulling the mouse down tips the jug, the further the faster it runs.
    // Stirring: the mouse leads the ladle round in the pot. Seasoning: a shake per click.
    var pouring = null;    // { look, f, tilt (0..1), flow }
    var stirring = null;   // { look, f, r, x, z (where the ladle is in the pot) }
    var shake = null;      // { t (0..1), f }
    function facePot(){
      var chef = ctx.getChef(), P = place.pot.pos, f = V(P.x - chef.position.x, 0, P.z - chef.position.z).normalize(), th = Math.atan2(f.x, f.z);
      return { look: th, f: f, r: V(-Math.cos(th), 0, Math.sin(th)) };
    }
    function startPour(){ if (!pouring){ pouring = facePot(); pouring.tilt = 0; pouring.flow = 0; } }
    function stopPour(){ pouring = null; }
    var wiping = null;   // { id, at (the spill), look, f, r, x, z (the cloth, from the spill's middle) }
    function spillOf(id){ for (var i = 0; i < state.spills.length; i++) if (state.spills[i].id === id) return state.spills[i]; return null; }
    function startWipe(id){
      var s = spillOf(id), chef = ctx.getChef(); if (!s || wiping || !chef) return;
      var f = V(s.x - chef.position.x, 0, s.z - chef.position.z).normalize(), th = Math.atan2(f.x, f.z);
      wiping = { id: id, at: V(s.x, s.y, s.z), look: th, f: f, r: V(-Math.cos(th), 0, Math.sin(th)), x: f.x * 0.04, z: f.z * 0.04 };   // (starting on the spill, where he can see it)
    }
    function stopWipe(){ wiping = null; }
    function ragPose(out){
      if (!wiping) return false;
      out.pos.set(wiping.at.x + wiping.x, wiping.at.y + MODELS.rag.size.y + 0.004, wiping.at.z + wiping.z);
      out.dir.set(0, -1, 0); out.up.copy(wiping.r);
      return true;
    }
    function startStir(){
      if (stirring || carried()) return;
      stirring = facePot(); stirring.x = -stirring.f.x * place.pot.inner * 0.45; stirring.z = -stirring.f.z * place.pot.inner * 0.45;
      play.setCarry(place.pot.ladleTool, toolHold.ladle); shown.carry = 'tool';
    }
    function stopStir(){ if (!stirring) return; stirring = null; play.setCarry(null); shown.carry = null; }
    function seasonOnce(){
      if (!act('season')) return;
      shake = facePot(); shake.t = 0;
      shakeSound();
    }
    // where the tools are while they are led (see toolHold)
    function jugPose(out){
      if (!pouring) return false;
      // it stands to the right of the pot (so the pot stays in view) and tips over its rim to the left
      var P = place.pot, jt = MODELS.broth.tool, a = pouring.tilt * 1.45, f = pouring.f, r = pouring.r;
      var to = V(-r.x * 0.96 + f.x * 0.28, 0, -r.z * 0.96 + f.z * 0.28).normalize();   // the way it pours: toward the pot's middle
      out.pos.copy(P.pos).addScaledVector(to, -(P.inner * 0.42 + jt.body * 0.6 + jt.handle)); out.pos.y = P.pos.y + P.size.y + 0.07 + jt.grip.y;
      out.dir.set(0, Math.cos(a), 0).addScaledVector(to, Math.sin(a));
      out.up.copy(to).multiplyScalar(Math.cos(a)); out.up.y = -Math.sin(a);   // the spout points to the pot and down
      return true;
    }
    function ladlePose(out){
      if (!stirring) return false;
      var P = place.pot, S = stirring, tip = V(P.pos.x + S.x, P.pos.y + P.level + 0.012, P.pos.z + S.z);
      var back = V(-S.f.x * 0.3, 0.5, -S.f.z * 0.3).normalize();              // the handle comes up toward him
      out.pos.copy(tip).addScaledVector(back, MODELS.ladle.size.y * 0.88);
      out.dir.copy(back).negate(); out.up.copy(S.r);
      return true;
    }
    function spicePose(out){
      if (!shake) return false;
      var P = place.pot, f = shake.f, r = shake.r;
      out.pos.copy(P.pos).addScaledVector(r, P.inner * 0.95).addScaledVector(f, P.inner * 0.1); out.pos.y = P.pos.y + P.size.y + 0.19 + 0.03 * Math.sin(shake.t * Math.PI * 4);
      out.dir.set(-r.x * 0.75, -0.66, -r.z * 0.75).normalize();               // tipped over the pot from its right
      out.up.copy(shake.r);
      return true;
    }
    function shakeSound(){
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        for (var b = 0; b < 2; b++){
          var t = audio.currentTime + b * 0.11, n = Math.floor(audio.sampleRate * 0.05), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
          for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
          var src = audio.createBufferSource(); src.buffer = buf;
          var flt = audio.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 4200;
          var gn = audio.createGain(); gn.gain.value = 0.22;
          src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
        }
      } catch (e) { /* no sound then */ }
    }

    // a short chop: the blade going through, then hitting the wood
    var audio = null;
    function chopSound(ok){
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        var t = audio.currentTime, n = Math.floor(audio.sampleRate * 0.09), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
        var src = audio.createBufferSource(); src.buffer = buf;
        var flt = audio.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = ok ? 1700 : 520; flt.Q.value = 0.8;
        var gn = audio.createGain(); gn.gain.value = ok ? 0.5 : 0.28;
        src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
        var osc = audio.createOscillator(), og = audio.createGain();
        osc.frequency.setValueAtTime(150, t); osc.frequency.exponentialRampToValueAtTime(60, t + 0.08);
        og.gain.setValueAtTime(0.32, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(og); og.connect(sfxOut()); osc.start(t); osc.stop(t + 0.11);
      } catch (e) { /* no sound then */ }
    }

    var DOOR = V(-1.3, 0, 9.9);   // the entrance door in the front wall (decor.js)
    // ---------- furniture: shown where it stands, and put somewhere new ---------------------------
    // A piece that is not placed yet follows the view as a see-through ghost on the floor; E puts it
    // down where it is green, F turns it. Placed pieces can be picked up again (E) to move them.
    var furnObjs = {};   // id -> { obj, box, key, x, z, rot }
    var ghost = null;    // { id, obj, rot, x, z, ok }
    var ghostMats = { ok: new T.MeshBasicMaterial({ color: 0x6fd24f, transparent: true, opacity: 0.45, depthWrite: false }),
                      no: new T.MeshBasicMaterial({ color: 0xd2503f, transparent: true, opacity: 0.45, depthWrite: false }) };
    function footprint(key, rot){   // half sizes along x and z of a piece turned by rot
      var sz = MODELS[key].size, c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
      return { hx: (sz.x * c + sz.z * sn) / 2, hz: (sz.x * sn + sz.z * c) / 2 };
    }
    // where furniture may stand: the middle of the dining room (clear of the guests' way in from the door and
    // of the tables) and its extension once it is bought; not on anything, not on the chef
    // the waiter's and the cleaner's places (where they wait), and where the cleaner is now: kept free of furniture
    function onStaffPlace(x, z, hx, hz){
      var W = ctx.getWaiter && ctx.getWaiter().place, C = ctx.getCleaner && ctx.getCleaner(), pts = [];
      if (W && W.home) pts.push(W.home);
      if (C && C.place && C.place.home) pts.push(C.place.home);
      if (C && C.ready() && C.shown()) pts.push(C.pos());
      return pts.some(function(p){ return Math.abs(p.x - x) < hx + 0.35 && Math.abs(p.z - z) < hz + 0.35; });
    }
    function placeOk(key, x, z, rot){
      var fp = footprint(key, rot), r = Math.max(fp.hx, fp.hz), L = ctx.extension, chef = ctx.getChef();
      var inExtension = state.owned.bigroom && L && x - fp.hx > L.x0 + 0.05 && x + fp.hx < L.x1 - 0.1 && z - fp.hz > L.z0 + 0.05 && z + fp.hz < L.z1 - 0.05;
      var inRoom = x - fp.hx > -4.75 && x + fp.hx < 2.05 && z - fp.hz > -9.7 && z + fp.hz < 8.1;   // (the guests walk along the front wall and the aisle by the tables)
      if (!inExtension && !inRoom) return false;
      if (chef && Math.abs(chef.position.x - x) < fp.hx + 0.4 && Math.abs(chef.position.z - z) < fp.hz + 0.4) return false;
      if (onStaffPlace(x, z, fp.hx, fp.hz)) return false;
      if (Object.keys(state.items).some(function(id){ var o = state.items[id]; return o.at === 'surface' && o.y < 0.05 && Math.abs(o.x - x) < fp.hx + 0.35 && Math.abs(o.z - z) < fp.hz + 0.35; })) return false;
      return ctx.boxFree ? ctx.boxFree(x - fp.hx, x + fp.hx, z - fp.hz, z + fp.hz) : true;
    }
    var aimDir2 = V(), aimFrom2 = V();
    // the stove's pipe: from the stump on its top up to the ceiling, with a collar where it goes through
    var pipeMat = null;
    function stovePipe(ms){
      if (!pipeMat) pipeMat = new T.MeshStandardMaterial({ color: new T.Color(0x2f2722).convertSRGBToLinear(), roughness: 0.62, metalness: 0.35 });
      var g = new T.Group(), r = ms.x * 0.095, y0 = ms.y - 0.03, top = (ctx.wallHeight || 4) - 0.01, zOff = -ms.z * 0.025;
      var pipe = new T.Mesh(new T.CylinderGeometry(r, r, top - y0, 18, 1, true), pipeMat);
      pipe.position.set(0, (y0 + top) / 2, zOff);
      var collar = new T.Mesh(new T.CylinderGeometry(r * 1.9, r * 1.9, 0.05, 24), pipeMat);
      collar.position.set(0, top - 0.025, zOff);
      [0.3, 0.7].forEach(function(u){   // (two rings along it, where its pieces meet)
        var ring = new T.Mesh(new T.CylinderGeometry(r * 1.12, r * 1.12, 0.035, 18), pipeMat);
        ring.position.set(0, y0 + (top - y0) * u, zOff); g.add(ring);
      });
      g.add(pipe); g.add(collar);
      g.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
      return g;
    }
    var eatAtV = new T.Vector3();   // (where a guest's bowl is, for the spoon)
    var fireGlow = null;
    function fireGlowMat(){   // a soft warm disc, drawn once
      if (fireGlow) return fireGlow;
      var cv = document.createElement('canvas'); cv.width = cv.height = 64;
      var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(255,200,110,1)'); gr.addColorStop(0.45, 'rgba(255,140,50,.55)'); gr.addColorStop(1, 'rgba(255,110,30,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      var tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
      fireGlow = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.35 });
      return fireGlow;
    }
    // the old piano: a few bars of a tavern tune, a little out of tune (two strings a note, not quite alike)
    var PIANO_TUNES = [[0, 4, 7, 12, 7, 4, 0], [7, 9, 7, 4, 5, 7, 12], [0, 0, 7, 7, 9, 9, 7], [12, 11, 9, 7, 5, 4, 0]], pianoBusy = 0;
    function pianoTune(){
      var A = sound(); if (!A || clock < pianoBusy) return;
      var notes = PIANO_TUNES[Math.floor(Math.random() * PIANO_TUNES.length)], step = 0.19;
      pianoBusy = clock + notes.length * step + 0.3;
      try {
        var t0 = A.currentTime + 0.02;
        notes.forEach(function(n, i){
          [-7, 6].forEach(function(cents){
            var o = A.createOscillator(), g = A.createGain(), t = t0 + i * step;
            o.type = 'triangle'; o.frequency.value = 261.63 * Math.pow(2, n / 12) * Math.pow(2, cents / 1200);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
            o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t + 0.6);
          });
        });
      } catch (e) { /* no sound then */ }
      say('A little tune \u2013 the old piano is a bit out of tune', 3);
    }
    // the gramophone: a few bars of an old waltz, soft and thin, with the record's crackle under it
    var WALTZ = [7, 11, 14, 14, 12, 11, 9, 9, 12, 11, 7], WALTZ_BEAT = 0.3;
    function gramophoneTune(){
      var A = sound(); if (!A || clock < pianoBusy) return;
      var len = WALTZ.length * WALTZ_BEAT + 0.6;
      pianoBusy = clock + len;
      try {
        var t0 = A.currentTime + 0.05;
        WALTZ.forEach(function(n, i){
          var o = A.createOscillator(), g = A.createGain(), t = t0 + i * WALTZ_BEAT;
          o.type = 'sine'; o.frequency.value = 261.63 * Math.pow(2, n / 12);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + WALTZ_BEAT * 1.4);
          o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t + WALTZ_BEAT * 1.5);
        });
        var buf = A.createBuffer(1, Math.floor(A.sampleRate * len), A.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() < 0.0015 ? (Math.random() - 0.5) * 0.6 : (Math.random() - 0.5) * 0.02;   // (crackle and hiss)
        var src = A.createBufferSource(), cg = A.createGain(); src.buffer = buf; cg.gain.value = 0.5; src.connect(cg); cg.connect(sfxOut()); src.start(t0);
      } catch (e) { /* no sound then */ }
      say('An old waltz crackles from the gramophone', 3);
    }
    function syncFurniture(){
      // the pieces that are placed: one object each, with an obstacle around it
      Object.keys(furnObjs).forEach(function(id){
        var f = furniturePiece(+id), o = furnObjs[id];
        if (f && f.placed && f.key === o.key && f.x === o.x && f.z === o.z && f.rot === o.rot && (o.mkey === pieceModel(f) || !needModel(pieceModel(f)))) return;   // (a finer look: shown once it is loaded)
        root.remove(o.obj); if (o.box && ctx.removeBox) ctx.removeBox(o.box); delete furnObjs[id];
      });
      state.furniture.forEach(function(f){
        if (!f.placed || furnObjs[f.id] || !MODELS[f.key] || !MODELS[f.key].obj) return;
        var mk = needModel(pieceModel(f)) ? pieceModel(f) : f.key, obj = instance(mk), fp = footprint(f.key, f.rot);
        obj.position.set(f.x, 0, f.z); obj.rotation.y = f.rot; root.add(obj);
        furnObjs[f.id] = { obj: obj, key: f.key, mkey: mk, x: f.x, z: f.z, rot: f.rot, box: ctx.addBox ? ctx.addBox(f.x, f.z, fp.hx * 2, fp.hz * 2, MODELS[f.key].size.y) : null };
        if (f.key === 'woodstove'){
          var ms = MODELS[mk].size, glow = new T.Sprite(fireGlowMat().clone());
          glow.scale.set(ms.x * 0.75, ms.x * 0.75, 1); glow.position.set(0, ms.y * 0.42, ms.z * 0.5 + 0.03); glow.renderOrder = 4;
          obj.add(glow); furnObjs[f.id].fire = glow; furnObjs[f.id].seed = Math.random() * 10;
          if (mk !== 'woodstove_t5') obj.add(stovePipe(ms));   // (its pipe goes up through the ceiling; the tiled stove has none)
        }
      });
      Object.keys(furnObjs).forEach(function(id){   // (the fire is never still)
        var o = furnObjs[id]; if (!o.fire) return;
        var t = clock * 1.0 + o.seed;
        o.fire.material.opacity = 0.3 + 0.1 * Math.sin(t * 7.3) + 0.07 * Math.sin(t * 13.1) + 0.05 * Math.sin(t * 2.3);
      });
      // a piece waiting to be placed whose model cannot be loaded: given back
      state.furniture.slice().forEach(function(f){
        if (f.placed || !MODELS[f.key].failed) return;
        state.money += furnitureItem(f.key).price; state.furniture.splice(state.furniture.indexOf(f), 1);
      });
      // the piece being placed follows the view
      var p = null;
      state.furniture.forEach(function(f){ if (!f.placed && !p) p = f; });
      var busy = hold || pc || (ctx.seat && ctx.seat.active()) || !p || !MODELS[p.key] || !MODELS[p.key].obj || mp.role === 'client';
      if (busy){ if (ghost){ root.remove(ghost.obj); ghost = null; } return; }
      if (!ghost || ghost.id !== p.id || ghost.key !== p.key){
        if (ghost) root.remove(ghost.obj);
        var g = instance(needModel(pieceModel(p)) ? pieceModel(p) : p.key);   // (in its look)
        g.traverse(function(m){ if (m.isMesh){ m.castShadow = false; m.material = ghostMats.ok; } });
        root.add(g); ghost = { id: p.id, key: p.key, obj: g, rot: p.rot || 0, x: 0, z: 0, ok: false };
      }
      camera.getWorldPosition(aimFrom2); camera.getWorldDirection(aimDir2);
      var dist = aimDir2.y < -0.05 ? clamp(-aimFrom2.y / aimDir2.y, 1.3, 3.5) : 3.0;
      ghost.x = aimFrom2.x + aimDir2.x * dist; ghost.z = aimFrom2.z + aimDir2.z * dist;
      if (aimDir2.y >= -0.05){ var hl = Math.hypot(aimDir2.x, aimDir2.z) || 1; ghost.x = aimFrom2.x + aimDir2.x / hl * dist; ghost.z = aimFrom2.z + aimDir2.z / hl * dist; }
      ghost.ok = placeOk(p.key, ghost.x, ghost.z, ghost.rot);
      ghost.obj.position.set(ghost.x, 0.01, ghost.z); ghost.obj.rotation.y = ghost.rot;
      var mat = ghost.ok ? ghostMats.ok : ghostMats.no;
      ghost.obj.traverse(function(m){ if (m.isMesh) m.material = mat; });
    }

    // ---------- painting and laying the floor ------------------------------------------------------
    // The bucket and the pack are put down where he works. The roller (from the storeroom) is dipped
    // into the bucket; with the left mouse button held against a wall the mouse leads it up and down
    // and sideways, and where it goes the paint goes. A panel is done when it is covered all over;
    // a dip holds paint for one panel. The rubber mallet lays the floor: kneeling at a square, each
    // knock (mouse up, then down) lays one row of boards from the pack beside him.
    var rayFrom = V(), rayDir = V(), hit = { c: 0, y: 0, x: 0, z: 0 };
    // the wall panel or floor square he looks at (within reach); hit: where
    function lookedAt(kind, far){
      var S2 = ctx.surfaces; if (!S2) return null;
      camera.getWorldPosition(rayFrom); camera.getWorldDirection(rayDir);
      if (kind === 'floor'){
        if (rayDir.y > -0.15) return null;
        var t0 = -rayFrom.y / rayDir.y, fx = rayFrom.x + rayDir.x * t0, fz = rayFrom.z + rayDir.z * t0;
        hit.x = fx; hit.z = fz;
        if (t0 > (far || 4.5)) return null;
        return S2.squares.filter(function(q){ return fx >= q.x0 && fx < q.x1 && fz >= q.z0 && fz < q.z1 && ctx.squareShown(q); })[0] || null;
      }
      var best = null, bt = far || ROLL.far + 0.9;
      S2.panels.forEach(function(p){
        if (!ctx.panelShown(p)) return;
        var o = p.along === 'x' ? rayFrom.z : rayFrom.x, dd = p.along === 'x' ? rayDir.z : rayDir.x;
        if (Math.abs(dd) < 1e-4 || dd * p.facing > 0) return;   // (only from the room's side)
        var t1 = (p.at - o) / dd; if (t1 < 0 || t1 > bt) return;
        var c = p.along === 'x' ? rayFrom.x + rayDir.x * t1 : rayFrom.z + rayDir.z * t1, y = rayFrom.y + rayDir.y * t1;
        if (c < p.a || c > p.b || y < (p.y0 || 0) || y > ctx.wallHeight) return;
        best = p; bt = t1; hit.c = c; hit.y = y;
      });
      return best;
    }
    function wallNormal(p){ return p.along === 'x' ? V(0, 0, p.facing) : V(p.facing, 0, 0); }
    function wallAlong(p){ return p.along === 'x' ? V(1, 0, 0) : V(0, 0, 1); }
    function wallPoint(p, c, y){ return p.along === 'x' ? V(c, y, p.at) : V(p.at, y, c); }
    function fromWall(p){ var me = ctx.getChef().position; return (p.along === 'x' ? me.z - p.at : me.x - p.at) * p.facing; }
    function whereOf(o){ return o.at === 'dock' ? dockSpot(o.slot) : V(o.x || 0, 0, o.z || 0); }
    function nearest(kind, from, test, within){
      var best = null, bd = within;
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id]; if (o.kind !== kind || o.at === 'hand' || (test && !test(o))) return;
        var w = whereOf(o), d = Math.hypot(w.x - from.x, w.z - from.z); if (d < bd){ bd = d; best = o; }
      });
      return best;
    }
    // what has been rolled of a panel so far (until it is done): its colour, a grid of covered cells, the strokes
    var partial = {};   // panel id -> { color, cols, rows, cells: [], strokes: [[c0, c1, lo, hi], ...] }
    var rolling = null; // { p, look, c, y, from (where he stood), stroke (the one going on), dry }
    var dipping = null; // { t, bucket, look, f, r }
    var laying = null;  // { q, pack, look, kind, axis, sign, rows, h, armed, cool, x (along the row), f, r, from }
    // ---- painting like House Flipper 1: the button held at a wall panel, the roller goes over all of it, stroke by stroke ----
    var bigRoller = false;
    function paintGrid(p){   // the panel's cells: columns of 20 cm, rows of 25 cm
      var cols = Math.max(2, Math.round((p.b - p.a) / 0.2)), rows = Math.max(2, Math.round((ctx.wallHeight - (p.y0 || 0)) / 0.25));
      return { cols: cols, rows: rows, n: cols * rows, cw: (p.b - p.a) / cols, rh: (ctx.wallHeight - (p.y0 || 0)) / rows };
    }
    // while the button is held: the roller goes up one column of the panel and down the next, painting what it covers
    function paintStep(dt){
      var R = rolling, it = carried(); if (!R || !it || it.kind !== 'roller') return;
      if (hold || pc){ stopRolling(); return; }   // (the pause card, a screen: the roller comes off the wall)
      var p = R.p, g = paintGrid(p), y0p = p.y0 || 0;
      if (!(it.load > 1e-6)){ if (!R.dry){ R.dry = true; say('The roller is dry \u2013 dip it in the paint again'); } return; }
      if (state.decor.walls[p.id] === it.color && !state.decor.part[p.id]){ stopRolling(); return; }
      var part = state.decor.part[p.id], cells = part && part.color === it.color ? part.cells : '';
      R.acc = (R.acc || 0) + (dt || 0) * (bigRoller ? RULES.paint.bigRate : RULES.paint.rate) * craftSpeed('paint');
      var want = Math.floor(R.acc), next = [], last = -1;
      for (var i = 0; i < g.cols && next.length < Math.max(1, want); i++)
        for (var k = 0; k < g.rows && next.length < Math.max(1, want); k++){
          var j = i % 2 ? g.rows - 1 - k : k, c = i * g.rows + j;   // (up one column, down the next)
          if (cells.charAt(c) !== '1'){ next.push(c); last = c; }
        }
      if (last >= 0){   // the roller is where it paints now
        R.c = Math.max(p.a, Math.min(p.b, p.a + (Math.floor(last / g.rows) + 0.5) * g.cw));
        R.y = clamp(y0p + (last % g.rows + 0.5) * g.rh, y0p + 0.08, ctx.wallHeight - 0.08);
      }
      if (want < 1 || !next.length) return;
      R.acc -= want;
      if (!act('paintCells', { id: p.id, cells: next })){ say('Nothing more to paint on this wall piece'); stopRolling(); return; }
      {
        heard('paint');
        if (state.decor.walls[p.id] === it.color && !state.decor.part[p.id]){ say('Done \u2013 a fresh coat of ' + lookItem('wall', it.color).name.toLowerCase()); stopRolling(); }
      }
    }
    // what is painted of a panel in part: rectangles of cells, the runs in each column joined
    var shownPart = {};
    function showParts(){
      var S2 = ctx.surfaces; if (!S2 || !S2.strokes) return;
      S2.panels.forEach(function(p){
        var pt = state.decor.part[p.id], key = pt ? pt.color + pt.cells : '';
        if (shownPart[p.id] === key) return; shownPart[p.id] = key;
        if (!pt){ S2.strokes(p.id, null, []); return; }
        var g = paintGrid(p), y0p = p.y0 || 0, rects = [];
        for (var i = 0; i < g.cols; i++){ var run = -1;
          for (var j = 0; j <= g.rows; j++){ var on = j < g.rows && pt.cells[i * g.rows + j] === '1';
            if (on && run < 0) run = j;
            if (!on && run >= 0){ rects.push([p.a + i * g.cw, p.a + (i + 1) * g.cw, y0p + run * g.rh, y0p + j * g.rh]); run = -1; } } }
        S2.strokes(p.id, pt.color, rects);
      });
    }
    function partialOf(p, color){
      var pp = partial[p.id];
      if (!pp || pp.color !== color){
        var cols = Math.max(2, Math.round((p.b - p.a) / 0.2)), rows = Math.max(2, Math.round((ctx.wallHeight - (p.y0 || 0)) / 0.25));
        pp = partial[p.id] = { color: color, cols: cols, rows: rows, cells: new Array(cols * rows).fill(false), strokes: [], n: 0 };
      }
      return pp;
    }
    function startRolling(p){
      var it = carried(); if (!it || it.kind !== 'roller' || rolling) return;
      var me = ctx.getChef().position, y0 = (p.y0 || 0) + 0.08, top = ctx.wallHeight - 0.08;
      var n = wallNormal(p), look = Math.atan2(-n.x, -n.z);
      rolling = { p: p, look: look, c: Math.min(p.a + ROLL.width / 2, (p.a + p.b) / 2), y: y0, from: V(me.x, 0, me.z), stroke: null, dry: false, acc: 0 };
      partialOf(p, it.color);
    }
    function stopRolling(){ if (rolling){ rolling = null; } }
    function startDip(bucket){
      var it = carried(); if (!it || it.kind !== 'roller' || dipping || rolling) return;
      var me = ctx.getChef().position, w = whereOf(bucket), f = V(w.x - me.x, 0, w.z - me.z).normalize(), look = Math.atan2(f.x, f.z);
      dipping = { t: 0, bucket: bucket.id, look: look, f: f, r: V(-Math.cos(look), 0, Math.sin(look)) };
    }
    function startLaying(q, pack){
      var it = carried(); if (!it || it.kind !== 'mallet' || laying) return;
      var me = ctx.getChef().position, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
      // the rows run across the way he looks at the square; the first one at its far side
      var dx = cx - me.x, dz = cz - me.z, axis = Math.abs(dx) > Math.abs(dz) ? 'x' : 'z', sign = (axis === 'x' ? dx : dz) > 0 ? 1 : -1;
      laying = { q: q, pack: pack ? pack.id : null, kind: pack ? pack.floor : state.floorPick, before: state.decor.floor[q.id] || 'tiles', axis: axis, sign: sign, rows: 0, h: 1, armed: true, cool: 0.2, x: 0.5, from: V(me.x, 0, me.z), fresh: -1 };
      ctx.surfaces.boards(q.id, laying.kind, []);
    }
    function stopLaying(){
      if (!laying) return;
      ctx.surfaces.boards(laying.q.id, laying.kind, []);   // (rows of a square not finished are taken up again)
      laying = null;
    }
    function rowRect(L, rows){   // the part of the square the first rows cover: [x0, x1, z0, z1]
      var q = L.q, s = rows / FLOOR_ROWS;
      if (L.axis === 'x') return L.sign > 0 ? [q.x1 - (q.x1 - q.x0) * s, q.x1, q.z0, q.z1] : [q.x0, q.x0 + (q.x1 - q.x0) * s, q.z0, q.z1];
      return L.sign > 0 ? [q.x0, q.x1, q.z1 - (q.z1 - q.z0) * s, q.z1] : [q.x0, q.x1, q.z0, q.z0 + (q.z1 - q.z0) * s];
    }
    function rowSpot(L){   // where the mallet knocks: the middle of the row being laid, at L.x along it
      var q = L.q, k = (L.rows + 0.5) / FLOOR_ROWS;
      if (L.axis === 'x') return V(L.sign > 0 ? q.x1 - (q.x1 - q.x0) * k : q.x0 + (q.x1 - q.x0) * k, 0, q.z0 + (q.z1 - q.z0) * L.x);
      return V(q.x0 + (q.x1 - q.x0) * L.x, 0, L.sign > 0 ? q.z1 - (q.z1 - q.z0) * k : q.z0 + (q.z1 - q.z0) * k);
    }
    function knock(){
      var L = laying;
      L.rows++; L.cool = 0.28; L.fresh = 0;
      knockSound();
      ctx.surfaces.boards(L.q.id, L.kind, [rowRect(L, L.rows)]);
      if (L.rows >= FLOOR_ROWS){
        var ok = L.pack !== null ? act('lay', { id: L.q.id, pack: L.pack }) : act('layPaid', L.q.id);
        if (ok) say('Done \u2013 ' + lookItem('floor', L.kind).name.toLowerCase() + ' laid' + (L.pack === null ? ' (' + RULES.restore.floorSquare + ' \u20ac)' : ''));
        else if (L.pack === null) say('That did not work \u2013 not enough money?');
        ctx.surfaces.boards(L.q.id, L.kind, []);
        laying = null;
      }
    }
    // the game's sounds all go through one gain (its volume: the title screen's settings)
    var sfxGain = null;
    function sfxOut(){
      if (!sfxGain){ sfxGain = audio.createGain(); sfxGain.gain.value = setting('sfx', 0.9); sfxGain.connect(audio.destination); }
      return sfxGain;
    }
    function setting(k, dflt){ try { var v = parseFloat(localStorage.getItem('hotpot.' + k)); return isFinite(v) ? Math.max(0, Math.min(1, v)) : dflt; } catch (e){ return dflt; } }
    function setSetting(k, v){ try { localStorage.setItem('hotpot.' + k, String(v)); } catch (e){} }
    // ---------- sounds of the kitchen machines and the staff ------------------------------------------
    function sound(){ try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); return audio; } catch (e){ return null; } }
    function nearChef(p, far){ var me = ctx.getChef && ctx.getChef(); return me && p ? Math.max(0, 1 - Math.hypot(me.position.x - p.x, me.position.z - p.z) / far) : 0; }
    function splashSound(loud){
      var A = sound(); if (!A || loud <= 0) return;
      try {
        var t = A.currentTime, n = Math.floor(A.sampleRate * 0.35), buf = A.createBuffer(1, n, A.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++){ var u = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - u, 2.2) * (u < 0.04 ? u / 0.04 : 1); }
        var src = A.createBufferSource(); src.buffer = buf;
        var flt = A.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(2600, t); flt.frequency.exponentialRampToValueAtTime(500, t + 0.3);
        var gn = A.createGain(); gn.gain.value = 0.55 * loud;
        src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
      } catch (e) { /* no sound then */ }
    }
    function dingSound(loud){
      var A = sound(); if (!A || loud <= 0) return;
      try {
        var t = A.currentTime;
        [1320, 1760].forEach(function(f, k){
          var o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + k * 0.16); g.gain.exponentialRampToValueAtTime(0.16 * loud, t + k * 0.16 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.16 + 0.9);
          o.connect(g); g.connect(sfxOut()); o.start(t + k * 0.16); o.stop(t + k * 0.16 + 0.95);
        });
      } catch (e) { /* no sound then */ }
    }
    function brushSound(loud){
      var A = sound(); if (!A || loud <= 0) return;
      try {
        var t = A.currentTime;
        if (!brushSound.buf){ var n = Math.floor(A.sampleRate * 0.22), d; brushSound.buf = A.createBuffer(1, n, A.sampleRate); d = brushSound.buf.getChannelData(0); for (var i = 0; i < n; i++){ var u = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * u); } }
        var src = A.createBufferSource(); src.buffer = brushSound.buf;
        var flt = A.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 3200; flt.Q.value = 0.7;
        var gn = A.createGain(); gn.gain.value = 0.2 * loud;
        src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
      } catch (e) { /* no sound then */ }
    }
    // the dishwasher's hum: a looped low noise, as loud as the chef is near while it washes
    var hum = null, humFailed = false, brushT = 0;
    document.addEventListener('visibilitychange', function(){ if (document.hidden && hum){ try { hum.src.stop(); } catch (e){} hum = null; } });
    // ---------- the room's own sounds --------------------------------------------------------
    // Three soft loops, each as loud as the chef is near its source: the pot bubbling while it is hot,
    // the guests murmuring, the wood stove crackling. And single sounds for what happens with the
    // guests: the door's bell, the till, a grumble.
    var loops = {}, loopsFailed = false, guestWas = null, ambNow = { bubble: 0, murmur: 0, crackle: 0 };
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) return; Object.keys(loops).forEach(function(k){ try { loops[k].src.stop(); } catch (e){} delete loops[k]; }); });
    var LOOP = {
      bubble: { secs: 3, type: 'lowpass', freq: 950, level: 0.2, make: function(d, sr){
        for (var k = 0; k < 80; k++){   // (bubbles: short rising blips)
          var at = Math.floor(Math.random() * (d.length - sr * 0.1)), f = 170 + Math.random() * 330, len = Math.floor(sr * (0.03 + Math.random() * 0.06)), amp = 0.25 + Math.random() * 0.6;
          for (var i = 0; i < len; i++){ var u = i / len; d[at + i] += Math.sin(2 * Math.PI * f * (1 + 0.7 * u) * i / sr) * Math.pow(Math.sin(Math.PI * u), 2) * amp; }
        }
        var last = 0; for (var j = 0; j < d.length; j++){ last = last * 0.985 + (Math.random() * 2 - 1) * 0.015; d[j] += last * 1.6; }   // (and a low simmer under them)
      } },
      murmur: { secs: 4, type: 'bandpass', freq: 520, q: 0.6, level: 0.11, make: function(d, sr){
        var last = 0, ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
        for (var i = 0; i < d.length; i++){   // (voices far off: a soft noise that swells and ebbs, whole turns in the loop so it does not click)
          var t = i / d.length * 2 * Math.PI;
          last = last * 0.93 + (Math.random() * 2 - 1) * 0.07;
          d[i] = last * 5 * (0.55 + 0.2 * Math.sin(t * 5 + ph[0]) + 0.15 * Math.sin(t * 11 + ph[1]) + 0.1 * Math.sin(t * 17 + ph[2]));
        }
      } },
      crackle: { secs: 3, type: 'lowpass', freq: 4200, level: 0.16, make: function(d, sr){
        var last = 0; for (var j = 0; j < d.length; j++){ last = last * 0.99 + (Math.random() * 2 - 1) * 0.01; d[j] = last * 1.2; }   // (the fire's low breath)
        for (var k = 0; k < 34; k++){   // (and the wood snapping)
          var at = Math.floor(Math.random() * (d.length - sr * 0.05)), len = Math.floor(sr * (0.004 + Math.random() * 0.016)), amp = 0.3 + Math.random() * 0.7;
          for (var i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * amp;
        }
      } }
    };
    function loopSound(name, loud, dt){
      var cfg = LOOP[name], L = loops[name];
      if (document.hidden || hold) loud = 0;
      ambNow[name] = loud;
      if (loud > 0 && !L && !loopsFailed){
        var A = sound();
        if (A) try {
          if (!cfg.buf){ cfg.buf = A.createBuffer(1, Math.floor(A.sampleRate * cfg.secs), A.sampleRate); cfg.make(cfg.buf.getChannelData(0), A.sampleRate); }
          var src = A.createBufferSource(); src.buffer = cfg.buf; src.loop = true;
          var flt = A.createBiquadFilter(); flt.type = cfg.type; flt.frequency.value = cfg.freq; if (cfg.q) flt.Q.value = cfg.q;
          var gn = A.createGain(); gn.gain.value = 0;
          src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start();
          L = loops[name] = { src: src, gain: gn };
        } catch (e) { loopsFailed = true; }
      }
      if (!L) return;
      L.gain.gain.value += (cfg.level * loud - L.gain.gain.value) * Math.min(1, dt * 3);
      if (loud <= 0 && L.gain.gain.value < 0.003){ try { L.src.stop(); } catch (e){} delete loops[name]; }
    }
    function bellSound(){   // the little bell over the door
      var A = sound(); if (!A) return;
      try {
        var t = A.currentTime;
        [0, 0.13].forEach(function(at, k){ [1568, 2093, 3136].forEach(function(f, j){
          var o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = f * (k ? 0.995 : 1);
          g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.05 / (j + 1), t + at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.7);
          o.connect(g); g.connect(sfxOut()); o.start(t + at); o.stop(t + at + 0.75);
        }); });
      } catch (e) { /* no sound then */ }
    }
    function tillSound(){   // the till: its drawer, then the bell
      var A = sound(); if (!A) return;
      try {
        var t = A.currentTime, n = Math.floor(A.sampleRate * 0.09), buf = A.createBuffer(1, n, A.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
        var src = A.createBufferSource(); src.buffer = buf;
        var flt = A.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1400; flt.Q.value = 0.8;
        var gn = A.createGain(); gn.gain.value = 0.14;
        src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
        [1976, 2637].forEach(function(f, k){
          var o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + 0.1); g.gain.exponentialRampToValueAtTime(0.085 / (k + 1), t + 0.106); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
          o.connect(g); g.connect(sfxOut()); o.start(t + 0.1); o.stop(t + 1);
        });
      } catch (e) { /* no sound then */ }
    }
    function grumbleSound(){   // a guest who has waited too long
      var A = sound(); if (!A) return;
      try {
        var t = A.currentTime, o = A.createOscillator(), flt = A.createBiquadFilter(), g = A.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(92, t + 0.32);
        flt.type = 'lowpass'; flt.frequency.value = 420;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        o.connect(flt); flt.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t + 0.4);
      } catch (e) { /* no sound then */ }
    }
    function ambience(dt){
      if (!place.pot) return;
      // the pots: bubbling while hot with broth in them
      var hot = 0;
      for (var i = 0; i < state.pots.length && place.pots && place.pots[i]; i++){
        var pt = state.pots[i];
        if (pt.heat && pt.broth > 0.05 && pt.phase !== 'burnt') hot = Math.max(hot, nearChef(place.pots[i].pos, 6));
      }
      loopSound('bubble', hot, dt);
      // the guests: the more sit there, the more murmur (a little fainter from the kitchen)
      var sitting = 0;
      state.guests.forEach(function(g){ if (g.phase === 'deciding' || g.phase === 'ready' || g.phase === 'waiting' || g.phase === 'eating') sitting++; });
      loopSound('murmur', sitting ? Math.min(1, sitting / 4) * Math.max(0.35, nearChef({ x: -3.5, z: 0 }, 13)) : 0, dt);
      // the wood stoves
      var fire = 0;
      Object.keys(furnObjs).forEach(function(id){ if (furnObjs[id].fire) fire = Math.max(fire, nearChef(furnObjs[id], 6.5)); });
      loopSound('crackle', fire, dt);
      // what happens with the guests (not for what the saved game already had)
      var first = !guestWas; if (first) guestWas = {};
      state.guests.forEach(function(g){
        var was = guestWas[g.id]; guestWas[g.id] = g.phase;
        if (first || was === g.phase || hold) return;
        if (g.phase === 'coming'){ bellSound(); heard('bell'); }
        else if (g.phase === 'paid'){ tillSound(); heard('till'); }
        else if (g.phase === 'angry'){ grumbleSound(); heard('grumble'); }
      });
    }
    function machineSounds(dt){
      var wk = ctx.getKitchen && ctx.getKitchen(), loud = state.washer.left > 0 && wk && wk.washerAt && !hold ? nearChef(wk.washerAt, 9) : 0;
      if (document.hidden) loud = 0;
      if (loud > 0 && !hum && !humFailed){
        var A = sound();
        if (A) try {
          if (!machineSounds.buf){ var n = A.sampleRate * 2, d, last = 0; machineSounds.buf = A.createBuffer(1, n, A.sampleRate); d = machineSounds.buf.getChannelData(0);
            for (var i = 0; i < n; i++){ last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6 + Math.sin(i / A.sampleRate * 2 * Math.PI * 95) * 0.25; } }
          var src = A.createBufferSource(); src.buffer = machineSounds.buf; src.loop = true;
          var flt = A.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 700;
          var gn = A.createGain(); gn.gain.value = 0;
          src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start();
          hum = { src: src, gain: gn };
        } catch (e) { hum = null; humFailed = true; }
      }
      if (hum){
        hum.gain.gain.value += (0.22 * loud - hum.gain.gain.value) * Math.min(1, dt * 4);
        if (loud <= 0 && hum.gain.gain.value < 0.003){ try { hum.src.stop(); } catch (e){} hum = null; }
      }
      // the cleaner sweeping near the chef: a stroke of the broom now and then
      var C = ctx.getCleaner && ctx.getCleaner(), cp = C && C.ready() && C.shown() && cjob && cjob.phase === 'work' && cjob.kind === 'sweep' ? C.pos() : null;
      brushT -= dt;
      if (cp && brushT <= 0 && !hold){ brushT = 0.55 + Math.random() * 0.15; brushSound(nearChef(cp, 8)); }
    }
    function knockSound(loud){
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        var t = audio.currentTime, n = Math.floor(audio.sampleRate * 0.12), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = ((Math.random() * 2 - 1) * 0.5 + Math.sin(i / audio.sampleRate * 2 * Math.PI * 140)) * Math.pow(1 - i / n, 4);
        var src = audio.createBufferSource(); src.buffer = buf;
        var flt = audio.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 900;
        var gn = audio.createGain(); gn.gain.value = 0.5 * (loud === undefined ? 1 : loud);
        src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
      } catch (e) { /* no sound then */ }
    }
    // the mouse while rolling or knocking (see mouse())
    function toolMouse(dx, dy){
      if (rolling || laying) return false;   // (House Flipper 1: holding the button is enough)
      return false;
    }
    // where the tools are while they are led (see toolHold): pos = where the hand holding the end is
    var rotA = new T.Matrix4(), rotB = new T.Matrix4();
    // the tool's head at 'at', its handle toward dir. along: the roller's own direction in the world
    // (it lies flat along the wall / across the bucket): then that is kept exactly and the handle
    // comes as close to dir as it can
    function placeTool(out, kind, at, dir, up, along, hands){   // hands: where he would like to hold it (a long handle)
      var t = MODELS[kind].tool, d = dir.clone().normalize(), q, mid = along ? t.end : t.head;
      if (along){
        var a1 = along.clone().normalize(), a2 = d.clone().addScaledVector(a1, -d.dot(a1)).normalize();
        var b1 = t.endAxis.clone(), b2 = t.dir.clone().addScaledVector(b1, -t.dir.dot(b1)).normalize();
        rotA.makeBasis(a1, a2, V().crossVectors(a1, a2)); rotB.makeBasis(b1, b2, V().crossVectors(b1, b2));
      } else {
        var u = up.clone().addScaledVector(d, -up.dot(d)).normalize();
        rotA.makeBasis(d, u, V().crossVectors(d, u)); rotB.makeBasis(t.dir, t.up, V().crossVectors(t.dir, t.up));
      }
      q = new T.Quaternion().setFromRotationMatrix(rotA.multiply(rotB.transpose()));
      out.pos.copy(at).sub(mid.clone().sub(t.grip).applyQuaternion(q));
      out.dir.copy(t.dir).applyQuaternion(q); out.up.copy(t.up).applyQuaternion(q);
      out.slide = 0;
      if (hands){   // (along the pole toward the head, as far as it lets him: the other hand needs room above)
        out.slide = clamp(hands.clone().sub(out.pos).dot(out.dir), 0, MODELS[kind].size.x - 0.95);
        out.pos.addScaledVector(out.dir, out.slide);
      }
      return true;
    }
    function rollerPose(out){
      var me = ctx.getChef(), t = MODELS.roller.tool;
      if (dipping){
        var b = state.items[dipping.bucket]; if (!b) return false;
        var w = whereOf(b), k = dipping.t / DIP_TIME, wob = Math.sin(k * Math.PI * 4);   // in, rolled back and forth, out
        var depth = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.12;
        var at2 = V(w.x, MODELS.paint.size.y + 0.06 - depth, w.z).addScaledVector(dipping.f, wob * 0.05);
        var hands2 = V(me.position.x, me.position.y + 1.1, me.position.z).addScaledVector(dipping.f, 0.38).addScaledVector(dipping.r, 0.2);
        return placeTool(out, 'roller', at2, hands2.clone().sub(at2).negate(), null, dipping.r, hands2);
      }
      return false;
    }
    function malletPose(out){
      if (!laying) return false;
      var me = ctx.getChef(), t = MODELS.mallet.tool, s = rowSpot(laying), f = V(s.x - me.position.x, 0, s.z - me.position.z), d = f.length();
      f.normalize(); if (d > 0.55) s = V(me.position.x, 0, me.position.z).addScaledVector(f, 0.55);   // (within reach of his hand: at the edge of the boards)
      var lift = laying.h * 0.55, at = V(s.x, 0.016 + t.long / 2 + lift, s.z).addScaledVector(f, -laying.h * 0.12);
      var dir = f.clone(); dir.y = -0.2 + laying.h * 1.3;   // swung up: the head high above the hand; knocking: the handle flat
      return placeTool(out, 'mallet', at, dir, V(0, 1, 0));
    }
    // every frame: the panels and squares show what the state says; tools being led
    var shownSurf = { walls: {}, floor: {} };
    function syncSurfaces(dt){
      var S2 = ctx.surfaces; if (!S2 || !S2.paint) return;
      S2.panels.forEach(function(p){ var v = state.decor.walls[p.id] || null; if (shownSurf.walls[p.id] === v) return; shownSurf.walls[p.id] = v; S2.paint(p.id, v); });
      S2.squares.forEach(function(q){ var v = state.decor.floor[q.id] || null; if (shownSurf.floor[q.id] === v) return; shownSurf.floor[q.id] = v; S2.lay(q.id, v); });
      showParts();
      paintStep(dt);
      var chefNow = ctx.getChef(); if (!chefNow) return;
      var it = carried(), me = chefNow.position;
      if (rolling && (!it || it.kind !== 'roller' || Math.hypot(me.x - rolling.from.x, me.z - rolling.from.z) > 0.35)) stopRolling();
      if (dipping){
        var db = state.items[dipping.bucket];
        if (!it || it.kind !== 'roller' || !db || db.at === 'hand' || Math.hypot(whereOf(db).x - me.x, whereOf(db).z - me.z) > 1.9){ dipping = null; }
        else if ((dipping.t += dt) >= DIP_TIME){
          var col = state.items[dipping.bucket].color;
          if (act('dip', dipping.bucket)) say('The roller is full of ' + lookItem('wall', col).name.toLowerCase());
          dipping = null;
        }
      }
      if (laying){
        if (hold || pc || !it || it.kind !== 'mallet' || (laying.pack !== null && !state.items[laying.pack]) || Math.hypot(me.x - laying.from.x, me.z - laying.from.z) > 0.35) stopLaying();   // (he walked off)
        else if ((laying.t = (laying.t || 0) + dt) >= RULES.restore.layRow / craftSpeed('floor')){ laying.t = 0; handSwing = 0.3; knock(); }   // (a row each time, the mallet in hand knocks)
      }
    }
    // a bowl of soup: the stew bowl with a smooth top in the soup's colour (the stew shows its own)
    var soupGeo = null, soupMats = {};
    function soupTop(v, o){
      var k = o.dish || 'stew', s = MODELS.stew.size; if (!s) return;
      if (k === 'stew'){ if (v.soup) v.soup.visible = false; return; }
      if (!soupGeo) soupGeo = new T.CircleGeometry(s.x * 0.385, 24);
      if (!soupMats[k]){
        var chunky = !!dishOf(k).chunky, col = new T.Color(dishOf(k).color);   // (chunky: the stew's pieces, coloured as in the pot)
        soupMats[k] = new T.MeshStandardMaterial({ map: chunky ? stewTex : null, color: chunky ? col : col.convertSRGBToLinear(), roughness: chunky ? 0.6 : 0.35, metalness: 0 });
      }
      if (!v.soup){ v.soup = new T.Mesh(soupGeo, soupMats[k]); v.soup.rotation.x = -Math.PI / 2; v.soup.position.y = s.y * 0.9; v.obj.add(v.soup); }
      v.soup.material = soupMats[k]; v.soup.visible = true;
    }
    // the paint in a bucket: its colour, lower with every dip
    function bucketPaint(v, o){
      var s = MODELS.paint.size; if (!s) return;
      if (!v.paint){
        v.paint = new T.Mesh(new T.CircleGeometry(Math.min(s.x, s.z) * 0.46, 28), new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0 }));
        v.paint.rotation.x = -Math.PI / 2; v.obj.add(v.paint);
      }
      if (v.paintColor !== o.color){ v.paintColor = o.color; v.paint.material.color.set(lookItem('wall', o.color).swatch).convertSRGBToLinear(); }
      v.paint.position.y = s.y * 0.915;   // (over the white the model has in it)
    }
    // the roller's paint: its cover (the white fluff at the end of the pole) takes on the colour it was
    // dipped in. Its materials get a few lines more: at that end of the pole, what is not dark (the cover,
    // the frame holding it) takes on the paint colour (amount: 0 dry .. 1 full).
    function rollerCoat(v, o){
      var t = MODELS.roller.tool; if (!t) return;
      if (!v.coat){
        var U = v.coat = { color: { value: new T.Color() }, amount: { value: 0 }, x0: { value: MODELS.roller.size.x / 2 - 0.42 } };
        v.obj.updateMatrixWorld(true);
        var inv = new T.Matrix4().copy(v.obj.matrixWorld).invert();
        v.obj.traverse(function(m){
          if (!m.isMesh) return;
          var toHolder = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld);   // (the mesh's own space -> the tool's)
          m.material = m.material.clone();
          m.material.onBeforeCompile = function(sh){
            sh.uniforms.toHolder = { value: toHolder };
            ['color', 'amount', 'x0'].forEach(function(k){ sh.uniforms['coat_' + k] = U[k]; });
            sh.vertexShader = 'uniform mat4 toHolder;\nvarying vec3 vHold;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHold = (toHolder * vec4(transformed, 1.0)).xyz;');
            sh.fragmentShader = 'uniform vec3 coat_color;\nuniform float coat_amount, coat_x0;\nvarying vec3 vHold;\n' +
              sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' +
                '{ float lum = dot(diffuseColor.rgb, vec3(0.333)), sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));\n' +
                '  float on = step(coat_x0, vHold.x) * smoothstep(0.1, 0.25, lum) * (1.0 - 0.5 * smoothstep(0.15, 0.35, sat));\n' +
                '  diffuseColor.rgb = mix(diffuseColor.rgb, coat_color * (0.75 + 0.25 * diffuseColor.g), on * coat_amount); }');
          };
          m.material.customProgramCacheKey = function(){ return 'roller-coat'; };
        });
      }
      var want = o.color && o.load > 0 ? o.color : null;
      v.coat.amount.value = want ? 0.35 + 0.6 * clamp(o.load) : 0;
      if (want && v.coatColor !== want){ v.coatColor = want; v.coat.color.value.set(lookItem('wall', want).swatch).convertSRGBToLinear(); }
    }

    // ---------- what the chef can do: F picks up / puts down, E uses ---------------------------
    function list(words){ return words.join(', ').replace(/, ([^,]*)$/, ' and $1'); }
    play.addInteractables(function(hands){
      var out = [], it = carried(), pot = state.pot;
      if (!place.pot || hold || pc || (ctx.seat && ctx.seat.active())) return out;
      if (rolling) return [{ pos: rolling.from, reach: 9, key: 'E', label: 'Stop painting', use: stopRolling }];
      if (laying) return [{ pos: laying.from, reach: 9, key: 'E', label: 'Stop laying the floor', use: stopLaying }];
      if (dipping) return out;
      if (movingChair){   // a chair is being moved: let go puts it down, F leaves it where it was
        var me6 = ctx.getChef();
        return [{ pos: me6.position, reach: 9, key: 'F', label: 'Leave it where it was', use: function(){ putChair(true); } }];
      }
      if (movingTable){   // a table is being moved: that is all he can do
        var me5 = ctx.getChef();
        return [movingTable.ok ? { pos: me5.position, reach: 9, key: 'E', label: 'Put the table here', use: function(){ putTable(false); } } : { pos: me5.position, reach: 9, key: 'E', label: 'No room here' },
                { pos: me5.position, reach: 9, key: 'F', label: 'Leave it where it was', use: function(){ putTable(true); } }];
      }
      if (movingProp){   // a big decor thing is being moved: that is all he can do
        var me4 = ctx.getChef(), mp = movingProp;
        return [mp.ok ? { pos: me4.position, reach: 9, key: 'E', label: 'Put the ' + propName(mp) + ' here', use: putMoving } : { pos: me4.position, reach: 9, key: 'E', label: 'No room here' },
                { pos: me4.position, reach: 9, key: 'F', label: 'Turn it (or the mouse wheel)', use: function(){ if (movingProp) movingProp.rot = (movingProp.rot + (movingProp.quarter ? Math.PI / 2 : Math.PI / 4)) % (Math.PI * 2); } }];
      }
      if (heldProp) return [];   // (a decor thing in his hands: let go of it first)
      if (ghost){   // a piece of furniture is being placed: that is all he can do
        var me2 = ctx.getChef(), name = furnitureItem(ghost.key).name.toLowerCase();
        return [ghost.ok ? { pos: me2.position, reach: 9, key: 'E', label: 'Put the ' + name + ' here', use: function(){ if (ghost && ghost.ok && act('place', { id: ghost.id, x: +ghost.x.toFixed(3), z: +ghost.z.toFixed(3), rot: ghost.rot })){ furnWas = null; saveNow(false); } } }
                          : { pos: me2.position, reach: 9, key: 'E', label: 'The ' + name + ' cannot stand here' },
                { pos: me2.position, reach: 9, key: 'F', label: 'Turn it (or the mouse wheel)', use: function(){ if (ghost) ghost.rot = (ghost.rot + Math.PI / 4) % (Math.PI * 2); } }];
      }
      if (state.day.phase === 'done'){   // the accounts are on screen: on to the next morning
        var me = ctx.getChef();
        return me ? [{ pos: me.position, reach: 9, key: 'E', label: 'Start day ' + (state.day.n + 1), use: function(){ act('nextDay'); } }] : out;
      }
      if (cutting) return [{ pos: place.board.pos, reach: 9, key: 'E', label: 'Stop cutting', use: stopCutting }];
      if (pouring) return [{ pos: place.pot.pos, reach: 9, key: 'E', label: 'Stop pouring', use: stopPour }];
      if (stirring) return [{ pos: place.pot.pos, reach: 9, key: 'E', label: 'Stop stirring', use: stopStir }];
      if (wiping) return [{ pos: V(wiping.at.x, 0, wiping.at.z), reach: 9, key: 'E', label: 'Stop wiping', use: stopWipe }];
      function add(e){ out.push(e); }
      var free = !it && hands.handsFree && !heldProp;
      // the crates
      VEG.forEach(function(kind){
        var c = place.crates[kind], K = KINDS[kind], e = { pos: c.pos, reach: RULES.reach, key: 'F' };
        if (it && it.kind === 'parcel'){   // unpacking a delivery
          if (!(it.goods[kind] > 0)) return;
          e.key = 'E';
          if (state.crates[kind] >= kitchenCap()) e.label = 'This crate is full';
          else { e.label = 'Unpack the ' + K.many + ' (' + it.goods[kind] + ')'; e.use = function(){ act('unpack', kind); }; e.obj = c.model; }
          add(e); return;
        }
        if (it && it.kind === kind && !it.cut){
          if (state.crates[kind] >= kitchenCap()) e.label = 'This crate is full';
          else { e.label = 'Put ' + K.the + ' back'; e.use = function(){ act('putBack'); }; e.obj = c.model; }   // (only when he looks at the crate)
        }
        else if (it) return;
        else if (!free) e.label = 'Hands full';
        else if (state.crates[kind] <= 0) e.label = state.store[kind] > 0 ? 'No ' + K.many + ' left \u2013 fetch some from the storeroom' : 'No ' + K.many + ' left \u2013 order some at the computer in the office';
        else { e.key = 'HOLD'; e.label = 'Take ' + K.a; e.use = function(){ act('take', kind); }; e.obj = c.model; }
        add(e);
      });
      // the storeroom's crates
      VEG.forEach(function(kind){
        var c = place.store[kind], K = KINDS[kind], e = { pos: c.pos, reach: RULES.reach, key: 'F' };
        if (it && it.kind === 'parcel'){
          if (!(it.goods[kind] > 0)) return;
          e.key = 'E';
          if (state.store[kind] >= storeCap()) e.label = 'This crate is full';
          else { e.label = 'Store the ' + K.many + ' here (' + it.goods[kind] + ')'; e.use = function(){ act('unpackStore', kind); }; e.obj = c.model; }
          add(e); return;
        }
        if (it && it.kind === kind && !it.cut){
          if (state.store[kind] >= storeCap()) e.label = 'This crate is full';
          else { e.label = 'Put ' + K.the + ' in the store'; e.use = function(){ act('putStore'); }; e.obj = c.grp; }
        }
        else if (it) return;
        else if (!free) e.label = 'Hands full';
        else if (state.store[kind] <= 0) e.label = 'No ' + K.many + ' in the store';
        else { e.key = 'HOLD'; e.label = 'Take ' + K.a + ' (' + state.store[kind] + ' in the store)'; e.use = function(){ act('takeStore', kind); }; e.obj = c.grp; }
        add(e);
      });
      // the fridge (once there is a reason to open it: the recipe, or sausages in it)
      var fAt = ctx.getKitchen().fridgeAt;
      if (fAt && (known('sausage') || state.fridge > 0 || (it && it.kind === 'sausage'))){
        var fe = { pos: fAt, reach: RULES.reach, key: 'F', obj: ctx.getKitchen().fridge };
        if (it && it.kind === 'parcel'){
          if (it.goods.sausage > 0){
            fe.key = 'E';
            if (state.fridge >= fridgeCap()) fe.label = 'The fridge is full';
            else { fe.label = 'Put the sausages in the fridge (' + it.goods.sausage + ')'; fe.use = function(){ act('unpack', 'sausage'); }; }
            add(fe);
          }
        } else if (it && it.kind === 'sausage' && !it.cut){
          if (state.fridge >= fridgeCap()) fe.label = 'The fridge is full';
          else { fe.label = 'Put the sausage back in the fridge'; fe.use = function(){ act('putFridge'); }; }
          add(fe);
        } else if (!it){
          if (!free) fe.label = 'Hands full';
          else if (state.fridge <= 0) fe.label = 'No sausages in the fridge \u2013 order some at the computer in the office';
          else { fe.key = 'HOLD'; fe.label = 'Take a sausage (' + state.fridge + ' in the fridge)'; fe.use = function(){ act('takeFridge'); }; }
          add(fe);
        }
      }
      // the stack of clean bowls
      var sb = { pos: place.stacks.pos, reach: RULES.reach, key: 'F' };
      if (it && (it.kind === 'bowl' || (it.kind === 'dirty' && !ctx.getKitchen().sinkAt))){ sb.label = 'Put the bowl back'; sb.use = function(){ act('returnBowl'); }; sb.obj = place.stacks.grp; add(sb); }
      else if (!it){
        if (!free) sb.label = 'Hands full';
        else if (state.bowls <= 0) sb.label = state.washer.bowls ? 'No clean bowls left \u2013 they are in the dishwasher' : 'No clean bowls left \u2013 clear the tables and wash up';
        else { sb.key = 'HOLD'; sb.label = 'Take a bowl'; sb.use = function(){ act('takeBowl'); }; sb.obj = place.stacks.grp; }
        add(sb);
      }
      // things lying on the work surfaces
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id];
        if (o.at !== 'surface' || !free) return;
        add({ pos: V(o.x, 0, o.z), reach: RULES.itemReach, key: 'HOLD', label: 'Pick up ' + nameOf(o, 'the'), use: function(){ act('pickUp', o.id); }, obj: objs[o.id] && objs[o.id].obj });
      });
      // putting down what he carries, where he looks
      // the chopping block and the knife beside it
      var B = place.board, onBoard = state.board ? state.items[state.board] : null, knife = state.items[state.knife];
      function see(o){ return objs[o.id] && objs[o.id].obj; }
      if (it && isFood(it.kind)){
        add(onBoard ? { pos: B.pos, reach: RULES.reach, key: 'F', label: 'The block is taken' }
                    : { pos: B.pos, reach: RULES.reach, key: 'F', label: 'Put ' + nameOf(it, 'the') + ' on the block', use: function(){ act('toBoard', ctx.getChef().rotation.y + Math.PI); }, obj: B.obj });
      } else if (it && it.kind === 'knife'){
        add({ pos: place.knifeHome, reach: RULES.reach, key: 'E', label: 'Put the knife down', use: function(){ act('putKnife'); } });
        if (onBoard && cutAxis(onBoard)) add({ pos: B.pos, reach: RULES.cutReach, key: 'LMB', label: 'Cut ' + KINDS[onBoard.kind].the, use: startCutting, obj: see(onBoard) });
        else add({ pos: B.pos, reach: RULES.reach, key: 'LMB', label: onBoard ? 'It is cut up already' : 'Put a vegetable on the block first' });
      } else if (free){
        if (knife.at === 'home') add({ pos: place.knifeHome, reach: RULES.reach, key: 'E', label: 'Take the knife', use: function(){ act('pickUp', knife.id); }, obj: see(knife) });
        if (onBoard){
          add(!isCut(onBoard) && cutCount(onBoard) > 0
            ? { pos: B.pos, reach: RULES.reach, key: 'F', label: 'Finish cutting ' + KINDS[onBoard.kind].the + ' first' }
            : { pos: B.pos, reach: RULES.reach, key: 'HOLD', label: 'Pick up ' + nameOf(onBoard, 'the'), use: function(){ act('pickUp', onBoard.id); }, obj: see(onBoard) });
        }
      }
      // the jug of broth and the spice shaker on the range
      ['broth', 'spice'].forEach(function(kind){
        var o = state.items[state.tools[kind]], at = place.home[kind].pos;
        var more = kind === 'broth' && o.left < COOK.jug - 0.05 && state.broth > 0.01;
        if (it === o) add({ pos: at, reach: RULES.shelfReach, key: 'E', label: 'Put ' + KINDS[kind].the + ' back' + (more ? ' and fill it up' : ''), use: function(){ act('putHome'); } });
        else if (free && o.at === 'home') add({ pos: at, reach: RULES.shelfReach, key: 'E', label: 'Take ' + KINDS[kind].the, use: function(){ act('pickUp', o.id); }, obj: see(o) });
      });
      // a delivery: the box in the storeroom, its broth at the shelf
      var atDock = parcels().filter(function(p){ return p.at === 'dock'; })[0];
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id];
        if (o.at !== 'dock' || o.kind === 'parcel' || !free) return;
        add({ pos: dockSpot(o.slot), reach: RULES.itemReach, key: 'HOLD', label: 'Pick up ' + nameOf(o, 'the') + thingNote(o), use: function(){ act('pickUp', o.id); }, obj: see(o) });
      });
      if (it && (it.kind === 'paint' || it.kind === 'boards' || it.kind === 'tiles')) add({ aimAt: V(DOCK.x, 0.2, DOCK.z), aimR: 0.7, pos: DOCK, reach: RULES.itemReach + 0.6, key: 'F', label: 'Put ' + nameOf(it, 'the') + ' down here', use: function(){ act('toDock'); } });
      if (atDock && free) add({ pos: DOCK, reach: RULES.itemReach, key: 'HOLD', label: 'Pick up the delivery box', use: function(){ act('pickUp', atDock.id); }, obj: see(atDock) });
      if (it && it.kind === 'parcel'){
        if (!atDock) add({ pos: DOCK, reach: RULES.itemReach, key: 'F', aimAt: V(DOCK.x, 0.2, DOCK.z), aimR: 0.6, label: 'Put the delivery box down', use: function(){ act('toDock'); } });
        if (it.goods.broth > 0) add({ pos: place.home.broth.pos, reach: RULES.shelfReach, key: 'E', label: 'Unpack the broth', use: function(){ act('unpack', 'broth'); }, obj: see(state.items[state.tools.broth]) });
      }
      // the tools for walls and floor, in the storeroom
      // the bar: full bowls for the waiter
      var WP = waiterHere() && ctx.getWaiter().place;
      if (WP && state.owned.waiter){
        if (it && it.kind === 'stew'){
          for (var ps = 0; ps < PASS_SLOTS; ps++) if (!passTaken(ps)) break;
          if (ps < PASS_SLOTS) add({ pos: V(WP.pass[ps].x, 0, WP.pass[ps].z), reach: 1.9, key: 'F', aimAt: V(WP.pass[ps].x, WP.barTop, WP.pass[ps].z), aimR: 0.5, label: 'Put the bowl on the bar for the waiter', use: (function(k){ return function(){ act('toPass', k); }; })(ps) });
          else add({ pos: V(WP.pass[1].x, 0, WP.pass[1].z), reach: 1.9, key: 'F', label: 'The bar is full' });
        } else if (free) Object.keys(state.items).forEach(function(id){
          var o = state.items[id];
          if (o.at === 'pass') add({ pos: V(WP.pass[o.slot].x, 0, WP.pass[o.slot].z), reach: 1.9, key: 'HOLD', label: 'Pick up ' + nameOf(o, 'the'), use: function(){ act('pickUp', o.id); }, obj: see(o) });
        });
      }
      // the tables (with their chairs): moved with E while nobody is in the restaurant
      if (free && ctx.tables) lists().tables.forEach(function(t){
        if (tableBusy(t)) return;
        add({ pos: V(t.x, 0, t.z), reach: 3.0, key: 'HOLD', charge: 0.6, label: 'Move the table', use: function(){ startTable(t); }, obj: t.obj, bias: 0.6 });
      });
      if (free && ctx.tables && ctx.tables.chairs) lists().chairs.forEach(function(c){
        if (c.obj && !seatBusy(c.k)) add({ pos: V(c.x, 0, c.z), reach: 2.2, key: 'HOLD', charge: 0.45, label: 'Move the chair', use: function(){ startChair(c); }, obj: c.obj, bias: 0.4 });
      });
      // the decor's movable things: small ones held with the mouse button, big ones moved with E
      var me7 = ctx.getChef();
      if (free && ctx.getMovables && me7) ctx.getMovables().forEach(function(m){
        var mw = m.holder.matrixWorld.elements;
        if (Math.abs(mw[12] - me7.position.x) > 3.2 || Math.abs(mw[14] - me7.position.z) > 3.2) return;   // (far away: not looked at further)
        if (propFalling[m.key] || !m.holder.parent || (m.canMove && !m.canMove())) return;
        var shown = true; m.holder.traverseAncestors(function(a){ if (!a.visible) shown = false; }); if (!shown || !m.holder.visible) return;   // (not bought: hidden)
        var mp2 = V(mw[12], 0, mw[14]);
        if (!m.useMove){ m.useMove = function(){ startMoving(m); }; m.useGrab = function(){ grabProp(m); }; m.labelMove = 'Move the ' + propName(m); m.labelGrab = (m.liftWithE ? 'Move the ' : 'Pick up the ') + propName(m); }
        if (m.big) add({ pos: mp2, reach: 2.4, key: m.liftWithE ? 'E' : 'HOLD', charge: 0.6, label: m.labelMove, use: m.useMove, obj: m.holder, bias: 0.3 });
        else add({ pos: mp2, reach: RULES.itemReach, key: m.liftWithE ? 'E' : 'HOLD', charge: m.liftWithE ? 0.6 : 0, label: m.labelGrab, use: m.useGrab, obj: m.holder, bias: 0.2 });
      });
      // spills on the tables: wiped with the cloth
      if (it && it.kind === 'rag') state.spills.forEach(function(s){
        add({ pos: V(s.x, 0, s.z), reach: 1.75, key: 'LMB', label: 'Wipe the table', use: function(){ startWipe(s.id); }, obj: spillMeshes[s.id] });
      });
      restoreFocus(add, it, free);
      ['roller', 'mallet', 'rag', 'bag'].forEach(function(kind){
        var o = state.items[state.tools[kind]], at = place.home[kind].pos;
        if (kind === 'bag' && o.at === 'surface'){ if (free) add({ pos: V(o.x, 0, o.z), reach: RULES.itemReach, key: 'E', label: 'Pick up the trash bag', use: function(){ act('pickUp', o.id); }, obj: see(o) }); return; }
        if (it === o && kind === 'bag' && o.load > 0) return;   // (a bag with trash in it: into the bin first)
        if (it === o) add({ pos: at, reach: 1.7, key: 'E', label: 'Put ' + KINDS[kind].the + ' back', use: function(){ act('putHome'); } });
        else if (free && o.at === 'home') add({ pos: at, reach: 1.7, key: 'E', label: 'Take ' + KINDS[kind].the, use: function(){ act('pickUp', o.id); }, obj: see(o) });
      });
      var me3 = ctx.getChef();
      // the roller: dipped into a bucket, then against the wall
      if (it && it.kind === 'roller'){
        var bucket = nearest('paint', me3.position, function(o){ return o.left > 0; }, 1.6);
        if (bucket && bucket.color === it.color && it.load >= 0.999) add({ pos: whereOf(bucket), reach: 1.6, key: 'E', bias: -0.5, label: 'The roller is full of paint' });
        else if (bucket) add({ pos: whereOf(bucket), reach: 1.6, key: 'E', bias: -0.5, label: 'Dip the roller in the ' + lookItem('wall', bucket.color).name.toLowerCase(), use: function(){ startDip(bucket); }, obj: see(bucket) });
        var pw = lookedAt('wall');
        if (pw){   // (House Flipper 1: held at a wall panel, the roller goes over all of it)
          var dist = fromWall(pw), allDone = state.decor.walls[pw.id] === it.color && !state.decor.part[pw.id];
          var lw = dist < ROLL.near ? 'Step back from the wall a little' : dist > ROLL.far ? 'Go closer to the wall' : null;
          if (lw) add({ pos: me3.position, reach: 9, key: 'LMB', bias: 4, label: lw });
          else if (allDone) add({ pos: me3.position, reach: 9, key: 'LMB', bias: 4, label: 'This wall piece has that colour already' });
          else add(!(it.load > 0) ? { pos: me3.position, reach: 9, key: 'LMB', bias: 4, label: 'Dip the roller in paint first' }
                                  : { pos: me3.position, reach: 9, key: 'LMB', bias: -1, label: 'Hold: paint this wall piece (' + (bigRoller ? 'large' : 'small') + ' roller, R)', use: function(){ startRolling(pw); } });
        }
      }
      // the mallet: at a square of the floor, with a pack of boards beside him
      if (it && it.kind === 'mallet'){
        var sq = lookedAt('floor', 3.2);
        if (sq){
          var have = state.decor.floor[sq.id] || 'tiles', pack = nearest('boards', me3.position, function(o){ return o.left > 0 && o.floor !== have; }, 3.2), pick = state.floorPick, cost = RULES.restore.floorSquare;
          var dSq = Math.hypot(Math.max(sq.x0 - me3.position.x, 0, me3.position.x - sq.x1), Math.max(sq.z0 - me3.position.z, 0, me3.position.z - sq.z1));   // (from the square's edge)
          var ll = pack ? (dSq > 1.9 ? 'Go closer to the square' : null)
                 : !pick ? 'Choose a floor on the tablet first (Tab)'
                 : pick === have ? 'This square has that floor already'
                 : state.money < cost ? 'Not enough money \u2013 a square costs ' + cost + ' \u20ac'
                 : dSq > 1.9 ? 'Go closer to the square' : null;
          var kindNow = pack ? pack.floor : pick;
          add(ll ? { pos: me3.position, reach: 9, key: 'LMB', bias: 4, label: ll } : { pos: me3.position, reach: 9, key: 'LMB', bias: -1, label: 'Hold: lay ' + lookItem('floor', kindNow).name.toLowerCase() + ' here' + (pack ? '' : ' (' + cost + ' \u20ac)'), use: function(){ startLaying(sq, pack); } });
        }
      }
      // furniture that stands somewhere: it can be moved
      if (free) state.furniture.forEach(function(f){
        var o = furnObjs[f.id];
        if (!f.placed || !o) return;
        add({ pos: V(f.x, 0, f.z), reach: Math.max(footprint(f.key, f.rot).hx, footprint(f.key, f.rot).hz) + 1.1, key: 'HOLD', charge: 0.6, label: 'Move the ' + furnitureItem(f.key).name.toLowerCase(),
              use: function(){ var was = { id: f.id, x: f.x, z: f.z, rot: f.rot }; if (act('unplace', f.id)) furnWas = was; }, obj: o.obj, bias: 0.6 });
        if (f.key === 'gramophone') add({ pos: V(f.x, 0, f.z), reach: Math.max(footprint(f.key, f.rot).hx, footprint(f.key, f.rot).hz) + 1.0, key: 'E', label: 'Play a record', use: gramophoneTune, obj: o.obj, bias: 0.6 });
        if (f.key === 'piano') add({ pos: V(f.x, 0, f.z), reach: Math.max(footprint(f.key, f.rot).hx, footprint(f.key, f.rot).hz) + 1.0, key: 'E', label: 'Play a little tune', use: pianoTune, obj: o.obj, bias: 0.6 });
      });
      // the computer in the office
      var office = ctx.getOffice && ctx.getOffice(), swivel = office && office.chair, me = ctx.getChef();
      var inOffice = !!office && !!office.room && me.position.x > office.room.x0 && me.position.x < office.room.x1 && me.position.z > office.room.z0 && me.position.z < office.room.z1;
      if (inOffice && swivel && ctx.seat && ctx.seat.ready()){   // he sits down on the chair first; the screen comes on once he sits
        var atChair = V(swivel.x, 0, swivel.z);
        add(free ? { pos: atChair, reach: 2.1, key: 'E', label: 'Sit down at the computer', use: sitAtPC }
                 : { pos: atChair, reach: 2.1, key: 'E', label: 'Hands full' });
      } else if (inOffice && office.desk){   // (as long as the chair cannot be sat on: standing at the desk)
        add({ pos: V(office.desk.x, 0, office.desk.z), reach: 2.2, key: 'E', label: 'Use the computer', use: openPC });
      }
      state.pots.forEach(function(p, pi){
        if (!place.pots[pi]) return;
        var n0 = out.length;
        withPot(pi, function(){ potChoices(it, free, out); });
        out.slice(n0).forEach(function(e){ if (e.use){ var u = e.use; e.use = function(){ usePot(pi); return u.apply(this, arguments); }; } });
      });
      // the front door: opening and closing the restaurant
      var phase = state.day.phase, de = { pos: DOOR, reach: 2.4, key: 'E' };
      if (phase === 'prep'){ de.label = 'Open the restaurant'; de.use = function(){ act('open'); }; }
      else if (phase === 'open'){ de.label = 'Close for today'; de.use = function(){ act('close'); }; }
      else if (inside()) de.label = 'Closed \u2013 the last guests are still here';
      else { de.label = 'End the day'; de.use = function(){ act('endDay'); }; }
      add(de);
      // dirty bowls left on the tables, and the sink
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id];
        if (o.kind !== 'dirty' || o.at !== 'table') return;
        if (free) add({ pos: V(o.x, 0, o.z), reach: RULES.serveReach, key: 'HOLD', label: 'Clear away the dirty bowl', use: function(){ act('pickUp', o.id); }, obj: objs[o.id] && objs[o.id].obj });
      });
      var k2 = ctx.getKitchen();
      if (k2.washerAt && state.owned.dishwasher){   // (the dishwasher: dirty bowls in; while it runs, how long it still takes)
        var wsh2 = state.washer, full = wsh2.bowls >= RULES.washer.holds, many = wsh2.bowls + (wsh2.bowls === 1 ? ' bowl' : ' bowls');
        if (wsh2.left > 0) add({ pos: k2.washerAt, reach: RULES.reach, key: 'E', label: 'Dishwasher: washing ' + many + ', ' + Math.ceil(wsh2.left) + ' s',
                                 use: function(){ say('Washing \u2013 the bowls go back on the stack by themselves'); } });
        else if (it && it.kind === 'dirty') add({ pos: k2.washerAt, reach: RULES.reach, key: 'E', label: full ? 'The dishwasher is full \u2013 start it' : 'Put it in the dishwasher (' + wsh2.bowls + ' of ' + RULES.washer.holds + ')',
                                             use: function(){ if (full){ if (act('startWasher')) say('Washing ' + many); } else if (act('loadWasher')) say('In the dishwasher \u2013 E with empty hands starts it'); } });
        else if (!it && wsh2.bowls > 0) add({ pos: k2.washerAt, reach: RULES.reach, key: 'E', label: 'Start the dishwasher (' + many + ')',
                                              use: function(){ if (act('startWasher')) say('Washing ' + many + ' \u2013 they go back on the stack by themselves'); } });
      }
      if (it && it.kind === 'dirty' && k2.sinkAt) add({ pos: k2.sinkAt, reach: RULES.reach, key: 'E', label: 'Wash the bowl', use: function(){ if (act('wash')) say('Clean again \u2013 put it back on the stack'); } });
      // guests who want to order
      state.guests.forEach(function(g){
        if (g.phase !== 'ready' || !views[g.id]) return;
        add({ pos: V(views[g.id].info.spot.x, 0, views[g.id].info.spot.z), reach: RULES.serveReach, key: 'E', label: 'Take the order', use: function(){ act('order', g.id); }, bias: -0.2 });
      });
      // guests waiting for their food
      state.guests.forEach(function(g){
        if (g.phase !== 'waiting') return;
        var at = V(views[g.id].info.spot.x, 0, views[g.id].info.spot.z);
        var wants = dishOf(g.want).short;
        add(it && it.kind === 'stew' ? { pos: at, reach: RULES.serveReach, key: 'E', label: 'Serve the ' + dishOf(it.dish).short + ((it.dish || 'stew') !== (g.want || 'stew') ? ' (ordered ' + wants + ')' : ''), use: function(){ act('serve', g.id); } }
                                     : { pos: at, reach: RULES.serveReach, key: 'E', label: 'Wants ' + wants });
      });
      return out;
    });

    // ---------- the things themselves: one object per item, following the state --------------
    var objs = {};   // item id -> { obj, kind }
    // what a bucket / a pack is for, in a few words
    function thingNote(o){
      if (o.kind === 'roller') return o.color && o.load > 0 ? ' (' + lookItem('wall', o.color).name.toLowerCase() + ')' : '';
      if (o.kind === 'tiles') return ' (' + lookItem('tile', o.tile).name.toLowerCase() + ', ' + o.left + (o.left === 1 ? ' wall panel' : ' wall panels') + ')';
      if (o.kind === 'bag') return ' (' + (o.load || 0) + ' of ' + RULES.restore.bagHolds + ')';
      if (o.kind === 'paint') return ' (' + lookItem('wall', o.color).name.toLowerCase() + ', ' + o.left + (o.left === 1 ? ' wall panel' : ' wall panels') + ')';
      if (o.kind === 'boards') return ' (' + lookItem('floor', o.floor).name.toLowerCase() + ', ' + o.left + (o.left === 1 ? ' square' : ' squares') + ')';
      return '';
    }
    function nameOf(o, form){
      var K = KINDS[o.kind];
      if (isFood(o.kind) && isCut(o)) return (form === 'the' ? 'the ' : '') + K.cutName;
      if (o.kind === 'stew' && o.dish && o.dish !== 'stew') return (form === 'the' ? 'the bowl of ' : 'a bowl of ') + dishOf(o.dish).short;
      return K[form];
    }
    // what an item looks like right now (a bowl being filled still looks empty until the ladle has poured)
    function lookOf(o){
      var kind = scoop && scoop.item === o.id && scoop.t < POUR_AT ? 'bowl' : o.kind;
      return kind + (o.cut ? '#' + o.cut.a.length + '.' + o.cut.b.length + (o.cut.done ? 'd' : '') : '');
    }
    // an empty bowl with the rest of the stew in it
    var dirtyTex = null, dirtyRest = null;
    function makeDirty(){
      var b = instance('bowl'), sz = MODELS.bowl.size;
      if (!dirtyTex){
        var cv = document.createElement('canvas'); cv.width = cv.height = 64;
        var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
        gr.addColorStop(0, 'rgba(120,58,20,1)'); gr.addColorStop(0.7, 'rgba(135,70,28,.95)'); gr.addColorStop(1, 'rgba(150,82,36,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        for (var n = 0; n < 14; n++){ g.fillStyle = n % 2 ? 'rgba(224,138,44,.9)' : 'rgba(226,201,138,.9)'; g.fillRect(14 + Math.random() * 34, 14 + Math.random() * 34, 4, 3); }
        dirtyTex = new T.CanvasTexture(cv); dirtyTex.encoding = T.sRGBEncoding;
      }
      if (!dirtyRest) dirtyRest = { geo: new T.CircleGeometry(sz.x * 0.33, 20), mat: new T.MeshStandardMaterial({ map: dirtyTex, transparent: true, depthWrite: false, roughness: 0.5 }) };
      var rest = new T.Mesh(dirtyRest.geo, dirtyRest.mat);
      rest.rotation.x = -Math.PI / 2; rest.position.y = sz.y * 0.55; rest.renderOrder = 2; b.add(rest);
      return b;
    }
    function syncItems(dt){
      var it = carried();
      Object.keys(objs).forEach(function(id){
        if (state.items[id]) return;
        if (objs[id].obj.parent) objs[id].obj.parent.remove(objs[id].obj);
        delete objs[id];
      });
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id], want = lookOf(o), v = objs[id], rot;
        if (v && v.look !== want){ rot = v.rot; if (v.obj.parent) v.obj.parent.remove(v.obj); if (shown.carry === o.id) shown.carry = null; v = null; }
        if (!v){
          var kind = want.split('#')[0];
          v = objs[id] = { obj: o.cut && isFood(kind) ? makeCut(kind, o.cut, o.cut.done) : kind === 'dirty' ? makeDirty() : instance(kind), look: want, placed: false, rot: rot };
        }
        if (v.placed && (v.at !== o.at || v.px !== o.x || v.pz !== o.z || v.slot !== o.slot)) v.placed = false;   // (it was moved)
        if (o.kind === 'roller') rollerCoat(v, o);
        if (o.kind === 'paint') bucketPaint(v, o);
        if (o.kind === 'stew' && v.look === 'stew') soupTop(v, o);
        if (o.at === 'hand' && mp.role && o.id !== state.carry){   // (playing together: in another cook's hands, in front of them)
          var hp1 = mpHoldPoint(o.id);
          if (shown.carry === o.id){ play.setCarry(null); shown.carry = null; }
          if (v.obj.parent !== root) root.add(v.obj);
          v.obj.visible = !!hp1; v.placed = false; v.floating = false;
          if (hp1){ if (v.remote) v.obj.position.lerp(hp1.p, 1 - Math.exp(-14 * dt)); else v.obj.position.copy(hp1.p); v.obj.rotation.set(0, hp1.ry, 0); v.remote = true; }
          return;
        }
        v.remote = false;
        if (o.at === 'hand' && !HOME[o.kind]){   // held with the mouse button: it floats in front of where he looks
          if (shown.carry === o.id){ play.setCarry(null); shown.carry = null; }
          if (v.obj.parent !== root) root.add(v.obj);
          if (v.floating !== true) v.obj.userData.wheelTurn = 0;   // (just picked up: as he looks)
          v.obj.visible = true; v.placed = false; floatAt(v.obj, dt, v.floating !== true); v.floating = true;
          return;
        }
        v.floating = false;
        if (o.at === 'hand'){
          if (shown.carry !== o.id){ shown.carry = o.id; v.placed = false; v.rot = undefined; play.setCarry(v.obj, toolHold[o.kind] || KINDS[o.kind].carry); }
          return;
        }
        if (o.at === 'falling'){   // (stepFalling moves it; joined: the host says where it is)
          if (!v.obj.parent) root.add(v.obj); v.obj.visible = true; v.placed = false;
          if (mp.role === 'client' && num(o.x)){ mpAt.set(o.x, o.y, o.z); v.obj.position.lerp(mpAt, 1 - Math.exp(-18 * dt)); }
          return;
        }
        if (o.at === 'waiter'){   // (index.html holds it in front of him)
          if (!v.placed){ v.obj.visible = true; root.add(v.obj); v.placed = true; v.at = o.at; v.slot = o.slot; v.px = o.x; v.pz = o.z; if (waiterHere()) ctx.getWaiter().hold(v.obj); }
          return;
        }
        if (o.at === 'table' && o.kind !== 'dirty' && !(views[o.guest] && views[o.guest].info.where() === 'seated')) return;   // (right after loading: once the guest sits)
        if (!v.placed){
          if (o.at === 'table' && o.kind === 'dirty' && num(o.x)){ v.obj.position.set(o.x, o.y, o.z); v.obj.rotation.set(0, rnd(0, 6.28), 0); }
          else if (o.at === 'table'){ var gv = views[o.guest]; placeBowl(gv); v.obj.position.copy(gv.bowlAt); v.obj.rotation.set(0, rnd(0, 6.28), 0); }
          else if (o.at === 'home' && place.home[o.kind].q){ v.obj.position.copy(place.home[o.kind].at); v.obj.quaternion.copy(place.home[o.kind].q); }
          else if (o.at === 'home'){ v.obj.position.copy(place.home[o.kind].pos); v.obj.rotation.set(0, place.home[o.kind].rot, 0); }
          else if (o.at === 'pass'){ var pp = ctx.getWaiter().place; v.obj.position.set(pp.pass[o.slot].x, pp.barTop, pp.pass[o.slot].z); v.obj.rotation.set(0, 0.4 * o.slot, 0); }
          else if (o.at === 'dock'){ v.obj.position.copy(dockSpot(o.slot)); v.obj.rotation.set(0, o.slot ? 0 : 0.35, 0); }
          else if (o.at === 'board'){ v.obj.position.copy(place.board.pos); if (v.rot === undefined) v.rot = o.rot || 0; v.obj.rotation.set(0, v.rot, 0); }
          else { v.obj.position.set(o.x, o.y, o.z); if (o.tilt) v.obj.quaternion.fromArray(o.tilt); else v.obj.rotation.set(0, o.rot || 0, 0); }
          v.obj.visible = true; root.add(v.obj); v.placed = true; v.at = o.at; v.px = o.x; v.pz = o.z; v.slot = o.slot;
        }
        if (o.at === 'board'){   // it turns to how it is laid
          v.rot += angle((o.rot || 0) - v.rot) * Math.min(1, dt * 9);
          v.obj.rotation.y = v.rot;
        }
      });
      if (!it && shown.carry !== null && shown.carry !== 'tool' && !heldProp){ shown.carry = null; play.setCarry(null); }   // ('tool': the ladle while stirring)
      // the line above the hint: cutting, a short message, or what he carries
      var label = it ? 'Carrying ' + nameOf(it, 'a') + (it.kind === 'parcel' ? ': ' + goodsText(it.goods) : thingNote(it)) + (canThrow(it) ? (charge ? '   \u00b7   let go of the right mouse button to throw' : '   \u00b7   right mouse: Throw') : '') : '', ob = state.board && state.items[state.board];
      if (cutting && ob && cutAxis(ob)){
        var pl = CUTS[ob.kind];
        label = 'Slide the mouse sideways, pull it down to cut   \u00b7   cut ' + (cutCount(ob) + 1) + ' of ' + (pl.a + pl.b);
      } else if (pouring) label = 'Pull the mouse down to tip the jug, push it up to stop   \u00b7   broth: ' + Math.round(state.pot.broth * 100) + '% of what is needed';
      else if (stirring) label = 'Move the mouse in circles to stir';
      else if (ghost) label = 'Placing the ' + furnitureItem(ghost.key).name.toLowerCase() + ' – look where it should go';
      else if (note.t > 0) label = note.text;
      else if (!it) label = potStatus();
      if (carryEl.textContent !== label){ carryEl.textContent = label; carryEl.classList.toggle('on', !!label); }
    }

    // ---------- every frame: time passes, then everything shown follows the state -------------
    var clock = 0, frameNo = 0;   // (frameNo: rises every frame, also while the clock stands still)
    // ---------- letting things fall ----------------------------------------------------------
    // Something held with the mouse button and let go (not over a place for it) falls: a box the
    // size of its model in a cannon-es world, against the floor and the furniture's boxes. Once it lies
    // still it is put down there (at 'surface', tilted as it fell); landing in a pot or in front of a
    // guest waiting for that bowl counts as putting it in / serving it.
    var phys = null, falling = {}, FRONT_WALL = 9.9;   // (where the front wall's inside is)   // falling: id -> { body, off (model origin from the box's middle, in the box's frame), q (model turn in the box's frame), t }
    var UPRIGHT = { bowl: true, stew: true, dirty: true, paint: true, parcel: true, boards: true };   // (these land the right way up: bowls do not spill)
    function physics(){
      if (phys || !window.CANNON) return phys;
      var C = window.CANNON, w = new C.World({ gravity: new C.Vec3(0, -9.82, 0) });
      // (the plain broadphase: the sweep-and-prune one let things fall through tables here)
      w.allowSleep = true; w.defaultContactMaterial.friction = 0.45; w.defaultContactMaterial.restitution = 0.12;
      var ground = new C.Body({ mass: 0, shape: new C.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(ground);
      var front = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(14, 2, 0.15)) }); front.position.set(0, 2, FRONT_WALL + 0.15); w.addBody(front);   // (the front wall has no furniture box)
      var ceil = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(16, 0.1, 18)) }); ceil.position.set(0, 3.95, 0); w.addBody(ceil);
      phys = { C: C, world: w, statics: [], sig: '' };
      return phys;
    }
    function syncStatics(){   // the furniture's boxes, built again whenever they change (furniture moved, the room grown)
      var obs = ctx.getObstacles ? ctx.getObstacles() : [], sig = obs.length;
      obs.forEach(function(o){ sig += '|' + [o.minX, o.maxX, o.minZ, o.maxZ, o.top || 0].map(function(n){ return n.toFixed(2); }).join(','); });
      if (sig === phys.sig) return;
      phys.sig = sig;
      phys.statics.forEach(function(b){ phys.world.removeBody(b); }); phys.statics = [];
      var C = phys.C;
      obs.forEach(function(o){
        var top = o.top || 0; if (!(top > 0.02)) return;
        var b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3((o.maxX - o.minX) / 2, top / 2, (o.maxZ - o.minZ) / 2)) });
        b.position.set((o.minX + o.maxX) / 2, top / 2, (o.minZ + o.maxZ) / 2);
        phys.world.addBody(b); phys.statics.push(b);
      });
    }
    // things saved while falling: let fall from where they were
    function refall(){
      if (!physics()) return;
      Object.keys(state.items).forEach(function(id){
        var it = state.items[id]; if (!it.refall || it.at !== 'surface') return;
        var v = objs[id]; if (!v || !v.placed) return;
        delete it.refall;
        var had = state.carry; it.at = 'hand'; state.carry = it.id; letFall(it); state.carry = had;
      });
    }
    // let the thing in his hands fall from where it is held
    function letFall(it, vel, who){   // vel: thrown (m/s, [x, y, z]); none: let go; who: another cook (playing together: { position, rotation, moving })
      hpLog('letFall', it.kind, vel ? 'thrown' : '');
      if (mp.role === 'client'){ mpFallOut(it, vel); return; }   // (the host lets it fall)
      var v = objs[it.id], P = physics();
      if (!who){ play.setCarry(null); shown.carry = null; }
      if (!v || !P){ state.carry = null; it.at = 'surface'; var c0 = who || ctx.getChef(); it.x = c0.position.x + Math.sin(c0.rotation.y) * 0.6; it.y = 0; it.z = c0.position.z + Math.cos(c0.rotation.y) * 0.6; it.rot = 0; delete it.tilt; return; }
      syncStatics();
      var C = P.C, obj = v.obj;
      // (a falling item: stepFalling moves it, landed() decides what it became)
      obj.updateMatrixWorld(true);
      var wp = obj.getWorldPosition(V()), wq = obj.getWorldQuaternion(new T.Quaternion()), box = new T.Box3().setFromObject(obj), size = box.getSize(V()), mid = box.getCenter(V());
      if (obj.parent !== root){ root.add(obj); }
      obj.position.copy(wp); obj.quaternion.copy(wq);   // (root stands at the world's origin)
      var body = new C.Body({ mass: 1, shape: new C.Box(new C.Vec3(Math.max(0.02, size.x / 2), Math.max(0.02, size.y / 2), Math.max(0.02, size.z / 2))),
                               linearDamping: 0.05, angularDamping: 0.25, fixedRotation: !!UPRIGHT[it.kind] });
      // (let go inside a box it cannot be in: a low one, it starts on top of it; a tall one (a wall, a shelf), it starts at his side of it)
      (ctx.getObstacles ? ctx.getObstacles() : []).forEach(function(o){
        if (!(mid.x > o.minX && mid.x < o.maxX && mid.z > o.minZ && mid.z < o.maxZ && mid.y - size.y / 2 < (o.top || 0))) return;
        if ((o.top || 0) < 1.6){ var dy = o.top + size.y / 2 + 0.01 - mid.y; mid.y += dy; wp.y += dy; return; }
        var c1 = who || ctx.getChef(), nx = Math.max(o.minX - 0.05 - size.x / 2, Math.min(o.maxX + 0.05 + size.x / 2, c1.position.x)), nz = Math.max(o.minZ - 0.05 - size.z / 2, Math.min(o.maxZ + 0.05 + size.z / 2, c1.position.z));
        var inX = c1.position.x > o.minX && c1.position.x < o.maxX, sx = inX ? 0 : nx - mid.x, sz = inX ? nz - mid.z : 0;
        if (!inX && c1.position.z > o.minZ && c1.position.z < o.maxZ) sz = 0;
        mid.x += sx; mid.z += sz; wp.x += sx; wp.z += sz;
      });
      body.position.set(mid.x, mid.y, mid.z); body.sleepSpeedLimit = 0.12; body.sleepTimeLimit = 0.35;
      var ch = who || ctx.getChef();   // (a little of his walking goes along)
      if (ch && (who ? who.moving : ctx.isMoving())){ body.velocity.set(Math.sin(ch.rotation.y) * 0.8, 0, Math.cos(ch.rotation.y) * 0.8); }
      if (vel && ch){   // (thrown while the view is at a wall: it starts on his side of it, not behind it)
        var o0 = V(ch.position.x, mid.y, ch.position.z), to = mid.clone().sub(o0), len = to.length();
        if (len > 1e-3){ to.divideScalar(len); var r0 = Math.max(size.x, size.z) / 2, hitAt = sightHit(o0, to); if (hitAt < len + r0){ var nm = o0.clone().addScaledVector(to, Math.max(0, hitAt - r0 - 0.03)); wp.add(nm.clone().sub(mid)); mid.copy(nm); body.position.set(mid.x, mid.y, mid.z); } }
      }
      if (vel) body.velocity.set(body.velocity.x + vel[0], vel[1], body.velocity.z + vel[2]);
      if (vel) tooMany();   // (room for this one)
      P.world.addBody(body);
      state.carry = null; it.at = 'falling'; it.x = wp.x; it.y = wp.y; it.z = wp.z;
      var fl = falling[it.id] = { body: body, off: wp.clone().sub(mid), q: wq.clone(), t: 0, thrown: !!vel, hit: false, knocked: false, settle: false, settled: false, by: who && who.pid || null };
      body.addEventListener('collide', function(e){ hitBy(it.id, fl, e); });
      delete it.tilt;
    }
    // ---------- throwing ----------------------------------------------------------------------
    // While something small is held with the left mouse button, the right one charges a throw (the ring
    // fills); letting it go throws it where he looks, a little upwards. A ring on the floor shows where it lands.
    var charge = null, marker = null, sounds = null, lastCarried = null;   // charge: { t }; sounds: names played (tests)
    function heard(name){ if (sounds) sounds.push(name); }
    function canThrow(it){ return !!it && it.at === 'hand' && (RULES.carry.throwKinds.indexOf(it.kind) >= 0 || (it.kind === 'bag' && it.load > 0)); }
    function busyHands(){ return hold || !!pc || !!cutting || !!pouring || !!stirring || !!wiping || !!heldProp || !!movingProp || !!movingTable || !!movingChair; }
    function chargeNow(){ return charge ? Math.min(1, charge.t / RULES.carry.chargeTime) : 0; }
    function startCharge(){ if (charge || busyHands() || !canThrow(carried())) return false; charge = { t: 0 }; return true; }
    function cancelCharge(){ charge = null; if (marker) marker.visible = false; }
    function releaseCharge(){
      if (!charge) return false;
      var c = chargeNow(); cancelCharge();
      return c >= RULES.carry.minCharge && throwNow(c);
    }
    var TH = { dir: V(), p: V(), v: V(), box: new T.Box3() };
    function throwDir(){ camera.getWorldDirection(TH.dir); return [TH.dir.x, TH.dir.y, TH.dir.z]; }
    function throwVel(dir, c){   // the speed it leaves his hand with: lifted a little above where he looks
      var C0 = RULES.carry, h = Math.hypot(dir[0], dir[2]), pitch = Math.min(89, Math.atan2(dir[1], h) * 180 / Math.PI + C0.lift) * Math.PI / 180;
      var yaw = h > 1e-6 ? Math.atan2(dir[0], dir[2]) : 0, sp = C0.throwMin + (C0.throwMax - C0.throwMin) * c;
      return [Math.sin(yaw) * Math.cos(pitch) * sp, Math.sin(pitch) * sp, Math.cos(yaw) * Math.cos(pitch) * sp];
    }
    function throwNow(c, dir){
      var it = carried(); if (!it || !objs[it.id]) return false;
      dir = dir || throwDir();
      if (!act('throw', { dir: dir, charge: c })) return false;
      letFall(it, throwVel(dir, c));
      throwSound(c); heard('throw');
      return true;
    }
    function tooMany(){   // more in the air than allowed: the one longest in the air lies down where it is
      var ids = Object.keys(falling); if (ids.length < RULES.carry.maxFlying) return;
      ids.sort(function(a, b){ return falling[b].t - falling[a].t; });
      var id = ids[0], f = falling[id], it = state.items[id], v = objs[id];
      phys.world.removeBody(f.body); delete falling[id];
      if (it && v) landed(it, v.obj.position.clone(), v.obj.quaternion.clone());
    }
    function hitBy(id, f, e){   // something falling touched something
      var o = e.body, imp = 0;
      try { imp = Math.abs(e.contact.getImpactVelocityAlongNormal()); } catch (er){}
      if (o.hpGuest !== undefined){
        if (f.thrown && !f.hit){ f.hit = true; if (o.hpGuest && act('hit', o.hpGuest)){ mp.sayTo = f.by && mp.players[f.by] ? f.by : null; say('Hey! Watch it!'); mp.sayTo = null; } }
        return;
      }
      if (!f.knocked && imp >= RULES.carry.landSound){ f.knocked = true; knockSound(Math.min(1, imp / 6) * Math.max(0.15, nearChef(state.items[id], 12))); heard('land'); mpSound('knock', state.items[id], Math.min(1, imp / 6)); }
      if (f.thrown && Math.abs(e.contact.ni.y) > 0.7) f.settle = true;   // (on something flat: it does not slide far)
    }
    // where it would land if thrown now: the same flight, without what it might hit on the way
    function preview(c, dir){
      var it = carried(), v = it && objs[it.id]; if (!v) return null;
      TH.box.setFromObject(v.obj); TH.box.getCenter(TH.p);
      var half = (TH.box.max.y - TH.box.min.y) / 2, vel = throwVel(dir || throwDir(), c), dt = 1 / 60, damp = Math.pow(1 - 0.05, dt);
      TH.v.set(vel[0], vel[1], vel[2]);
      var obs = ctx.getObstacles ? ctx.getObstacles() : [];
      for (var i = 0; i < 180; i++){
        TH.v.y -= 9.82 * dt; TH.v.multiplyScalar(damp);
        var nx = TH.p.x + TH.v.x * dt, ny = TH.p.y + TH.v.y * dt, nz = TH.p.z + TH.v.z * dt, ground = 0, wall = nz > FRONT_WALL;
        for (var k = 0; k < obs.length; k++){
          var b = obs[k], top = b.top || 0;
          if (nx < b.minX || nx > b.maxX || nz < b.minZ || nz > b.maxZ) continue;
          if (top <= TH.p.y - half + 0.02) ground = Math.max(ground, top); else wall = true;
        }
        if (wall) return [TH.p.x, groundAt(TH.p.x, TH.p.z, TH.p.y - half), TH.p.z];
        TH.p.set(nx, ny, nz);
        if (ny - half <= ground) return [nx, ground, nz];
      }
      return [TH.p.x, groundAt(TH.p.x, TH.p.z, TH.p.y), TH.p.z];
    }
    function groundAt(x, z, below){
      var g = 0, obs = ctx.getObstacles ? ctx.getObstacles() : [];
      for (var k = 0; k < obs.length; k++){ var b = obs[k], t = b.top || 0; if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && t <= below + 0.02) g = Math.max(g, t); }
      return g;
    }
    function showMarker(){
      if (!charge || !carried()){ if (marker) marker.visible = false; return; }
      var p = preview(chargeNow()); if (!p) return;
      if (!marker){
        marker = new T.Mesh(new T.RingGeometry(0.1, 0.125, 32), new T.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
        marker.rotation.x = -Math.PI / 2; marker.renderOrder = 5; root.add(marker);
      }
      marker.position.set(p[0], p[1] + 0.012, p[2]); marker.visible = true;
    }
    function stepThrow(dt){
      throwClock += dt;
      var it = carried();
      if (charge && (busyHands() || !canThrow(it))) cancelCharge();
      if (charge) charge.t += dt;
      showMarker();
      var now = it && !HOME[it.kind] && it.at === 'hand' ? it.id : heldProp ? 'p:' + heldProp.key : null;   // (picked up with the mouse: a soft knock)
      if (now !== null && now !== lastCarried){ pickSound(); heard('pick'); }
      lastCarried = now;
    }
    window.addEventListener('mousedown', function(e){ if (e.button === 2 && document.pointerLockElement) startCharge(); });
    window.addEventListener('mouseup', function(e){ if (e.button === 2) releaseCharge(); });
    if (play.extraRing) play.extraRing(function(){ return charge ? chargeNow() : null; });
    function pickSound(){
      var A = sound(); if (!A) return;
      try {
        var t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.06);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t + 0.07);
      } catch (e) { /* no sound then */ }
    }
    function throwSound(c){
      var A = sound(); if (!A) return;
      try {
        var t = A.currentTime, n = Math.floor(A.sampleRate * 0.18), buf = A.createBuffer(1, n, A.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++){ var u = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * u); }
        var src = A.createBufferSource(); src.buffer = buf;
        var flt = A.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = 1.2; flt.frequency.setValueAtTime(700, t); flt.frequency.exponentialRampToValueAtTime(1800, t + 0.18);
        var gn = A.createGain(); gn.gain.value = 0.12 + 0.25 * c;
        src.connect(flt); flt.connect(gn); gn.connect(sfxOut()); src.start(t);
      } catch (e) { /* no sound then */ }
    }
    // ---------- what falling things meet: things lying about, the guests and the staff ----------------
    var resting = { sig: '', bodies: [] }, figures = {}, FIG = [];   // figures: key -> body (while something thrown flies)
    var RESTING_AT = { surface: true, board: true, pass: true, table: true, dock: true };
    function syncResting(){
      var near = [], ids = Object.keys(falling);
      if (ids.length) Object.keys(state.items).forEach(function(id){
        var o = state.items[id], v = objs[id]; if (!RESTING_AT[o.at] || !v || !v.obj.parent || !num(o.x) || !num(o.z)) return;
        if (ids.some(function(fid){ var p = falling[fid].body.position; return Math.hypot(p.x - o.x, p.z - o.z) < 3; })) near.push(id + '@' + o.x.toFixed(2) + ',' + (num(o.y) ? o.y : 0).toFixed(2) + ',' + o.z.toFixed(2));
      });
      var sig = near.join('|'); if (sig === resting.sig) return;
      resting.sig = sig;
      resting.bodies.forEach(function(b){ phys.world.removeBody(b); }); resting.bodies = [];
      var C = phys.C, bx = new T.Box3(), sz = V(), md = V();
      near.forEach(function(k){
        var v = objs[k.split('@')[0]]; v.obj.updateMatrixWorld(true); bx.setFromObject(v.obj); if (bx.isEmpty()) return;
        bx.getSize(sz); bx.getCenter(md);
        var b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(Math.max(0.02, sz.x / 2), Math.max(0.02, sz.y / 2), Math.max(0.02, sz.z / 2))) });
        b.position.set(md.x, md.y, md.z); phys.world.addBody(b); resting.bodies.push(b);
      });
    }
    function syncFigures(on){
      var want = {};
      if (on){
        state.guests.forEach(function(g, gi){ var v = views[g.id]; if (g.phase !== 'away' && v && v.info.group && v.info.group.visible !== false) want['g:' + g.id] = { p: v.info.group.getWorldPosition(FIG[gi] || (FIG[gi] = V())), id: g.id }; });
        [['w', ctx.getWaiter], ['c', ctx.getCleaner]].forEach(function(s){ var a = s[1] && s[1](); if (a && a.ready() && (!a.shown || a.shown()) && a.pos()) want[s[0]] = { p: a.pos(), id: '' }; });
      }
      Object.keys(figures).forEach(function(k){ if (!want[k]){ phys.world.removeBody(figures[k]); delete figures[k]; } });
      Object.keys(want).forEach(function(k){
        var b = figures[k];
        if (!b){ b = figures[k] = new phys.C.Body({ mass: 0, shape: new phys.C.Box(new phys.C.Vec3(0.25, 0.85, 0.25)) }); b.hpGuest = want[k].id; phys.world.addBody(b); }
        b.position.set(want[k].p.x, 0.85, want[k].p.z);
      });
    }
    // a decor thing let fall the same way (props: key -> the same as falling, for the decor)
    var propFalling = {};
    function propFall(m, from){
      var P = physics(), obj = m.holder, home = propHome();
      obj.updateMatrixWorld(true);
      var wp = obj.getWorldPosition(V()), wq = obj.getWorldQuaternion(new T.Quaternion());
      home.add(obj); obj.position.copy(home.worldToLocal(wp.clone())); obj.quaternion.copy(wq);   // (the decor's own group stands at the origin, unturned)
      if (!P){ putProp(m, V(wp.x, 0, wp.z), new T.Quaternion()); return; }
      syncStatics();
      var box = new T.Box3().setFromObject(obj), size = box.getSize(V()), mid = box.getCenter(V()), C = P.C;
      var body = new C.Body({ mass: 1, shape: new C.Box(new C.Vec3(Math.max(0.02, size.x / 2), Math.max(0.02, size.y / 2), Math.max(0.02, size.z / 2))), linearDamping: 0.05, angularDamping: 0.25, fixedRotation: !!m.upright });
      body.position.set(mid.x, mid.y, mid.z); body.sleepSpeedLimit = 0.12; body.sleepTimeLimit = 0.35;
      P.world.addBody(body);
      propFalling[m.key] = { m: m, body: body, off: wp.clone().sub(mid), q: wq.clone(), t: 0 };
    }
    function stepPropFalling(dt){
      var keys = Object.keys(propFalling); if (!keys.length || !phys) return;
      if (!Object.keys(falling).length) phys.world.step(1 / 60, dt, 4);   // (stepFalling steps it otherwise)
      keys.forEach(function(k){
        var f = propFalling[k], b = f.body, iq = b.interpolatedQuaternion, ip = b.interpolatedPosition, bq = new T.Quaternion(iq.x, iq.y, iq.z, iq.w);
        var p = V(ip.x, ip.y, ip.z).add(f.off.clone().applyQuaternion(bq)), q = bq.clone().multiply(f.q);
        f.m.holder.position.copy(p); f.m.holder.quaternion.copy(q);
        f.t += dt;
        if (b.sleepState === phys.C.Body.SLEEPING || f.t > 5 || p.y < -2){ phys.world.removeBody(b); delete propFalling[k]; putProp(f.m, V(p.x, Math.max(0, p.y), p.z), q); }
      });
    }
    function propHome(){ var ms = ctx.getMovables(); return ms.length && ms[0].holder.parent && ms[0].holder.parent !== play.root ? ms[0].holder.parent : (propHome.g || (propHome.g = ms.length ? ms[0].home : root)); }
    // a decor thing put somewhere: there, its box (if it has one) moved along, remembered in the game
    function putProp(m, p, q){
      var home = m.home || propHome();
      if (m.kitchenTop && (p.x < 3.95 || p.y < 0.6) && m.lastGood){   // (it belongs on a table in the kitchen)
        p = m.lastGood.p.clone(); q = m.lastGood.q.clone(); say('That belongs on a table in the kitchen \u2013 it went back');
      }
      if (m.holder.parent !== home) home.add(m.holder);
      m.holder.position.copy(p); m.holder.quaternion.copy(q);
      state.props[m.key] = { x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), q: [q.x, q.y, q.z, q.w].map(function(n){ return +n.toFixed(4); }) };
      boxAlong(m);
      m.lastGood = { p: p.clone(), q: q.clone() };
      if (m.onPut) m.onPut();   // (what it is used for: there now)
      if (mp.role === 'client' && mp.live) mpSend(null, { t: 'prop', key: m.key, p: [r3(p.x), r3(p.y), r3(p.z)], q: [q.x, q.y, q.z, q.w].map(function(n){ return Math.round(n * 1e4) / 1e4; }) });
    }
    function boxAlong(m){
      if (!m.box) return;
      if (!m.half) m.half = { x: (m.box.maxX - m.box.minX) / 2, z: (m.box.maxZ - m.box.minZ) / 2, yaw: 0 };
      var yaw = new T.Euler().setFromQuaternion(m.holder.quaternion, 'YXZ').y, o = m.boxOff || { x: 0, z: 0 };
      var turned = Math.abs(Math.sin(yaw - (m.half.yaw || 0))) > 0.7;   // (about a quarter turn from how it stood: the box turns too)
      var hx = turned ? m.half.z : m.half.x, hz = turned ? m.half.x : m.half.z, p = m.holder.position;
      var cx = p.x + o.x * Math.cos(yaw) + o.z * Math.sin(yaw), cz = p.z - o.x * Math.sin(yaw) + o.z * Math.cos(yaw);   // (its box's middle, turned with it)
      m.box.minX = cx - hx; m.box.maxX = cx + hx; m.box.minZ = cz - hz; m.box.maxZ = cz + hz;
    }
    // the saved places, put into effect once (and again after loading)
    var propsShown = null, propsCount = 0;
    function showProps(){
      var ms = ctx.getMovables ? ctx.getMovables() : [];
      ms.forEach(function(m){ if (!m.home && m.holder.parent && m.holder.parent !== play.root) m.home = m.holder.parent; });
      if (propsShown === state.props && propsCount === ms.length) return;   // (also again when more things became movable: the kitchen's, once it is built)
      propsShown = state.props; propsCount = ms.length;
      ms.forEach(function(m){
        var s = state.props[m.key]; if (!s || m === heldProp || m === movingProp) return;
        if (m.holder.parent !== m.home && m.home) m.home.add(m.holder);
        m.holder.position.set(s.x, s.y, s.z); m.holder.quaternion.fromArray(s.q); boxAlong(m);
        if (m.onPut) m.onPut();
      });
    }
    var WALL_PICTURE = { fish: true, antlers: true, chalkboard: true };
    var heldProp = null, movingProp = null, movingTable = null;   // movingTable: { i, x, z, ok, half, from, boxes (what its boxes were) }
    var frameLists = { at: -1 };
    function lists(){   // (this frame's tables, chairs and the seats in use)
      if (frameLists.at !== frameNo){
        var busy = {};
        state.guests.forEach(function(g){ if (g.phase !== 'away' && num(g.seat)) busy[g.seat] = true; });
        Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (o.at === 'table' && num(o.seat)) busy[o.seat] = true; });
        frameLists = { at: frameNo, tables: ctx.tables ? ctx.tables.list() : [], chairs: ctx.tables && ctx.tables.chairs ? ctx.tables.chairs() : [], busy: busy };
      }
      return frameLists;
    }
    function listsChanged(){ frameLists.at = -1; }
    function seatBusy(k){ return !!lists().busy[k]; }
    function tableBusy(t){ return lists().chairs.some(function(c){ return c.table === t.i && seatBusy(c.k); }); }
    function startTable(t){
      if (carried() || heldProp || movingProp || movingTable) return;
      if (tableBusy(t)){ say('Not while guests are at this table'); return; }
      if (job){ say('Wait until the waiter is back at the bar'); return; }
      var own = t.boxes.slice(0, 1).concat(ctx.tables.chairs().filter(function(c){ return c.table === t.i; }).reduce(function(a, c){ return a.concat(c.boxes); }, []));
      movingTable = { i: t.i, x: t.x, z: t.z, rot: t.rot || 0, ok: false, half: t.half, from: { x: t.x, z: t.z, rot: t.rot || 0 },
                      boxes: own.map(function(b){ var w = { b: b, minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ }; b.minX = b.maxX = b.minZ = b.maxZ = 999; return w; }) };   // (not in its own way)
    }
    function stepTable(){
      var m = movingTable; if (!m) return;
      var me = ctx.getChef(), f = V(Math.sin(me.rotation.y), 0, Math.cos(me.rotation.y));
      var quarter = Math.abs(Math.round(m.rot / (Math.PI / 2))) % 2 === 1, hx = quarter ? m.half.z : m.half.x, hz = quarter ? m.half.x : m.half.z;
      var dist = 0.8 + Math.max(hx, hz) + 0.2;
      m.x = me.position.x + f.x * dist; m.z = me.position.z + f.z * dist;
      var wx = hx + 0.15, wz = hz + 0.15;   // (a little room around it)
      m.ok = ctx.boxFree(m.x - wx, m.x + wx, m.z - wz, m.z + wz) && !onStaffPlace(m.x, m.z, hx, hz) &&
             !Object.keys(state.items).some(function(id){ var o = state.items[id]; return o.at === 'surface' && o.y < 0.3 && Math.abs(o.x - m.x) < hx && Math.abs(o.z - m.z) < hz; }) &&
             m.x - hx > -10 && m.x + hx < 2.05 && m.z - hz > -9.9 && m.z + hz < 8.1 &&
             (m.x + wx < -5.9 || m.x - wx > -4.75) &&   // (the guests' aisle by the tables stays free)
             ctx.tables.places(m.i, m.x, m.z, m.rot).every(function(p){   // (and every chair it carries has room, inside the room, off the ways)
               return ctx.boxFree(p.x - 0.15, p.x + 0.15, p.z - 0.15, p.z + 0.15) && p.x > -9.8 && p.x < 2.05 && p.z > -9.8 && p.z < 8.1 && (p.x < -5.9 || p.x > -4.75);
             });   // (in the dining room, not on the waiter's way along the bar or the guests' along the front wall)
      ctx.tables.preview(m.i, m.x, m.z, m.rot);   // (the table and its chairs where they would go)
      if (!m.obj){ var tl0 = lists().tables[m.i]; m.obj = tl0 && tl0.obj; }
      if (m.obj) showRoom(m.obj, m.ok);
    }
    function putTable(cancel){
      var m = movingTable; if (!m || (!m.ok && !cancel)) return;
      if (!cancel && job){ cancel = true; say('The waiter is on his way \u2013 the table stays where it was'); }
      movingTable = null;
      m.boxes.forEach(function(w){ w.b.minX = w.minX; w.b.maxX = w.maxX; w.b.minZ = w.minZ; w.b.maxZ = w.maxZ; });   // (back where they were: moveTableSet moves them along)
      ctx.tables.unpreview(m.i);
      var tl = ctx.tables.list()[m.i]; if (tl) showRoom(tl.obj, true);
      if (cancel) return;
      if (!tableTo(m.i, m.x, m.z, true, m.rot)) say('A guest is on the way to it \u2013 the table stays where it was');
      else if (mp.role === 'client' && mp.live) mpSend(null, { t: 'table', i: m.i, x: r3(m.x), z: r3(m.z), rot: r3(m.rot || 0) });
    }
    // a table put somewhere: its chairs, and what lies on it or belongs to it, go along
    function tableTo(i, x, z, along, rot){
      var tl = ctx.tables.list()[i]; if (!tl) return false;
      if (rot === undefined) rot = tl.rot || 0;
      var dr = rot - (tl.rot || 0), co = Math.cos(dr), si = Math.sin(dr);
      function moved(px, pz){ var rx = px - tl.x, rz = pz - tl.z; return { x: x + rx * co + rz * si, z: z - rx * si + rz * co }; }   // (with the table: shifted and turned about its middle)
      var at = function(px, pz){ var a = -(tl.rot || 0), lx = (px - tl.x) * Math.cos(a) + (pz - tl.z) * Math.sin(a), lz = -(px - tl.x) * Math.sin(a) + (pz - tl.z) * Math.cos(a);
                                 return Math.abs(lx) < tl.info.halfX + 0.1 && Math.abs(lz) < tl.info.halfZ + 0.1; };   // (on the table top)
      var mine = ctx.tables.chairs().filter(function(c){ return c.table === i; }).map(function(c){ return c.k; });
      if (!ctx.tables.move(i, x, z, rot)) return false;
      listsChanged();
      state.tables[i] = { x: +x.toFixed(3), z: +z.toFixed(3), rot: +rot.toFixed(4) };
      if (along) mine.forEach(function(k){ var s = state.chairs[k]; if (s){ var p = moved(s.x, s.z); s.x = +p.x.toFixed(3); s.z = +p.z.toFixed(3); s.rot = +(s.rot + dr).toFixed(4); } });
      tableViews();
      if (!along) return true;
      Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (num(o.x) && num(o.z) && (o.at === 'table' || o.at === 'surface') && at(o.x, o.z) && o.y > 0.5){ var p = moved(o.x, o.z); o.x = p.x; o.z = p.z; if (objs[id]) objs[id].placed = false; } });
      state.spills.forEach(function(s){ if (at(s.x, s.z)){ var p = moved(s.x, s.z); s.x = p.x; s.z = p.z; if (spillMeshes[s.id]){ spillMeshes[s.id].position.x = p.x; spillMeshes[s.id].position.z = p.z; } } });
      (ctx.getMovables ? ctx.getMovables() : []).forEach(function(mv){
        var p0 = mv.holder.position; if (mv.big || !at(p0.x, p0.z) || p0.y < 0.5) return;
        var p = moved(p0.x, p0.z), q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), dr).multiply(mv.holder.quaternion);
        putProp(mv, V(p.x, p0.y, p.z), q);
      });
      return true;
    }
    var movingChair = null;   // { k, t (its table), x, z, rot, ok, from, boxes }
    function startChair(c){
      if (carried() || heldProp || movingProp || movingTable || movingChair) return;
      if (seatBusy(c.k)){ say('Somebody sits there'); return; }
      if (job){ say('Wait until the waiter is back at the bar'); return; }
      movingChair = { k: c.k, x: c.x, z: c.z, rot: c.rot, ok: false, obj: c.obj, size: c.size, from: { x: c.x, z: c.z, rot: c.rot },
                      boxes: c.boxes.map(function(b){ var w = { b: b, minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ }; b.minX = b.maxX = b.minZ = b.maxZ = 999; return w; }) };
    }
    function stepChair(){
      var m = movingChair; if (!m) return;
      var me = ctx.getChef(), f = V(Math.sin(me.rotation.y), 0, Math.cos(me.rotation.y));
      m.x = me.position.x + f.x * 1.0; m.z = me.position.z + f.z * 1.0;
      var r0 = Math.max(m.size.x, m.size.z) / 2 - 0.12;   // (its middle part: a chair may be pushed in under a table)
      m.ok = ctx.boxFree(m.x - r0, m.x + r0, m.z - r0, m.z + r0) && !onStaffPlace(m.x, m.z, r0, r0) && m.x > -9.9 && m.x < 2.05 && m.z > -9.8 && m.z < 8.1 && (m.x + r0 < -5.9 || m.x - r0 > -4.75);   // (not on the guests' ways)
      m.obj.position.set(m.x, 0, m.z); m.obj.rotation.y = m.rot; showRoom(m.obj, m.ok);
    }
    function putChair(cancel){
      var m = movingChair; if (!m) return;
      if (!cancel && job){ cancel = true; say('The waiter is on his way \u2013 the chair stays where it was'); }
      movingChair = null;
      m.boxes.forEach(function(w){ w.b.minX = w.minX; w.b.maxX = w.maxX; w.b.minZ = w.minZ; w.b.maxZ = w.maxZ; });
      m.obj.position.set(m.from.x, 0, m.from.z); m.obj.rotation.y = m.from.rot; showRoom(m.obj, true);
      if (cancel || !m.ok) return;
      if (ctx.tables.moveChair(m.k, m.x, m.z, m.rot)){ listsChanged(); if (mp.role === 'client' && mp.live) mpSend(null, { t: 'chair', k: m.k, x: r3(m.x), z: r3(m.z), rot: r3(m.rot || 0) }); state.chairs[m.k] = { x: +m.x.toFixed(3), z: +m.z.toFixed(3), rot: +m.rot.toFixed(4) }; tableViews(); }
      else say('A guest is on the way to it \u2013 the chair stays where it was');
    }
    function tableViews(){   // (where a guest's bowl goes: at the table where his chair is now)
      Object.keys(views).forEach(function(id){ var v = views[id]; if (v.info.spot.table) v.bowlAt = bowlSpot(v.info.spot); });
    }
    var tablesShown = null;
    function showTables(){
      if (!ctx.tables || tablesShown === state.tables || !ctx.tables.list().length || movingTable || movingChair) return;
      if (state.guests.some(function(g){ return g.phase !== 'away'; }) && tablesShown !== null) return;
      if (frameNo - (showTables.tried || -99) < 30) return;   // (a try every half second or so)
      showTables.tried = frameNo;
      var allThere = true;
      Object.keys(state.tables).forEach(function(i){ var s = state.tables[i]; if (!tableTo(+i, s.x, s.z, false, s.rot || 0)) allThere = false; });
      Object.keys(state.chairs).forEach(function(k){ var s = state.chairs[k]; if (!ctx.tables.moveChair(+k, s.x, s.z, s.rot)) allThere = false; });
      tableViews();
      if (allThere) tablesShown = state.tables;
    }
    // something held with the mouse button floats in front of the view: further up when he looks up, over the pot when
    // he looks at it (a little in front of the eyes, at least above the floor); jump: put there at once (just picked up)
    var FLOAT = { dist: 0.95, ease: 16 }, floatDir = V(), floatTo = V();
    // how far along a ray from the eye the first furniture box (or the floor) is
    var SH = { p: [0, 0, 0], dv: [0, 0, 0], lo: [0, 0, 0], hi: [0, 0, 0] };
    function sightHit(o, dir){
      var best = dir.y < -1e-4 ? -o.y / dir.y : dir.y > 1e-4 ? (3.85 - o.y) / dir.y : 1e9;   // (the floor, the ceiling)
      if (dir.z > 1e-4) best = Math.min(best, (9.9 - o.z) / dir.z);   // (the front wall has no box)
      var p = SH.p, dv = SH.dv, lo = SH.lo, hi = SH.hi;
      p[0] = o.x; p[1] = o.y; p[2] = o.z; dv[0] = dir.x; dv[1] = dir.y; dv[2] = dir.z;
      (ctx.getObstacles ? ctx.getObstacles() : []).forEach(function(b){
        var t0 = 0, t1 = best; lo[0] = b.minX; lo[1] = 0; lo[2] = b.minZ; hi[0] = b.maxX; hi[1] = b.top || 0; hi[2] = b.maxZ;
        for (var k = 0; k < 3; k++){
          if (Math.abs(dv[k]) < 1e-6){ if (p[k] < lo[k] || p[k] > hi[k]) return; continue; }
          var a = (lo[k] - p[k]) / dv[k], c = (hi[k] - p[k]) / dv[k]; if (a > c){ var s = a; a = c; c = s; }
          t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return;
        }
        if (t0 > 0.05 && t0 < best) best = t0;
      });
      return best;
    }
    var floatHead = new T.Vector3(), floatWay = new T.Vector3();
    function floatAt(obj, dt, jump){
      camera.getWorldDirection(floatDir);
      if (!(obj.userData.floatR > 0)){   // (its size and where its middle is from its origin, measured once unturned)
        var q0 = obj.quaternion.clone(); obj.quaternion.identity(); obj.updateMatrixWorld(true);
        var box = new T.Box3().setFromObject(obj);
        obj.userData.floatR = box.isEmpty() ? 0.1 : Math.min(0.45, box.getSize(V()).length() / 2);
        obj.userData.floatOff = box.isEmpty() ? V() : obj.position.clone().sub(box.getCenter(V()));
        obj.quaternion.copy(q0);
      }
      var r0 = obj.userData.floatR;
      // (not into what he looks at: it stops just in front of the first box or the floor on the way)
      var d = Math.min(FLOAT.dist + r0, Math.max(0.3, sightHit(camera.position, floatDir) - r0 * 0.9));
      floatTo.copy(camera.position).addScaledVector(floatDir, d);
      var meF = ctx.getChef && ctx.getChef();
      if (meF){   // (the camera is ahead of him: at a wall it is on the wall, and the thing would be behind it)
        floatHead.set(meF.position.x, camera.position.y, meF.position.z); floatWay.copy(camera.position).sub(floatHead);
        var wayL = floatWay.length();
        if (wayL > 0.05){
          floatWay.multiplyScalar(1 / wayL);
          var free = sightHit(floatHead, floatWay);
          var lim = Math.max(0.12, free - r0 * 0.9 - 0.03), far = (floatTo.x - floatHead.x) * floatWay.x + (floatTo.z - floatHead.z) * floatWay.z;
          if (free < wayL + r0 + 0.05 && far > lim){ floatTo.x += floatWay.x * (lim - far); floatTo.z += floatWay.z * (lim - far); }   // (only as far back as needed, at the height it was)
        }
      }
      floatTo.y = Math.max(floatTo.y, 0.05 + r0 * 0.5);
      var yaw0 = Math.atan2(floatDir.x, floatDir.z);
      floatTo.add(obj.userData.floatOff.clone().applyAxisAngle(V(0, 1, 0), yaw0 + (obj.userData.wheelTurn || 0)));   // (its middle goes there, not its foot)
      if (jump) obj.position.copy(floatTo); else obj.position.lerp(floatTo, 1 - Math.exp(-FLOAT.ease * dt));
      var yaw = Math.atan2(floatDir.x, floatDir.z) + (obj.userData.wheelTurn || 0);   // (turned further with the mouse wheel)
      obj.quaternion.setFromEuler(new T.Euler(0, yaw, 0));
    }
    var PROP_NAME = { radiator: 'radiator', fish: 'mounted fish', antlers: 'antlers', chalkboard: 'chalkboard', boughtcandle: 'candle', boughtplant: 'plant',
                      k_crate: 'crate', k_storecrate: 'crate', k_bowls: 'stack of bowls', k_board: 'chopping block', k_sink: 'sink', k_fridge: 'fridge', k_shelfjars: 'shelf with jars', k_shelfveg: 'vegetable shelf', filing_cabinet: 'filing cabinet', office_shelf: 'office shelf', storage_rack: 'storage rack', boxes: 'boxes', sacks: 'sacks', cleaning_shelf: 'cleaning shelf', mop_bucket: 'mop bucket', brooms: 'brooms', umbrellastand: 'umbrella stand', slotmachine: 'slot machine', fridge: 'old fridge', plant: 'plant', coatrack: 'coat rack', wetsign: 'wet floor sign', crates: 'beer crates',
                      register: 'cash register', trophies: 'trophy', dogfigure: 'china dog', condiments: 'condiments', candlebottle: 'candle' };
    function propName(m){ return PROP_NAME[m.name] || m.name; }
    function grabProp(m){
      if (carried() || heldProp || movingProp) return;
      if (!m.home) m.home = m.holder.parent;
      if (!m.lastGood){ m.holder.updateMatrixWorld(true); m.lastGood = { p: m.holder.position.clone(), q: m.holder.quaternion.clone() }; }
      heldProp = m; m.floatJump = true; m.holder.userData.floatR = 0; m.holder.userData.wheelTurn = WALL_PICTURE[m.name] ? Math.PI : 0;   // (a picture off the wall: its front toward him)
      if (m.box){ if (!m.half) m.half = { x: (m.box.maxX - m.box.minX) / 2, z: (m.box.maxZ - m.box.minZ) / 2, yaw: 0 }; m.boxWas = { minX: m.box.minX, maxX: m.box.maxX, minZ: m.box.minZ, maxZ: m.box.maxZ }; m.box.minX = m.box.maxX = m.box.minZ = m.box.maxZ = 999; }   // (boxAlong puts it where it lands)
      m.holder.visible = true;   // (it floats in front of the view: showProps / floatAt)
    }
    function dropProp(){
      var m = heldProp; if (!m) return;
      heldProp = null;
      m.holder.updateMatrixWorld(true);
      var wp = m.holder.getWorldPosition(V()), wq = m.holder.getWorldQuaternion(new T.Quaternion());
      play.setCarry(null); shown.carry = null;
      var home = m.home || propHome(); home.add(m.holder); m.holder.position.copy(home.worldToLocal(wp)); m.holder.quaternion.copy(wq); m.holder.visible = true;
      propFall(m);
    }
    // a big thing: picked up with E, it follows the view on the floor; E puts it down where there is room, F turns it
    function startMoving(m){
      if (carried() || heldProp || movingProp) return;
      if (!m.home) m.home = m.holder.parent;
      movingProp = m; movingProp.rot = new T.Euler().setFromQuaternion(m.holder.quaternion, 'YXZ').y; movingProp.ok = false;
      if (m.quarter) movingProp.rot = Math.round(movingProp.rot / (Math.PI / 2)) * (Math.PI / 2);
      m.homePos = m.holder.position.clone(); m.homeQ = m.holder.quaternion.clone();   // (to go back to if there is no room where it is let go)
      if (m.box){ m.boxWas = { minX: m.box.minX, maxX: m.box.maxX, minZ: m.box.minZ, maxZ: m.box.maxZ }; if (!m.half) m.half = { x: (m.box.maxX - m.box.minX) / 2, z: (m.box.maxZ - m.box.minZ) / 2, yaw: 0 }; m.box.minX = m.box.maxX = m.box.minZ = m.box.maxZ = 999; }   // (not in its own way)
    }
    // a carried big thing shows red where it cannot stand (its materials copied once, so nothing else turns red)
    var BAD = new T.Color(0.55, 0.06, 0.03);
    function showRoom(obj, ok){
      if (!obj || (obj.userData.roomOk !== false) === ok) return;   // (never tinted counts as fine: nothing to copy then)
      obj.userData.roomOk = ok;
      obj.traverse(function(o){
        if (!o.isMesh || !o.material || o.userData.hull) return;
        if (!o.userData.ownMat){ o.material = Array.isArray(o.material) ? o.material.map(function(mm){ return mm.clone(); }) : o.material.clone(); o.userData.ownMat = true; }
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function(mm){
          if (!mm.emissive) return;
          if (!mm.userData.em0) mm.userData.em0 = mm.emissive.clone();
          mm.emissive.copy(ok ? mm.userData.em0 : BAD);
        });
      });
    }
    function stepMoving(){
      var m = movingProp; if (!m) return;
      var me = ctx.getChef(), f = V(Math.sin(me.rotation.y), 0, Math.cos(me.rotation.y));
      var half = m.half || { x: 0.3, z: 0.3 }, turned = Math.abs(Math.sin(m.rot - (half.yaw || 0))) > 0.7, hx = turned ? half.z : half.x, hz = turned ? half.x : half.z;
      var dist = 0.6 + Math.max(hx, hz) + 0.35, x = me.position.x + f.x * dist, z = me.position.z + f.z * dist;
      m.holder.position.set(x, 0, z); m.holder.quaternion.setFromEuler(new T.Euler(0, m.rot, 0));
      var bo = m.boxOff || { x: 0, z: 0 }, cr = Math.cos(m.rot), sr = Math.sin(m.rot), hx0 = x, hz0 = z;   // (where it is held; its box's middle below)
      x = hx0 + bo.x * cr + bo.z * sr; z = hz0 - bo.x * sr + bo.z * cr;
      m.ok = ctx.boxFree(x - hx, x + hx, z - hz, z + hz) && Math.hypot(x - me.position.x, z - me.position.z) > 0.4;
      if (/^k_(shelf|island)/.test(m.key)){   // (a kitchen shelf: in the kitchen, not in front of what is used there)
        var k = ctx.getKitchen() || {};
        m.ok = m.ok && x - hx > 4.0 && z - hz > -10 && z + hz < 10 &&
               [k.sinkAt, k.fridgeAt, k.potAt, k.potAt2].every(function(p){ return !p || Math.hypot(p.x - x, p.z - z) > (/^k_island/.test(m.key) ? 1.1 + Math.max(hx, hz) : 1.4); });   // (the table: by its size)
      } else if (/^k_/.test(m.key)) m.ok = m.ok && x - hx > 3.95;   // (the kitchen's things stay behind the bar: in the kitchen or the back rooms)
      else {   // (the dining room: the waiter's lane along the bar and the staff's places stay free)
        var Wp = ctx.getWaiter && ctx.getWaiter().place, Cp = ctx.getCleaner && ctx.getCleaner().place;
        if (Wp && Math.abs(x - Wp.lane) < 0.05 + hx && z + hz > -7 && z - hz < 9.95) m.ok = false;
        if (Wp && Wp.home && Math.hypot(x - Wp.home.x, z - Wp.home.z) < 0.45 + Math.max(hx, hz)) m.ok = false;
        if (x + hx > -5.9 && x - hx < -4.75 && z + hz > -8.2 && z - hz < 8.4) m.ok = false;   // (the guests' aisle by the tables)
        if (z + hz > 8.4 && z - hz < 9.3 && x - hx < 2.5 && x + hx > -6) m.ok = false;        // (their way along the front wall)
        if (Cp && Cp.home && Math.hypot(x - Cp.home.x, z - Cp.home.z) < 0.8 + Math.max(hx, hz)) m.ok = false;
        if (ctx.getCleaner && ctx.getCleaner().ready() && ctx.getCleaner().shown()){ var cpos = ctx.getCleaner().pos(); if (Math.abs(cpos.x - x) < hx + 0.35 && Math.abs(cpos.z - z) < hz + 0.35) m.ok = false; }   // (not onto the cleaner)
      }
      if (m.ok && m.spotFor){   // (the sink, the fridge: one must be able to stand where they are used, away from the range)
        var sp = m.spotFor(hx0, hz0, m.rot), k2 = ctx.getKitchen() || {};
        m.ok = !!sp && ctx.floorFree(sp.x, sp.z, 0.3) && [k2.potAt, k2.potAt2].every(function(p){ return !p || Math.hypot(p.x - x, p.z - z) > 1.3; });
      }
      showRoom(m.holder, m.ok);
    }
    function cancelMoving(){   // back where it stood
      var m = movingProp; if (!m) return;
      movingProp = null; showRoom(m.holder, true);
      var s = state.props[m.key];
      if (m.box && m.boxWas){ m.box.minX = m.boxWas.minX; m.box.maxX = m.boxWas.maxX; m.box.minZ = m.boxWas.minZ; m.box.maxZ = m.boxWas.maxZ; }
      if (s){ m.holder.position.set(s.x, s.y, s.z); m.holder.quaternion.fromArray(s.q); boxAlong(m); }
      else if (m.homePos){ m.holder.position.copy(m.homePos); m.holder.quaternion.copy(m.homeQ); if (m.box && m.boxWas) boxAlong(m); }
    }
    function putMoving(){
      var m = movingProp; if (!m || !m.ok) return;
      movingProp = null; showRoom(m.holder, true);
      if (m.box && m.boxWas){ m.box.minX = 0; }   // (boxAlong sets it where it now stands)
      putProp(m, m.holder.position.clone(), m.holder.quaternion.clone());
    }
    var spillTex = null, spillMeshes = {};
    function stepFalling(dt){
      var ids = Object.keys(falling);
      if (!ids.length || !phys){ if (phys && (resting.bodies.length || Object.keys(figures).length)){ syncResting(); syncFigures(false); } return; }
      var thrown = ids.some(function(id){ return falling[id].thrown; });
      syncResting(); syncFigures(thrown);
      if (thrown) phys.world.step(1 / 120, dt, 8); else phys.world.step(1 / 60, dt, 4);   // (thrown: finer steps, so nothing flies through a table)
      ids.forEach(function(id){ var f = falling[id]; if (f && f.settle && !f.settled){ f.settled = true; f.body.linearDamping = 0.6; f.body.angularDamping = 0.9; } });
      ids.forEach(function(id){
        var f = falling[id], it = state.items[id], v = objs[id];
        if (!it || it.at !== 'falling'){ phys.world.removeBody(f.body); delete falling[id]; return; }
        var b = f.body, iq = b.interpolatedQuaternion, ip = b.interpolatedPosition, bq = new T.Quaternion(iq.x, iq.y, iq.z, iq.w);   // (between two physics steps: smooth on any screen)
        var p = V(ip.x, ip.y, ip.z).add(f.off.clone().applyQuaternion(bq)), q = bq.clone().multiply(f.q);
        if (v){ v.obj.position.copy(p); v.obj.quaternion.copy(q); }
        it.x = p.x; it.y = p.y; it.z = p.z;
        f.t += dt;
        if (b.sleepState === phys.C.Body.SLEEPING || f.t > 5 || p.y < -2){   // lying still: put down there (or where it is caught)
          phys.world.removeBody(b); delete falling[id];
          mp.sayTo = f.by && mp.players[f.by] ? f.by : null;
          try { landed(it, p, q); } finally { mp.sayTo = null; }
        }
      });
    }
    function landed(it, p, q){
      if (it.kind === 'bag' && intoBin(p)){ act('emptyBag', it.id); binSound(); heard('bin'); say('In the bin!'); if (objs[it.id]) objs[it.id].placed = false; return; }
      hpLog('landed', it.kind, p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2));
      it.at = 'surface'; it.x = +p.x.toFixed(3); it.y = Math.max(0, +p.y.toFixed(3)); it.z = +p.z.toFixed(3);
      it.rot = +Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)).toFixed(3);
      it.tilt = [q.x, q.y, q.z, q.w].map(function(n){ return +n.toFixed(4); });
      if (objs[it.id]) objs[it.id].placed = false;
      // a full bowl on the floor or on its side: spilt (an empty dirty bowl; on the floor a stain to sweep up)
      if (it.kind === 'stew' && (it.y < 0.15 || 1 - 2 * (q.x * q.x + q.z * q.z) < 0.6)){
        it.kind = 'dirty'; delete it.dish; delete it.q; delete it.batch;
        if (it.y < 0.15 && play.spill) play.spill(it.x, it.z);
        splashSound(Math.max(0.3, nearChef(it, 10))); mpSound('splash', it, 1);
        say('Spilt \u2013 that bowl needs washing now');
        return;
      }
      if (it.kind === 'bowl' && it.y < 0.15){ it.kind = 'dirty'; say('It fell on the floor – that bowl needs washing'); return; }   // (a clean bowl off the floor: not for a guest)
      // in a pot: as if put in (cut food); in front of a guest waiting for it: served
      for (var i = 0; i < state.pots.length && place.pots && place.pots[i]; i++){
        var PP = place.pots[i];
        if (Math.hypot(p.x - PP.pos.x, p.z - PP.pos.z) < PP.inner && p.y < PP.pos.y + PP.size.y + 0.1 && isFood(it.kind) && isCut(it)){
          var had = state.carry, done = withPot(i, function(){ state.carry = it.id; return act('addToPot'); });
          state.carry = had;   // (what he holds by now stays in his hands)
          if (done){ usePot(i); return; }
        }
      }
      if (it.kind === 'stew') for (var gi = 0; gi < state.guests.length; gi++){
        var g = state.guests[gi], gv = views[g.id];
        if (g.phase === 'waiting' && gv && gv.info.where() === 'seated' && Math.hypot(p.x - gv.bowlAt.x, p.z - gv.bowlAt.z) < 0.45 && Math.abs(p.y - gv.bowlAt.y) < 0.25){
          var had2 = state.carry; state.carry = it.id; delete it.tilt; if (act('serve', g.id)){ state.carry = had2; return; } state.carry = had2;
        }
      }
    }
    // the mouse button let go: put there if he looks at a place for it, else let it fall
    window.addEventListener('wheel', function(e){
      if (hold || pc || !e.deltaY){ hpLog('wheel ignored', 'hold', hold, 'pc', !!pc, 'deltaY', e.deltaY); return; }
      wheelTurn(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });
    function wheelTurn(s){
      var it1 = carried(), now1 = performance.now(); if (now1 - (wheelTurn.logged || 0) > 250){ wheelTurn.logged = now1; hpLog('wheelTurn', s, 'carried', it1 && it1.kind, 'heldProp', heldProp && heldProp.key, 'movingProp', movingProp && movingProp.key, 'ghost', !!ghost); }
      var it = carried(), v = it && !HOME[it.kind] && objs[it.id];
      if (it && it.kind === 'roller'){ bigRoller = !bigRoller; say(bigRoller ? 'Large roller (faster)' : 'Small roller', 2); return; }
      if (movingTable) movingTable.rot = (movingTable.rot + s * Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
      else if (movingChair) movingChair.rot = (movingChair.rot + s * Math.PI / 8 + Math.PI * 2) % (Math.PI * 2);
      else if (movingProp) movingProp.rot = (movingProp.rot + s * (movingProp.quarter ? Math.PI / 2 : Math.PI / 8) + Math.PI * 2) % (Math.PI * 2);
      else if (ghost) ghost.rot = (ghost.rot + s * Math.PI / 8 + Math.PI * 2) % (Math.PI * 2);
      else if (heldProp) heldProp.holder.userData.wheelTurn = (heldProp.holder.userData.wheelTurn || 0) + s * Math.PI / 12;
      else if (v) v.obj.userData.wheelTurn = (v.obj.userData.wheelTurn || 0) + s * Math.PI / 12;
    }
    var furnWas = null;   // a bought piece picked up again: where it stood ({ id, x, z, rot })
    function hpLog(){ try { if (window.hotpotLog) window.hotpotLog.log(Array.prototype.join.call(arguments, ' ')); } catch (e){} }
    function letGo(){
      var it0 = carried();
      hpLog('letGo', 'hold', hold, 'pc', !!pc, 'carried', it0 && it0.kind, 'heldProp', heldProp && heldProp.key, 'movingProp', movingProp && movingProp.key + ' ok ' + movingProp.ok,
            'table', movingTable && movingTable.ok, 'chair', movingChair && movingChair.ok, 'F', (play.focusNow && play.focusNow().F || {}).label);
      if (rolling){ stopRolling(); return; }   // (the roller comes off the wall)
      if (laying){ stopLaying(); return; }     // (let go before the last row: the rows come up again)
      if (scrub || winWipe){ scrub = null; winWipe = null; return; }   // (the cloth comes away from the grime / the window)
      if (tiling){ stopTiling(); return; }   // (let go before the top: the rows come off again)
      if (charge) cancelCharge();   // (let go while charging a throw: it is put down or dropped as always)
      if (hold || pc) return;   // (the pause card, the computer screen: clicks there are not letting go)
      if (movingChair){ putChair(false); return; }
      if (movingTable){ if (movingTable.ok) putTable(false); else { putTable(true); say('No room there \u2013 the table went back'); } return; }
      if (movingProp){ if (movingProp.ok) putMoving(); else { cancelMoving(); say('No room there \u2013 it went back'); } return; }
      if (furnWas && ghost && ghost.id === furnWas.id){
        var fw = furnWas; furnWas = null;
        if (ghost.ok && act('place', { id: ghost.id, x: +ghost.x.toFixed(3), z: +ghost.z.toFixed(3), rot: ghost.rot })){ saveNow(false); return; }
        act('place', fw); say('No room there \u2013 it went back'); return;
      }
      if (heldProp){ dropProp(); return; }
      var it = carried();
      if (!it || HOME[it.kind]) return;
      var f = play.focusNow ? play.focusNow().F : null;
      if (f && f.use){ f.use(); if (!carried()) return; }
      it = carried(); if (it && !HOME[it.kind]) letFall(it);
    }
    if (play.onLetGo) play.onLetGo(letGo);
    if (play.holdInfo) play.holdInfo(function(){
      if (movingChair) return movingChair.ok ? 'put the chair here' : 'no room \u2013 it goes back';
      if (movingTable) return movingTable.ok ? 'put the table here' : 'no room \u2013 it goes back';
      if (movingProp) return movingProp.ok ? 'put the ' + propName(movingProp) + ' here' : 'no room \u2013 it goes back';
      if (furnWas && ghost && ghost.id === furnWas.id) return ghost.ok ? 'put it here' : 'no room \u2013 it goes back';
      var it = carried(); return (!!it && !HOME[it.kind] && !pc) || !!heldProp;
    });
    function showSpills(){
      if (!spillTex){ spillTex = new T.TextureLoader().load('textures/stains.png'); spillTex.encoding = T.sRGBEncoding; }
      var live = {};
      state.spills.forEach(function(s){
        live[s.id] = true;
        var m = spillMeshes[s.id];
        if (!m){
          var geo = new T.PlaneGeometry(1, 1), uv = geo.attributes.uv, u0 = (s.kind % 2) * 0.5, v0 = s.kind < 2 ? 0.5 : 0;
          for (var i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
          m = spillMeshes[s.id] = new T.Mesh(geo, new T.MeshStandardMaterial({ map: spillTex, color: new T.Color(0x8c5a3c).convertSRGBToLinear(), transparent: true, alphaTest: 0.2, depthWrite: false, roughness: 0.25, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
          m.rotation.set(-Math.PI / 2, 0, s.rot); m.position.set(s.x, s.y + 0.003, s.z); m.scale.setScalar(s.size); m.receiveShadow = true;
          root.add(m);
        }
        m.material.opacity = 0.25 + 0.75 * s.left; m.scale.setScalar(s.size * (0.7 + 0.3 * s.left));
      });
      Object.keys(spillMeshes).forEach(function(id){
        if (live[id]) return;
        var m = spillMeshes[id]; root.remove(m); m.geometry.dispose(); m.material.dispose(); delete spillMeshes[id];
      });
    }
    // ---------- the waiter ----------------------------------------------------------------
    // job: { kind: 'order' | 'serve' | 'clear', guest (null when clearing), item, step: 'go' | 'there' | 'back', t, way }
    var job = null;
    function waiterWay(g){   // from the bar to the guest's chair: along the bar to the front wall, then the guest's own way in
      var v = views[g.id], r = v && v.info.route && v.info.route(), W = ctx.getWaiter().place;
      if (!r || r.length < 5) return null;
      return [V(W.lane, 0, r[1].z), r[1], r[2], r[3], r[4]];
    }
    function waiterHere(){ return !!(ctx.getWaiter && ctx.getWaiter().ready()); }   // (his model loaded)
    function guestSeated(g){ return !!views[g.id] && views[g.id].info.where() === 'seated'; }
    function barPlace(kind){ var ks = kind === 'dirty' ? DIRTY_SLOTS : [0, 1, 2]; for (var i = 0; i < ks.length; i++) if (!passTaken(ks[i])) return ks[i]; return -1; }
    function dropWaiterBowl(){
      var W = ctx.getWaiter();
      Object.keys(state.items).forEach(function(id){
        var o = state.items[id]; if (o.at !== 'waiter') return;
        var k = barPlace(o.kind);
        if (k >= 0){ o.at = 'pass'; o.slot = k; }
        else { o.at = 'surface'; o.x = W.place.pass[1].x; o.y = W.place.barTop; o.z = W.place.pass[0].z - 1.1; o.rot = 0; }   // (on the bar, clear of its places)
      });
    }
    // ---------- the cleaner ----------------------------------------------------------------
    var cjob = null, cLook = 0, cSkip = {};
    function cleanerHere(){ return !!(ctx.getCleaner && ctx.getCleaner().ready()); }
    function cleanerStep(dt){
      var C = ctx.getCleaner && ctx.getCleaner();
      if (!C) return;
      if (!C.ready()){ if (state.owned.cleaner && C.load) C.load(); return; }
      if (!state.owned.cleaner){ if (C.shown()) C.show(false); cjob = null; return; }
      if (!C.shown()){ C.show(true, C.place.home, 0); cjob = null; }
      var me = C.pos();
      if (movingTable || movingChair || movingProp){ if (cjob && cjob.phase !== 'work'){ C.walk([]); cjob = null; } cLook = clock + 0.5; return; }
      if (cjob){
        if (cjob.phase === 'go' && clock >= (cjob.replanAt || 0) && C.replan && C.replan()){
          cjob.replanAt = clock + 0.5;
          var again = ctx.findWay && ctx.findWay(me, V(cjob.x, 0, cjob.z), 0.32);
          if (again && again.length) C.walk(again); else { C.walk([]); cSkip[cjob.key] = clock + 30; cjob = null; return; }
        }
        if (cjob.phase === 'go'){
          if (C.walking() && clock < cjob.until) return;
          if (C.walking()){ C.walk([]); cSkip[cjob.key] = clock + 30; cjob = null; return; }   // (too long on the way: something in it; later)
          if (Math.hypot(me.x - cjob.x, me.z - cjob.z) > (cjob.kind === 'wipe' ? 1.65 : 0.9)){ cSkip[cjob.key] = clock + 30; cjob = null; return; }   // (could not get there)
          cjob.phase = 'work'; C.work(cjob.kind); C.face(Math.atan2(cjob.x - me.x, cjob.z - me.z));
          return;
        }
        if (cjob.phase === 'work'){
          var left = cjob.kind === 'sweep' ? !!(play.cleanStain && play.cleanStain(cjob.x, cjob.z, dt / RULES.cleaner.sweep))
                                           : act('staffWipe', { id: cjob.id, amount: dt / RULES.cleaner.wipe }) && state.spills.some(function(s){ return s.id === cjob.id; });
          if (cjob.kind === 'wipe' && guestNear(cjob.x, cjob.z)) left = false;   // (somebody sat down there: later)
          cjob.t = (cjob.t || 0) + dt;
          if (!left){ C.work(null); var gone = cjob.kind === 'sweep' ? !(play.cleanStain && play.cleanStain(cjob.x, cjob.z, 0)) : !state.spills.some(function(s){ return s.id === cjob.id; });
            if (gone && cjob.t > 0.7 * (cjob.kind === 'sweep' ? RULES.cleaner.sweep : RULES.cleaner.wipe)) state.day.cleaned = (state.day.cleaned || 0) + 1;   // (his work: not what the chef did meanwhile)
            cjob = null; }
          return;
        }
        if (cjob.phase === 'home'){ if (!C.walking()){ C.face(0); cjob = null; } else if (clock < cLook) return; }
      }
      if (clock < cLook) return;
      cLook = clock + 1;
      var Wl = ctx.getWaiter && ctx.getWaiter().place, edge = Wl ? Wl.lane + 0.75 : 3.0, best = null;   // (the dining room, up to the bar)
      (play.getStains ? play.getStains() : []).forEach(function(st){
        var key = 's' + st.x.toFixed(1) + ',' + st.z.toFixed(1);
        if (st.x > edge || (cSkip[key] || 0) > clock) return;
        var d = Math.hypot(st.x - me.x, st.z - me.z);
        if (!best || d < best.d) best = { kind: 'sweep', x: st.x, z: st.z, d: d, key: key };
      });
      if (!best) state.spills.forEach(function(sp){
        var key = 'w' + sp.id;
        if ((cSkip[key] || 0) > clock || guestNear(sp.x, sp.z)) return;
        var d = Math.hypot(sp.x - me.x, sp.z - me.z);
        if (!best || d < best.d) best = { kind: 'wipe', x: sp.x, z: sp.z, id: sp.id, d: d, key: key };
      });
      if (best){
        var way = ctx.findWay && ctx.findWay(me, V(best.x, 0, best.z), 0.32);
        if (!way){ cSkip[best.key] = clock + 30; return; }
        best.phase = 'go'; cjob = best;
        var wl = 0, wp = me; way.forEach(function(p){ wl += Math.hypot(p.x - wp.x, p.z - wp.z); wp = p; });
        best.until = clock + 8 + wl / 0.6;   // (about twice as long as the way takes him)
        if (way.length && best.kind === 'sweep'){   // (he stops half a metre short: the broom is over the stain)
          var end = way[way.length - 1], prev = way.length > 1 ? way[way.length - 2] : me, sl = Math.hypot(end.x - prev.x, end.z - prev.z);
          if (sl > 0.7){ end.x -= (end.x - prev.x) / sl * 0.5; end.z -= (end.z - prev.z) / sl * 0.5; }
        }
        if (way.length) C.walk(way);
        return;
      }
      if (!cjob && Math.hypot(me.x - C.place.home.x, me.z - C.place.home.z) > 0.3 && (cSkip.home || 0) <= clock){   // (nothing to do: back by the bar)
        var home = ctx.findWay && ctx.findWay(me, C.place.home, 0.32);
        if (home && home.length){ C.walk(home.concat([C.place.home])); cjob = { phase: 'home' }; }
        else cSkip.home = clock + 30;
      }
    }
    function guestNear(x, z){ return state.guests.some(function(g){ var v = views[g.id]; if (g.phase === 'away' || !v || !v.info.group) return false; var p = v.info.group.position; return Math.hypot(p.x - x, p.z - z) < 1.6; }); }
    function waiterStep(dt){
      var W = ctx.getWaiter && ctx.getWaiter();
      if (!W || !W.ready()) return;
      if (!state.owned.waiter){ if (W.shown()) W.show(false); return; }
      if (!W.shown()){ W.show(true, W.place.home, Math.PI / 2); W.hold(null); dropWaiterBowl(); job = null; }
      if (!job && (movingTable || movingChair || movingProp)) return;   // (furniture being moved: he waits)
      if (!job){
        // a bowl on the bar for a guest who ordered that dish (the one waiting longest), else an order to take
        var best = null;
        Object.keys(state.items).forEach(function(id){
          var o = state.items[id]; if (o.at !== 'pass' || o.kind !== 'stew') return;
          state.guests.forEach(function(g){
            if (g.phase !== 'waiting' || !guestSeated(g) || (o.dish || 'stew') !== (g.want || 'stew') || !waiterWay(g)) return;
            if (!best || g.patience < best.g.patience) best = { kind: 'serve', g: g, item: o };
          });
        });
        if (!best) state.guests.forEach(function(g){
          if (g.phase !== 'ready' || !guestSeated(g) || !waiterWay(g)) return;
          if (!best || g.patience < best.g.patience) best = { kind: 'order', g: g };
        });
        if (!best && barPlace('dirty') >= 0) Object.keys(state.items).forEach(function(id){
          var o = state.items[id];
          if (best || o.kind !== 'dirty' || o.at !== 'table' || !num(o.seat) || !num(o.x)) return;
          if (state.guests.some(function(q){ return q.phase !== 'away' && q.seat === o.seat; })) return;   // (not while the guest is still getting up and going)
          var rt = W.routeTo(o.seat);
          if (rt && rt.length >= 5) best = { kind: 'clear', item: o, way: [V(W.place.lane, 0, rt[1].z), rt[1], rt[2], rt[3], rt[4]] };
        });
        if (!best) return;
        var way = best.way || waiterWay(best.g);
        job = { kind: best.kind, guest: best.g ? best.g.id : null, item: best.item ? best.item.id : null, step: 'go', t: 0, way: way };
        if (best.kind === 'clear'){ W.walk(way, function(){ if (job) { job.step = 'there'; job.t = 0; } }); return; }
        if (best.item){ best.item.at = 'waiter'; delete best.item.slot; }
        W.walk(way, function(){ if (job) { job.step = 'there'; job.t = 0; } });
        return;
      }
      var g = guest(job.guest), bowl = job.item ? state.items[job.item] : null;
      if (bowl && bowl.at === 'waiter' && objs[bowl.id]) W.hold(objs[bowl.id].obj);
      if (job.step === 'there'){
        var bv = views[job.guest], at = job.kind === 'clear' && bowl ? bowl : bv && bv.bowlAt;
        if (at) W.face(Math.atan2(at.x - W.pos().x, at.z - W.pos().z));
        job.t += dt;
        var gone = job.kind === 'clear' && !(bowl && bowl.at === 'table' && bowl.kind === 'dirty');   // (the chef took it meanwhile: nothing to wait for)
        if (job.t < RULES.staff.wait && !gone) return;
        if (job.kind === 'order' && g && g.phase === 'ready') act('order', g.id);
        if (job.kind === 'serve' && bowl && g && act('serveBy', { guest: g.id, item: bowl.id })) W.hold(null);
        if (job.kind === 'clear' && bowl && bowl.kind === 'dirty' && bowl.at === 'table'){ bowl.at = 'waiter'; delete bowl.guest; delete bowl.seat; }   // (he takes it along)
        // the next guest who wants to order, straight from this table (unless a bowl on the bar is waiting for somebody)
        var bowlFor = Object.keys(state.items).some(function(id){ var o = state.items[id]; return o.at === 'pass' && o.kind === 'stew' && state.guests.some(function(q){ return q.phase === 'waiting' && guestSeated(q) && (o.dish || 'stew') === (q.want || 'stew'); }); });
        var next = null;
        if (!bowlFor && !(bowl && bowl.at === 'waiter')) state.guests.forEach(function(q){ if (q.phase === 'ready' && guestSeated(q) && waiterWay(q) && (!next || q.patience < next.patience)) next = q; });
        if (next){
          var nway = waiterWay(next), hop = job.way.slice(2, 4).reverse().concat(nway.slice(2));   // (back to the aisle, along it, and in to the next chair)
          job = { kind: 'order', guest: next.id, item: null, step: 'go', t: 0, way: nway };
          W.walk(hop, function(){ if (job) { job.step = 'there'; job.t = 0; } });
          return;
        }
        job.step = 'back';
        var back = job.way.slice(0, 4).reverse().concat([W.place.home]);
        W.walk(back, function(){
          if (!job) return;
          var b2 = job.item ? state.items[job.item] : null;
          dropWaiterBowl();   // (the guest had gone: the bowl goes back on the bar)
          W.hold(null); W.face(Math.PI / 2); job = null;
        });
      }
    }
    var escHint = 0, tipDay = 0, tipLook = 0;   // (a new restaurant: seconds until the hint where the controls are)
    // ---------- the tool in hand, big at the bottom right of the view (House Flipper) ----------
    // A copy of the tool's model hangs in front of the camera, drawn over everything else; it sways a little
    // while he walks and moves when the tool is used (the cloth wipes in circles, the bag swings). While the
    // tool itself is at work in the room (the roller on the wall, the mallet on the floor) it is not shown.
    var HAND_TOOL = {   // size: its longest side in the view (m); pos: where it hangs (camera space); rot: how it is turned
      roller: { size: 0.95, pos: [0.3, -0.36, -0.62], rot: [0.15, -0.35, 1.25] },
      mallet: { size: 0.34, pos: [0.28, -0.27, -0.55], rot: [0.2, -0.6, 1.1] },
      rag:    { size: 0.2,  pos: [0.25, -0.24, -0.5],  rot: [0.9, 0.3, 0.2] },
      bag:    { size: 0.26, pos: [0.29, -0.3, -0.6],  rot: [0.1, -0.5, 0.05] }
    };
    var handTool = null, handSwing = 0, handT = 0;   // handTool: { kind, key (the tool's id and model), g, pivot }
    var handScene = null, handAt = null, handPos = new T.Vector3();   // (its own scene, drawn after the room: see afterRender)
    function handStage(){
      if (handScene) return;
      handScene = new T.Scene(); handScene.environment = scene.environment || null;
      handAt = new T.Object3D(); handAt.matrixAutoUpdate = false; handScene.add(handAt);   // (follows the camera)
      handScene.add(new T.HemisphereLight(0xfff4e0, 0x6b5240, 0.9));
      var sun = new T.DirectionalLight(0xfff0dc, 0.9); sun.position.set(-0.6, 1, 0.4); handAt.add(sun); handAt.add(sun.target);
    }
    function copyTool(src){   // the tool's model copied, without the outline shells the view puts around what is looked at
      var kept = [];
      src.traverse(function(o){ if (o.userData && o.userData.hulls){ kept.push([o, o.userData.hulls]); delete o.userData.hulls; } });
      var copy = src.clone(true);
      kept.forEach(function(k){ k[0].userData.hulls = k[1]; });
      var shells = []; copy.traverse(function(o){ if (o.userData && o.userData.hull) shells.push(o); });
      shells.forEach(function(o){ if (o.parent) o.parent.remove(o); });
      return copy;
    }
    function handToolShow(dt){
      var it = carried(), kind = it && HAND_TOOL[it.kind] ? it.kind : null, src = kind && objs[it.id] && objs[it.id].obj;
      var away = dipping || wiping || hold || pc || (ctx.seat && ctx.seat.active());
      var key = src ? it.id + '/' + src.uuid : null;
      if (handTool && handTool.key !== key){ handAt.remove(handTool.g); handTool = null; if (play.hideCarry) play.hideCarry(false); }   // (the real one shown again)
      if (!src) return;
      handStage();
      if (!handTool){
        var cfg = HAND_TOOL[kind], copy = copyTool(src);
        copy.position.set(0, 0, 0); copy.quaternion.identity(); copy.visible = true;
        copy.updateMatrixWorld(true);
        var box = new T.Box3().setFromObject(copy), size = box.getSize(V()), mid = box.getCenter(V());
        copy.position.sub(mid);
        var pivot = new T.Group(); pivot.add(copy); pivot.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
        var g = new T.Group(); g.add(pivot); g.scale.setScalar(cfg.size / Math.max(size.x, size.y, size.z, 0.01));
        copy.traverse(function(o){ if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
        handAt.add(g); handTool = { kind: kind, key: key, g: g, pivot: pivot, src: src };
      }
      handTool.g.visible = !away;
      if (play.hideCarry) play.hideCarry(!away);   // (one tool at a time: the real one, in his hands, only while it works in the room)
      if (away) return;
      handT += dt; handSwing = Math.max(0, handSwing - dt);
      var cfg2 = HAND_TOOL[kind], walk = ctx.isMoving() ? 1 : 0, P = cfg2.pos;
      var x = P[0] + Math.sin(handT * 6) * 0.008 * walk, y = P[1] + Math.abs(Math.cos(handT * 6)) * 0.012 * walk + Math.sin(handT * 1.3) * 0.003, z = P[2];
      if (kind === 'rag' && (scrub || winWipe)){ x += Math.cos(handT * 9) * 0.05 - 0.08; y += Math.sin(handT * 9) * 0.04 + 0.1; z -= 0.08; }   // (wiping in circles, up toward what is wiped)
      if (kind === 'roller' && rolling && !rolling.dry){   // (pushed toward the wall, up and down in long strokes)
        var st = Math.sin(handT * 5.5);
        x -= 0.17; y += 0.16 + st * 0.11; z -= 0.12;
        handTool.pivot.rotation.x = HAND_TOOL.roller.rot[0] - 0.35 + st * 0.12;
      } else if (kind === 'roller') handTool.pivot.rotation.x = HAND_TOOL.roller.rot[0];
      if (kind === 'mallet'){ var k = handSwing > 0 ? Math.sin(handSwing / 0.3 * Math.PI) : 0; handTool.pivot.rotation.z = HAND_TOOL.mallet.rot[2] + k * 0.7; y -= k * 0.05; }   // (a knock)
      if (kind === 'bag' && handSwing > 0){ var s = Math.sin(handSwing / 0.35 * Math.PI); y += s * 0.06; x -= s * 0.04; }   // (the trash goes in)
      handTool.g.position.set(x, y, z);
      var meH = ctx.getChef();   // (the real one, hidden, in front of his chest: where a throw starts, as before)
      if (meH) src.position.set(camera.position.x + Math.sin(meH.rotation.y) * 0.45, 1.07, camera.position.z + Math.cos(meH.rotation.y) * 0.45);
    }
    // what will be painted or tiled: the wall piece he looks at, with a thin light frame around it
    var target = null;   // { mesh (the frame), key }
    function wallTarget(){
      if (!ctx.getChef || !ctx.getChef()) return;
      var it = carried(), p = null, hex = null;
      if (rolling){ p = rolling.p; hex = lookItem('wall', it && it.color) && lookItem('wall', it.color).swatch; }
      else if (tiling){ var tp = state.items[tiling.pack]; p = tiling.p; hex = tp && lookItem('tile', tp.tile) && lookItem('tile', tp.tile).swatch; }
      else if (!hold && !pc && it && it.kind === 'roller' && it.color && it.load > 0){
        var pw = lookedAt('wall'), d = pw && fromWall(pw);
        if (pw && d >= ROLL.near && d <= ROLL.far && !(state.decor.walls[pw.id] === it.color && !state.decor.part[pw.id])){ p = pw; hex = lookItem('wall', it.color) && lookItem('wall', it.color).swatch; }
      } else if (!hold && !pc && !it){
        var pw2 = lookedAt('wall'), pack = pw2 && nearest('tiles', ctx.getChef().position, function(o){ return o.left > 0; }, 3.2);
        if (pw2 && pack && state.decor.walls[pw2.id] !== 'tile:' + pack.tile && fromWall(pw2) < ROLL.far + 0.3){ p = pw2; hex = lookItem('tile', pack.tile) && lookItem('tile', pack.tile).swatch; }
      }
      var sq = null;
      if (laying) sq = laying.q;
      else if (!p && !hold && !pc && it && it.kind === 'mallet'){
        var s2 = lookedAt('floor', 3.2), me4 = ctx.getChef().position;
        var have4 = s2 && (state.decor.floor[s2.id] || 'tiles');
        if (s2 && (nearest('boards', me4, function(o){ return o.left > 0 && o.floor !== have4; }, 3.2) || (state.floorPick && state.floorPick !== have4 && state.money >= RULES.restore.floorSquare))) sq = s2;
      }
      if (sq){ p = null; hex = 'floor'; }
      var key = sq ? 'sq' + sq.id : p && hex ? p.id + hex : null;
      if (target && target.key === key){ target.mesh.material.opacity = 0.55 + Math.sin(clock * 4) * 0.15; return; }
      if (target){ root.remove(target.mesh); target.mesh.geometry.dispose(); target.mesh.material.dispose(); target = null; }
      if (!key) return;
      // a thin light frame around the wall piece or the square of floor (four strips, 3 cm wide)
      var w = 0.03, pos = [], strips, at;
      if (sq){ strips = [[sq.x0, sq.x1, sq.z0, sq.z0 + w], [sq.x0, sq.x1, sq.z1 - w, sq.z1], [sq.x0, sq.x0 + w, sq.z0, sq.z1], [sq.x1 - w, sq.x1, sq.z0, sq.z1]]; at = function(a, b){ return V(a, 0.025, b); }; }
      else { var n = wallNormal(p), y0 = (p.y0 || 0) + 0.01, y1 = ctx.wallHeight - 0.01;
        strips = [[p.a, p.b, y0, y0 + w], [p.a, p.b, y1 - w, y1], [p.a, p.a + w, y0, y1], [p.b - w, p.b, y0, y1]]; at = function(a, b){ return wallPoint(p, a, b).addScaledVector(n, 0.02); }; }
      strips.forEach(function(s){
        var q = [[s[0], s[2]], [s[1], s[2]], [s[1], s[3]], [s[0], s[3]]].map(function(v){ return at(v[0], v[1]); });
        [q[0], q[1], q[2], q[0], q[2], q[3]].forEach(function(v){ pos.push(v.x, v.y, v.z); });
      });
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      var mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide }));
      mesh.renderOrder = 50; root.add(mesh);   // (after the see-through wall films and grime)
      target = { mesh: mesh, key: key };
    }
    // after the room is drawn: the tool in hand over it (never into a wall), lit by its own two lights
    function afterRender(rd){
      if (!handTool || !handTool.g.visible) return;
      camera.updateMatrixWorld(); handAt.matrix.copy(camera.matrixWorld); handAt.updateMatrixWorld(true);
      var ac = rd.autoClear, su = rd.shadowMap.autoUpdate;
      rd.autoClear = false; rd.shadowMap.autoUpdate = false;
      rd.clearDepth(); rd.render(handScene, camera);
      rd.autoClear = ac; rd.shadowMap.autoUpdate = su;
    }
    function update(dt){
      clock += dt; frameNo++;
      mpStep(dt);
      if (levelUp && !hold && !(note.t > 0)){ say('Level ' + levelUp + '! New skills to learn \u2013 Tablet (Tab): Skills', 5); dingSound(0.8); levelUp = 0; }
      if (ctx.openKitchenEnd && !!state.owned.kitchenext !== !!shown.kitchenext){ shown.kitchenext = !!state.owned.kitchenext; ctx.openKitchenEnd(shown.kitchenext); }
      if (ctx.furnLook) FURN_KINDS.forEach(function(k){   // (the tables, chairs, lamps, stools and the bar as they look now)
        var sh = shown['look_' + k] || (shown['look_' + k] = []), n = pieceCount(k);
        for (var i = 0; i < n; i++){ var t = tierOf(k, i); if (sh[i] !== t){ sh[i] = t; ctx.furnLook(k, i, t); } }
      });
      var Wc = ctx.getWaiter && ctx.getWaiter().place, Cc = ctx.getCleaner && ctx.getCleaner().place;   // (the trained staff walk faster)
      if (Wc){ if (!Wc.speed0) Wc.speed0 = Wc.speed; Wc.speed = Wc.speed0 * (has('waiterFast') ? 1.25 : 1); }
      if (Cc){ if (!Cc.speed0) Cc.speed0 = Cc.speed; Cc.speed = Cc.speed0 * (has('cleanerFast') ? 1.25 : 1); }
      machineSounds(dt); ambience(dt);
      // a dirty floor and no cleaner yet: once a day, a word about him (looked at every few seconds)
      if (!hold && state.day.phase === 'open' && !state.owned.cleaner && tipDay !== state.day.n && clock > tipLook && !(note.t > 0)){   // (not over another message)
        tipLook = clock + 4;
        if (play.getStains && play.getStains().length >= 4){ tipDay = state.day.n; say('The floor is getting dirty – sweep it, or hire a cleaner (computer: Shop, Staff)', 6); }
      }
      if (escHint > 0 && !hold && place.pot){ escHint -= dt; if (escHint <= 0) say('Esc pauses the game and shows the controls', 6); }
      var wk = ctx.getKitchen && ctx.getKitchen(), wm = wk && wk.washer && wk.washer.children[0];
      if (wk && wk.ragFollow && wk.ragFollow()) wk.homesMoved = true;   // (the table with the cloth's place moved)
      if (wk && wk.homesMoved){ if (place.home && place.home.rag && wk.ragTurn !== undefined) place.home.rag.rot = 0.3 + wk.ragTurn; wk.homesMoved = false; Object.keys(state.items).forEach(function(id){ if (state.items[id].at === 'home' && objs[id]) objs[id].placed = false; }); }   // (a tool's place moved)
      if (wk && !wk.surfaceBusy) wk.surfaceBusy = function(sf){   // (something of the chef's lying on a work surface: it is not moved)
        function on(p){ return !!p && p.x > sf.minX - 0.15 && p.x < sf.maxX + 0.15 && p.z > sf.minZ - 0.15 && p.z < sf.maxZ + 0.15; }
        return on(place.board && place.board.pos) || on(place.stacks && place.stacks.pos) ||
               Object.keys(state.items).some(function(id){ var o = state.items[id]; return o.at === 'surface' && on(o) && o.y > 0.3; });
      };
      if (wm) wm.rotation.z = state.washer.left > 0 ? Math.sin(clock * 47) * 0.0025 : 0;
      buildPlaces();
      showSpills();
      if (!hold){ refall(); stepFalling(dt); stepPropFalling(dt); }
      stepThrow(dt);
      stepRestore(dt);
      showProps(); stepMoving(); showTables(); stepTable(); stepChair();
      if (heldProp){ var hp0 = heldProp; if (hp0.home && hp0.holder.parent !== hp0.home) hp0.home.add(hp0.holder); floatAt(hp0.holder, dt, hp0.floatJump); hp0.floatJump = false; }
      handToolShow(dt); wallTarget();
      if (!phys && window.CANNON && place.pot && clock > 3){ physics(); syncStatics(); }   // (ready before anything is first let go)
      if (ctx.getWaiter && ctx.getWaiter().ready()) ctx.getWaiter().freeze(!!hold);
      if (ctx.getCleaner && ctx.getCleaner().ready()) ctx.getCleaner().freeze(!!hold);
      if (!hold && mp.role !== 'client'){ waiterStep(dt); cleanerStep(dt); }   // (joined: the host's staff)
      if (wiping && (ctx.isMoving() || !carried() || carried().kind !== 'rag' || !spillOf(wiping.id))) stopWipe();
      ctx.getGuests().forEach(view);
      if (!hold && mp.role !== 'client'){   // (joined: the host's game runs, this one shows it)
        tick(dt);
        sinceSave += dt;
        if (sinceSave >= RULES.autosave) saveNow(false);
      }
      if (pendingChef && ctx.chefAt && ctx.chefAt.set(pendingChef.x, pendingChef.z)){   // a loaded game: he stands where he stood
        if (num(pendingChef.yaw) && num(pendingChef.pitch)) ctx.look.set(pendingChef.yaw, pendingChef.pitch);
        pendingChef = null;
      }
      if (!place.pot) return;
      aim = aimSpot();
      if (scoop){ scoop.t += dt / SCOOP_TIME; if (scoop.t >= 1) scoop = null; }
      if (note.t > 0) note.t -= dt;
      if (cutting){
        var cit = carried(), cb = state.board && state.items[state.board];
        if (!cb || !cit || cit.kind !== 'knife' || ctx.isMoving()) stopCutting();
        else {
          if (cutting.cool > 0){   // after a cut the blade comes up by itself
            cutting.cool -= dt; cutting.h = Math.min(1, cutting.h + dt * 5);
            if (cutting.h >= 0.6) cutting.armed = true;
          }
          if (cutting.end >= 0){ cutting.end -= dt; if (cutting.end <= 0) stopCutting(); }
        }
      }
      if (pouring){
        var jug = carried();
        if (!jug || jug.kind !== 'broth' || ctx.isMoving()) stopPour();
        else {
          var flow = clamp((pouring.tilt - 0.35) / 0.65) * COOK.pour;
          if (dt > 0) pouring.flow = flow > 0 && act('pour', flow * dt) ? flow : 0;   // (a frame without time changes nothing)
        }
      }
      if (stirring && (carried() || ctx.isMoving() || state.pot.phase === 'burnt' || !inPot())) stopStir();
      if (shake){ shake.t += dt / 0.5; if (shake.t >= 1) shake = null; }
      if (shown.delivered !== state.delivered){
        if (shown.delivered !== undefined) say('A delivery has arrived \u2013 it is in the storeroom', 6);
        shown.delivered = state.delivered;
      }
      drawPC();
      syncFurniture();
      syncSurfaces(dt);
      // the dining room's look and its extension (index.html)

      if (!!state.owned.bigroom !== !!shown.bigroom && ctx.openExtension){ shown.bigroom = !!state.owned.bigroom; ctx.openExtension(shown.bigroom); }
      // while a tool is led the view goes to where it works
      var work = cutting ? { yaw: cutting.look, at: place.board.pos } : pouring ? { yaw: pouring.look, at: place.pot.pos } : stirring ? { yaw: stirring.look, at: place.pot.pos } : wiping ? { yaw: wiping.look, at: wiping.at } : null;
      var job = dipping && state.items[dipping.bucket] ? whereOf(state.items[dipping.bucket]) : null;
      if (job){   // painting / laying / dipping: he looks at where the roller / mallet is
        var cam2 = camera.position, dxj = job.x - cam2.x, dzj = job.z - cam2.z, yawJ = Math.atan2(dxj, dzj) + Math.PI, L2 = ctx.look.get();
        var pitchJ = clamp(Math.atan2(job.y - cam2.y, Math.max(0.15, Math.hypot(dxj, dzj))), -1.25, 1.1), e2 = 1 - Math.exp(-6 * dt);
        ctx.look.set(L2.yaw + angle(yawJ - L2.yaw) * e2, L2.pitch + (pitchJ - L2.pitch) * e2);
      }
      if (work){
        var L = ctx.look.get(), cam = camera.position, wy = work.at.y + (cutting || wiping ? 0 : place.pot.size.y * 0.6);
        var ahead = (work.at.x - cam.x) * Math.sin(work.yaw) + (work.at.z - cam.z) * Math.cos(work.yaw);
        var pitch = clamp(-Math.atan2(cam.y - wy, Math.max(0.12, ahead)), -1.3, -0.5), e = 1 - Math.exp(-7 * dt);
        ctx.look.set(L.yaw + angle(work.yaw - Math.PI - L.yaw) * e, L.pitch + (pitch - L.pitch) * e);
      }
      syncItems(dt);

      // the day: what changed is said (and saved), the clock, the accounts at the end
      var day = state.day;
      if (shown.phase !== day.phase || shown.dayN !== day.n){
        if (shown.phase !== undefined){   // (not when the game starts or was just loaded)
          if (day.phase === 'open') say('The restaurant is open');
          else if (day.phase === 'closed' && inside()) say((day.time >= RULES.day.closes ? 'Closing time' : 'Closed for today') + ' \u2013 the last guests finish their meal', 5);
          else if (day.phase === 'prep'){
            var left = state.pots.filter(function(p){ return p.phase === 'ready'; })[0];
            shown.told = !!left;
            say('Day ' + day.n + ' \u2013 ' + (shown.told ? 'there is ' + dishOf(left.dish).short + ' left: open the restaurant when you are ready' : 'cook a pot of something, then open the restaurant'), 6);
          }
          saveNow(day.phase === 'prep');   // a new day: the save from before is kept as the backup
        }
        shown.phase = day.phase; shown.dayN = day.n; shown.empty = false;
        dayPanel(day.phase === 'done' ? day.report : null);
      }
      if (day.phase === 'closed' && !shown.empty && !inside()){ shown.empty = true; say('Everybody has gone \u2013 end the day at the front door', 6); }
      var mins = Math.floor(day.time + 1e-6), hud = 'Day ' + day.n + '   \u00b7   ' + Math.floor(mins / 60) + ':' + (mins % 60 < 10 ? '0' : '') + (mins % 60) + '   \u00b7   ' +
                (day.phase === 'open' ? 'Open' : day.phase === 'prep' ? 'Closed' : 'Closed for today');
      if (hud !== shown.hud){
        shown.hud = hud; openEl.lastChild.textContent = hud;
        openEl.classList.toggle('on', day.phase === 'open'); openEl.classList.toggle('late', day.phase === 'closed' || day.phase === 'done');
      }
      // the first pot is ready and nobody can come in yet: say what to do
      var readyPot = state.pots.filter(function(p){ return p.phase === 'ready'; })[0];
      if (readyPot && day.phase === 'prep' && !shown.told){ shown.told = true; say(dishOf(readyPot.dish).name + ' is ready \u2013 open the restaurant at the front door'); }
      if (state.money !== shown.money){
        var first = shown.money === null;
        shown.money = state.money; amountEl.textContent = euro(state.money);
        if (!first){ moneyEl.classList.add('bump'); setTimeout(function(){ moneyEl.classList.remove('bump'); }, 260); }
      }
      // crates and bowl stacks show what is left
      VEG.forEach(function(kind){ place.crates[kind].inside.forEach(function(v, i){ v.visible = i < state.crates[kind]; }); });
      VEG.forEach(function(kind){
        var c = place.store[kind], two = !!state.owned.bigstore;
        if (c.second.visible !== two){
          c.second.visible = two;
          if (two && ctx.addBox) c.box2 = ctx.addBox(c.second.position.x, c.second.position.z, MODELS.crate.size.z, MODELS.crate.size.x, MODELS.crate.size.y);
          else if (!two && c.box2 && ctx.removeBox){ ctx.removeBox(c.box2); c.box2 = null; }
        }
        // the first crate fills up first, then the second
        c.inside.forEach(function(v, i){ v.visible = i < state.store[kind]; });
      });
      place.stacks.bowls.forEach(function(b, i){ b.visible = i < state.bowls; });
      // what was bought for the dining room (decor.js puts it there)
      SHOP.forEach(function(t){ if (!!state.owned[t.key] !== !!shown['own_' + t.key]){ shown['own_' + t.key] = !!state.owned[t.key]; if (ctx.showBought) ctx.showBought(t.key, !!state.owned[t.key]); } });

      // (an older game: a dirty bowl stands at the chair of the guest who ate from it)
      Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (o.kind === 'dirty' && o.at === 'table' && !num(o.seat) && views[o.guest] && views[o.guest].info.seat) o.seat = views[o.guest].info.seat(); });
      // the guests: sent in and out as the rules say, and their signs (menu, order, eating, angry)
      state.guests.forEach(function(g){
        var v = views[g.id];
        if (!v) return;
        var s = v.sign, where = v.info.where();
        // (a loaded game: who sat at the table sits there again)
        if (where === 'away' && (g.phase === 'deciding' || g.phase === 'ready' || g.phase === 'waiting' || g.phase === 'eating')){ if (v.info.sitAt && !v.info.sitAt(g.seat)) g.seat = v.info.seat(); v.info.seatNow(); where = v.info.where(); }
        if (g.phase !== 'away' && !num(g.seat) && v.info.seat) g.seat = v.info.seat();   // (an older game: the chair he always had)
        if (g.phase === 'coming'){ if (where === 'away'){ if (v.info.sitAt && !v.info.sitAt(g.seat)) g.seat = v.info.seat(); v.info.come(); } else if (where === 'seated') act('seated', g.id); }
        if (g.phase === 'leaving'){ if (where === 'seated') v.info.leave(); else if (where === 'away') act('left', g.id); }
        if (v.info.eat){ var eb = g.phase === 'eating' && where === 'seated' && g.item && objs[g.item] && objs[g.item].obj.parent ? objs[g.item].obj.getWorldPosition(eatAtV) : null; v.info.eat(eb); }   // (the spoon: from this bowl)
        var show = where === 'seated' && (g.phase === 'deciding' || g.phase === 'ready' || g.phase === 'waiting' || g.phase === 'angry' || g.phase === 'eating');
        s.sp.visible = show;
        if (show){
          v.info.head.getWorldPosition(headPos);
          s.sp.position.set(headPos.x, headPos.y + 0.78 + Math.sin(clock * 2 + headPos.z) * 0.015, headPos.z);
          var size = 0.62;
          if (g.phase === 'waiting'){
            drawOrder(s, g.patience, g.want, GUEST_TYPE[g.id]);
            if (g.patience < 0.25) size *= 1 + Math.sin(clock * 9) * 0.05;   // getting impatient
          } else if (g.phase === 'eating'){ drawEating(s, g.t / RULES.eatTime); size = 0.36; }
          else if (g.phase === 'deciding'){ drawDeciding(s); size = 0.46; }
          else if (g.phase === 'ready'){ drawReady(s, g.patience, GUEST_TYPE[g.id]); size = 0.56; if (g.patience < 0.25) size *= 1 + Math.sin(clock * 9) * 0.05; }
          else drawAngry(s);
          s.sp.scale.set(size, size, 1);
        }
        if (g.phase === 'paid' && !g.popped){ g.popped = true; popMoney(V(v.bowlAt.x, v.bowlAt.y + 0.45, v.bowlAt.z), g.pay); }
        if (g.phase !== 'paid') g.popped = false;
        if (v.review === undefined) v.review = g.review || 0;   // (first seen, e.g. in a loaded game: nothing new)
        if (g.review && v.review !== g.review){   // a review was written: its stars float up over the guest
          v.review = g.review;
          if (where !== 'away'){ v.info.head.getWorldPosition(headPos); popStars(V(headPos.x, headPos.y + (g.phase === 'angry' ? 1.05 : 0.6), headPos.z), g.stars); }   // (above the cross of a guest who gave up)
        }
      });
      var stars = reputation(), counted = Math.min(state.reviews.length, RULES.review.keep);
      var starText = stars ? '\u2605 ' + stars.toFixed(1) + '<span>  \u00b7  ' + counted + (counted === 1 ? ' review' : ' reviews') + '</span>' : '';
      if (starText !== shown.stars){
        shown.stars = starText; starsEl.classList.toggle('on', !!starText);
        if (starText) starsEl.innerHTML = starText;
      }
      // the entrance door stands open while the restaurant is open or somebody is still inside
      var door = ctx.getEntrance && ctx.getEntrance();
      if (door) door.target = state.open || state.guests.some(function(g){ return g.phase !== 'away'; }) ? 1 : 0;
      for (var i = pops.length - 1; i >= 0; i--){
        var p = pops[i]; p.t += dt / 1.6;
        p.s.sp.position.y = p.y + p.t * 0.7; p.s.sp.material.opacity = clamp(2.2 * (1 - p.t));
        if (p.t >= 1){ root.remove(p.s.sp); p.s.tex.dispose(); p.s.sp.material.dispose(); pops.splice(i, 1); }
      }

      // the pots: the one he works at is the one he stands nearest to (not while he is busy at one)
      var chefNow = ctx.getChef();
      if (chefNow && place.pots.length > 1 && state.pots.length > 1 && !stirring && !pouring && !scoop && !shake){
        var near = state.potAt, dNear = Math.hypot(place.pots[near].pos.x - chefNow.position.x, place.pots[near].pos.z - chefNow.position.z) - 0.15;   // (it changes only once the other one is clearly nearer)
        place.pots.forEach(function(PP, i){ var d = Math.hypot(PP.pos.x - chefNow.position.x, PP.pos.z - chefNow.position.z); if (state.pots[i] && d < dNear){ near = i; dNear = d; } });
        if (near !== state.potAt) usePot(near);
      }
      var working = state.potAt;
      place.pots.forEach(function(PP, i){
        PP.grp.visible = !!state.pots[i];
        if (!state.pots[i]){ PP.puffs.forEach(function(pf){ pf.sp.visible = false; }); PP.stream.visible = false; return; }
        withPot(i, function(){ potView(dt, i === working); });
      });
    }

    // a pot as it looks (state.pot, place.pot); active: the one the chef works at (the jug, the ladling, the recipe)
    function potView(dt, active){
      var P = place.pot, pot = state.pot, ready = pot.phase === 'ready', burnt = pot.phase === 'burnt', filling = pot.phase === 'filling';
      var fill = ready ? Math.min(1, pot.broth) * pot.portions / dishOf(pot.dish).portions : burnt ? Math.min(0.5, pot.broth) : pot.broth;
      P.level += (P.floor + (P.high - P.floor) * clamp(fill, 0, 1.18) - P.level) * Math.min(1, dt * 5);
      var wet = pot.phase !== 'empty' && pot.broth > 0.01;
      FOOD.forEach(function(kind){
        var v = P.veg[kind], show = filling && pot.cooked < 0.3 && pot.has[kind] > 0 && !!pot.cut[kind];
        if (show && v.userData.cut !== pot.cut[kind]){   // the pieces as they were cut
          while (v.children.length) v.remove(v.children[0]);
          v.add(makeCut(kind, pot.cut[kind], true)); v.userData.cut = pot.cut[kind];
        }
        v.visible = show; v.position.y = Math.max(P.size.y * 0.23, P.level - 0.04);   // they float in the broth
      });
      // broth, turning into stew as it cooks; darker as it burns
      var done = ready || burnt ? 1 : smooth(pot.cooked / 0.6);
      P.liquid.visible = wet; P.liquid.position.y = P.level;
      P.stew.visible = (wet || burnt) && done > 0.02; P.stew.position.y = P.level + 0.002; P.stew.material.opacity = done;
      if (P.stewMap === undefined) P.stewMap = P.stew.material.map;
      var dk = potDish() || 'stew', soupy = !dishOf(dk).chunky, wantMap = soupy ? null : P.stewMap;   // (a soup is smooth: no chunks of carrot in it)
      if (P.stew.material.map !== wantMap){ P.stew.material.map = wantMap; P.stew.material.needsUpdate = true; }
      P.stew.material.color.setHex(dishOf(dk).color); if (soupy) P.stew.material.color.convertSRGBToLinear();
      P.stew.material.color.lerp(BURNT_COL, burnt ? 1 : pot.burn * 0.8);
      P.spin *= Math.exp(-2.2 * dt);
      var turn = ((wet && pot.temp >= COOK.simmer ? 0.22 : 0) + P.spin) * dt;   // it simmers, and it goes round with the ladle
      P.stew.rotation.z += turn; P.liquid.rotation.z += turn; P.specks.mesh.rotation.z += turn;
      var jugInHand = active && carried() && carried().kind === 'broth';
      P.line.visible = !ready && !burnt && pot.broth < COOK.brothOk[1] && (jugInHand || (wet && pot.broth < COOK.brothOk[0]));   // how far the broth should come up
      P.line.position.y = P.floor + (P.high - P.floor) * 1;
      var sk = P.specks;
      if (sk.drawn !== pot.spice){   // the seasoning lies on top
        sk.drawn = pot.spice; sk.g.clearRect(0, 0, 128, 128);
        for (var q = 0; q < pot.spice * 22; q++){
          var qa = Math.random() * Math.PI * 2, qd = Math.sqrt(Math.random()) * 58;
          sk.g.fillStyle = q % 4 === 0 ? 'rgba(70,95,40,.85)' : 'rgba(45,30,18,.85)';
          sk.g.fillRect(64 + Math.cos(qa) * qd, 64 + Math.sin(qa) * qd, 2.2, 2.2);
        }
        sk.tex.needsUpdate = true;
      }
      sk.mesh.visible = wet && pot.spice > 0; sk.mesh.position.y = P.level + 0.004;
      P.flames.forEach(function(fl, i){
        var size = [0, 0.11][pot.heat] * (0.85 + 0.25 * Math.sin(clock * 17 + i * 2.1));
        fl.visible = pot.heat > 0; fl.scale.set(size * 0.55, size, 1); fl.position.y = size * 0.42 - 0.01;
      });
      // the broth running from the jug
      var jugObj = jugInHand && objs[carried().id] && objs[carried().id].obj;
      P.stream.visible = !!(active && pouring && pouring.flow > 0 && jugObj);
      if (P.stream.visible){
        jugObj.updateMatrixWorld(true);
        var sp = jugObj.localToWorld(MODELS.broth.tool.spout.clone());
        P.stream.position.copy(sp); P.stream.scale.set(1, Math.max(0.02, sp.y - (P.pos.y + P.level)), 1);
      }
      // the ladle: leaning in the pot; when ladling it lifts, swings over the bowl, pours and comes back
      var L = P.ladle, R = P.rest;
      L.visible = !(stirring && active);
      L.position.set(R.x, R.y, R.z); L.rotation.set(0, 0.6, -R.tilt);
      if (scoop && active){
        var t = scoop.t, bowl = objs[scoop.item] && objs[scoop.item].obj, up = P.size.y + 0.1;
        var over = bowl ? P.grp.worldToLocal(bowl.position.clone()) : V(0, 0, -0.5);
        over.y = Math.max(over.y + 0.2, up - 0.05);
        var a = smooth(t / 0.22), b = smooth((t - 0.22) / 0.33), c = smooth((t - 0.55) / 0.2), d = smooth((t - 0.8) / 0.2);
        var lift = V(0, up, 0);
        L.position.lerp(lift, a).lerp(over, b).lerp(V(R.x, R.y, R.z), d);
        L.rotation.z = -R.tilt * (1 - a) - 1.25 * c * (1 - d) - R.tilt * d;
      }
      var top = P.pos.y + P.size.y;
      if (place.recipe && active) drawRecipe(place.recipe);
      var smoke = burnt || pot.stick >= 1, strength = burnt ? 0.8 : wet ? clamp((pot.temp - 62) / 35) * (ready ? 0.7 : 1) : 0;
      P.puffs.forEach(function(pf){
        pf.t += dt * 0.55; if (pf.t >= 1){ pf.t -= 1; pf.dx = rnd(-1, 1); pf.dz = rnd(-1, 1); }
        pf.sp.visible = strength > 0;
        if (!strength) return;
        pf.sp.material.color.setHex(smoke ? 0x4a4541 : 0xffffff);
        var e = pf.t, size = 0.26 + e * 0.5;
        pf.sp.position.set(P.pos.x + pf.dx * (0.1 + e * 0.1), top + e * 0.75, P.pos.z + pf.dz * (0.1 + e * 0.1));
        pf.sp.scale.set(size, size, 1);
        pf.sp.material.opacity = strength * Math.sin(Math.PI * e) * 0.85;
      });
    }

    // ---------- the computer in the office ------------------------------------------------------
    // E at the office chair: the chef sits down (index.html), then the screen comes on, the
    // restaurant's back-office program: ordering supplies, and the accounts. It looks like
    // the game's own paper notes (the recipe, the day's slip) pinned on dark wood. The mouse
    // is free while it is on; E or Esc switches it off and he gets up. The game goes on.
    var DOCK = V(6.95, 0, -12.75);   // where deliveries are put down in the storeroom
    // spot 0 for the delivery box, 1 .. 4 for buckets and packs, along the wall
    function dockSpot(slot){ return slot ? V(7.62, 0, -12.9 - (slot - 1) * 0.55) : DOCK.clone(); }   // (between the sacks and the boxes)
    var pc = null;   // while it is used: { page: 'supplies' | 'accounts' | 'reviews', cart, said: [text, kind], fresh, sig, when }
    var pcEl = document.createElement('div'); pcEl.className = 'hp-pc';
    pcEl.innerHTML = '<div class="case"><div class="screen"></div></div>';
    document.body.appendChild(pcEl);
    var pcScreen = pcEl.querySelector('.screen'), pcCase = pcEl.querySelector('.case');
    function fitPC(){ pcCase.style.transform = 'scale(' + Math.min(1, (window.innerWidth - 24) / 944, (window.innerHeight - 24) / 650) + ')'; }
    window.addEventListener('resize', fitPC);
    function lockMouse(){
      var cv = document.querySelector('canvas');
      try { var lock = cv && cv.requestPointerLock && cv.requestPointerLock(); if (lock && lock.catch) lock.catch(function(){}); } catch (err){}
    }
    function openPC(){
      if (pc) return;
      pc = { page: 'supplies', cart: emptyGoods(), said: null, fresh: true, sig: '' };
      setTimeout(function(){ if (pc) pc.fresh = false; }, 0);   // (fresh: until the key press that switched it on is over)
      if (ctx.releaseKeys) ctx.releaseKeys();
      if (document.exitPointerLock) document.exitPointerLock();
      fitPC(); pcEl.classList.add('on'); document.body.classList.add('hp-hold');
      drawPC();
    }
    function closePC(){
      if (!pc) return;
      pc = null; pcEl.classList.remove('on'); pcEl.classList.remove('tablet'); document.body.classList.remove('hp-hold');
      lockMouse();
      if (ctx.seat && ctx.seat.seated()) ctx.seat.stand();   // he gets up
    }
    // E at the chair: he sits down, then the screen comes on
    function sitAtPC(){
      if (pc || !ctx.seat || carried() || cutting || pouring || stirring) return;
      ctx.seat.sit(openPC, function(){ say('He cannot get to the chair \u2013 something is in the way', 4); });   // (refused while he jumps or stands on something)
    }
    // a small picture of a model, drawn once with the game's own renderer
    var thumbs = {};
    function thumb(kind){
      if (thumbs[kind] !== undefined) return thumbs[kind];
      var Rn = ctx.renderer, md = MODELS[kind];
      if (!Rn || !md || !md.obj) return '';
      try {
        var px = 128, rt = new T.WebGLRenderTarget(px, px), sc = new T.Scene(), sz = md.size, r = Math.max(sz.x, sz.y, sz.z);
        rt.texture.encoding = T.sRGBEncoding;
        sc.environment = scene.environment;
        sc.add(new T.AmbientLight(0xffffff, 0.7));
        var lamp = new T.DirectionalLight(0xffffff, 1.2); lamp.position.set(1.5, 3, 2); sc.add(lamp);
        var thing = instance(kind);
        if (md.align){ thing.rotation.y = Math.atan2(1.5, 1.9); r = Math.max(sz.x * 0.8, sz.y * 1.15, sz.z); }   // its length across the picture
        sc.add(thing);
        var cam = new T.PerspectiveCamera(28, 1, 0.01, 20);
        cam.position.set(r * 1.5, sz.y / 2 + r * 1.3, r * 1.9); cam.lookAt(V(0, sz.y / 2, 0));
        var oldTarget = Rn.getRenderTarget(), oldColor = new T.Color(), oldAlpha = Rn.getClearAlpha(), buf = new Uint8Array(px * px * 4);
        Rn.getClearColor(oldColor);
        try {
          Rn.setRenderTarget(rt); Rn.setClearColor(0x000000, 0); Rn.clear(); Rn.render(sc, cam);
          Rn.readRenderTargetPixels(rt, 0, 0, px, px, buf);
        } finally { Rn.setRenderTarget(oldTarget); Rn.setClearColor(oldColor, oldAlpha); rt.dispose(); }
        var cv = document.createElement('canvas'); cv.width = cv.height = px;
        var g = cv.getContext('2d'), img = g.createImageData(px, px);
        for (var y = 0; y < px; y++) img.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);   // (it comes upside down)
        g.putImageData(img, 0, 0);
        thumbs[kind] = cv.toDataURL();
      } catch (e){ console.error('Drawing the picture of ' + kind + ' failed:', e); thumbs[kind] = ''; }
      return thumbs[kind];
    }
    function clockText(){ var m = Math.floor(state.day.time + 1e-6); return Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60); }
    function minSec(t){ t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); }
    function oneDec(x){ return Math.round(x * 10) / 10; }
    var ICON = {
      pot: '<svg viewBox="0 0 24 24"><path d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 11h20M9 8c0-1.6 1.4-1.6 1.4-3.2M13.6 8c0-1.6 1.4-1.6 1.4-3.2"/></svg>',
      hat: '<svg viewBox="0 0 24 24"><path d="M7 14a4 4 0 0 1-.6-7.9A5 5 0 0 1 12 3a5 5 0 0 1 5.6 3.1A4 4 0 0 1 17 14"/><path d="M7 14v6h10v-6M7 17h10"/></svg>',
      overview: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
      supplies: '<svg viewBox="0 0 24 24"><path d="M4 10h16l-1.6 9.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z"/><path d="M8 10l4-6 4 6M9 14v3M12 14v3M15 14v3"/></svg>',
      equip: '<svg viewBox="0 0 24 24"><path d="M14 3.5l6.5 6.5-3 3L11 6.5z"/><path d="M12.5 8L4 16.5 7.5 20 16 11.5"/></svg>',
      staff: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6.2 6-6.2s6 2.6 6 6.2"/><circle cx="17" cy="9" r="2.5"/><path d="M15.6 14.1c3 .1 5.4 2.3 5.4 5.9"/></svg>',
      reviews: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z"/></svg>',
      design: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3" width="13" height="6" rx="1.5"/><path d="M16.5 6h3.5v5.5h-8V14"/><rect x="10.5" y="14" width="3" height="7" rx="1"/></svg>',
      accounts: '<svg viewBox="0 0 24 24"><path d="M5 20v-6M10 20V9M15 20v-9M20 20V5" stroke-width="3.2"/></svg>',
      menu: '<svg viewBox="0 0 24 24"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5V4.5M9 7.5h6M9 11h6"/></svg>',
      close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
      coins: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v4c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6M5 10v4c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-4M5 14v4c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-4"/></svg>',
      bowl: '<svg viewBox="0 0 24 24"><path d="M3 12h18a9 6.5 0 0 1-18 0z"/><path d="M8.5 9c0-1.6 1.2-1.6 1.2-3.2M12 9c0-1.6 1.2-1.6 1.2-3.2M15.5 9c0-1.6 1.2-1.6 1.2-3.2"/></svg>',
      clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',
      skills: '<svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2.2"/><circle cx="12" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><circle cx="12" cy="12.5" r="2.2"/><path d="M12 8.2v2.1M10.6 14.2L7.4 16.4M13.4 14.2l3.2 2.2"/></svg>',
      build: '<svg viewBox="0 0 24 24"><path d="M3 4h18v16H3z"/><path d="M3 11h8V4M11 11v4h10M15 15v5"/></svg>',
      furnish: '<svg viewBox="0 0 24 24"><path d="M7 3v8h9M7 11v10M16 11v10M7 16h9"/><path d="M7 3h2"/></svg>',
      craft: '<svg viewBox="0 0 24 24"><path d="M14 3.5l6.5 6.5-3 3L11 6.5z"/><path d="M12.5 8L4 16.5 7.5 20 16 11.5"/></svg>',
      lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
      check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
      star: '<svg viewBox="0 0 24 24" class="star"><path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z"/></svg>'
    };
    function pct(x){ return Math.round(clamp(x) * 100); }
    // one little box for each place in the kitchen: filled = there, dashed = on its way, empty = room
    function stockBoxes(have, coming, holds){
      var h = '';
      for (var n = 0; n < holds; n++) h += '<i class="' + (have - n > 0.95 ? 'full' : have - n > 0.05 ? 'half' : have + coming - n > 0.5 ? 'way' : '') + '"></i>';
      return h;
    }
    // the screen follows the state: drawn again whenever something on it has changed
    // the tablet's buttons, in order: [what it shows, its name]; Equipment, Staff and Design are parts of the shop
    var TABLET_NAV = [['overview', 'Overview'], ['supplies', 'Order'], ['skills', 'Skills'], ['build', 'Build'], ['equip', 'Equipment'], ['staff', 'Staff'], ['design', 'Design'], ['furnish', 'Furniture'], ['reviews', 'Reviews'], ['accounts', 'Finances'], ['menu', 'Menu']];
    var SHOP_GROUPS = { equip: ['kitchen', 'room', 'furniture', 'recipes'], staff: ['staff'], design: ['walls', 'tiles', 'floors'] };
    // what is worth doing next (the overview's list): [text, the page that helps (or null), done]
    function todoList(){
      var out = [], day = state.day;
      if (day.phase === 'prep') out.push(['Open the restaurant (the front door)', null, false]);
      var low = GOODS.filter(function(k){ return (k !== 'sausage' || known('sausage')) && stockOf(k) + coming(k) < Math.min(3, holds(k)); });
      out.push(low.length ? ['Order ' + low.map(function(k){ return GOOD[k].name.toLowerCase(); }).join(', '), 'supplies', false] : ['Enough ingredients in stock', 'supplies', true]);
      var dirty = Object.keys(state.items).filter(function(id){ return state.items[id].kind === 'dirty'; }).length;
      if (dirty) out.push(['Wash ' + dirty + (dirty === 1 ? ' dirty bowl' : ' dirty bowls'), null, false]);
      var mess = (state.grime || []).length + (state.trash || []).length + (play.getStains ? play.getStains().length : 0);
      if (mess >= 3) out.push(['Clean up: ' + mess + ' dirty spots and bits of trash', state.owned.cleaner ? null : 'staff', false]);
      if (!state.owned.waiter && shopItem('waiter') && !stepBlock('waiter') && state.money >= shopItem('waiter').price) out.push(['Hire a waiter', 'staff', false]);
      var up = SHOP.filter(function(t){ return t.cat === 'kitchen' && !state.owned[t.key] && !stepBlock(t.key) && state.money >= t.price; })[0];
      if (up) out.push(['Upgrade the kitchen: ' + up.name.toLowerCase(), 'equip', false]);
      if (out.filter(function(t){ return !t[2]; }).length === 0) out.push(['Everything is in order \u2013 well cooked!', null, true]);
      return out.slice(0, 4);
    }
    // a step's (or a thing's) picture, its state on the board and its detail card
    function skillPic(key){
      var k = PICTURE[key] || key, p = /\//.test(k) ? k : thumb(k);
      return p ? '<img src="' + p + '" alt="">' : ICON.skills;
    }
    function itemName(k){ var f = furnitureItem(k), t = shopItem(k); return f ? f.name : t ? t.name : k; }
    function itemPrice(k){ var f = furnitureItem(k), t = shopItem(k); return f ? f.price : t ? t.price : 0; }
    function itemCount(k){ return furnitureItem(k) ? state.furniture.filter(function(f){ return f.key === k; }).length : state.owned[k] ? 1 : 0; }
    function skillState(key, item){
      if (item){
        var lockI = stepBlock(item), n = itemCount(item);
        return { cls: 'item ' + (lockI ? 'locked' : n ? 'own' : 'open'), badge: lockI ? null : n ? (furnitureItem(item) ? n + '\u00d7' : '\u2713') : euro(itemPrice(item)) };
      }
      if (has(key)) return { cls: 'own', badge: '\u2713' };
      var block = stepBlock(key);
      return block ? { cls: 'locked', badge: (block.indexOf('Level') === 0 ? 'Lv ' + STEP[key].step.level : '\u{1F512}') } : { cls: 'open', badge: euro(stepPrice(key)) };
    }
    function skillDetail(key){
      var item = key.slice(0, 5) === 'item:' ? key.slice(5) : null, k = item || key, out = '<div class="card sk-detail"><i class="sk-big">' + skillPic(k) + '</i>';
      if (item){
        var f = furnitureItem(item), t = shopItem(item), block = stepBlock(item), n = itemCount(item);
        out += '<h4>' + itemName(item) + '</h4><p class="muted small">' + (f ? f.text : t.text) + '</p>' +
          '<div class="row"><span>Price</span><b>' + euro(itemPrice(item)) + '</b></div>' +
          (f ? '<div class="row"><span>You have</span><b>' + n + ' of ' + FURNITURE_MAX + '</b></div>' : '') +
          (block ? '<p class="sk-why">' + ICON.lock + 'Needs ' + stepName(NEEDS_LOOK[item]) + '</p>'
           : f ? (n >= FURNITURE_MAX ? '<p class="ok">You have enough of these.</p>' : '<button class="primary" data-do="furniture:' + item + '"' + (state.money < f.price ? ' disabled' : '') + '>Buy and place it</button>')
           : n ? '<p class="ok">\u2713 In the restaurant</p>' : '<button class="primary" data-do="purchase:' + item + '"' + (state.money < t.price ? ' disabled' : '') + '>Buy</button>');
      } else {
        var s = STEP[key], st = s.step, thing = shopItem(key), owned = has(key), why = owned ? null : stepBlock(key);
        out += '<h4>' + stepName(key) + '</h4><p class="muted small">' + (st.text || (thing && thing.text) || '') + '</p>' +
          '<div class="row"><span>Tree</span><b>' + s.tree.name + '</b></div>' +
          '<div class="row"><span>Level needed</span><b' + (level() < st.level ? ' class="warn"' : '') + '>' + st.level + '</b></div>' +
          (st.needs || s.tree.steps.indexOf(st) > 0 ? '<div class="row"><span>After</span><b>' + stepName(st.needs || s.tree.steps[s.tree.steps.indexOf(st) - 1].key) + '</b></div>' : '') +
          (stepPrice(key) ? '<div class="row"><span>Costs</span><b>' + euro(stepPrice(key)) + '</b></div>' : '') +
          (owned ? '<p class="ok" style="margin-top:8px">\u2713 ' + (stepPrice(key) ? 'Learned' : 'Where you start') + '</p>'
           : why ? '<p class="sk-why">' + ICON.lock + why + '</p>'
           : '<button class="primary" data-do="' + (thing ? 'purchase:' : 'learn:') + key + '"' + (state.money < stepPrice(key) ? ' disabled' : '') + '>' + (thing && thing.cat === 'staff' ? 'Hire' : thing ? 'Buy' : 'Learn') + ' \u00b7 ' + euro(stepPrice(key)) + '</button>');
      }
      return out + (pc.said ? '<p class="' + pc.said[1] + '" style="margin-top:6px">' + pc.said[0] + '</p>' : '') + '</div>';
    }
    // dragging the board, zooming it (kept while the page is drawn again)
    function skPlace(){
      var b = pcScreen.querySelector('.sk-board'); if (!b) return;
      var P = pc.skPan || (pc.skPan = { x: -10, y: -6, s: 0.72 });
      b.style.transform = 'translate(' + P.x.toFixed(1) + 'px,' + P.y.toFixed(1) + 'px) scale(' + P.s.toFixed(3) + ')';
    }
    var skDrag = null;
    pcEl.addEventListener('mousedown', function(e){
      if (!pc || pc.page !== 'skills' || e.button !== 0) return;
      var v = e.target.closest && e.target.closest('[data-skview]'); if (!v || (e.target.closest && e.target.closest('[data-do]'))) return;
      var P = pc.skPan || (pc.skPan = { x: -10, y: -6, s: 0.72 });
      skDrag = { x: e.clientX, y: e.clientY, px: P.x, py: P.y }; v.classList.add('drag'); e.preventDefault();
    }, true);
    window.addEventListener('mousemove', function(e){
      if (!skDrag || !pc || !pc.skPan) return;
      pc.skPan.x = skDrag.px + (e.clientX - skDrag.x); pc.skPan.y = skDrag.py + (e.clientY - skDrag.y); skPlace();
    });
    window.addEventListener('mouseup', function(){ if (!skDrag) return; skDrag = null; var v = pcScreen.querySelector('[data-skview]'); if (v) v.classList.remove('drag'); });
    pcEl.addEventListener('wheel', function(e){
      if (!pc || pc.page !== 'skills') return;
      var v = e.target.closest && e.target.closest('[data-skview]'); if (!v) return;
      e.preventDefault();
      var P = pc.skPan || (pc.skPan = { x: -10, y: -6, s: 0.72 }), r0 = v.getBoundingClientRect(), mx = e.clientX - r0.left, my = e.clientY - r0.top;
      var s = clamp(P.s * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 1.4), k = s / P.s;
      P.x = mx - (mx - P.x) * k; P.y = my - (my - P.y) * k; P.s = s; skPlace();   // (about the mouse)
    }, { passive: false });
    function drawPC(){
      if (!pc) return;
      var day = state.day, total = priceOf(pc.cart), boxes = parcels();
      var sig = [pc.page + '/' + (pc.group || '') + '/' + (pc.plot || '') + '/' + (pc.page === 'skills' ? Math.floor(state.xp || 0) + '/' + (pc.skSel || '') + '/' + state.furniture.length : '') + '/' + (pc.page === 'furnish' ? JSON.stringify(state.looks) + pc.fSel + state.furniture.map(function(f){ return f.id + ':' + (f.look || 0) + ':' + f.x + ':' + f.z + ':' + f.placed; }).join() + (ctx.tables ? ctx.tables.list().concat(ctx.tables.chairs(), ctx.tables.stools ? ctx.tables.stools() : []).map(function(t){ return t.x.toFixed(1) + t.z.toFixed(1) + (t.rot || 0).toFixed(1); }).join() : '') : '') + '/' + (pc.tablet ? (state.grime || []).length + (state.trash || []).length + (play.getStains ? play.getStains().length : 0) + '/' + Object.keys(state.items).length : ''), JSON.stringify(pc.cart), pc.said, state.money, JSON.stringify(state.prices) + JSON.stringify(state.offer), GOODS.map(function(k){ return oneDec(stockOf(k)) + '/' + room(k) + '/' + coming(k) + '/' + (state.store[k] || 0); }).join(' '),
                 state.orders.map(function(o){ return Math.ceil(o.left); }).join(','), boxes.map(function(p){ return p.at + JSON.stringify(p.goods); }).join(','),
                 day.n, day.phase, day.served, day.lost, day.sales, day.tips, day.spent, state.history.length, Object.keys(state.owned).join(','), pc.shopCat, state.furniture.length, state.furniture.filter(function(f){ return f.placed; }).length, state.reviews.length ? state.reviews[state.reviews.length - 1].id : 0].join('|');
      var when = pc.tablet ? clockText() : 'Day ' + day.n + ' · ' + clockText() + ' · ' + (day.phase === 'open' ? 'Open' : day.phase === 'prep' ? 'Closed' : 'Closed for today');
      if (sig === pc.sig){   // only the clock has moved on: its text alone is changed, the screen is not built again
        if (when !== pc.when){ pc.when = when; var clockEl = pcScreen.querySelector('.when'); if (clockEl) clockEl.textContent = when; }
        return;
      }
      pc.sig = sig; pc.when = when;
      var html = '', title, sub;
      if (pc.page === 'skills'){
        title = 'Skills'; sub = 'Drag the board with the mouse, the wheel zooms; click a step to see it';
        var lv = level(), xpNow = state.xp || 0, lo = LEVEL_XP[lv - 1] || 0, hi = LEVEL_XP[lv], share = hi ? (xpNow - lo) / (hi - lo) : 1;
        var head = '<div class="card sk-head"><div class="sk-lv">' + lv + '<small>Level</small></div><div style="flex:1"><div class="sk-bar"><i style="width:' + pct(share) + '%"></i></div>' +
          '<p class="muted small">' + (hi ? Math.floor(xpNow) + ' / ' + hi + ' XP \u00b7 cook, serve, clean and build to gain experience' : 'The highest level \u2013 a true master!') + '</p></div></div>';
        var CW = 118, RH = 150, PAD = 40, x0 = PAD, nodes = '', lines = '', titles = '', boardW = 0, boardH = 0;
        TREES.forEach(function(t){
          var lay = BOARD[t.key], cols = Math.max.apply(null, lay.map(function(n){ return n[1]; })) + 1, w = cols * CW;
          titles += '<div class="sk-title" style="left:' + x0 + 'px;width:' + w + 'px">' + ICON[t.icon] + '<b>' + t.name + '</b><small>' + t.sub + '</small></div>';
          var at = {};
          lay.forEach(function(n){ at[n[0]] = { x: x0 + n[1] * CW + CW / 2, y: 92 + n[2] * RH + 44 }; });
          lay.forEach(function(n){
            var p = at[n[0]], key = n[0], item = key.slice(0, 5) === 'item:' ? key.slice(5) : null, st = skillState(item ? null : key, item);
            if (n[3]){ var q = at[n[3]]; lines += '<path d="M' + q.x + ' ' + (q.y + 40) + ' C' + q.x + ' ' + (q.y + 80) + ' ' + p.x + ' ' + (p.y - 80) + ' ' + p.x + ' ' + (p.y - 40) + '" class="' + (st.cls === 'own' || st.cls === 'item own' ? 'own' : st.cls.indexOf('open') >= 0 ? 'open' : '') + '"/>'; }
            nodes += '<div class="sk-n ' + st.cls + (pc.skSel === key ? ' sel' : '') + (item ? ' leaf' : '') + '" data-do="sknode:' + key + '" style="left:' + (p.x - 52) + 'px;top:' + (p.y - 44) + 'px">' +
              '<i class="sk-pic">' + skillPic(item || key) + '</i><b>' + (item ? itemName(item) : stepName(key)) + '</b>' + (st.badge ? '<span class="sk-badge">' + st.badge + '</span>' : '') + '</div>';
            boardH = Math.max(boardH, p.y + 90);
          });
          x0 += w + 70; boardW = x0;
        });
        var board = '<div class="sk-view" data-skview><div class="sk-board" style="width:' + boardW + 'px;height:' + boardH + 'px">' +
          '<svg class="sk-lines" width="' + boardW + '" height="' + boardH + '">' + lines + '</svg>' + titles + nodes + '</div></div>';
        html = '<div class="col" style="flex:1;overflow:hidden">' + board + '</div><div class="col" style="width:250px;flex:none">' + head + skillDetail(pc.skSel || 'amb2') + '</div>';
      } else if (pc.page === 'furnish'){
        title = 'Furniture'; sub = 'Click anything on the plan – tables, chairs, lamps, the bar, its stools, your furniture – to give it a better look';
        var TL = ctx.tables, fx0 = state.owned.bigroom ? -15.5 : -10, FS = 60, tl = TL ? TL.list() : [], cl = TL ? TL.chairs() : [];
        var bought = state.furniture.filter(function(f){ return f.placed && MODELS[f.key] && MODELS[f.key].size; });
        var stl = TL && TL.stools ? TL.stools() : [], BAR = TL && TL.bar ? TL.bar() : null;   // (the bar across the partition's opening)
        var bx = [3.9, fx0], bz = [10, -10];   // (the plan shows the part of the room with the furniture, a little room around it)
        tl.concat(cl, bought, stl, BAR ? [{ x: BAR.x, z: BAR.z0 }, { x: BAR.x, z: BAR.z1 }] : []).forEach(function(p){ bx = [Math.min(bx[0], p.x - 0.7), Math.max(bx[1], p.x + 0.7)]; bz = [Math.min(bz[0], p.z - 0.7), Math.max(bz[1], p.z + 0.7)]; });
        if (bx[0] > bx[1]){ bx = [fx0, 3.9]; bz = [-10, 10]; }   // (no furniture yet: the whole room)
        bx = [Math.max(fx0 - 0.3, bx[0]), Math.min(4.6, bx[1])]; bz = [Math.max(-10.3, bz[0]), Math.min(10.3, bz[1])];
        // (lying across the screen: the room's length (z) from left to right, its width (x) from top to bottom)
        var PU = function(z){ return ((z - bz[0]) * FS).toFixed(1); }, PV = function(x){ return ((x - bx[0]) * FS).toFixed(1); };
        var fsel = pc.fSel && (pc.fSel[0] === 'piece' ? bought.indexOf(furniturePiece(pc.fSel[1])) >= 0 : pc.fSel[1] < pieceCount(pc.fSel[0])) ? pc.fSel : (pieceCount('table') ? ['table', 0] : null);
        // (each kind's step, price, name and picture: the bought pieces start at the step that unlocks them)
        var tierAt = function(k, i){ return k === 'piece' ? pieceLook(furniturePiece(i)) : tierOf(k, i); };
        var plan = '<svg class="plan fplan" viewBox="0 0 ' + ((bz[1] - bz[0]) * FS).toFixed(0) + ' ' + ((bx[1] - bx[0]) * FS).toFixed(0) + '">' +
          '<rect x="' + PU(-10) + '" y="' + PV(fx0) + '" width="' + (20 * FS).toFixed(1) + '" height="' + ((3.9 - fx0) * FS).toFixed(1) + '" class="room"/>';
        function piece(kind, i, x, z, w, d, rot){   // (w: across x, d: along z; a chair's back at its -z)
          var on = fsel && fsel[0] === kind && fsel[1] === i;
          return '<g data-do="fsel:' + kind + ':' + i + '" class="fp ft' + tierAt(kind, i) + (on ? ' on' : '') + '" transform="translate(' + PU(z) + ' ' + PV(x) + ') rotate(' + (rot * 180 / Math.PI).toFixed(1) + ')">' +
            '<rect x="' + (-d * FS / 2).toFixed(1) + '" y="' + (-w * FS / 2).toFixed(1) + '" width="' + (d * FS).toFixed(1) + '" height="' + (w * FS).toFixed(1) + '" rx="' + (kind === 'chair' ? 3 : 5) + '"/>' +
            (kind === 'chair' ? '<rect class="back" x="' + (-d * FS / 2).toFixed(1) + '" y="' + (-w * FS / 2).toFixed(1) + '" width="' + (d * FS * CHAIR_BACK_SHARE).toFixed(1) + '" height="' + (w * FS).toFixed(1) + '"/>' : '') + '</g>';
        }
        tl.forEach(function(t){ plan += piece('table', t.i, t.x, t.z, t.top.x * 2, t.top.z * 2, 0) + '<text x="' + PU(t.z - t.top.z * 0.62) + '" y="' + (+PV(t.x) + 11) + '">' + (t.i + 1) + '</text>'; });   // (its box: already as it stands)
        cl.forEach(function(c){ plan += piece('chair', c.k, c.x, c.z, c.size.x, c.size.z, c.rot); });
        if (BAR) plan += piece('bar', 0, BAR.x, (BAR.z0 + BAR.z1) / 2, BAR.d, BAR.z1 - BAR.z0, 0) + '<text class="flabel" x="' + PU((BAR.z0 + BAR.z1) / 2) + '" y="' + (+PV(BAR.x) + 9) + '">Bar</text>';
        stl.forEach(function(p, i){ var on = fsel && fsel[0] === 'stool' && fsel[1] === i;   // (the bar stools: little round seats)
          plan += '<g data-do="fsel:stool:' + i + '" class="fp flamp ft' + tierOf('stool', i) + (on ? ' on' : '') + '" transform="translate(' + PU(p.z) + ' ' + PV(p.x) + ')"><circle r="' + (0.2 * FS).toFixed(1) + '"/></g>'; });
        bought.forEach(function(f){ var fp = footprint(f.key, f.rot);   // (the bought furniture, with its name)
          plan += piece('piece', f.id, f.x, f.z, fp.hx * 2, fp.hz * 2, 0) + '<text class="flabel" x="' + PU(f.z) + '" y="' + (+PV(f.x) + 9) + '">' + itemName(f.key).split(' ').pop().replace(/^./, function(c){ return c.toUpperCase(); }) + '</text>'; });
        tl.forEach(function(t){ if (t.i >= pieceCount('lamp')) return;   // (each table's lamp hangs over its middle)
          var on = fsel && fsel[0] === 'lamp' && fsel[1] === t.i;
          plan += '<g data-do="fsel:lamp:' + t.i + '" class="fp flamp ft' + tierOf('lamp', t.i) + (on ? ' on' : '') + '" transform="translate(' + PU(t.z) + ' ' + PV(t.x) + ')"><circle r="' + (0.2 * FS).toFixed(1) + '"/>' +
            '<path d="M-5 -3a5 5 0 1 1 10 0c0 2.5-2 3.5-2 6h-6c0-2.5-2-3.5-2-6zM-3 6h6"/></g>'; });
        plan += '</svg>';
        var legend = '<div class="flegend">' + TREES[0].steps.map(function(s, n){ return '<span><i class="ft' + (n + 1) + '"></i>' + s.name + '</span>'; }).join('') + '</div>';
        var fcard = '<div class="card"><p class="muted">No tables yet.</p></div>';
        if (fsel){
          var fk = fsel[0], fi = fsel[1], fpc = fk === 'piece' && furniturePiece(fi), now = tierAt(fk, fi), nx = now + 1, nstep = TREES[0].steps[nx - 1];
          var oneLook = fpc && nstep && !MODELS[fpc.key + '_t' + nx];   // (a piece with no finer look)
          if (oneLook) nstep = null;
          var fprice = function(t){ return fpc ? piecePrice(fpc, t) : FURN_TIERS[fk][t]; };
          var fname = function(t){ return fpc ? (FURN_PIECE_NAME[fpc.key] || {})[t] || itemName(fpc.key) : FURN_TIER_NAME[fk][t]; };
          var fpic = function(t){ var first = fk === 'lamp' && t === 2 && ctx.lampFirst && ctx.lampFirst(fi),
            s = fpc ? (t > pieceBase(fpc.key) ? 'textures/tier_' + fpc.key + t + '.webp' : thumb(fpc.key)) : first ? 'textures/tier_' + first + '.webp' : FURN_TIER_PIC[fk][t] || (ctx.furnPic && ctx.furnPic(fk, t));
            return s ? '<img src="' + s + '" alt="">' : ''; };
          fcard = '<div class="card fdetail"><h4>' + (fpc ? fname(now) : fk === 'bar' ? 'The bar' : fk === 'stool' ? 'A bar stool' : fk === 'table' ? 'Table ' + (fi + 1) : fk === 'lamp' ? 'The lamp over table ' + (fi + 1) : cl[fi] && cl[fi].table >= 0 ? 'A chair at table ' + (cl[fi].table + 1) : 'A chair on its own') + '</h4>' +
            '<div class="fpics"><figure><i>' + fpic(now) + '</i><figcaption>Now<b>' + fname(now) + '</b></figcaption></figure>' +
            (nstep ? '<span class="farrow">›</span><figure><i>' + fpic(nx) + '</i><figcaption>Next<b>' + fname(nx) + '</b></figcaption></figure>' : '') + '</div>' +
            '<div class="row"><span>Look</span><b>' + TREES[0].steps[now - 1].name + ' (' + now + ' of 5)</b></div>' +
            (oneLook ? '<p class="muted" style="margin-top:8px">This piece has just the one look.</p>' : !nstep ? '<p class="ok" style="margin-top:8px">✓ The finest there is.</p>'
             : !has(nstep.key) ? '<p class="sk-why">' + ICON.lock + 'Learn “' + nstep.name + '” first (Skills)</p>'
             : '<button class="primary" data-do="lookup:' + fk + ':' + fi + '"' + (state.money < fprice(nx) ? ' disabled' : '') + '>Upgrade · ' + euro(fprice(nx)) + '</button>') +
            (pc.said ? '<p class="' + pc.said[1] + '" style="margin-top:6px">' + pc.said[0] + '</p>' : '') +
            '<p class="muted small" style="margin-top:10px">Finer furniture and lamps put guests in a better mood.</p></div>';
        }
        html = '<div class="col" style="flex:1"><div class="card" style="padding:8px">' + plan + legend + '</div></div><div class="col" style="width:280px;flex:none">' + fcard + '</div>';
      } else if (pc.page === 'build'){
        title = 'Build'; sub = 'Choose a place on the plan, then what to build there';
        var sel = PLOTS.filter(function(p){ return p.key === pc.plot; })[0] || PLOTS[0], SX = 18, OX = 16.5, OZ = 17;   // (the plan: metres to pixels)
        function rect(x0, x1, z0, z1, cls, extra){ return '<rect x="' + ((x0 + OX) * SX).toFixed(1) + '" y="' + ((z0 + OZ) * SX).toFixed(1) + '" width="' + ((x1 - x0) * SX).toFixed(1) + '" height="' + ((z1 - z0) * SX).toFixed(1) + '" class="' + cls + '"' + (extra || '') + '/>'; }
        function label(x, z, text, cls){ return '<text x="' + ((x + OX) * SX).toFixed(1) + '" y="' + ((z + OZ) * SX).toFixed(1) + '" class="' + (cls || '') + '">' + text + '</text>'; }
        var svg = '<svg class="plan" viewBox="0 0 520 500">' +
          rect(-10, 3.9, -10, 10, 'room') + label(-3.05, 0.3, 'Dining room') +
          rect(3.9, 10, -10, state.owned.kitchenext ? 10 : 5.8, 'room') + label(6.95, -2, 'Kitchen') +
          rect(3.9, 11.6, -16.2, -10, 'room back') + label(5.2, -15, 'Back rooms', 'small') +
          PLOTS.map(function(p){
            var done = p.builds.length && p.builds.every(function(k){ return has(k); });
            return '<g data-do="plot:' + p.key + '" class="plot' + (p.key === sel.key ? ' on' : '') + (p.later ? ' later' : '') + (done ? ' done' : '') + '">' + rect(p.x0, p.x1, p.z0, p.z1, 'lot') +
              label((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2 + 0.3, p.name, 'small') + '</g>';
          }).join('') + '</svg>';
        var opts = sel.later ? '<p class="muted">' + sel.text + '</p>' : '<p class="muted small" style="margin-bottom:8px">' + sel.text + '</p>' + sel.builds.map(function(k){
          var t = shopItem(k), owned = has(k), block = owned ? null : stepBlock(k);
          return '<div class="build-opt"><b>' + t.name + '</b><span class="price">' + euro(t.price) + '</span><p class="muted small">' + t.text + '</p>' +
            (owned ? '<span class="sk-ok">' + ICON.check + 'Built</span>' : block ? '<span class="sk-lock">' + ICON.lock + block + '</span>' : '<button class="primary small-btn" data-do="purchase:' + k + '"' + (state.money < t.price ? ' disabled' : '') + '>Build</button>') + '</div>';
        }).join('');
        html = '<div class="col" style="flex:1"><div class="card" style="padding:8px">' + svg + '</div></div><div class="col" style="width:262px;flex:none"><div class="card"><h4>' + sel.name + '</h4>' + opts +
          (pc.said ? '<p class="' + pc.said[1] + '" style="margin-top:6px">' + pc.said[0] + '</p>' : '') + '</div></div>';
      } else if (pc.page === 'overview'){
        title = 'Overview'; sub = 'Day ' + day.n + ' \u00b7 ' + (day.phase === 'open' ? 'open' : day.phase === 'prep' ? 'not open yet' : 'closed for today');
        var stars = state.reviews.length ? reputation() : 0, full = Math.round(stars);
        var stat = function(icon, color, name, value){ return '<div class="ov-stat"><span style="color:' + color + '">' + ICON[icon] + '</span><span>' + name + '</span><b>' + value + '</b></div>'; };
        var dayCard = '<div class="card"><h4>Today</h4><div class="ov-stats">' +
          stat('coins', '#d99a12', 'Takings', euro(day.sales + day.tips)) + stat('staff', '#4a5866', 'Guests', day.served + day.lost) + stat('bowl', '#4a5866', 'Dishes', day.served) + '</div></div>';
        var rateCard = '<div class="card"><h4>Rating</h4><div class="ov-rate">' + (state.reviews.length ?
          '<div class="score">' + ICON.star + stars.toFixed(1) + '</div><span class="stars">' + '\u2605\u2605\u2605\u2605\u2605'.slice(0, full) + '<i>' + '\u2605\u2605\u2605\u2605\u2605'.slice(full) + '</i></span>'
          : '<p class="muted" style="text-align:center">No reviews yet.<br>Serve your first guests!</p>') + '</div></div>';
        var todo = '<div class="card"><h4>To do</h4>' + todoList().map(function(t){
          var tag = t[1] && !t[2] ? 'button data-do="page:' + t[1] + '"' : 'div';
          return '<' + tag + ' class="todo' + (t[2] ? ' done' : '') + '"><i></i>' + t[0] + (t[1] && !t[2] ? '<em>' + TABLET_NAV.filter(function(n){ return n[0] === t[1]; })[0][1] + ' \u203a</em>' : '') + '</' + tag.split(' ')[0] + '>';
        }).join('') + '</div>';
        var stew = thumb('stew') || thumb('pot');
        var picCard = '<div class="card ov-pic">' + (stew ? '<img src="' + stew + '" alt="">' : '') + '<div class="steam"><i></i><i></i><i></i></div></div>';
        html = '<div class="ov">' + dayCard + rateCard + todo + picCard + '</div>';
      } else if (pc.page === 'supplies'){
        title = pc.tablet ? 'Order' : 'Supplies'; sub = 'Order what the kitchen needs';
        var cards = '';
        var shownG = GOODS.filter(function(k){ return k !== 'sausage' || (hasFridge() && known('sausage')) || stockOf(k) + coming(k) > 0; });
        shownG.forEach(function(k){
          var pic = thumb(k), have = stockOf(k), cap = holds(k), on = coming(k), n = pc.cart[k];
          cards += '<div class="card good"><div class="pic">' + (pic ? '<img src="' + pic + '" alt="">' : '') + '</div>' +
            '<div class="what"><b>' + GOOD[k].name + '</b><span class="price">' + euro(RULES.cost[k]) + (k === 'broth' ? ' per pot' : ' each') + '</span>' +
            '<div class="stock' + (cap > 8 ? ' many' : '') + '">' + stockBoxes(have, on, cap) + '</div>' +
            '<small>' + (k === 'broth' ? 'For ' + oneDec(have) + ' of ' + cap + ' pots' : k === 'sausage' ? state.fridge + ' in the fridge' : state.crates[k] + ' in the kitchen \u00b7 ' + state.store[k] + ' in the store') + (on ?' \u00b7 ' + on + ' on the way' : '') + '</small></div>' +
            '<div class="qty"><button data-do="minus:' + k + '"' + (n > 0 ? '' : ' disabled') + '>\u2212</button><b>' + n + '</b>' +
            '<button data-do="plus:' + k + '"' + (n < room(k) ? '' : ' disabled') + '>+</button></div></div>';
        });
        var poor = total > state.money, lines = '';
        GOODS.forEach(function(k){ if (pc.cart[k] > 0) lines += '<div class="row"><span>' + pc.cart[k] + ' \u00d7 ' + GOOD[k].name + '</span><span>' + euro(pc.cart[k] * RULES.cost[k]) + '</span></div>'; });
        var full = shownG.every(function(k){ return room(k) === 0; });
        var order = '<div class="card"><h4>Your order</h4>' + (lines || '<p class="muted">' + (full ? 'The kitchen is full \u2013 there is no room for more right now.' : 'Choose what you need with + and \u2212.') + '</p>') +
          '<div class="row total"><span>Total</span><b>' + euro(total) + '</b></div>' +
          '<div class="row after"><span>Till afterwards</span><span>' + signed(state.money - total) + '</span></div>' +
          (poor ? '<p class="warn">Not enough money in the till.</p>' : '') +
          '<button class="primary" data-do="buy"' + (total > 0 && !poor ? '' : ' disabled') + '>Order now</button>' +
          '<p class="muted small">Delivered to the storeroom in ' + RULES.delivery + ' s.</p></div>';
        var ships = '';
        if (pc.said) ships += '<p class="' + pc.said[1] + '" style="margin-bottom:6px">' + pc.said[0] + '</p>';
        var rows = [];   // boxes that are there first, then what is on its way
        boxes.forEach(function(p){
          rows.push('<div class="ship"><span class="tag here">' + (p.at === 'dock' ? 'In the storeroom' : 'Not unpacked') + '</span><div class="small cut">A box with ' + goodsText(p.goods) + '</div></div>');
        });
        state.orders.forEach(function(o){
          rows.push('<div class="ship"><span class="tag">On its way</span>' + minSec(o.left) + '<div class="small cut">' + (o.thing ? nameOf(o.thing, 'a') + thingNote(o.thing) : goodsText(o.goods)) + '</div>' +
                    '<div class="bar"><i style="width:' + pct(1 - o.left / RULES.delivery) + '%"></i></div></div>');
        });
        var fit = GOODS.filter(function(k){ return pc.cart[k] > 0; }).length >= 3 ? 1 : 2;   // (a long order leaves less room below it)
        ships += '<div class="' + (Math.min(fit, rows.length) === 1 ? 'one' : '') + '">' + rows.slice(0, fit).join('') + '</div>';
        if (rows.length > fit) ships += '<p class="muted small">+ ' + (rows.length - fit) + ' more</p>';
        if (!state.orders.length && !boxes.length && !pc.said) ships += '<p class="muted">Nothing on its way.</p><p class="muted small">Unpack a delivered box at the crates in the storeroom or in the kitchen, the broth at its shelf and sausages at the fridge.</p>';
        html = '<div class="col' + (shownG.length > 4 ? ' tight' : '') + '" style="flex:1">' + cards + '</div><div class="col" style="width:252px;flex:none">' + order + '<div class="card" style="flex:1;min-height:0"><h4>Deliveries</h4>' + ships + '</div></div>';
      } else if (pc.page === 'menu'){
        title = 'Menu'; sub = 'What the guests can order, and what it costs';
        var rowsM = '';
        Object.keys(RECIPES).forEach(function(k){
          var D = dishOf(k), on = known(k) && state.offer[k] !== false, pr = dishPrice(k), diff = pr - D.price;
          if (!known(k)){ rowsM += '<div class="card good"><div class="what"><b>' + D.name + '</b><br><small>Buy the recipe in the shop (Recipes) to put it on the menu.</small></div></div>'; return; }
          rowsM += '<div class="card good"><div class="what"><b>' + D.name + '</b><span class="price">' + euro(pr) + ' a bowl</span><br><small>' +
            FOOD.filter(function(v){ return D.needs[v] > 0; }).map(function(v){ return D.needs[v] + ' ' + (D.needs[v] > 1 ? GOOD[v].name.toLowerCase() : KINDS[v].a.replace(/^an? /, '')); }).join(', ') +
            ' \u00b7 usually ' + euro(D.price) + (diff > 0 ? ' \u00b7 <span class="warn">dearer: guests like it less</span>' : diff < 0 ? ' \u00b7 cheaper: guests like it more' : '') + '</small></div>' +
            '<div class="qty"><button data-do="cheaper:' + k + '"' + (on && pr > PRICE_RANGE[0] ? '' : ' disabled') + '>\u2212</button><b>' + pr + '</b>' +
            '<button data-do="dearer:' + k + '"' + (on && pr < PRICE_RANGE[1] ? '' : ' disabled') + '>+</button></div>' +
            '<button class="' + (on ? '' : 'primary ') + 'small-btn" data-do="offer:' + k + ':' + (on ? 'off' : 'on') + '">' + (on ? 'Take off' : 'Put on') + '</button></div>';
        });
        var noteM = (pc.said ? '<p class="' + pc.said[1] + '">' + pc.said[0] + '</p>' : '') +
          '<p class="muted">Guests order one of the dishes on the menu. If they get something else, they like it less.</p>' +
          '<p class="muted small">The usual price is fair. Each euro more brings more money per bowl, but the guests think it is worth less and a few stay away. Cheaper brings a few more.</p>';
        html = '<div class="col" style="flex:1">' + rowsM + '</div><div class="col" style="width:252px;flex:none"><div class="card"><h4>On the menu today</h4>' +
          menu().map(function(k){ return '<div class="row"><span>' + dishOf(k).name + '</span><b>' + euro(dishPrice(k)) + '</b></div>'; }).join('') + noteM + '</div></div>';
      } else if (pc.page === 'shop'){
        title = 'Shop'; sub = 'Things for the restaurant';
        var cat = pc.shopCat || 'kitchen', CATS = [['kitchen', 'Kitchen'], ['room', 'Room'], ['furniture', 'Furniture'], ['walls', 'Walls'], ['tiles', 'Tiles'], ['floors', 'Floors'], ['expand', 'Expand'], ['recipes', 'Recipes'], ['staff', 'Staff']];
        if (pc.tablet && SHOP_GROUPS[pc.group]){
          CATS = CATS.filter(function(c){ return SHOP_GROUPS[pc.group].indexOf(c[0]) >= 0; });
          if (!CATS.some(function(c){ return c[0] === cat; })) cat = pc.shopCat = CATS[0][0];
          title = pc.group === 'equip' ? 'Equipment' : pc.group === 'staff' ? 'Staff' : 'Design';
          sub = pc.group === 'equip' ? 'Kitchen, room, furniture and more' : pc.group === 'staff' ? 'Hire help for the restaurant' : 'Paint, tiles and floors';
        }
        var items = (CATS.length > 1 ? '<div class="cats">' + CATS.map(function(c){ return '<button class="cat' + (c[0] === cat ? ' on' : '') + '" data-do="cat:' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' : '');
        function card(picHtml, name, price, text, action){
          return '<div class="card good">' + '<div class="pic">' + picHtml + '</div>' +   // (one thing in the shop)
            '<div class="what"><b>' + name + '</b>' + (price !== null ? '<span class="price">' + euro(price) + '</span>' : '') + '<br><small>' + text + '</small></div>' + action + '</div>';
        }
        function img(k){ var p = /\//.test(k) ? k : thumb(k); return p ? '<img src="' + p + '" alt="">' : ''; }   // (a picture's path, or a model drawn)
        function buyBtn(cmd, price, label){ return '<button class="primary small-btn" data-do="' + cmd + '"' + (state.money < price ? ' disabled' : '') + '>' + (label || 'Buy') + '</button>'; }
        if (cat === 'kitchen' || cat === 'room' || cat === 'expand' || cat === 'recipes' || cat === 'staff') SHOP.forEach(function(t){
          if (t.cat !== cat || (t.key === 'waiter' && !(ctx.getWaiter && ctx.getWaiter().ready())) || (t.key === 'cleaner' && !ctx.getCleaner) || (t.key === 'recipe_sausage' && !hasFridge()) || (t.key === 'pot2' && !ctx.getKitchen().potAt2)) return;
          var why = state.owned[t.key] ? null : stepBlock(t.key);
          if (why){ items += card(img(t.pic), t.name, t.price, t.text, '<span class="sk-lock">' + ICON.lock + why + '</span>'); return; }
          items += card(img(t.pic), t.name, t.price, t.text, state.owned[t.key] ? (t.cat === 'staff' ? '<span class="staff-act"><span class="tag here">Hired</span><button class="small-btn" data-do="dismiss:' + t.key + '">Let him go</button></span>' : '<span class="tag here">Bought</span>') : buyBtn('purchase:' + t.key, t.price, t.cat === 'staff' ? 'Hire' : null));
        });
        else if (cat === 'furniture') FURNITURE.forEach(function(t){
          if (MODELS[t.key].failed) return;   // (its model is missing)
          var n = state.furniture.filter(function(f){ return f.key === t.key; }).length, waiting = state.furniture.some(function(f){ return !f.placed; });
          items += card(img(t.key), t.name, t.price, t.text + (n ? ' (you have ' + n + ')' : ''),
            stepBlock(t.key) ? '<span class="sk-lock">' + ICON.lock + stepBlock(t.key) + '</span>' : n >= FURNITURE_MAX ? '<span class="tag here">Enough</span>' : waiting ? '<span class="tag">Place the last one first</span>' : buyBtn('furniture:' + t.key, t.price));
        });
        else {
          var part = cat === 'walls' ? 'wall' : cat === 'tiles' ? 'tile' : 'floor';
          LOOK[part].forEach(function(t){
            var id = part + ':' + t.key;
            var pic = t.swatch ? '<i class="swatch" style="background:' + t.swatch + '"></i>' : '<i class="swatch" style="background:#3a2414 url(' + t.img + ') center/120px"></i>';
            items += card(pic, t.name + (part === 'wall' ? ' paint' : ''), part === 'floor' ? RULES.restore.floorSquare : t.price,
              part === 'wall' ? 'A bucket with a roller, for ' + PAINT_COVERS + ' wall panels. Paint them one by one.' : part === 'tile' ? 'A pack of ' + RULES.restore.tileCovers + ' tiles: one covers a wall panel. Put the pack down near the wall, then hold the left mouse button at the wall.' : 'Choose it, and the mallet is in your hand: hold the left mouse button at a square of floor. Each square costs ' + RULES.restore.floorSquare + ' \u20ac.',
              part === 'floor' ? (state.floorPick === t.key ? '<span class="tag here">Chosen</span> ' : '') + '<button class="primary small-btn" data-do="pickfloor:' + t.key + '">' + (state.floorPick === t.key ? 'Mallet' : 'Choose') + '</button>' : buyBtn('buylook:' + id, t.price));
          });
          items += '<p class="muted small" style="color:#ead9b8">' + (pc.tablet ? 'Bought on the tablet, it stands in front of you at once.' : 'Delivered to the storeroom like supplies. Carry it to the dining room and put it down there (F).') + ' Paint with the roller from the storeroom: dip it in the bucket (E), then hold the left mouse button at a wall piece. Floors: choose one, the mallet is in your hand at once – hold the left mouse button at a square of floor.</p>';
        }
        var placedN = state.furniture.filter(function(f){ return f.placed; }).length;
        var info = '<div class="card note"><h4>The restaurant</h4>' +
          '<div class="row"><span>How guests like the room</span><b>' + Math.round(mood() * 100) + ' %</b></div>' +
          '<div class="row"><span>Furniture placed</span><b>' + placedN + '</b></div>' +
          '<div class="row"><span>Crates (kitchen / store)</span><b>' + kitchenCap() + ' / ' + storeCap() + '</b></div>' +
          '<div class="row"><span>Bowls</span><b>' + (RULES.bowls + (state.owned.bowls ? SHOP_EFFECT.bowls : 0)) + '</b></div>' +
          (hasFridge() ? '<div class="row"><span>Sausages in the fridge</span><b>' + state.fridge + ' / ' + fridgeCap() + '</b></div>' : '') +
          '<div class="row"><span>Cooking time</span><b>' + Math.round(dishOf(potDish()).cookTime * (state.owned.stove ? SHOP_EFFECT.stove : 1)) + ' s</b></div>' +
          '<p class="muted small" style="margin-top:9px">' + (cat === 'furniture' ? 'When you get up, the new piece follows your view: E puts it down, F turns it. E at a piece moves it again.' : 'Everything is delivered at once and paid from the till.') + '</p>' +
          (pc.said ? '<p class="' + pc.said[1] + '" style="margin-top:6px">' + pc.said[0] + '</p>' : '') + '</div>';
        html = '<div class="col" style="flex:1">' + items + '</div><div class="col" style="width:252px;flex:none">' + info + '</div>';
      } else if (pc.page === 'reviews'){
        title = 'Reviews'; sub = 'What the guests say';
        var latest = state.reviews.slice(-RULES.review.keep), count = [0, 0, 0, 0, 0, 0], avg = reputation();
        latest.forEach(function(r){ count[r.stars]++; });
        function starRow(n){ return '<span class="stars">' + '\u2605\u2605\u2605\u2605\u2605'.slice(0, n) + '<i>' + '\u2605\u2605\u2605\u2605\u2605'.slice(n) + '</i></span>'; }
        var sum = '<div class="card note"><h4>The restaurant\u2019s stars</h4>';
        if (latest.length){
          sum += '<div class="big">' + avg.toFixed(1) + ' ' + starRow(Math.round(avg)) + '</div><p class="muted small">from the last ' + latest.length + (latest.length === 1 ? ' review' : ' reviews') + '</p>';
          [5, 4, 3, 2, 1].forEach(function(n){ sum += '<div class="row"><span>' + starRow(n) + '</span><b>' + count[n] + '</b></div>'; });
        } else sum += '<p class="muted">Nobody has written a review yet.</p>';
        sum += '<p class="muted small" style="margin-top:9px">Good food, quick service and a clean floor make good reviews. More stars bring more guests.</p>' +
          '<p class="muted small" style="margin-top:6px">The sign in a guest’s bubble tells their way: an hourglass – in a hurry, a star – a picky eater, a coin – counts every euro.</p></div>';
        var said = '';
        latest.slice(-4).reverse().forEach(function(r){
          said += '<div class="card rev">' + starRow(r.stars) + '<p class="quote">\u201c' + esc(r.text) + '\u201d</p><p class="muted small">\u2013 ' + esc(GUEST_NAMES.hasOwnProperty(r.who) ? GUEST_NAMES[r.who] + (guestType(r.who).label ? ' (' + guestType(r.who).label + ')' : '') : 'A guest') + ', day ' + r.day + '</p></div>';
        });
        html = '<div class="col" style="width:278px;flex:none">' + sum + '</div><div class="col" style="flex:1">' + said + '</div>';
      } else {
        title = pc.tablet ? 'Finances' : 'Accounts'; sub = 'Day ' + day.n + ' so far, and the days before';
        var soFar = day.sales + day.tips - day.spent;
        function line(name, value, cls){ return '<div class="row' + (cls ? ' ' + cls : '') + '"><span>' + name + '</span><b>' + value + '</b></div>'; }
        var days = '';
        if (!state.history.length) days = '<p class="muted">No day is finished yet. End a day at the front door to see it here.</p>';
        else {
          days = '<table><tr><th>Day</th><th>Guests</th><th>Takings</th><th>Supplies</th><th>Profit</th><th>Till</th></tr>';
          state.history.slice(-5).reverse().forEach(function(r){
            days += '<tr><td>Day ' + r.n + '</td><td>' + r.served + '</td><td>' + euro(r.sales + r.tips) + '</td><td>' + signed(-r.cost) + '</td><td class="' + (r.profit < 0 ? 'neg' : r.profit > 0 ? 'pos' : '') + '">' + signed(r.profit) + '</td><td>' + signed(r.money) + '</td></tr>';
          });
          days += '</table>';
        }
        // (the same lines as on the slip at the end of the day)
        html = '<div class="col" style="width:278px;flex:none"><div class="card note"><h4>Today \u2013 day ' + day.n + '</h4>' +
          line('Guests served', day.served) + line('Guests who left hungry', day.lost, day.lost ? 'minus' : '') +
          line('Food sold', euro(day.sales)) + line('Tips', euro(day.tips)) + line('Bought', signed(-day.spent), day.spent ? 'minus' : '') +
          line('Profit so far', signed(soFar), 'total ' + (soFar < 0 ? 'minus' : soFar > 0 ? 'plus' : '')) + line('In the till', signed(state.money), 'till') + '</div></div>' +
          '<div class="col" style="flex:1"><div class="card note"><h4>Earlier days</h4>' + days + '</div></div>';
      }
      var scrolled = [].map.call(pcScreen.querySelectorAll('.col'), function(c){ return c.scrollTop; }), samePage = pc.scrollKey === pc.page + '/' + (pc.shopCat || '');   // (built again: each column stays where it was scrolled to)
      pc.scrollKey = pc.page + '/' + (pc.shopCat || '');
      pcScreen.innerHTML =
        (pc.tablet ?
          '<div class="side"><div class="logo"><i>' + ICON.hat + '</i><span>Hot Spot Go<small>Tablet</small></span></div>' +
          TABLET_NAV.map(function(n){ var on = n[0] === pc.page || (pc.page === 'shop' && n[0] === pc.group); return '<button class="nav' + (on ? ' on' : '') + '" data-do="page:' + n[0] + '">' + ICON[n[0]] + n[1] + '</button>'; }).join('') +
          '<span class="grow"></span><button class="nav out" data-do="close">' + ICON.close + 'Close<kbd>Tab</kbd></button></div>'
        :
          '<div class="side"><div class="logo"><i>' + ICON.pot + '</i><span>Hot Spot Go<small>Back office</small></span></div>' +
          '<button class="nav' + (pc.page === 'overview' ? ' on' : '') + '" data-do="page:overview">Overview</button>' +
          '<button class="nav' + (pc.page === 'supplies' ? ' on' : '') + '" data-do="page:supplies">Supplies</button>' +
          '<button class="nav' + (pc.page === 'accounts' ? ' on' : '') + '" data-do="page:accounts">Accounts</button>' +
          '<button class="nav' + (pc.page === 'reviews' ? ' on' : '') + '" data-do="page:reviews">Reviews</button>' +
          '<button class="nav' + (pc.page === 'menu' ? ' on' : '') + '" data-do="page:menu">Menu</button>' +
          '<button class="nav' + (pc.page === 'shop' ? ' on' : '') + '" data-do="page:shop">Shop</button>' +
          '<span class="grow"></span><button class="nav out" data-do="close">Get up<kbd>E</kbd></button></div>') +
        '<div class="main"><div class="top"><h2>' + title + '<small>' + sub + '</small></h2><span class="grow"></span>' +
        (pc.tablet ?
          '<span class="chip till"><i></i>' + signed(state.money) + '</span>' +
          (state.reviews.length ? '<span class="chip">' + ICON.star + reputation().toFixed(1) + '</span>' : '') +
          '<span class="chip">' + ICON.clock + '<span class="when">' + when + '</span></span>'
        :
          '<span class="chip' + (day.phase === 'open' ? ' open' : day.phase === 'prep' ? '' : ' late') + '"><i></i><span class="when">' + when + '</span></span>' +
          '<span class="chip till"><i></i>' + signed(state.money) + '</span>') +
        '</div><div class="page">' + html + '</div></div>';
      if (samePage) [].forEach.call(pcScreen.querySelectorAll('.col'), function(c, i){ if (scrolled[i]) c.scrollTop = scrolled[i]; });
      if (pc.page === 'skills') skPlace();
    }
    // a button on the screen: 'plus:potato', 'minus:potato', 'buy', 'page:accounts', 'close'
    function pcDo(cmd){
      if (!pc) return;
      var p = cmd.split(':'), k = p[1];
      pc.said = null;
      if (p[0] === 'plus'){ if (GOOD[k] && pc.cart[k] < room(k)) pc.cart[k]++; }
      else if (p[0] === 'minus'){ if (GOOD[k] && pc.cart[k] > 0) pc.cart[k]--; }
      else if (p[0] === 'sknode'){ pc.skSel = p.slice(1).join(':'); }
      else if (p[0] === 'plot'){ if (PLOTS.some(function(x){ return x.key === k; })) pc.plot = k; }
      else if (p[0] === 'learn'){ if (act('learn', k)){ pc.said = [stepName(k) + ' \u2013 learned!', 'ok']; saveNow(false); } else pc.said = ['This is not possible.', 'warn']; }
      else if (p[0] === 'page'){
        if (SHOP_GROUPS[k]){ pc.page = 'shop'; pc.group = k; if (SHOP_GROUPS[k].indexOf(pc.shopCat) < 0) pc.shopCat = SHOP_GROUPS[k][0]; }
        else { pc.page = k === 'accounts' || k === 'reviews' || k === 'shop' || k === 'menu' || k === 'overview' || k === 'skills' || k === 'build' || k === 'furnish' ? k : 'supplies'; pc.group = null; }
      }
      else if (p[0] === 'fsel' && k === 'piece'){ if (furniturePiece(+p[2])) pc.fSel = [k, +p[2]]; }
      else if (p[0] === 'fsel'){ if (FURN_KINDS.indexOf(k) >= 0 && +p[2] >= 0 && +p[2] < pieceCount(k)) pc.fSel = [k, +p[2]]; }
      else if (p[0] === 'lookup'){
        if (act('lookUp', { kind: k, i: +p[2] })){ pc.said = [(k === 'piece' ? FURN_PIECE_NAME[furniturePiece(+p[2]).key][pieceLook(furniturePiece(+p[2]))] : FURN_TIER_NAME[k][tierOf(k, +p[2])]) + ' – in place!', 'ok']; saveNow(false); }
        else pc.said = ['This is not possible.', 'warn'];
      }
      else if (p[0] === 'dearer' || p[0] === 'cheaper'){ if (!act('price', { dish: k, price: dishPrice(k) + (p[0] === 'dearer' ? 1 : -1) })) pc.said = ['The price cannot go ' + (p[0] === 'dearer' ? 'higher.' : 'lower.'), 'warn']; else saveNow(false); }
      else if (p[0] === 'offer'){ if (!act('offer', { dish: k, on: p[2] === 'on' })) pc.said = ['At least one dish stays on the menu.', 'warn']; else saveNow(false); }
      else if (p[0] === 'cat') pc.shopCat = k;
      else if (p[0] === 'furniture'){
        var ft = furnitureItem(k);
        if (ft && act('buyFurniture', k)){ pc.said = [ft.name + ' \u2013 bought! Get up and place it.', 'ok']; saveNow(false); }
        else pc.said = ['This is not possible.', 'warn'];
      }
      else if (p[0] === 'pickfloor'){
        var pf = lookItem('floor', k), mine = carried();
        if (pf && ((mine && mine.kind !== 'mallet') || (!mine && (heldProp || (play.handsFree && !play.handsFree()))))) pc.said = ['Put down what you are carrying first.', 'warn'];
        else if (pf && act('pickFloor', k)){ say(pf.name + ' \u2013 hold the left mouse button at a square (' + RULES.restore.floorSquare + ' \u20ac each)', 5); saveNow(false); if (pc.tablet) closePC(); else drawPC(); return; }
        else pc.said = ['This is not possible.', 'warn'];
      }
      else if (p[0] === 'buylook' && pc.tablet){
        var hid = k + ':' + p[2], ht = lookItem(k, p[2]), spot = spotAhead();
        if (ht && spot && act('buyLookHere', { id: hid, x: spot.x, z: spot.z, rot: spot.rot })){ pc.said = [ht.name + ' \u2013 bought! It stands in front of you.', 'ok']; saveNow(false); }
        else pc.said = [!ht || state.money < ht.price ? 'This is not possible.' : !spot ? 'No room in front of you \u2013 step into the open.' : 'Use up the buckets and packs you have first.', 'warn'];
      }
      else if (p[0] === 'buylook'){
        var lid = k + ':' + p[2], lt = lookItem(k, p[2]);
        if (lt && act('buyLook', lid)){ pc.said = [lt.name + ' \u2013 ordered! It comes to the storeroom.', 'ok']; saveNow(false); }
        else pc.said = [lt && state.money >= lt.price ? 'No more room in the storeroom \u2013 use up what is there first.' : 'This is not possible.', 'warn'];
      }
      else if (p[0] === 'dismiss'){
        var td = shopItem(k);
        if (td && act('dismiss', k)){ pc.said = [td.name + ' – let go. No more wages.', 'ok']; saveNow(false); }
        else pc.said = ['This is not possible.', 'warn'];
      }
      else if (p[0] === 'purchase'){
        var t = shopItem(k);
        if (t && act('purchase', k)){ pc.said = [t.name + ' \u2013 bought!', 'ok']; saveNow(false); }
        else pc.said = ['This is not possible.', 'warn'];
      }
      else if (p[0] === 'buy'){
        if (act('buy', pc.cart)){ pc.cart = emptyGoods(); pc.said = ['Ordered \u2013 thank you!', 'ok']; saveNow(false); }
        else pc.said = ['This order is not possible.', 'warn'];
      } else if (p[0] === 'close'){ closePC(); return; }
      drawPC();
    }
    // (on pressing down, not on letting go: the screen may be drawn again in between)
    pcEl.addEventListener('mousedown', function(e){
      var t = e.target;
      while (t && t !== pcEl && !(t.getAttribute && t.getAttribute('data-do'))) t = t.parentNode;
      if (!t || t === pcEl || t.disabled) return;
      e.preventDefault(); pcDo(t.getAttribute('data-do'));
    });
    window.addEventListener('keydown', function(e){
      if (!pc || pc.fresh || e.repeat) return;   // (not the key press that switched it on, not a key held down)
      var k = e.key.toLowerCase();
      if (k === 'e' || k === 'escape') closePC();
    });
    window.addEventListener('keydown', function(e){ if (e.repeat || pc || hold || e.key.toLowerCase() !== 'r') return; var it = carried(); if (it && it.kind === 'roller'){ bigRoller = !bigRoller; say(bigRoller ? 'Large roller (faster)' : 'Small roller', 2); } });
    // the tablet: Tab opens it anywhere (not while sitting at the computer, paused or busy with the hands), Tab closes it
    window.addEventListener('keydown', function(e){
      if (e.key !== 'Tab') return;
      e.preventDefault();
      if (e.repeat) return;
      toggleTablet();
    });

    // ---------- restoring the restaurant (House Flipper style) -------------------------------
    // Grime on walls and floor: the cloth held on it with the left mouse button scrubs it off (it fades).
    // Trash lying about: with the trash bag in his hand a left click puts a piece in; a full bag goes into
    // the bin in the cleaning closet (E there, or thrown in). The front windows: the left mouse button held
    // with the cloth, he looks over the glass and wipes off what the view passes over. Wall tiles: a pack
    // put down near a wall, the left mouse button held at a wall panel tiles it. Tab: the tablet (shop).
    var RS = RULES.restore, scrub = null, winWipe = null;   // scrub: { id }; winWipe: { id }
    var WIN = { w: 1.3, h: 1.15, sill: 1.05, z: 9.97, list: [{ id: 'w0', x: -7.6 }, { id: 'w1', x: -4.4 }, { id: 'w2', x: 0.75 }] };
    function lookThing(part, key){
      if (part === 'wall') return { kind: 'paint', color: key, left: PAINT_COVERS };
      if (part === 'tile') return { kind: 'tiles', tile: key, left: RS.tileCovers };
      return { kind: 'boards', floor: key, left: FLOOR_COVERS };
    }
    function winCells(){ return RS.windowCells[0] * RS.windowCells[1]; }
    function dirtyCells(share, had){   // a window's cells, each dirty with this chance (what was dirty stays so)
      var s = ''; for (var i = 0; i < winCells(); i++) s += (had && had[i] === '1') || Math.random() < share ? '1' : '0';
      return s;
    }
    function windowDirt(id){ var s = state.windows[id]; if (typeof s !== 'string') return 0; var n = 0; for (var i = 0; i < s.length; i++) if (s[i] === '1') n++; return n / winCells(); }
    function restoreDirt(){   // what grime, trash and dirty windows take off "clean" (in floor stains)
      var w = 0; WIN.list.forEach(function(x){ w += windowDirt(x.id); });
      return RS.dirt.grime * state.grime.length + RS.dirt.trash * state.trash.length + RS.dirt.window * w / WIN.list.length;
    }
    // (a loaded game: only well-formed grime, trash and windows)
    function cleanRestore(st){
      st.grime = (Array.isArray(st.grime) ? st.grime : []).filter(function(g){ return !!g && num(g.id) && num(g.x) && num(g.y) && num(g.z) && num(g.size) && num(g.left) && g.left > 0 && g.left <= 1 && (g.wall === null || typeof g.wall === 'string'); }).slice(0, RS.grimeMax);
      st.trash = (Array.isArray(st.trash) ? st.trash : []).filter(function(t){ return !!t && num(t.id) && num(t.x) && num(t.z) && (t.type === 0 || t.type === 1 || t.type === 2); }).slice(0, RS.trashMax);
      var w = {}; WIN.list.forEach(function(x){ var s = st.windows && st.windows[x.id]; w[x.id] = typeof s === 'string' && s.length === winCells() && /^[01]+$/.test(s) ? s : dirtyCells(0); }); st.windows = w;
      st.restored = st.restored !== false;
      var bg = st.items[st.tools.bag]; if (bg) bg.load = num(bg.load) ? Math.max(0, Math.min(RS.bagHolds, Math.floor(bg.load))) : 0;
    }
    function freeAt(x, z, r){ return !ctx.floorFree || ctx.floorFree(x, z, r); }
    function newGrimeOnWall(){
      var S2 = ctx.surfaces; if (!S2) return null;
      var ps = S2.panels.filter(function(p){ return p.area === 'main' && !(p.y0 > 0); }); if (!ps.length) return null;
      var p = ps[Math.floor(Math.random() * ps.length)], size = rnd(0.35, 0.7), c = rnd(p.a + size / 2 + 0.05, p.b - size / 2 - 0.05), y = rnd(0.35, 2.1);
      if (p.along === 'x' && p.at > 9 && WIN.list.some(function(w){ return Math.abs(c - w.x) < WIN.w / 2 + size / 2 && y + size / 2 > WIN.sill - 0.05; })) y = rnd(0.3, WIN.sill - size / 2 - 0.08);   // (not over a window)
      var at = p.along === 'x' ? { x: c, z: p.at } : { x: p.at, z: c };
      return { id: state.nextId++, wall: p.id, x: at.x, y: y, z: at.z, size: size, rot: rnd(0, 6.28), kind: Math.floor(rnd(0, 4)) % 4, left: 1 };
    }
    function newGrimeOnFloor(){
      for (var tries = 0; tries < 30; tries++){
        var x = rnd(-9.3, 1.6), z = rnd(-9.3, 9.3);
        if (!freeAt(x, z, 0.45)) continue;
        return { id: state.nextId++, wall: null, x: x, y: 0, z: z, size: rnd(0.6, 1.0), rot: rnd(0, 6.28), kind: Math.floor(rnd(0, 4)) % 4, left: 1 };
      }
      return null;
    }
    function newTrash(x, z){
      for (var tries = 0; tries < 30; tries++){
        var tx = x !== undefined ? x + rnd(-0.6, 0.6) : rnd(-9.3, 1.6), tz = z !== undefined ? z + rnd(-0.6, 0.6) : rnd(-9.3, 9.3);
        if (!freeAt(tx, tz, 0.12)) continue;
        return { id: state.nextId++, type: Math.floor(rnd(0, 3)) % 3, x: tx, z: tz, rot: rnd(0, 6.28) };
      }
      return null;
    }
    function firstMess(){   // a new restaurant: grime, trash, dirty windows (once the room is built)
      var i, g;
      for (i = 0; i < RS.grimeStart.wall; i++){ g = newGrimeOnWall(); if (g) state.grime.push(g); }
      for (i = 0; i < RS.grimeStart.floor; i++){ g = newGrimeOnFloor(); if (g) state.grime.push(g); }
      for (i = 0; i < RS.trashStart; i++){ g = newTrash(); if (g) state.trash.push(g); }
      WIN.list.forEach(function(w){ state.windows[w.id] = dirtyCells(RS.windowStart); });
      state.restored = true;
    }
    function dirtyAgain(){
      for (var i = 0; i < RS.grimeDaily && state.grime.length < RS.grimeMax; i++){ var g = newGrimeOnWall(); if (g) state.grime.push(g); }
      WIN.list.forEach(function(w){ state.windows[w.id] = dirtyCells(RS.windowDaily, state.windows[w.id]); });
    }
    function leaveTrash(g){   // a guest who leaves sometimes leaves a napkin, a can or a bottle by his chair
      if (!state.restored || state.trash.length >= RS.trashMax || Math.random() >= RS.trashChance) return;
      var v = views[g.id]; if (!v || !v.info.group) return;
      var p = v.info.group.getWorldPosition(V()), t = newTrash(p.x, p.z); if (t) state.trash.push(t);
    }
    function binAt(){ return V(RS.bin.x, 0, RS.bin.z); }
    function intoBin(p){ return Math.hypot(p.x - RS.bin.x, p.z - RS.bin.z) < RS.bin.r + 0.2 && p.y < RS.bin.h + 0.35; }
    function binSound(){ knockSound(0.8); setTimeout(function(){ knockSound(0.4); }, 90); }
    // a place on the floor in front of him for something bought on the tablet
    function spotAhead(){
      var me = ctx.getChef(); if (!me) return null;
      for (var d = 1.0; d <= 1.6; d += 0.3){ var x = me.position.x + Math.sin(me.rotation.y) * d, z = me.position.z + Math.cos(me.rotation.y) * d; if (freeAt(x, z, 0.3)) return { x: +x.toFixed(3), z: +z.toFixed(3), rot: +me.rotation.y.toFixed(3) }; }
      return null;
    }
    // ---- the tablet ----
    var tabEl = document.createElement('div'); tabEl.className = 'hp-tab off'; tabEl.innerHTML = '<i></i><span>Tablet</span><kbd>Tab</kbd>'; document.body.appendChild(tabEl);
    function tabletOk(){ return !hold && !startEl && !(ctx.seat && ctx.seat.seated && ctx.seat.seated()) && !cutting && !pouring && !stirring && !wiping && !scrub && !winWipe && !rolling && !laying && !heldProp && !movingProp && !movingTable && !movingChair && !charge; }
    function toggleTablet(){
      if (pc){ if (pc.tablet) closePC(); return; }
      if (!tabletOk()) return;
      openPC(); if (!pc) return;
      pc.tablet = true; pc.page = 'overview'; pc.group = null; pcEl.classList.add('tablet'); drawPC();
      if (sounds) heard('tablet');
    }
    // ---- what is drawn: grime, trash, the bin, the windows ----
    var grimeMeshes = {}, trashMeshes = {}, binObj = null, winViews = {}, grimeTex = null, TRASH_GEO = null;
    function grimeMesh(g){
      if (!grimeTex){ grimeTex = new T.TextureLoader().load('textures/stains.png'); grimeTex.encoding = T.sRGBEncoding; }
      var geo = new T.PlaneGeometry(1, 1), uv = geo.attributes.uv, u0 = (g.kind % 2) * 0.5, v0 = g.kind < 2 ? 0.5 : 0;
      for (var i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
      var m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: grimeTex, color: new T.Color(g.wall ? 0x7a6650 : 0x5e4c3a).convertSRGBToLinear(), transparent: true, alphaTest: 0.05, depthWrite: false, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.scale.setScalar(g.size); m.receiveShadow = true;
      var p = g.wall && ctx.surfaces ? ctx.surfaces.panels.filter(function(x){ return x.id === g.wall; })[0] : null;
      if (p){
        var n = wallNormal(p); m.position.set(g.x + n.x * 0.02, g.y, g.z + n.z * 0.02);
        m.lookAt(m.position.x + n.x, g.y, m.position.z + n.z); m.rotateZ(g.rot);
      } else { m.rotation.set(-Math.PI / 2, 0, g.rot); m.position.set(g.x, 0.012, g.z); }
      root.add(m); return m;
    }
    function trashMesh(t){
      if (!TRASH_GEO){
        var paper = new T.IcosahedronGeometry(0.06, 1), pp = paper.attributes.position;
        for (var i = 0; i < pp.count; i++){ var s = 0.75 + 0.5 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1); pp.setXYZ(i, pp.getX(i) * s, pp.getY(i) * s * 0.8, pp.getZ(i) * s); }
        paper.computeVertexNormals();
        var bottle = new T.CylinderGeometry(0.032, 0.035, 0.2, 10); bottle.rotateZ(Math.PI / 2);
        var can = new T.CylinderGeometry(0.033, 0.033, 0.12, 12); can.rotateZ(Math.PI / 2);
        TRASH_GEO = [[paper, new T.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.95 }), 0.045],
                     [can, new T.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.35, metalness: 0.6 }), 0.033],
                     [bottle, new T.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }), 0.035]];
      }
      var d = TRASH_GEO[t.type], m = new T.Mesh(d[0], d[1]); m.position.set(t.x, d[2], t.z); m.rotation.y = t.rot; m.castShadow = true; m.receiveShadow = true;
      root.add(m); return m;
    }
    function buildBin(){
      if (binObj || !ctx.addBox) return;
      var g = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(RS.bin.r, RS.bin.r * 0.88, RS.bin.h - 0.04, 20, 1, true), new T.MeshStandardMaterial({ color: 0x2f4a33, roughness: 0.6, metalness: 0.2, side: T.DoubleSide }));
      body.position.y = (RS.bin.h - 0.04) / 2; g.add(body);
      var floor = new T.Mesh(new T.CircleGeometry(RS.bin.r * 0.88, 20), body.material); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; g.add(floor);
      var rim = new T.Mesh(new T.TorusGeometry(RS.bin.r, 0.018, 6, 24), new T.MeshStandardMaterial({ color: 0x23382a, roughness: 0.5 })); rim.rotation.x = Math.PI / 2; rim.position.y = RS.bin.h - 0.04; g.add(rim);
      g.traverse(function(m){ if (m.isMesh){ m.castShadow = true; m.receiveShadow = true; } });
      g.position.set(RS.bin.x, 0, RS.bin.z); root.add(g); binObj = g;
      ctx.addBox(RS.bin.x, RS.bin.z, RS.bin.r * 2, RS.bin.r * 2, RS.bin.h);
    }
    function madeModel(key, md){   // the trash bag: a black sack with a knot on top (standing on its origin)
      var holder = new T.Group(), sack = new T.Mesh(new T.SphereGeometry(0.14, 16, 12), new T.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.45, metalness: 0.05 }));
      sack.scale.set(0.95, 1.15, 0.85); sack.position.y = 0.16; holder.add(sack);
      var knot = new T.Mesh(new T.CylinderGeometry(0.012, 0.03, 0.06, 8), sack.material); knot.position.y = 0.34; holder.add(knot);
      holder.traverse(function(m){ if (m.isMesh){ m.castShadow = true; m.receiveShadow = true; } });
      md.size = V(0.27, 0.37, 0.24); md.pts = []; md.obj = holder;
    }
    function outsideTexture(){
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 224; var g = cv.getContext('2d');
      var sky = g.createLinearGradient(0, 0, 0, 224); sky.addColorStop(0, '#9fcdf0'); sky.addColorStop(0.65, '#e6eef0'); sky.addColorStop(1, '#efe4cf'); g.fillStyle = sky; g.fillRect(0, 0, 256, 224);
      var hs = [[0, 120, 60, '#c8a98a'], [62, 96, 46, '#b98f74'], [110, 132, 70, '#d6c2a4'], [182, 108, 74, '#a98068']];
      hs.forEach(function(h){ g.fillStyle = h[3]; g.fillRect(h[0], h[1], h[2], 224 - h[1]); g.fillStyle = 'rgba(60,45,35,.35)'; for (var y = h[1] + 12; y < 200; y += 26) for (var x = h[0] + 8; x < h[0] + h[2] - 10; x += 16) g.fillRect(x, y, 8, 12); });
      g.fillStyle = '#8d8a82'; g.fillRect(0, 196, 256, 28);
      var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; return t;
    }
    function buildWindows(){
      if (Object.keys(winViews).length) return;
      var wt = new T.TextureLoader().load('textures/k_wood.webp'); wt.encoding = T.sRGBEncoding;
      var wood = new T.MeshStandardMaterial({ map: wt, color: 0x9b6a45, roughness: 0.75 }), out = new T.MeshBasicMaterial({ map: outsideTexture() });
      WIN.list.forEach(function(w){
        var g = new T.Group(); g.position.set(w.x, WIN.sill + WIN.h / 2, WIN.z); g.rotation.y = Math.PI; root.add(g);   // (its front toward the room)
        var glass = new T.Mesh(new T.PlaneGeometry(WIN.w, WIN.h), out); glass.position.z = -0.005; g.add(glass);
        var f = 0.07, d = 0.08;
        [[0, WIN.h / 2 + f / 2, WIN.w + 2 * f, f], [0, -WIN.h / 2 - f / 2, WIN.w + 2 * f, f], [-WIN.w / 2 - f / 2, 0, f, WIN.h], [WIN.w / 2 + f / 2, 0, f, WIN.h], [0, 0, 0.035, WIN.h], [0, 0, WIN.w, 0.035]].forEach(function(b){
          var m = new T.Mesh(new T.BoxGeometry(b[2], b[3], d), wood); m.position.set(b[0], b[1], d / 2 - 0.01); m.castShadow = true; m.receiveShadow = true; g.add(m);
        });
        var sill = new T.Mesh(new T.BoxGeometry(WIN.w + 0.3, 0.045, 0.16), wood); sill.position.set(0, -WIN.h / 2 - f - 0.02, 0.07); sill.receiveShadow = true; g.add(sill);
        var cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * WIN.h / WIN.w);
        var tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
        var film = new T.Mesh(new T.PlaneGeometry(WIN.w, WIN.h), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); film.position.z = 0.002; g.add(film);
        winViews[w.id] = { g: g, cv: cv, g2: cv.getContext('2d'), tex: tex, drawn: null };
      });
    }
    function drawWindow(id){
      var v = winViews[id], s = state.windows[id]; if (!v || v.drawn === s) return;
      v.drawn = s; var c = v.g2, W = v.cv.width, H = v.cv.height, nx = RS.windowCells[0], ny = RS.windowCells[1], cw = W / nx, ch = H / ny;
      c.clearRect(0, 0, W, H);
      if (typeof s === 'string') for (var i = 0; i < s.length; i++){
        if (s[i] !== '1') continue;
        var cx = (Math.floor(i / ny) + 0.5) * cw, cy = (i % ny + 0.5) * ch, r = Math.max(cw, ch) * (0.95 + 0.35 * ((i * 7919) % 13) / 13);
        var gr = c.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(120,104,82,0.62)'); gr.addColorStop(1, 'rgba(120,104,82,0)');
        c.fillStyle = gr; c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
      v.tex.needsUpdate = true;
    }
    function showRestore(){
      if (!ctx.surfaces || !root) return;
      buildBin(); buildWindows();
      var live = {};
      state.grime.forEach(function(g){
        live[g.id] = true; var m = grimeMeshes[g.id] || (grimeMeshes[g.id] = grimeMesh(g));
        m.material.opacity = 0.1 + 0.55 * g.left; m.visible = !g.wall || !ctx.panelShown || ctx.panelShown(ctx.surfaces.panels.filter(function(p){ return p.id === g.wall; })[0] || {});
      });
      Object.keys(grimeMeshes).forEach(function(id){ if (!live[id]){ var m = grimeMeshes[id]; root.remove(m); m.geometry.dispose(); m.material.dispose(); delete grimeMeshes[id]; } });
      live = {};
      state.trash.forEach(function(t){ live[t.id] = true; if (!trashMeshes[t.id]) trashMeshes[t.id] = trashMesh(t); });
      Object.keys(trashMeshes).forEach(function(id){ if (!live[id]){ root.remove(trashMeshes[id]); delete trashMeshes[id]; } });
      WIN.list.forEach(function(w){ drawWindow(w.id); });
      var bg = state.items[state.tools.bag], bv = bg && objs[bg.id];   // (the bag fills out with what is in it)
      if (bv) bv.obj.scale.setScalar(0.6 + 0.4 * Math.min(1, (bg.load || 0) / RS.bagHolds));
    }
    // ---- aiming: which grime spot, piece of trash or window the view is on ----
    var AIM = { from: V(), dir: V(), p: V() };
    function aimRay(){ camera.getWorldPosition(AIM.from); camera.getWorldDirection(AIM.dir); }
    function aimGrime(){
      aimRay(); var best = null, bt = RS.reach + 0.8;
      state.grime.forEach(function(g){
        var n = g.wall ? (function(){ var p = ctx.surfaces.panels.filter(function(x){ return x.id === g.wall; })[0]; return p ? wallNormal(p) : null; })() : V(0, 1, 0);
        if (!n) return;
        var den = AIM.dir.dot(n); if (den > -1e-3) return;
        var t = ((g.x - AIM.from.x) * n.x + (g.y - AIM.from.y) * n.y + (g.z - AIM.from.z) * n.z) / den; if (t < 0 || t > bt) return;
        AIM.p.copy(AIM.from).addScaledVector(AIM.dir, t);
        if (Math.hypot(AIM.p.x - g.x, AIM.p.y - g.y, AIM.p.z - g.z) > g.size * 0.5) return;
        best = g; bt = t;
      });
      return best;
    }
    function aimTrash(){
      aimRay(); var best = null, bd = 0.22;
      state.trash.forEach(function(t){
        AIM.p.set(t.x - AIM.from.x, 0.05 - AIM.from.y, t.z - AIM.from.z); var along = AIM.p.dot(AIM.dir); if (along < 0 || along > RS.reach + 0.6) return;
        var off = Math.sqrt(Math.max(0, AIM.p.lengthSq() - along * along)); if (off < bd){ bd = off; best = t; }
      });
      return best;
    }
    function aimWindow(){   // { w, u (0 .. 1 across the glass as drawn), v (0 .. 1 from its top) } or null
      aimRay(); if (AIM.dir.z < 1e-3) return null;
      var t = (WIN.z - AIM.from.z) / AIM.dir.z; if (t < 0 || t > RS.reach + 0.8) return null;
      var x = AIM.from.x + AIM.dir.x * t, y = AIM.from.y + AIM.dir.y * t, top = WIN.sill + WIN.h, out = null;
      WIN.list.forEach(function(w){ if (Math.abs(x - w.x) <= WIN.w / 2 && y >= WIN.sill && y <= top) out = { w: w, u: (w.x + WIN.w / 2 - x) / WIN.w, v: (top - y) / WIN.h }; });
      return out;
    }
    function cellsAt(hit){   // the window's cells within the cloth's reach of where the view is
      var nx = RS.windowCells[0], ny = RS.windowCells[1], out = [], r = RS.wipeR;
      for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++){
        var dx = ((i + 0.5) / nx - hit.u) * WIN.w, dy = ((j + 0.5) / ny - hit.v) * WIN.h;
        if (dx * dx + dy * dy <= r * r) out.push(i * ny + j);
      }
      return out;
    }
    function restoreFocus(add, it, free){
      var me = ctx.getChef(); if (!me) return;
      if (it && it.kind === 'rag' && !wiping){
        var gA = aimGrime();
        if (gA) add({ pos: me.position, reach: 9, key: 'LMB', bias: -2, label: scrub ? 'Scrubbing \u2013 keep holding' : 'Hold: scrub off the grime', use: function(){ scrub = { id: gA.id }; }, obj: grimeMeshes[gA.id] });
        var wA = aimWindow();
        if (wA && windowDirt(wA.w.id) > 0) add({ pos: me.position, reach: 9, key: 'LMB', bias: -2, label: 'Hold: wipe the window (look over the dirt)', use: function(){ winWipe = { id: wA.w.id }; }, obj: winViews[wA.w.id] && winViews[wA.w.id].g });
      }
      if (it && it.kind === 'bag'){
        var tA = aimTrash();
        if (tA) add({ pos: me.position, reach: 9, key: 'LMB', bias: -2, label: (it.load || 0) >= RS.bagHolds ? 'The bag is full \u2013 empty it into the bin' : 'Put the trash in the bag', use: (it.load || 0) >= RS.bagHolds ? null : function(){ if (act('bagTrash', tA.id)){ pickSound(); heard('bag'); handSwing = 0.35; } }, obj: trashMeshes[tA.id] });
        if (it.load > 0) add({ pos: binAt(), reach: 1.7, key: 'E', bias: -1, label: 'Empty the trash bag into the bin', aimAt: V(RS.bin.x, RS.bin.h * 0.7, RS.bin.z), aimR: 0.6, use: function(){ if (act('emptyBag')){ binSound(); heard('bin'); } }, obj: binObj });
      }
      if (free){
        var pw = lookedAt('wall'), pack = pw && nearest('tiles', me.position, function(o){ return o.left > 0; }, 3.2);
        if (pw && pack && state.decor.walls[pw.id] !== 'tile:' + pack.tile && fromWall(pw) < ROLL.far + 0.3)
          add({ pos: me.position, reach: 9, key: 'LMB', bias: -1, label: tiling ? 'Tiling \u2013 keep holding' : 'Hold: tile this wall piece (' + pack.left + ' left)', use: function(){ tiling = { p: pw, pack: pack.id, t: 0, rows: 0 }; } });
      }
    }
    // tiles going on while the button is held: row after row from the floor up; let go before the top: taken off again
    var tiling = null;   // { p (the panel), pack, t, rows (shown) }
    var TILE_ROWS = 16;
    function stepTiling(dt){
      var T0 = tiling; if (!T0) return;
      var pack = state.items[T0.pack], me = ctx.getChef();
      if (!pack || pack.at === 'hand' || !(pack.left > 0) || carried() || hold || pc || ctx.isMoving()){ stopTiling(); return; }
      var lw = lookedAt('wall'); if (!lw || lw.id !== T0.p.id) return;   // (looked away: it waits)
      T0.t += dt;
      var tileTime = RS.tileTime / craftSpeed('tile'), rows = Math.min(TILE_ROWS, Math.floor(T0.t / tileTime * TILE_ROWS)), p = T0.p;
      if (rows !== T0.rows){
        T0.rows = rows; knockSound(0.25);
        var y0 = p.y0 || 0, h = (ctx.wallHeight - y0) / TILE_ROWS;
        ctx.surfaces.strokes(p.id, 'tile:' + pack.tile, rows ? [[p.a, p.b, y0, y0 + rows * h]] : []);
      }
      if (T0.t >= tileTime){
        tiling = null; ctx.surfaces.strokes(p.id, null, []); shownPart[p.id] = undefined;
        if (act('tile', { id: p.id, pack: pack.id })){ knockSound(0.6); heard('tile'); say('Tiled \u2013 ' + pack.left + ' left in the pack', 2.5); }
        else say('That did not work \u2013 the pack must be near, and the wall piece not tiled already');
      }
    }
    function stopTiling(){ if (!tiling) return; ctx.surfaces.strokes(tiling.p.id, null, []); shownPart[tiling.p.id] = undefined; tiling = null; }
    var scrubT = 0;
    function stepRestore(dt){
      stepTiling(dt);
      if (!state.restored && ctx.surfaces && place.pot && clock > 1 && mp.role !== 'client') firstMess();
      showRestore();
      tabEl.classList.toggle('off', !!hold || !!startEl || !!pc);
      var it = carried();
      if (scrub){
        var g = aimGrime();
        if (!it || it.kind !== 'rag' || !g || g.id !== scrub.id) scrub = null;
        else {
          if (act('scrub', { id: g.id, amount: Math.min(1, dt * craftSpeed('scrub') / RS.scrubTime) })){ scrubT -= dt; if (scrubT <= 0){ scrubT = 0.45; brushSound(0.5); heard('scrub'); } }
          if (!state.grime.some(function(x){ return x.id === scrub.id; })){ scrub = null; dingSound(0.35); heard('clean'); }
        }
      }
      if (winWipe){
        var h = aimWindow();
        if (!it || it.kind !== 'rag') winWipe = null;
        else if (h && h.w.id === winWipe.id){
          var was = windowDirt(h.w.id);
          act('wipeWindow', { id: h.w.id, cells: cellsAt(h) });
          if (windowDirt(h.w.id) < was){ scrubT -= dt; if (scrubT <= 0){ scrubT = 0.4; brushSound(0.4); heard('scrub'); } }
          if (was > 0 && windowDirt(h.w.id) === 0){ winWipe = null; dingSound(0.4); heard('clean'); say('The window is clean'); }
        }
      }
    }
    // ---------- the saved game ---------------------------------------------------------------
    // Everything the rules know (`state`), where the chef stands and the stains on the
    // floor, as one text. `hold`: the game waits for "Continue" or "New restaurant".
    var store = window.hotpotSave || null, SAVE_VERSION = 1, hold = false, sinceSave = 0, pendingChef = null, saved = null, startEl = null;

    function snapshot(){
      var at = ctx.chefAt && ctx.chefAt.get(), L = ctx.look.get(), was = [];
      for (var pid in mp.players){   // (what the cooks who joined hold: saved as put down where they stand)
        var P = mp.players[pid], held = P.carry && state.items[P.carry];
        if (!held || held.at !== 'hand') continue;
        was.push([held, held.x, held.y, held.z, held.rot]);
        if (HOME[held.kind]) held.at = 'home'; else { held.at = 'surface'; held.x = r3(P.x || 0); held.y = 0; held.z = r3(P.z || 0); held.rot = 0; }
      }
      try { return snapshotText(at, L); }
      finally { was.forEach(function(w){ w[0].at = 'hand'; w[0].x = w[1]; w[0].y = w[2]; w[0].z = w[3]; w[0].rot = w[4]; ['x', 'y', 'z', 'rot'].forEach(function(k){ if (w[0][k] === undefined) delete w[0][k]; }); }); }
    }
    function snapshotText(at, L){
      return JSON.stringify({ game: 'Hot Pot Go', version: SAVE_VERSION, saved: new Date().toISOString(), state: state,
                              chef: at ? { x: at.x, z: at.z, yaw: L.yaw, pitch: L.pitch } : null, stains: play.getStains ? play.getStains() : [] });
    }
    function saveNow(keepBackup){
      sinceSave = 0;
      if (!store || hold) return false;
      try { return !!store.write(snapshot(), !!keepBackup); }
      catch (e){ console.error('Saving the game failed:', e); return false; }
    }
    // Checks a saved game and tidies it: returns it ready to use, or null if it cannot be used.
    function readSave(text){
      var d, st;
      try { d = JSON.parse(text); } catch (e){ return null; }
      if (!d || d.game !== 'Hot Pot Go' || d.version !== SAVE_VERSION || !d.state) return null;   // (an older version would be brought up to date here)
      st = d.state;
      function oneOf(v, list){ return list.indexOf(v) >= 0; }
      function okCut(c){ return !!c && Array.isArray(c.a) && Array.isArray(c.b) && c.a.every(num) && c.b.every(num); }
      var ok = num(st.money) && num(st.nextId) && num(st.bowls) && num(st.broth) && !!st.items && typeof st.items === 'object' && Array.isArray(st.guests) &&
        !!st.crates && !!st.pot && !!st.pot.has && !!st.tools && !!st.day && num(st.day.n) && st.day.n >= 1 && num(st.day.time) &&
        oneOf(st.day.phase, ['prep', 'open', 'closed', 'done']) && oneOf(st.pot.phase, ['empty', 'filling', 'ready', 'burnt']);
      ok = ok && VEG.every(function(k){ return num(st.crates[k]) && num(st.pot.has[k]); });
      if (ok) VEG.forEach(function(k){ st.crates[k] = Math.max(0, Math.min(RULES.crateStock * (st.owned && st.owned.bigkitchen === true ? 2 : 1), Math.floor(st.crates[k]))); });
      if (ok){   // the other pot (one bought in the shop): looked over roughly, emptied if it is not right
        var okPot = function(p){
          return !!p && typeof p === 'object' && oneOf(p.phase, ['empty', 'filling', 'ready', 'burnt']) && !!p.has && FOOD.every(function(k){ return num(p.has[k]) || (k === 'sausage' && p.has[k] === undefined); }) &&
            ['broth', 'spice', 'heat', 'temp', 'cooked', 'stick', 'burn', 'quality', 'portions', 'batch'].every(function(k){ return num(p[k]); }) && Array.isArray(p.qs) && p.qs.every(num) &&
            !!p.cut && typeof p.cut === 'object' && (p.dish === null || p.dish === undefined || isDish(p.dish)) && (p.phase !== 'ready' || isDish(p.dish));
        };
        var pots = Array.isArray(st.pots) ? st.pots.slice(0, 2) : [], at = st.potAt === 1 && pots.length === 2 ? 1 : 0;
        if (!(st.owned && st.owned.pot2 === true)){ pots = []; at = 0; }
        pots = pots.map(function(p, i){
          if (i === at) return st.pot;
          if (!okPot(p)) return newPot();
          FOOD.forEach(function(k){ p.has[k] = num(p.has[k]) ? Math.max(0, Math.floor(p.has[k])) : 0; });
          p.heat = p.heat ? 1 : 0; p.dish = p.dish || null; p.qs = p.qs.slice(0, 20);
          var cut = {}; FOOD.forEach(function(k){ if (p.cut[k] && okCut(p.cut[k])) cut[k] = p.cut[k]; }); p.cut = cut;
          if (p.phase === 'empty') p.dish = null;
          else if (p.phase === 'ready' || p.phase === 'burnt' || p.cooked > 0){ if (!p.dish) p.dish = 'stew'; }
          else if (p.dish && !FOOD.every(function(v){ return p.has[v] === RECIPES[p.dish].needs[v]; })) p.dish = null;
          p.portions = Math.max(0, Math.min(p.phase === 'ready' ? dishOf(p.dish).portions : 0, Math.floor(p.portions)));
          if (p.phase === 'ready' && p.portions <= 0) return newPot();
          return p;
        });
        if (!pots.length) pots = [st.pot];
        if (st.owned && st.owned.pot2 === true && pots.length < 2) pots.push(newPot());
        st.pots = pots; st.potAt = at;
      }
      if (ok){   // bowls on the bar, or in the waiter's hands (he starts at the bar again): each on its own place on the bar
        var onBar = {};
        Object.keys(st.items).forEach(function(id){
          var o = st.items[id]; if (!o || (o.at !== 'pass' && o.at !== 'waiter')) return;
          var ks = o.kind === 'dirty' ? DIRTY_SLOTS : [0, 1, 2], k = -1;
          if (o.at === 'pass' && ks.indexOf(o.slot) >= 0 && !onBar[o.slot]) k = o.slot;
          for (var q = 0; k < 0 && q < ks.length; q++) if (!onBar[ks[q]]) k = ks[q];
          if ((o.kind !== 'stew' && o.kind !== 'dirty') || k < 0){ if (o.kind === 'stew' || o.kind === 'bowl' || o.kind === 'dirty') st.bowls++; delete st.items[id]; return; }   // (only bowls go on the bar)
          o.at = 'pass'; o.slot = k; onBar[k] = true;
        });
      }
      if (ok) Object.keys(st.items).forEach(function(id){   // (falling when it was saved: lying there; a tilt must be a turn)
        var o = st.items[id]; if (!o) return;
        if (o.at === 'falling'){ o.at = 'surface'; o.y = num(o.y) ? Math.max(0, o.y) : 0; delete o.tilt; o.refall = true; }   // (it falls on once the game is loaded)
        if (o.refall !== undefined && o.refall !== true) delete o.refall;
        if (o.tilt !== undefined && !(Array.isArray(o.tilt) && o.tilt.length === 4 && o.tilt.every(num) && Math.abs(Math.hypot(o.tilt[0], o.tilt[1], o.tilt[2], o.tilt[3]) - 1) < 0.01)) delete o.tilt;
      });
      if (ok){   // single chairs moved (an older save has none)
        var chairs = {};
        if (st.chairs && typeof st.chairs === 'object') Object.keys(st.chairs).forEach(function(k){
          var s = st.chairs[k];
          if (/^[0-9]+$/.test(k) && +k < MAX_SEATS && s && num(s.x) && num(s.z) && s.x > -10 && s.x < 2.3 && s.z > -10 && s.z < 8.2) chairs[k] = { x: s.x, z: s.z, rot: num(s.rot) ? s.rot : 0 };
        });
        st.chairs = chairs;
      }
      if (ok){   // where tables were moved to (an older save has none)
        var tables = {};
        if (st.tables && typeof st.tables === 'object') Object.keys(st.tables).forEach(function(k){
          var s = st.tables[k];
          if (/^[0-9]$/.test(k) && s && num(s.x) && num(s.z) && s.x > -10 && s.x < 2.3 && s.z > -10 && s.z < 8.2) tables[k] = { x: s.x, z: s.z, rot: num(s.rot) ? Math.round(s.rot / (Math.PI / 2)) * (Math.PI / 2) : 0 };
        });
        st.tables = tables;
      }
      if (ok){   // the tables' and chairs' looks (an older save has none: its furniture is the plain one, step 2)
        var lks = st.looks && typeof st.looks === 'object' ? st.looks : { base: 2 }, looks = { base: lks.base === 1 ? 1 : 2, table: {}, chair: {}, lamp: {}, stool: {}, bar: {} };
        FURN_KINDS.forEach(function(kind){
          var m = lks[kind]; if (!m || typeof m !== 'object') return;
          Object.keys(m).forEach(function(k){ if (/^[0-9]+$/.test(k) && +k < MAX_SEATS && [1, 2, 3, 4, 5].indexOf(m[k]) >= 0) looks[kind][k] = m[k]; });
        });
        st.looks = looks;
      }
      if (ok){   // where decor things were moved to (an older save has none)
        var props = {};
        if (st.props && typeof st.props === 'object') Object.keys(st.props).forEach(function(k){
          var s = st.props[k];
          if (/^[a-z_]+[0-9]*$/.test(k) && s && num(s.x) && num(s.y) && num(s.z) && Math.abs(s.x) < 40 && Math.abs(s.z) < 40 && s.y >= 0 && s.y < 5 &&
              Array.isArray(s.q) && s.q.length === 4 && s.q.every(num) && Math.abs(Math.hypot(s.q[0], s.q[1], s.q[2], s.q[3]) - 1) < 0.01) props[k] = { x: s.x, y: s.y, z: s.z, q: s.q };
        });
        st.props = props;
      }
      if (ok){   // spills on the tables (an older save has none)
        st.spills = (Array.isArray(st.spills) ? st.spills : []).filter(function(s){
          return !!s && num(s.id) && num(s.x) && num(s.y) && num(s.z) && (s.kind === 1 || s.kind === 3) && num(s.size) && s.size > 0 && s.size < 1 && num(s.rot) && num(s.left) && s.left > 0 && s.left <= 1;
        }).slice(0, RULES.spill.most);
        var seen = {}; st.spills = st.spills.filter(function(s){ if (seen[s.id] || s.id >= st.nextId) return false; seen[s.id] = true; return true; });   // (each its own id)
      }
      if (ok){   // (an older save has no fridge and no sausage in the pot)
        var ws0 = st.washer && typeof st.washer === 'object' ? st.washer : {};
        st.washer = { bowls: num(ws0.bowls) ? Math.max(0, Math.min(RULES.washer.holds, Math.floor(ws0.bowls))) : 0, left: num(ws0.left) ? Math.max(0, Math.min(RULES.washer.time, ws0.left)) : 0 };
        if (!st.washer.bowls) st.washer.left = 0;
        st.fridge = num(st.fridge) ? Math.max(0, Math.min(RULES.fridgeStock * (st.owned && st.owned.bigfridge === true ? SHOP_EFFECT.bigfridge : 1), Math.floor(st.fridge))) : 0;
        if (!num(st.pot.has.sausage)) st.pot.has.sausage = 0;
        [st.orders || []].concat([Object.keys(st.items).map(function(id){ return st.items[id]; })]).forEach(function(list){
          (Array.isArray(list) ? list : []).forEach(function(o){ if (o && o.goods && typeof o.goods === 'object' && o.goods.sausage === undefined) o.goods.sausage = 0; });
        });
      }
      if (ok){   // (an older save has no store)
        var kept = { potato: 0, carrot: 0, onion: 0 };   // (not "store": that is where the game is saved)
        VEG.forEach(function(k){ if (st.store && num(st.store[k])) kept[k] = Math.max(0, Math.min(RULES.storeStock * (st.owned && st.owned.bigstore === true ? 2 : 1), Math.floor(st.store[k]))); });
        st.store = kept;
      }
      if (ok && st.tools && typeof st.tools === 'object' && num(st.nextId)) ['roller', 'mallet', 'rag', 'bag'].forEach(function(k){   // (an older game had no tools for walls and floor, or no cloth, or no trash bag)
        if (st.tools[k] !== undefined) return;
        var t = { id: st.nextId++, kind: k, at: 'home' }; if (k === 'bag') t.load = 0; st.items[t.id] = t; st.tools[k] = t.id;
      });
      ok = ok && Object.keys(HOME).every(function(k){ var o = st.items[st.tools[k]]; return !!o && o.kind === k; });
      ok = ok && Object.keys(st.items).every(function(id){
        var o = st.items[id];
        return !!o && o.id === +id && !!KINDS[o.kind] && oneOf(o.at, ['hand', 'surface', 'board', 'home', 'table', 'dock', 'pass', 'waiter', 'falling']) &&
               (o.at !== 'surface' || (num(o.x) && num(o.y) && num(o.z))) && (!o.cut || (isFood(o.kind) && okCut(o.cut))) &&
               (o.kind !== 'parcel' || (!!o.goods && GOODS.every(function(k){ return num(o.goods[k]) && o.goods[k] >= 0; })));
      });
      ok = ok && num(st.items[st.tools.broth].left) && (st.day.phase !== 'done' || (!!st.day.report && num(st.day.report.n)));
      if (!ok) return null;
      var hadDecor = !!st.decor && typeof st.decor === 'object' && !!st.decor.walls && !!st.decor.floor;
      // what a newer game knows and this save does not: as in a new game
      if (st.restored === undefined){ st.restored = true; st.windows = {}; }   // (an older restaurant: no grime or trash comes, its windows are clean)
      var fresh = newState();
      Object.keys(fresh).forEach(function(k){ if (st[k] === undefined || st[k] === null && fresh[k] !== null) st[k] = fresh[k]; });
      Object.keys(fresh.pot).forEach(function(k){ if (typeof fresh.pot[k] === 'number' && !num(st.pot[k])) st.pot[k] = fresh.pot[k]; });
      Object.keys(fresh.day).forEach(function(k){ if (typeof fresh.day[k] === 'number' && !num(st.day[k])) st.day[k] = fresh.day[k]; });
      st.orders = (Array.isArray(st.orders) ? st.orders : []).filter(function(o){ return !!o && !!o.goods && num(o.left) && GOODS.every(function(k){ return num(o.goods[k]) && o.goods[k] >= 0; }); });
      st.history = (Array.isArray(st.history) ? st.history : []).filter(function(r){ return !!r && ['n', 'served', 'lost', 'sales', 'tips', 'cost', 'profit', 'money'].every(function(k){ return num(r[k]); }); });
      if (!num(st.delivered)) st.delivered = 0;
      var prices = {}, offer = {};   // (the menu: known dishes, whole euros in the range)
      Object.keys(RECIPES).forEach(function(k){
        if (st.prices && num(st.prices[k]) && st.prices[k] === Math.round(st.prices[k]) && st.prices[k] >= PRICE_RANGE[0] && st.prices[k] <= PRICE_RANGE[1]) prices[k] = st.prices[k];
        if (st.offer && st.offer[k] === false) offer[k] = false;
      });
      st.prices = prices; st.offer = offer;
      // the dishes: known ones only; the pot's fits what is in it (older games: it was always stew)
      if (st.pot.dish !== null && st.pot.dish !== undefined && !isDish(st.pot.dish)) st.pot.dish = 'stew';
      if (st.pot.phase === 'empty') st.pot.dish = null;
      else if (st.pot.phase === 'ready' || st.pot.phase === 'burnt' || st.pot.cooked > 0){ if (!st.pot.dish) st.pot.dish = 'stew'; }
      else if (st.pot.dish && !FOOD.every(function(v){ return st.pot.has[v] === RECIPES[st.pot.dish].needs[v]; })) st.pot.dish = null;
      if (st.pot.dish === undefined) st.pot.dish = null;
      (Array.isArray(st.guests) ? st.guests : []).forEach(function(g){
        if (!g) return;
        if (g.want !== undefined && !isDish(g.want)) g.want = 'stew';
        if (g.got !== undefined && !isDish(g.got)) g.got = 'stew';
        if (g.price !== undefined && !(num(g.price) && g.price >= PRICE_RANGE[0] && g.price <= PRICE_RANGE[1])) g.price = dishOf(g.got).price;
      });
      Object.keys(st.items).forEach(function(id){ var o = st.items[id]; if (o.kind === 'stew' && !isDish(o.dish)) o.dish = 'stew'; else if (o.kind !== 'stew') delete o.dish;
        if (o.seat !== undefined && !(num(o.seat) && o.seat === Math.floor(o.seat) && o.seat >= 0 && o.seat < MAX_SEATS)) delete o.seat; });
      if (st.owned && st.owned.lounge === true && !st.owned.bigroom) st.owned.bigroom = true;   // (an older game had a lounge there instead)
      var owned = {};   // (only things the shop has)
      if (st.owned && typeof st.owned === 'object') SHOP.forEach(function(t){ if (st.owned[t.key] === true) owned[t.key] = true; }); Object.keys(STEP).forEach(function(k){ if (!STARTS[k] && st.owned[k] === true) owned[k] = true; });   // (and what was learned)
      st.owned = owned;
      // the room's look: only known paints and floors
      // the walls and the floor: known panels / squares with known paints / floors; an older game's look becomes them
      var decorS = { walls: {}, floor: {} }, SS = ctx.surfaces;
      if (SS){
        var oldWall = st.look && lookItem('wall', st.look.wall) ? st.look.wall : null, oldFloor = st.look && lookItem('floor', st.look.floor) ? st.look.floor : null;
        SS.panels.forEach(function(p){ var v = hadDecor ? st.decor.walls[p.id] : oldWall; if ((lookItem('wall', v) && v !== 'cream') || isTile(v)) decorS.walls[p.id] = v; });
        SS.squares.forEach(function(q){ var v = hadDecor ? st.decor.floor[q.id] : oldFloor; if (lookItem('floor', v) && v !== 'tiles') decorS.floor[q.id] = v; });
      }
      decorS.part = {};
      if (SS && hadDecor && st.decor.part && typeof st.decor.part === 'object') SS.panels.forEach(function(p){ var pt = st.decor.part[p.id], n = paintGrid(p).n;
        if (pt && lookItem('wall', pt.color) && typeof pt.cells === 'string' && pt.cells.length === n && /^[01]+$/.test(pt.cells)) decorS.part[p.id] = { color: pt.color, cells: pt.cells }; });
      st.decor = decorS; delete st.look;
      var rl = st.items[st.tools.roller];   // (the paint on the roller: a known one, 0 .. 1)
      if (!(rl.color && lookItem('wall', rl.color) && num(rl.load) && rl.load > 0)){ delete rl.color; delete rl.load; } else rl.load = Math.min(1, rl.load);
      // buckets and packs: made anew from what is known of them (a known paint / floor, a whole number left),
      // in the hands or at the storeroom's spots; at most DOCK_SLOTS - 1 of them, bought ones included
      function thingOf(o){
        if (!o) return null;
        if (o.kind === 'tiles'){ if (!lookItem('tile', o.tile) || !num(o.left) || o.left < 1) return null; return { kind: 'tiles', tile: o.tile, left: Math.min(RULES.restore.tileCovers, Math.floor(o.left)) }; }
        var paint = o.kind === 'paint', max = paint ? PAINT_COVERS : FLOOR_COVERS;
        if (!(paint ? lookItem('wall', o.color) : o.kind === 'boards' && lookItem('floor', o.floor)) || !num(o.left) || o.left < 1) return null;
        var t = paint ? { kind: 'paint', color: o.color } : { kind: 'boards', floor: o.floor };
        t.left = Math.min(max, Math.floor(o.left)); return t;
      }
      var things = 0, spots = {};
      function nextSpot(){ for (var s = 1; spots[s]; s++); spots[s] = true; return s; }
      Object.keys(st.items).forEach(function(id){ var o = st.items[id];
        if (o.kind !== 'paint' && o.kind !== 'boards' && o.kind !== 'tiles') return;
        var t = thingOf(o);
        if (!t || things >= DOCK_SLOTS - 1){ delete st.items[id]; if (st.carry === +id) st.carry = null; return; }
        things++; t.id = o.id; t.at = o.at === 'hand' && st.carry === +id ? 'hand' : o.at === 'surface' && num(o.x) && num(o.z) && Math.abs(o.x) < 40 && Math.abs(o.z) < 40 ? 'surface' : 'dock';
        if (t.at === 'surface'){ t.x = o.x; t.y = num(o.y) ? Math.max(0, Math.min(3, o.y)) : 0; t.z = o.z; t.rot = num(o.rot) ? o.rot : 0; }
        if (t.at === 'dock'){ var sl = o.slot; if (o.at === 'dock' && sl >= 1 && sl < DOCK_SLOTS && sl === Math.floor(sl) && !spots[sl]) spots[sl] = true; else sl = nextSpot(); t.slot = sl; }
        st.items[id] = t;
      });
      Object.keys(st.items).forEach(function(id){ var o = st.items[id]; if (o.kind === 'parcel') o.slot = 0; });
      st.orders = st.orders.filter(function(o){
        if (!o.thing) return true;
        var t = things < DOCK_SLOTS - 1 ? thingOf(o.thing) : null;
        if (!t){ if (num(o.cost) && o.cost > 0) st.money += o.cost; return false; }   // (what cannot come is paid back)
        things++; o.thing = t; return true;
      });
      // furniture: known pieces with numbers for places; at most one waiting to be placed
      var waiting = false, ids = {};
      st.furniture = (Array.isArray(st.furniture) ? st.furniture : []).filter(function(f){
        if (!f || !furnitureItem(f.key) || !num(f.id) || !num(f.x) || !num(f.z) || !num(f.rot) || ids[f.id] || f.id >= st.nextId) return false;
        ids[f.id] = true;
        f.placed = f.placed === true;
        if (f.look !== undefined && !([2, 3, 4, 5].indexOf(f.look) >= 0 && f.look > pieceBase(f.key))) delete f.look;   // (its look: above its first step)
        if (!f.placed){ if (waiting) return false; waiting = true; }
        return true;
      }).slice(0, FURNITURE.length * FURNITURE_MAX);
      st.bowls = Math.max(0, Math.min(Math.floor(st.bowls), RULES.bowls + (owned.bowls ? SHOP_EFFECT.bowls : 0)));
      cleanRestore(st);   // (whole bowls, no more than the stack holds)
      st.reviews = (Array.isArray(st.reviews) ? st.reviews : []).filter(function(r){
        return !!r && num(r.id) && num(r.day) && num(r.stars) && r.stars >= 1 && r.stars <= 5 && typeof r.text === 'string' && typeof r.who === 'string';
      }).slice(-60);
      st.reviews.forEach(function(r){ r.stars = Math.round(r.stars); r.text = r.text.slice(0, 200); r.who = r.who.slice(0, 40); });
      var FIGURES = ['n', 'served', 'lost', 'sales', 'tips', 'cost', 'wages', 'cleaned', 'profit', 'money', 'reviews', 'stars'];
      function figures(r){ FIGURES.forEach(function(k){ if (!num(r[k])) r[k] = 0; }); }
      if (st.day.report) figures(st.day.report);
      st.history.forEach(figures);
      if (!Array.isArray(st.pot.qs)) st.pot.qs = [];
      if (!st.pot.cut || typeof st.pot.cut !== 'object') st.pot.cut = {};
      FOOD.forEach(function(k){ if (st.pot.cut[k] && !okCut(st.pot.cut[k])) delete st.pot.cut[k]; });
      st.pot.heat = st.pot.heat ? 1 : 0;
      st.day.time = clamp(st.day.time, RULES.day.opens, RULES.day.closes);
      st.day.cleaned = num(st.day.cleaned) ? Math.max(0, Math.floor(st.day.cleaned)) : 0;   // (what the cleaner did today)
      // what was in the middle of happening is settled: guests on their way in or out are
      // outside, a bowl without its guest is back on the stack, a thing in nobody's hand is gone
      st.guests = st.guests.filter(function(g){ return !!g && typeof g.id === 'string'; });
      st.guests.forEach(function(g){
        var bowl = st.items[g.item], sits = g.phase === 'deciding' || g.phase === 'ready' || g.phase === 'waiting' || (g.phase === 'eating' && !!bowl && bowl.at === 'table' && bowl.guest === g.id);
        if (!sits){ g.phase = 'away'; g.rest = 0; g.item = null; }
        if (!num(g.t)) g.t = 0;
        if (!num(g.patience)) g.patience = 1;
        if (!num(g.pay)) g.pay = RECIPES.stew.price;
        if (!num(g.rest)) g.rest = 0;
        if (g.seat !== undefined && !(num(g.seat) && g.seat === Math.floor(g.seat) && g.seat >= 0 && g.seat < MAX_SEATS)) delete g.seat;
        if (!num(g.q)) delete g.q;
        if (!num(g.review) || !num(g.stars)){ delete g.review; delete g.stars; }
        delete g.waited;
        g.popped = false;
      });
      if (st.carry !== null && !(st.items[st.carry] && st.items[st.carry].at === 'hand')) st.carry = null;
      if (st.board !== null && !(st.items[st.board] && st.items[st.board].at === 'board')) st.board = null;
      Object.keys(st.items).forEach(function(id){
        var o = st.items[id], lost = false;
        if (o.at === 'table') lost = o.kind === 'dirty' ? !(num(o.x) && num(o.y) && num(o.z)) : !st.guests.some(function(g){ return g.phase === 'eating' && g.item === o.id; });
        else if (o.at === 'hand') lost = st.carry !== o.id;
        else if (o.at === 'board') lost = st.board !== o.id;
        else if (o.at === 'dock') lost = o.kind !== 'parcel' && o.kind !== 'paint' && o.kind !== 'boards';
        if (!lost) return;
        if (HOME[o.kind]) o.at = 'home';
        else { if (o.kind === 'bowl' || o.kind === 'stew' || o.kind === 'dirty') st.bowls++; delete st.items[id]; }
      });
      if (st.floorPick !== undefined && !lookItem('floor', st.floorPick)) delete st.floorPick;
      st.xp = num(st.xp) && st.xp >= 0 ? st.xp : (num(st.served) ? st.served * 10 : 0) + (Array.isArray(st.history) ? st.history.length * 25 : 0);   // (an older game: experience for what was done)
      st.knife = st.tools.knife; st.open = st.day.phase === 'open';
      return d;
    }
    // the game goes on from a saved one: everything shown is built again from its state
    function applySave(d){
      state = d.state;
      if (place.pots){ if (!place.pots[state.potAt]) usePot(0); place.pot = place.pots[state.potAt]; }
      Object.keys(objs).forEach(function(id){ if (objs[id].obj.parent) objs[id].obj.parent.remove(objs[id].obj); delete objs[id]; });
      play.setCarry(null);
      cutting = null; pouring = null; stirring = null; shake = null; scoop = null; wiping = null; note.t = 0;
      Object.keys(falling).forEach(function(id){ if (phys) phys.world.removeBody(falling[id].body); delete falling[id]; });
      Object.keys(propFalling).forEach(function(k){ if (phys) phys.world.removeBody(propFalling[k].body); delete propFalling[k]; });
      if (heldProp){ var hp = heldProp; heldProp = null; if (hp.home) hp.home.add(hp.holder); if (hp.box && hp.boxWas){ hp.box.minX = hp.boxWas.minX; hp.box.maxX = hp.boxWas.maxX; hp.box.minZ = hp.boxWas.minZ; hp.box.maxZ = hp.boxWas.maxZ; } }
      if (movingProp) cancelMoving();   // (back where it stood, box and all)
      propsShown = null;   // (the loaded game's places)
      if (movingTable) putTable(true);
      if (movingChair) putChair(true);
      if (movingProp) cancelMoving();
      furnWas = null;
      tablesShown = null; showTables.tried = -99; listsChanged();
      if (ctx.tables){ var keepTables = state.tables; ctx.tables.list().forEach(function(t, i){ if (t.home && (t.x !== t.home.x || t.z !== t.home.z || t.rot)) tableTo(i, t.home.x, t.home.z, false, 0); }); state.tables = keepTables; }   // (showTables puts the loaded ones where they were)
      if (ctx.tables) ctx.tables.list().forEach(function(t){   // (chairs the loaded game did not move: at their table as at first)
        t.chairs.forEach(function(c){ if (c.off && (Math.abs(c.x - t.x - c.off.x) > 1e-3 || Math.abs(c.z - t.z - c.off.z) > 1e-3 || c.rot !== c.rot0)) ctx.tables.moveChair(c.k, t.x + c.off.x, t.z + c.off.z, c.rot0); });
      });   // (a table the loaded game did not move: where it stood at first)
      job = null; if (ctx.getWaiter && ctx.getWaiter().ready()){ ctx.getWaiter().hold(null); ctx.getWaiter().show(false); }   // (he starts at the bar again)
      cjob = null; cSkip = {}; cLook = 0; if (ctx.getCleaner && ctx.getCleaner().ready()) ctx.getCleaner().show(false);   // (the cleaner at his place again)
      Object.keys(spillMeshes).forEach(function(id){ var m = spillMeshes[id]; root.remove(m); m.geometry.dispose(); m.material.dispose(); delete spillMeshes[id]; });   // (the loaded game's spills are drawn anew)
      closePC(); shown.delivered = undefined; shown.stars = null; shownSurf = { walls: {}, floor: {} };
      if (handTool){ handAt.remove(handTool.g); handTool = null; if (play.hideCarry) play.hideCarry(false); }
      rolling = null; dipping = null; if (laying) stopLaying(); Object.keys(partial).forEach(function(id){ ctx.surfaces.strokes(id, null, []); }); partial = {}; shownPart = {}; tiling = null;
      Object.keys(views).forEach(function(id){ views[id].review = undefined; });   // (their reviews are the loaded game's)
      if (ctx.seat && ctx.seat.reset) ctx.seat.reset();   // (not sitting in a loaded game)
      shown.carry = null; shown.money = null; shown.hud = null; shown.phase = undefined; shown.told = true;
      if (play.setStains) play.setStains(d.stains);
      pendingChef = d.chef && num(d.chef.x) && num(d.chef.z) ? d.chef : null;
      if (pendingChef && pendingChef.x > 3.9 && pendingChef.x < 10.2 && pendingChef.z > 5.3){ pendingChef.z = 4.8; }   // (the kitchen is smaller now: in front of its far wall)
    }
    // the pause card: the game stands still behind it (as behind the start card)
    var pauseEl = null, pauseAt = 0, leaving = false;   // (leaving: saved already, the page goes back to the title screen)
    function showPause(){
      if (hold || pc || pauseEl || (ctx.seat && ctx.seat.active())) return;
      hold = true; document.body.classList.add('hp-hold');
      if (ctx.releaseKeys) ctx.releaseKeys();
      var el = pauseEl = document.createElement('div'), st = state; pauseAt = Date.now();
      el.className = 'hp-start';
      // the controls, as they are now (mouse and keys)
      var KEYS = [['W A S D', 'Walk (Shift: run, Space: jump), the mouse looks around'],
                  ['Left mouse, held', 'Hold a small thing in front of you; let go to put it where you look \u2013 or it drops'],
                  ['Tab', 'The tablet: the shop (furniture, paint, tiles, flooring) \u2013 bought things come at once'],
                  ['Left mouse, held (cloth)', 'Scrub grime off walls and floor; wipe the front windows (look over the dirt)'],
                  ['Left mouse (trash bag)', 'Put trash in the bag; E at the bin empties it, or throw the bag in (right mouse)'],
                  ['Left mouse, held (wall)', 'Tile a wall panel when a pack of wall tiles stands nearby'],
                  ['Roller', 'Click two corners on a wall to mark the area, then hold the left mouse button and look over it; R or the wheel: small / large roller; F clears the area'],
                  ['Right mouse, while holding', 'Throw it (hold longer to throw further): vegetables, sausages, empty bowls'],
                  ['Left mouse', 'Cut, stir, pour, season, wipe, sweep \u2013 the cooking and cleaning work'],
                  ['Left mouse, held long', 'On furniture: when the ring is full, carry it; let go to put it down'],
                  ['Mouse wheel', 'Turn what you hold or carry'],
                  ['E', 'Use what you look at; take and put back tools (knife, jug, shaker, broom, cloth\u2026)'],
                  ['E, held', 'Move crates, the bowl stack, the sink, the fridge and the dishwasher'],
                  ['F', 'Pick up or put down where it says so; leave carried furniture where it was'],
                  ['Esc', 'Pause']];
      function keysCard(){
        el.innerHTML = '<div class="hp-paper keys"><h2>Controls</h2><p class="sub">What the keys and the mouse do</p>' +
          KEYS.map(function(k){ return '<div class="keyrow"><span>' + k[0] + '</span><span>' + k[1] + '</span></div>'; }).join('') +
          '<button data-do="back">Back</button></div>';
      }
      function card(note){
        el.innerHTML = '<div class="hp-paper"><h2>Paused</h2><p>Day ' + st.day.n + ' \u00b7 ' + signed(Math.round(st.money)) + ' in the till</p>' +
          (note ? '<p class="sub">' + note + '</p>' : '') +
          '<button data-do="resume">Back to the game</button><button class="quiet" data-do="keys">Controls</button>' + (store ? '<button class="quiet" data-do="save">Save now</button>' : '') + '<button class="quiet" data-do="menu">' + (store ? 'Save and go to the main menu' : 'Main menu') + '</button>' + (store ? '<button class="quiet" data-do="quit">Save and quit</button>' : '') + '</div>';
      }
      el.addEventListener('click', function(e){
        var what = e.target && e.target.getAttribute && e.target.getAttribute('data-do');
        if (what === 'resume') resume();
        else if (what === 'keys') keysCard();
        else if (what === 'back') card('');
        else if (what === 'save') card(savePaused() ? 'Saved.' : 'It could not be saved.');
        else if (what === 'quit'){ if (savePaused()) window.close(); else card('It could not be saved.'); }
        else if (what === 'menu'){ if (!store || savePaused()){ leaving = true; if (window.hotpotApp && window.hotpotApp.restart) window.hotpotApp.restart(); else location.reload(); } else card('It could not be saved.'); }   // (the game starts again from the title screen)
      });
      card(''); document.body.appendChild(el);
    }
    function savePaused(){ hold = false; var ok = saveNow(false); hold = true; return ok; }
    function resume(){
      if (!pauseEl) return;
      if (mp.lost){ pauseEl.parentNode.removeChild(pauseEl); pauseEl = null; return; }   // (the connection is gone: the game stays stopped)
      pauseEl.parentNode.removeChild(pauseEl); pauseEl = null;
      hold = false; document.body.classList.remove('hp-hold');
      var cv = document.querySelector('canvas');   // straight back into the game
      try { var lock = cv && cv.requestPointerLock && cv.requestPointerLock(); if (lock && lock.catch) lock.catch(function(){}); } catch (err){}
    }
    document.addEventListener('pointerlockchange', function(){ if (!document.pointerLockElement && !startEl) showPause(); });
    window.addEventListener('keydown', function(e){
      if (e.key !== 'Enter') return;   // (Enter: a key press may take the mouse back, Esc may not)
      if (pauseEl && !e.repeat && Date.now() - pauseAt > 400) resume();   // (not the Esc that let the mouse go)
    });
    // 'continue' with the saved restaurant, or a 'new' one (the saved one stays as the backup)
    function begin(what){
      if (what === 'new') escHint = 4;   // (a new restaurant: after a few seconds, where the controls are)
      if (!hold || pauseEl) return false;
      if (what === 'continue') applySave(saved.data);
      hold = false;
      if (startEl){ startEl.parentNode.removeChild(startEl); startEl = null; }
      document.body.classList.remove('hp-hold');
      if (what !== 'continue') saveNow(true);
      return true;
    }
    // ---------- playing together in the local network ---------------------------------------------
    // One game is the host: its restaurant runs as always, and it is the only one that changes the state.
    // Whoever joins sends what they do (the same actions, act()) and where they stand; the host does it
    // for them (each cook has their own hands: 'carry') and sends back what changed in the state, ten
    // times a second. The one who joined does their action at once too (so nothing lags) and is put
    // right by the host's answer. Things let go or thrown fall in the host's game.
    var NET_PORT = 28461, NET_VERSION = 2, netApi = window.hotpotNet || null;
    var mp = { role: null, me: 'p1', players: {}, others: [], shown: {}, seq: 0, pending: {}, live: false, sendT: 0, poseT: 0, addresses: [], hostHold: false, lost: false,
               code: '', busy: false, why: '', staff: null, stains: null, debug: null, applied: 0, sentAt: 0 };
    // what a cook who joined may do (everything a cook does; not what the game does by itself, not the furniture)
    var MP_OK = {}; ('addToPot bagTrash buy buyLook buyLookHere close cut dip dismiss dumpPot emptyBag endDay heat ladle lay layPaid loadWasher nextDay offer open order paint paintCells pickFloor pickUp ' +
      'pour pourBack price purchase putBack putDown putFridge putHome putKnife putStore returnBowl roll scrub season serve setDown startWasher stir take takeBowl takeFridge takeStore throw tile toBoard toDock ' +
      'toPass turnBoard unpack unpackStore wash wipe wipeWindow learn').split(' ').forEach(function(k){ MP_OK[k] = 1; });
    var MP_HOSTS = { buyFurniture: 1, place: 1, unplace: 1, lookUp: 1 };   // (the furniture: the host's)
    var mpAt = new T.Vector3(), mpEl = null;
    var MP_SIM = { seated: 1, left: 1, arrive: 1, ready: 1, staffWipe: 1, serveBy: 1, hit: 1 };   // (what the game does by itself: the host's only)
    function r3(n){ return Math.round(n * 1000) / 1000; }
    function nums(a, n){ return Array.isArray(a) && a.length === n && a.every(num); }
    function mpSend(to, obj){ if (netApi) netApi.send(to, JSON.stringify(obj)); }
    function mpHost(done, code){
      if (!netApi || mp.role || mp.busy){ if (done) done({ ok: mp.role === 'host', addresses: mp.addresses, code: mp.code, error: 'not possible' }); return; }
      mp.busy = true;
      netApi.on(mpEvent);
      netApi.host(NET_PORT).then(function(res){
        mp.busy = false;
        if (res && res.ok){ mp.role = 'host'; mp.me = 'p1'; mp.addresses = res.addresses || []; mp.code = /^\d{4}$/.test(code || '') ? code : String(1000 + Math.floor(Math.random() * 9000)); res.code = mp.code; }
        if (done) done(res || { ok: false, error: 'no answer' });
      });
    }
    function mpJoin(address, code, done){
      if (!netApi || mp.role || mp.busy){ if (done) done({ ok: false, error: 'not possible' }); return; }
      mp.busy = true;
      netApi.on(mpEvent);
      netApi.join(String(address).trim(), NET_PORT).then(function(res){
        mp.busy = false;
        if (res && res.ok){ mp.role = 'client'; mp.live = false; mp.seq = 0; mp.pending = {}; store = null;   // (the host's restaurant: nothing of it is saved here)
          mpSend(null, { t: 'hello', v: NET_VERSION, code: String(code || '').slice(0, 8) });
          setTimeout(function(){ if (!mp.live && !mp.lost){ mp.why = mp.why || 'no answer'; mpLost(); } }, 15000); }
        if (done) done(res || { ok: false, error: 'no answer' });
      });
    }
    function mpEvent(ev){
      if (!ev || !mp.role) return;
      if (ev.type === 'join'){ if (mp.role === 'host' && /^p\d{1,4}$/.test(ev.from)) mp.players[ev.from] = { carry: null, x: 0, z: 0, ry: 0, pitch: 0, mv: false, posed: false, potAt: 0, sent: {}, ack: 0, ready: false, hello: false, came: performance.now(), full: 0, threw: -1e9, lastThrow: -1e9 }; return; }
      if (ev.type === 'leave'){ if (mp.role === 'host') mpGone(ev.from); else mpLost(); return; }
      if (ev.type !== 'msg' || typeof ev.line !== 'string') return;
      var m; try { m = JSON.parse(ev.line); } catch (e){ return; }
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      try { if (mp.role === 'host') mpFromClient(ev.from, m); else mpFromHost(m); }
      catch (e){ console.error('Playing together, a message could not be used:', e); }
    }
    // ---- the host ----
    function mpBegun(){ return !titleEl && !startEl && !!place.pot; }   // (the host's game is running: past the title screen)
    function mpWelcome(pid){
      var P = mp.players[pid]; if (!P || P.ready) return;
      P.ready = true; P.sent = {}; P.full = performance.now();
      mpSend(pid, { t: 'welcome', id: pid });
      mpSendState(pid);
      say('A cook has joined your restaurant', 4);
    }
    function mpFromClient(pid, m){
      var P = mp.players[pid]; if (!P) return;
      if (m.t === 'hello'){
        if (P.ready || P.hello) return;
        if (m.v !== NET_VERSION || String(m.code) !== mp.code){   // (not for them: told why, then the door)
          mpSend(pid, { t: 'no', why: m.v !== NET_VERSION ? 'another version of the game' : 'the code is not right' });
          setTimeout(function(){ if (netApi && netApi.kick) netApi.kick(pid); }, 300);
          return;
        }
        P.hello = true;   // (let in once the host's game runs: see mpStep)
        return;
      }
      if (!P.ready) return;
      if (m.t === 'pose'){
        if (num(m.x) && num(m.z) && num(m.ry) && num(m.pitch)){ P.x = clamp(m.x, -40, 40); P.z = clamp(m.z, -40, 40); P.ry = m.ry; P.pitch = clamp(m.pitch, -1.5, 1.5); P.mv = !!m.mv; P.posed = true; }
        return;
      }
      if (m.t === 'act'){
        var ok = false;
        if (!hold && typeof m.type === 'string' && MP_OK[m.type] === 1) ok = actAs(pid, m.type, m.arg, m.pot);
        if (ok && m.type === 'throw') P.threw = performance.now();
        if (num(m.n)) P.ack = m.n;
        if (!ok) mpAgain(P);   // (it did not happen here: sent again, so their game is put right)
        P.now = true;          // (the answer goes with the next frame)
        return;
      }
      if (m.t === 'fall'){
        var fell = false;
        try { fell = !hold && mpFallIn(pid, m); }
        catch (e){ console.error('Playing together, letting fall failed:', e); mpPutDown(P); }
        if (num(m.n)) P.ack = m.n;
        if (!fell) mpAgain(P);
        P.now = true;
        return;
      }
      if (m.t === 'prop' || m.t === 'table' || m.t === 'chair'){   // (decor, a table or a chair put somewhere by one who joined)
        if (!hold) mpMoved(m);
        delete P.sent.props; delete P.sent.tables; delete P.sent.chairs; P.now = true;   // (as it is here now, whatever came of it)
        return;
      }
      if (m.t === 'swept'){ if (num(m.x) && num(m.z) && P.posed && Math.hypot(m.x - P.x, m.z - P.z) < 3.5 && play.cleanStain) play.cleanStain(m.x, m.z, 1); }
    }
    function mpMoved(m){
      var inHouse = function(x, z){ return num(x) && num(z) && Math.abs(x) <= 20 && Math.abs(z) <= 20; };
      if (m.t === 'prop'){
        if (typeof m.key !== 'string' || !nums(m.p, 3) || !nums(m.q, 4) || !inHouse(m.p[0], m.p[2]) || m.p[1] < 0 || m.p[1] > 4) return;
        var ql = Math.hypot(m.q[0], m.q[1], m.q[2], m.q[3]); if (ql < 0.9 || ql > 1.1) return;
        var mv = (ctx.getMovables ? ctx.getMovables() : []).filter(function(x){ return x.key === m.key; })[0];
        if (!mv || mv === heldProp || mv === movingProp || propFalling[mv.key]) return;   // (not while the host has it in hand)
        if (!mv.home) mv.home = mv.holder.parent;
        if (mv.box && !mv.half) mv.half = { x: (mv.box.maxX - mv.box.minX) / 2, z: (mv.box.maxZ - mv.box.minZ) / 2, yaw: 0 };
        putProp(mv, V(m.p[0], m.p[1], m.p[2]), new T.Quaternion(m.q[0] / ql, m.q[1] / ql, m.q[2] / ql, m.q[3] / ql));
        return;
      }
      if (!ctx.tables || !inHouse(m.x, m.z) || !num(m.rot)) return;
      if (m.t === 'table'){
        var tl = typeof m.i === 'number' && m.i === Math.floor(m.i) ? ctx.tables.list()[m.i] : null;
        if (tl && !(movingTable && movingTable.i === m.i)) tableTo(m.i, m.x, m.z, true, m.rot);
        return;
      }
      if (typeof m.k !== 'number' || m.k !== Math.floor(m.k) || m.k < 0 || m.k >= MAX_SEATS || (movingChair && movingChair.k === m.k)) return;
      if (ctx.tables.moveChair(m.k, m.x, m.z, m.rot)){ listsChanged(); state.chairs[m.k] = { x: +m.x.toFixed(3), z: +m.z.toFixed(3), rot: +m.rot.toFixed(4) }; tableViews(); }
    }
    // what a cook holds, put down where they stand (they left, or it could not fall)
    function mpPutDown(P){
      var it = P.carry && state.items[P.carry]; P.carry = null;
      if (!it || it.at !== 'hand') return;
      if (HOME[it.kind]) it.at = 'home';
      else { it.at = 'surface'; it.x = r3(P.x || 0); it.y = 0; it.z = r3(P.z || 0); it.rot = 0; delete it.tilt; }
    }
    // an action done for a cook who joined: with their hands, at the pot they stand at
    function actAs(pid, type, arg, potAt){
      var P = mp.players[pid], mine = state.carry, myThrow = lastThrow, res = false;
      state.carry = P.carry && state.items[P.carry] && state.items[P.carry].at === 'hand' ? P.carry : null;
      lastThrow = P.lastThrow;   // (each cook's own pause between throws)
      try { res = withPot(num(potAt) && state.pots[potAt | 0] ? potAt | 0 : state.potAt, function(){ return act(type, arg); }); }
      catch (e){ console.error('Playing together, an action failed:', type, e); res = false; }
      P.lastThrow = lastThrow; lastThrow = myThrow;
      P.carry = state.carry; state.carry = mine;
      return res !== false;
    }
    function mpFallIn(pid, m){
      var P = mp.players[pid], it = state.items[m.id];
      if (!it || P.carry !== it.id || it.at !== 'hand' || !nums(m.p, 3) || !nums(m.q, 4)) return false;
      var ql = Math.hypot(m.q[0], m.q[1], m.q[2], m.q[3]);
      if (!P.posed || Math.hypot(m.p[0] - P.x, m.p[2] - P.z) > 3 || m.p[1] < -0.2 || m.p[1] > 3.6 || ql < 0.9 || ql > 1.1) return false;   // (from where they stand, as it was held)
      var vel = nums(m.v, 3) && performance.now() - P.threw < 2000 && Math.hypot(m.v[0], m.v[1], m.v[2]) <= RULES.carry.throwMax + 1.5 ? m.v : null;   // (thrown only after a throw that counted)
      P.threw = -1e9;
      var v = objs[it.id];
      if (v){ if (v.obj.parent !== root) root.add(v.obj); v.obj.position.set(m.p[0], m.p[1], m.p[2]); v.obj.quaternion.set(m.q[0] / ql, m.q[1] / ql, m.q[2] / ql, m.q[3] / ql); v.obj.visible = true; v.remote = false; v.obj.updateMatrixWorld(true); }
      var mine = state.carry; state.carry = it.id;
      try { letFall(it, vel, { position: { x: P.x, y: 0, z: P.z }, rotation: { y: P.ry }, moving: P.mv, pid: pid }); }
      finally { state.carry = mine; if (it.at === 'hand') mpPutDown(P); else P.carry = null; }
      return true;
    }
    var MP_KEPT = { props: 1, tables: 1, chairs: 1, reviews: 1, history: 1 };   // (what no action of a cook changes: not sent again for a failed one)
    function mpAgain(P){ for (var k in P.sent) if (!MP_KEPT[k]) delete P.sent[k]; }
    // the state as texts, key by key: made once a frame, for all who joined
    var mpTexts = null, mpTextsAt = -1;
    function mpStateTexts(){
      if (mpTextsAt === frameNo && mpTexts) return mpTexts;
      var out = {}, k, js;
      for (k in state){
        if (k === 'carry' || k === 'pot' || k === 'potAt') continue;   // (each cook's own)
        js = JSON.stringify(state[k]);
        if (js !== undefined) out[k] = js;
      }
      out._stains = JSON.stringify((play.getStains ? play.getStains() : []).map(function(s){ s.clean = Math.round(s.clean * 10) / 10; return s; }));   // (in tenths: not a new text every frame while one is swept)
      mpTexts = out; mpTextsAt = frameNo;
      return out;
    }
    function mpSendState(pid){
      var P = mp.players[pid]; if (!P || !P.ready) return;
      var keys = {}, k, any = false, texts = mpStateTexts();
      P.now = false;
      for (k in texts) if (P.sent[k] !== texts[k]){ keys[k] = texts[k]; P.sent[k] = texts[k]; any = true; }
      var me = ctx.chefAt && ctx.chefAt.get(), ch = ctx.getChef(), L = ctx.look.get(), list = [];
      if (me && ch) list.push({ id: 'p1', x: r3(me.x), z: r3(me.z), ry: r3(ch.rotation.y), pitch: r3(L.pitch), mv: ctx.isMoving() ? 1 : 0, carry: state.carry });
      for (var o in mp.players){ var Q = mp.players[o]; if (o !== pid && Q.ready && Q.posed) list.push({ id: o, x: Q.x, z: Q.z, ry: Q.ry, pitch: Q.pitch, mv: Q.mv ? 1 : 0, carry: Q.carry }); }
      mpSend(pid, { t: 'state', ack: P.ack, carry: P.carry, keys: any ? keys : undefined, players: list, staff: mpStaffNow(), hold: hold ? 1 : 0 });
    }
    // a sound somewhere in the room, for those who joined (they hear it as near as they stand)
    function mpSound(kind, at, base){
      if (mp.role !== 'host' || !at || !num(at.x) || !num(at.z)) return;
      for (var pid in mp.players) if (mp.players[pid].ready) mpSend(pid, { t: 'snd', k: kind, x: r3(at.x), z: r3(at.z), b: r3(base) });
    }
    // where the waiter and the cleaner are (for those who joined)
    function mpStaffNow(){
      var out = {};
      [['w', ctx.getWaiter && ctx.getWaiter()], ['c', ctx.getCleaner && ctx.getCleaner()]].forEach(function(e){
        var A = e[1]; if (!A || !A.ready()) return;
        var p = A.pos(); out[e[0]] = { on: A.shown() ? 1 : 0, x: r3(p.x), z: r3(p.z), ry: r3(A.yaw ? A.yaw() : 0) };
      });
      return out;
    }
    // ... and there they walk in the game of one who joined
    function mpStaffShow(){
      var S = mp.staff; if (!S) return;
      [['w', ctx.getWaiter && ctx.getWaiter()], ['c', ctx.getCleaner && ctx.getCleaner()]].forEach(function(e){
        var s = S[e[0]], A = e[1]; if (!A) return;
        if (s && s.on && A.load && !A.ready()) A.load();   // (the cleaner's figure is loaded when he is needed)
        if (!A.ready()) return;
        if (!s || !s.on || !num(s.x) || !num(s.z)){ if (A.shown()) A.show(false); return; }
        var p = A.pos(), d = Math.hypot(p.x - s.x, p.z - s.z);
        if (!A.shown() || d > 2.5){ A.show(true, { x: s.x, z: s.z }, s.ry); return; }
        var was = mp.staffTo || (mp.staffTo = {}), w0 = was[e[0]];
        if (d > 0.12){ if (!w0 || w0.x !== s.x || w0.z !== s.z || !A.walking()){ was[e[0]] = { x: s.x, z: s.z }; A.walk([{ x: s.x, z: s.z }]); } }
        else if (!A.walking()) A.face(s.ry);
      });
    }
    function mpGone(pid){
      var P = mp.players[pid]; if (!P) return;
      delete mp.players[pid];
      mpPutDown(P);   // (what they held: put down where they stood, a tool back at its place)
      if (P.ready) say('A cook has left the restaurant', 4);
    }
    // ---- the one who joined ----
    // what the host sends is looked at before it is used: only plain names, no markup in any text
    function mpClean(text){
      return JSON.parse(text, function(k, v){ return typeof v === 'string' ? v.replace(/[<>"`]/g, '') : v; });
    }
    function mpFromHost(m){
      if (m.t === 'welcome'){ if (typeof m.id === 'string' && /^p\d{1,4}$/.test(m.id)) mp.me = m.id; return; }
      if (m.t === 'no'){ mp.why = String(m.why || '').slice(0, 80); mpLost(); return; }
      if (m.t === 'snd'){
        if (!num(m.x) || !num(m.z) || !num(m.b) || hold) return;
        var near = nearChef({ x: m.x, z: m.z }, 12), b = clamp(m.b, 0, 1);
        if (m.k === 'knock') knockSound(b * Math.max(0.15, near)); else if (m.k === 'splash') splashSound(Math.max(0.3, nearChef({ x: m.x, z: m.z }, 10)));
        return;
      }
      if (m.t === 'say'){ if (typeof m.text === 'string') say(m.text.slice(0, 160), num(m.secs) ? clamp(m.secs, 1, 8) : 3.2); return; }
      if (m.t !== 'state') return;
      var k, now = performance.now();
      if (m.keys && typeof m.keys === 'object') for (k in m.keys) if (typeof m.keys[k] === 'string' && /^_?[A-Za-z][A-Za-z0-9]{0,24}$/.test(k) && k !== 'constructor' && k !== 'prototype') mp.pending[k] = m.keys[k];
      mp.others = Array.isArray(m.players) ? m.players.slice(0, 8).filter(function(o){ return o && typeof o.id === 'string' && /^p\d{1,4}$/.test(o.id) && num(o.x) && num(o.z) && num(o.ry); }) : [];
      mp.hostHold = !!m.hold; mp.staff = m.staff && typeof m.staff === 'object' ? m.staff : null;
      // (from before my last action: its answer comes; but not for long, so a held action does not stop the world)
      if ((m.ack | 0) < mp.seq && now - mp.applied < 400 && mp.live) return;
      mp.applied = now;
      var keys = mp.pending, fresh = {}; mp.pending = {};
      for (k in keys){ if (k.charAt(0) === '_') continue; try { fresh[k] = mpClean(keys[k]); } catch (e){ /* a text that is not JSON: left out */ } }
      if (!mp.live){   // the first: the whole restaurant
        var st = fresh;
        if (!Array.isArray(st.pots) || !st.pots.length || !st.items || typeof st.items !== 'object' || !st.day || !Array.isArray(st.guests) || !st.tools || !num(st.money)){ mp.pending = keys; return; }
        st.carry = null; st.potAt = 0; st.pot = st.pots[0];
        applySave({ state: st });
        if (play.ownStains) play.ownStains(false);
        mp.live = true;
        mpEnter();
      } else for (k in fresh) state[k] = fresh[k];
      if (keys._stains) mp.stains = keys._stains;   // (shown once he is not sweeping: see mpStep)
      if ((m.ack | 0) >= mp.seq) state.carry = (typeof m.carry === 'number' || typeof m.carry === 'string') && state.items[m.carry] ? m.carry : null;
      if (!state.pots[state.potAt]) state.potAt = 0;
      state.pot = state.pots[state.potAt];
    }
    function mpEnter(){   // out of the title screen into the host's restaurant
      stopTitleMusic();
      if (titleEl){ var el = titleEl; titleEl = null; el.classList.add('out'); setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 650); }
      if (startEl){ startEl.parentNode.removeChild(startEl); startEl = null; }
      hold = false; document.body.classList.remove('hp-hold');
      pendingChef = { x: -1.3, z: 8.3, yaw: 0, pitch: 0 };   // (in by the door)
      say('You have joined the restaurant \u2013 cook together!', 5);
    }
    function mpFallOut(it, vel){   // let go or thrown by one who joined: the host makes it fall
      var v = objs[it.id]; if (!v) return;
      v.obj.updateMatrixWorld(true);
      var wp = v.obj.getWorldPosition(V()), wq = v.obj.getWorldQuaternion(new T.Quaternion());
      play.setCarry(null); shown.carry = null;
      state.carry = null; it.at = 'falling'; it.x = wp.x; it.y = wp.y; it.z = wp.z; delete it.tilt;
      if (v.obj.parent !== root) root.add(v.obj);
      v.obj.position.copy(wp); v.obj.quaternion.copy(wq);
      mpSend(null, { t: 'fall', n: ++mp.seq, id: it.id, p: [r3(wp.x), r3(wp.y), r3(wp.z)], q: [wq.x, wq.y, wq.z, wq.w].map(function(n){ return Math.round(n * 1e4) / 1e4; }), v: vel ? vel.map(r3) : undefined });
    }
    function mpLost(){
      if (mp.lost) return; mp.lost = true;
      hold = true; document.body.classList.add('hp-hold');
      try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e){}
      if (titleEl && titleEl.parentNode){ titleEl.parentNode.removeChild(titleEl); titleEl = null; stopTitleMusic(); }
      var el = document.createElement('div'); el.className = 'hp-start';
      el.innerHTML = '<div class="hp-paper"><h2>Connection lost</h2><p data-why></p><button data-do="menu">Back to the main menu</button></div>';
      el.querySelector('[data-why]').textContent = mp.why ? 'The host says: ' + mp.why + '.' : 'The host has closed the restaurant, or the network is gone.';
      el.addEventListener('click', function(e){
        if (!(e.target && e.target.getAttribute && e.target.getAttribute('data-do') === 'menu')) return;
        leaving = true; if (netApi) netApi.stop();
        if (window.hotpotApp && window.hotpotApp.restart) window.hotpotApp.restart(); else location.reload();
      });
      document.body.appendChild(el);
    }
    // the others, as this game knows them: [{ id, x, z, ry, pitch, mv, carry }]
    function mpOthers(){ return mp.others; }   // (joined: from the host's message; the host: filled once a frame in mpStep)
    // where a thing is that another cook holds: in front of their eyes, as it is for oneself
    var mpHold = { p: new T.Vector3(), ry: 0 };
    function mpHoldPoint(id){
      var list = mpOthers();
      for (var i = 0; i < list.length; i++){
        var o = list[i]; if (o.carry !== id) continue;
        var cp = Math.cos(o.pitch || 0), d = 0.6 + 0.8 * cp;
        mpHold.p.set(o.x + Math.sin(o.ry) * d, Math.max(0.15, 1.5 + Math.sin(o.pitch || 0) * 0.8), o.z + Math.cos(o.ry) * d); mpHold.ry = o.ry;
        return mpHold;
      }
      return null;
    }
    function mpStep(dt){
      if (!mp.role) return;
      var now = performance.now();
      if (mp.role === 'client'){
        if (mp.live && now - mp.poseT > 66){
          mp.poseT = now;
          var at = ctx.chefAt && ctx.chefAt.get(), ch = ctx.getChef(), L = ctx.look.get();
          if (at && ch) mpSend(null, { t: 'pose', x: r3(at.x), z: r3(at.z), ry: r3(ch.rotation.y), pitch: r3(L.pitch), mv: ctx.isMoving() ? 1 : 0 });
        }
      } else {
        var due = now - mp.sendT > 100, begun = mpBegun(); if (due) mp.sendT = now;
        for (var pid in mp.players){
          var P0 = mp.players[pid];
          if (!P0.ready){
            if (P0.hello && begun) mpWelcome(pid);
            else if (!P0.hello && now - P0.came > 8000 && netApi && netApi.kick){ netApi.kick(pid); P0.came = now; }   // (connected and silent: not a game)
            continue;
          }
          if (now - P0.full > 5000){ P0.full = now; mpAgain(P0); }   // (now and then all of it again: whatever was guessed wrong over there is put right)
          if (due || P0.now) mpSendState(pid);
        }
        mp.others.length = 0;   // (the others as this game knows them: once a frame)
        for (var p2 in mp.players){ var Q2 = mp.players[p2]; if (Q2.ready && Q2.posed) mp.others.push(Q2.view || (Q2.view = { id: p2 })); if (Q2.view){ Q2.view.x = Q2.x; Q2.view.z = Q2.z; Q2.view.ry = Q2.ry; Q2.view.pitch = Q2.pitch; Q2.view.mv = Q2.mv; Q2.view.carry = Q2.carry; } }
      }
      if (mp.role === 'client'){
        mpStaffShow();
        if (mp.stains && play.setStains && !(play.sweeping && play.sweeping())){ var stText = mp.stains; mp.stains = null; try { play.setStains(JSON.parse(stText)); } catch (e){ /* not a list of stains: left as it is */ } }
      }
      // the others' figures
      var seen = {}, list = mpOthers();
      if (ctx.remote){
        for (var i = 0; i < list.length; i++){ seen[list[i].id] = true; ctx.remote.set(list[i].id, list[i].x, list[i].z, list[i].ry, !!list[i].mv, dt); }
        for (var id in mp.shown) if (!seen[id]) ctx.remote.remove(id);
      }
      mp.shown = seen;
      // a small note at the top: who is here
      if (!mpEl){ mpEl = document.createElement('div'); mpEl.className = 'hp-net'; document.body.appendChild(mpEl);
        var st = document.createElement('style'); st.textContent = '.hp-net{position:fixed;left:14px;top:12px;z-index:6;padding:5px 12px;border-radius:14px;background:rgba(40,26,16,.62);color:#f4ead2;font:italic 13.5px Georgia,serif;pointer-events:none}body.hp-hold .hp-net{display:none}'; document.head.appendChild(st); }
      var n = list.length + 1, text = mp.role === 'host' ? 'Open for others \u00b7 ' + (mp.addresses[0] || 'this computer') + ' \u00b7 code ' + mp.code + ' \u00b7 ' + (n > 1 ? n + ' cooks' : 'waiting for cooks')
                                                          : (mp.hostHold ? 'The host has paused the game' : 'Cooking together \u00b7 ' + n + ' cooks');
      if (mpEl.textContent !== text) mpEl.textContent = text;
    }
    // what a cook who joined does goes to the host too (and what the game does by itself is the host's alone)
    if (play.onSwept) play.onSwept(function(x, z){ if (mp.role === 'client' && mp.live) mpSend(null, { t: 'swept', x: r3(x), z: r3(z) }); });
    var actPlain = act;
    act = function(type, arg){   // (experience for what is done)
      var res = actPlain(type, arg);
      var gain = res !== false ? xpFor(type, arg) : 0;
      if (gain){
        var before = level(); state.xp = (state.xp || 0) + gain;
        if (level() > before) levelUp = level();
      }
      return res;
    };
    var levelUp = 0;
    function xpFor(type, arg){   // (a wall piece painted all over, a spill wiped away: once, when it is done)
      if (type === 'paintCells') return arg && state.decor.walls[arg.id] && !state.decor.part[arg.id] ? 8 : 0;
      if (type === 'wipe') return arg && !state.spills.some(function(s){ return s.id === arg.id; }) ? 3 : 0;
      return XP_FOR[type] || 0;
    }
    var actHere = act;
    act = function(type, arg){
      if (mp.role !== 'client') return actHere(type, arg);
      if (MP_SIM[type]) return false;
      if (MP_HOSTS[type]){ say('Only the host can buy and place new furniture'); return false; }
      var res = actHere(type, arg);
      if (res !== false && mp.live){ mp.sentAt = performance.now(); mpSend(null, { t: 'act', n: ++mp.seq, type: type, arg: arg, pot: state.potAt | 0 }); }
      return res;
    };
    // ---------- the title screen: the picture with its buttons (Continue, New Game, Settings, Quit) ----------
    // The buttons are drawn on the picture; clickable areas lie over them (in shares of the picture,
    // which is shown like 'cover': it fills the window and keeps its shape). The title music plays only here.
    var titleEl = null, titleMusic = null, TITLE_W = 1672, TITLE_H = 941;
    var TITLE_BTNS = [['continue', 956, 488, 1378, 575], ['new', 981, 596, 1350, 666], ['settings', 998, 684, 1335, 752], ['quit', 1009, 770, 1322, 838]];
    function titleCss(){
      if (document.getElementById('hp-title-css')) return;
      var st = document.createElement('style'); st.id = 'hp-title-css';
      st.textContent =
        '.hp-title{position:fixed;inset:0;z-index:30;background:#2a1a10;overflow:hidden;user-select:none;transition:opacity .6s}' +
        '.hp-title.out{opacity:0;pointer-events:none}' +
        '.hp-title .pic{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100vw,calc(100vh * ' + (TITLE_W / TITLE_H).toFixed(5) + '));aspect-ratio:' + TITLE_W + '/' + TITLE_H + ';background:url(textures/title.webp) center/100% 100% no-repeat}' +
        '.hp-title .btn{position:absolute;border-radius:10px;cursor:pointer;transition:background .15s,box-shadow .15s,transform .15s}' +
        '.hp-title .btn:hover{background:rgba(255,236,190,.16);box-shadow:0 0 0 3px rgba(255,230,170,.55),0 0 18px rgba(255,200,120,.45);transform:scale(1.03)}' +
        '.hp-title .btn:active{transform:scale(.98)}' +
        '.hp-title{perspective:1400px}.hp-title .pic{will-change:transform}' +
        '.hp-title .fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}' +
        '.hp-title .btn:hover{animation:hpSpring .45s ease-out}' +
        '@keyframes hpSpring{0%{transform:scale(1)}35%{transform:scale(1.07)}65%{transform:scale(1.01)}100%{transform:scale(1.03)}}' +
        '.hp-title .btn.off{background:rgba(30,20,12,.55);cursor:default}.hp-title .btn.off:hover{box-shadow:none;transform:none;background:rgba(30,20,12,.55)}' +
        '.hp-title .card .small{font-size:13.5px;margin-top:14px}' +
        '.hp-title .tag-btn{position:absolute;left:30px;bottom:28px;padding:10px 20px;background:#f4ead2;color:#4a3626;font:italic 20px Georgia,serif;border-radius:4px;box-shadow:0 3px 12px rgba(0,0,0,.5);transform:rotate(-2deg);cursor:pointer;transition:transform .15s}' +
        '.hp-title .tag-btn:hover{transform:rotate(-2deg) scale(1.06)}' +
        '.hp-title .card input[type=text]{width:190px;padding:6px 8px;border:1px dotted #8a6f55;background:#fbf4e2;color:#4a3626;font:17px Georgia,serif;font-variant-numeric:lining-nums}' +
        '.hp-title .cards{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}' +
        '.hp-title .card{display:none;pointer-events:auto;transform:rotate(-1deg);text-align:center}' +
        '.hp-title .card p{margin:6px 0 0;font-style:italic;color:#6b513a}' +
        '.hp-title .card button{display:block;width:100%;margin-top:20px;padding:10px 12px;border:2px solid #4a3626;border-radius:3px;background:#4a3626;color:#f4ead2;font:600 17px/1.2 Georgia,"Times New Roman",serif;cursor:pointer}' +
        '.hp-title .card button:hover{background:#6b513a}' +
        '.hp-title .card.on{display:block}' +
        '.hp-title .card label{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:12px 0 0;font-style:italic}' +
        '.hp-title .card input[type=range]{width:170px;accent-color:#6b513a}';
      document.head.appendChild(st);
    }
    function startTitleMusic(){
      try {
        var A = audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        fetch('audio/title.mp3').then(function(res){ return res.arrayBuffer(); }).then(function(buf){ return new Promise(function(ok, no){ A.decodeAudioData(buf, ok, no); }); }).then(function(data){
          if (!titleEl) return;   // (already gone)
          var src = A.createBufferSource(), g = A.createGain(); src.buffer = data; src.loop = true;
          g.gain.value = 0; g.gain.linearRampToValueAtTime(setting('music', 0.7), A.currentTime + 1.2);
          src.connect(g); g.connect(A.destination); src.start();
          titleMusic = { src: src, gain: g };
          if (A.state === 'suspended'){   // (no sound before the first click on some machines: then it starts with it)
            var wake = function(){ A.resume(); window.removeEventListener('pointerdown', wake, true); window.removeEventListener('keydown', wake, true); };
            window.addEventListener('pointerdown', wake, true); window.addEventListener('keydown', wake, true);
          }
        }).catch(function(e){ console.error('The title music could not be played:', e); });
      } catch (e){ /* no music then */ }
    }
    // the moving parts over the picture (in the picture's own pixels, 1672 x 941)
    function titleLife(el){
      var picEl = el.querySelector('.pic'), cv = el.querySelector('.fx'), g = cv.getContext('2d');
      var mouse = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, px: -1e4, py: -1e4 }, t0 = performance.now(), last = t0;
      var LAMPS = [[380, 50, 150, 1.0], [1540, 110, 160, 1.0], [166, 390, 60, 0.7], [22, 372, 45, 0.6]];   // x, y, glow radius, strength
      var POT = { x0: 1095, x1: 1190, y: 108 };   // (just above the rim)
      var steam = [], dust = [];
      for (var i = 0; i < 46; i++){ var L = LAMPS[i % 2]; dust.push({ x: L[0] + (Math.random() - 0.5) * 420, y: L[1] + 40 + Math.random() * 360, vx: 0, vy: 0, s: 1.2 + Math.random() * 2.0, ph: Math.random() * 6.28, home: i % 2 }); }
      el.addEventListener('mousemove', function(e){
        mouse.x = e.clientX / window.innerWidth; mouse.y = e.clientY / window.innerHeight;
        var r0 = cv.getBoundingClientRect(); mouse.px = (e.clientX - r0.left) / r0.width * TITLE_W; mouse.py = (e.clientY - r0.top) / r0.height * TITLE_H;
      });
      el.addEventListener('mouseleave', function(){ mouse.x = 0.5; mouse.y = 0.5; mouse.px = mouse.py = -1e4; });
      function frame(now){
        if (!el.parentNode || el.classList.contains('out')) return;   // (the game has begun)
        var dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
        // the picture: a slow breath, and a little tilt and shift toward the mouse
        mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3);
        var mx = mouse.sx - 0.5, my = mouse.sy - 0.5, zoom = 1.045 + Math.sin(t * 0.45) * 0.008;
        picEl.style.transform = 'translate(-50%,-50%) translate(' + (-mx * 1.6).toFixed(3) + '%,' + (-my * 1.6).toFixed(3) + '%) rotateY(' + (mx * 3).toFixed(3) + 'deg) rotateX(' + (-my * 2.2).toFixed(3) + 'deg) scale(' + zoom.toFixed(4) + ')';
        // the drawing surface: the picture's size on screen
        var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)){ cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        g.setTransform(cv.width / TITLE_W, 0, 0, cv.height / TITLE_H, 0, 0);
        g.clearRect(0, 0, TITLE_W, TITLE_H);
        g.globalCompositeOperation = 'lighter';
        // the lanterns' light flickering
        LAMPS.forEach(function(L, k){
          var f = 0.55 + 0.18 * Math.sin(t * 7.3 + k * 2) + 0.12 * Math.sin(t * 13.1 + k) + 0.08 * Math.sin(t * 2.1 + k * 3);
          var rg = g.createRadialGradient(L[0], L[1], 0, L[0], L[1], L[2]);
          rg.addColorStop(0, 'rgba(255,190,110,' + (0.5 * f * L[3]).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(255,150,60,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(L[0], L[1], L[2], 0, Math.PI * 2); g.fill();
        });
        // dust in the light: drifting, pushed away by the mouse, pulled back toward its lantern
        dust.forEach(function(d){
          var L = LAMPS[d.home], ax = (L[0] - d.x) * 0.02, ay = (L[1] + 200 - d.y) * 0.02;
          var dx = d.x - mouse.px, dy = d.y - mouse.py, dd = dx * dx + dy * dy;
          if (dd < 160 * 160 && dd > 1){ var push = (1 - Math.sqrt(dd) / 160) * 900; ax += dx / Math.sqrt(dd) * push; ay += dy / Math.sqrt(dd) * push; }
          d.vx = (d.vx + (ax + Math.sin(t * 0.7 + d.ph) * 6) * dt) * 0.96; d.vy = (d.vy + (ay + Math.cos(t * 0.5 + d.ph) * 6) * dt) * 0.96;
          d.x += d.vx * dt * 4; d.y += d.vy * dt * 4;
          var tw = 0.5 + 0.4 * Math.sin(t * 2 + d.ph);
          g.fillStyle = 'rgba(255,226,170,' + tw.toFixed(3) + ')'; g.beginPath(); g.arc(d.x, d.y, d.s, 0, Math.PI * 2); g.fill();
        });
        // steam from the pot: soft puffs rising, swaying, leaning toward the mouse, fading
        g.globalCompositeOperation = 'source-over';
        if (Math.random() < dt * 14) steam.push({ x: POT.x0 + Math.random() * (POT.x1 - POT.x0), y: POT.y, r: 14 + Math.random() * 10, age: 0, life: 2.6 + Math.random() * 1.4, ph: Math.random() * 6.28 });
        var lean = (mouse.sx - 0.5) * 60;
        for (var s = steam.length - 1; s >= 0; s--){
          var p = steam[s]; p.age += dt; if (p.age > p.life){ steam.splice(s, 1); continue; }
          var u = p.age / p.life;
          p.y -= dt * (38 + 22 * u); p.x += dt * (Math.sin(t * 1.4 + p.ph) * 14 + lean * u);
          var a = Math.sin(Math.PI * Math.min(1, u * 1.3)) * 0.34, rad = p.r * (1 + u * 2.2);
          var sg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
          sg.addColorStop(0, 'rgba(255,250,240,' + a.toFixed(3) + ')'); sg.addColorStop(1, 'rgba(255,250,240,0)');
          g.fillStyle = sg; g.beginPath(); g.arc(p.x, p.y, rad, 0, Math.PI * 2); g.fill();
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
    function stopTitleMusic(){
      var m = titleMusic; titleMusic = null; if (!m || !audio) return;
      try { var t = audio.currentTime; m.gain.gain.cancelScheduledValues(t); m.gain.gain.setValueAtTime(m.gain.gain.value, t); m.gain.gain.linearRampToValueAtTime(0, t + 0.8); m.src.stop(t + 0.85); } catch (e){}
    }
    function showTitle(){
      titleCss();
      hold = true; document.body.classList.add('hp-hold');
      var el = titleEl = document.createElement('div'); el.className = 'hp-title';
      var pic = '<div class="pic"><canvas class="fx"></canvas>' + TITLE_BTNS.map(function(b){
        return '<div class="btn" data-do="' + b[0] + '" style="left:' + (b[1] / TITLE_W * 100).toFixed(3) + '%;top:' + (b[2] / TITLE_H * 100).toFixed(3) + '%;width:' + ((b[3] - b[1]) / TITLE_W * 100).toFixed(3) + '%;height:' + ((b[4] - b[2]) / TITLE_H * 100).toFixed(3) + '%" title="' + b[0] + '"></div>';
      }).join('') + '</div>';
      var settings = '<div class="card hp-paper" data-card="settings"><h2>Settings</h2>' +
        '<label>Music <input type="range" min="0" max="1" step="0.05" data-set="music" value="' + setting('music', 0.7) + '"></label>' +
        '<label>Sounds <input type="range" min="0" max="1" step="0.05" data-set="sfx" value="' + setting('sfx', 0.9) + '"></label>' +
        '<p class="small">Hot Pot Go \u00b7 3D models made with Meshy \u00b7 title music \u201cOrder Up!\u201d</p>' +
        '<button data-do="back">Back</button></div>';
      var st0 = saved && saved.data && saved.data.state;
      var confirm = '<div class="card hp-paper" data-card="confirm"><h2>Start over?</h2>' +
        (st0 ? '<p>Your restaurant \u00b7 day ' + st0.day.n + ' \u00b7 ' + signed(Math.round(st0.money)) + ' in the till</p>' : '') +
        '<p>A new restaurant takes the place of the saved one.</p>' +
        '<button data-do="yes">Yes, start over</button><button data-do="back">Back</button></div>';
      var warn = saved && saved.backup ? '<div class="card hp-paper on-warn" data-card="warn"><h2>Note</h2><p>The last save could not be read. Continue uses the one from before.</p><button data-do="back">OK</button></div>' : '';
      var lastHost = ''; try { lastHost = (localStorage.getItem('hotpot.host') || '').replace(/[^A-Za-z0-9.:\-]/g, '').slice(0, 60); } catch (e){}
      var together = '<div class="card hp-paper" data-card="together"><h2>Play together</h2>' +
        '<p>In your home network: one of you opens the restaurant, the others join it.</p>' +
        '<button data-do="host">Open my restaurant for others</button>' +
        '<p data-net="hosting" style="font-size:16.5px;font-weight:bold;font-variant-numeric:lining-nums"></p>' +
        '<label>The host\u2019s address <input type="text" data-net="addr" maxlength="60" placeholder="192.168.1.20" value="' + lastHost + '"></label>' +
        '<label>The code <input type="text" data-net="code" maxlength="4" placeholder="1234" style="width:80px"></label>' +
        '<button data-do="join">Join</button>' +
        '<p class="small" data-net="status"></p>' +
        '<button data-do="back">Back</button></div>';
      el.innerHTML = pic + (netApi ? '<div class="tag-btn" data-do="together">Play together</div>' : '') + '<div class="cards">' + settings + confirm + warn + together + '</div>';
      if (!saved){ var cb = el.querySelector('[data-do=continue]'); cb.classList.add('off'); cb.title = 'No saved restaurant yet'; }
      function card(name){ el.querySelectorAll('.card').forEach(function(c){ c.classList.toggle('on', c.getAttribute('data-card') === name); }); el.querySelector('.pic').style.filter = name ? 'brightness(.55)' : ''; }
      el.addEventListener('input', function(e){
        var k = e.target && e.target.getAttribute && e.target.getAttribute('data-set'); if (!k) return;
        var v = +e.target.value; setSetting(k, v);
        if (k === 'music' && titleMusic) titleMusic.gain.gain.value = v;
        if (k === 'sfx' && sfxGain) sfxGain.gain.value = v;
      });
      el.addEventListener('click', function(e){
        var what = e.target && e.target.getAttribute && e.target.getAttribute('data-do');
        if (!what) return;
        function go(how){   // into the game: the saved restaurant, or a new one (the saved one stays as the backup)
          stopTitleMusic();
          el.classList.add('out'); setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 650);
          titleEl = null;
          begin(how);
          var cv = document.querySelector('canvas');
          try { var lock = cv && cv.requestPointerLock && cv.requestPointerLock(); if (lock && lock.catch) lock.catch(function(){}); } catch (err){}
        }
        if (what === 'settings' || what === 'together') card(what);
        else if (what === 'host'){
          var hostP = el.querySelector('[data-net=hosting]'); hostP.textContent = 'Opening\u2026';
          mpHost(function(res){ hostP.textContent = res && res.ok ? 'Open. The others type in the address ' + ((res.addresses || []).join(' or ') || 'of this computer') + ' and the code ' + res.code + '. Now go back and choose Continue or New Game.' : 'That did not work (' + (res && res.error || 'no answer') + ').'; });
        }
        else if (what === 'join'){
          var addr = (el.querySelector('[data-net=addr]').value || '').trim(), statP = el.querySelector('[data-net=status]');
          if (!addr){ statP.textContent = 'Type in the address the host sees on this card.'; return; }
          try { localStorage.setItem('hotpot.host', addr); } catch (e2){}
          statP.textContent = 'Connecting\u2026';
          mpJoin(addr, (el.querySelector('[data-net=code]').value || '').trim(), function(res){ statP.textContent = res && res.ok ? 'Connected \u2013 the restaurant is coming\u2026' : 'No connection (' + (res && res.error || 'no answer') + '). Is the address right, and has the host opened the restaurant?'; });
        }
        else if (what === 'back') card(null);
        else if (what === 'quit') window.close();
        else if (what === 'continue'){ if (saved) go('continue'); }
        else if (what === 'new'){ if (saved) card('confirm'); else go('new'); }
        else if (what === 'yes') go('new');
      });
      document.body.appendChild(el);
      if (saved && saved.backup) card('warn');
      startTitleMusic();
      titleLife(el);
    }
    function showStart(){
      var el = startEl = document.createElement('div'), st = saved.data.state;
      el.className = 'hp-start';
      function card(html){ el.innerHTML = '<div class="hp-paper">' + html + '</div>'; }
      function first(){
        card('<h2>Hot Pot Go</h2><p>Your restaurant \u00b7 day ' + st.day.n + ' \u00b7 ' + signed(Math.round(st.money)) + ' in the till</p>' +
             (saved.backup ? '<p class="warn">The last save could not be read. This is the one from before.</p>' : '') +
             '<button data-do="continue">Continue</button><button class="quiet" data-do="ask">New restaurant</button>' +
             '<p class="sub" style="margin-top:14px;font-size:14px">Esc pauses the game and shows the controls</p>');
      }
      el.addEventListener('click', function(e){
        var what = e.target && e.target.getAttribute && e.target.getAttribute('data-do');
        if (what === 'ask') card('<h2>Start over?</h2><p>A new restaurant takes the place of the saved one.</p>' +
                                 '<button data-do="new">Yes, start over</button><button class="quiet" data-do="back">Back</button>');
        else if (what === 'back') first();
        else if (what){
          begin(what);
          var cv = document.querySelector('canvas');   // straight back into the game
          try { var lock = cv && cv.requestPointerLock && cv.requestPointerLock(); if (lock && lock.catch) lock.catch(function(){}); } catch (err){}
        }
      });
      first(); document.body.appendChild(el); document.body.classList.add('hp-hold');
    }
    if (store){
      try {
        var files = store.read() || {}, main = files.main ? readSave(files.main) : null, backup = !main && files.backup ? readSave(files.backup) : null;
        if (main) saved = { data: main };
        else if (backup) saved = { data: backup, backup: true };
        if (files.main && !main){   // it is kept beside the new save, not overwritten
          console.error('The saved game could not be read' + (backup ? '; using the backup.' : '; starting a new restaurant.'));
          if (store.setAside) store.setAside();
        }
      } catch (e){ console.error('Loading the saved game failed:', e); }
      var selfTest = /[?&]selftest=1/.test(location.search) && !/[?&]title=1/.test(location.search);   // (a test may ask for it: title=1)
      if (!selfTest) showTitle();
      else if (saved){ hold = true; showStart(); }
      window.addEventListener('keydown', function(e){ if (hold && startEl && e.key === 'Enter') begin('continue'); });
      window.addEventListener('beforeunload', function(){ if (leaving) return; if (pauseEl) savePaused(); else saveNow(false); });
    }
    if (!saved) escHint = 4;

    return {
      update: update, mouse: mouse, afterRender: afterRender,
      atScreen: function(){ return !!pc || hold || !!(ctx.seat && ctx.seat.active()); },   // the keys belong to a screen (or he is sitting down), not to the chef
      // ---- for tests only ----
      debugPC: function(cmd){ if (cmd === 'open') openPC(); else if (cmd) pcDo(cmd); return pc ? { page: pc.page, cart: pc.cart, said: pc.said } : null; },
      debugStore: function(){ return { kitchen: VEG.map(function(k){ return state.crates[k]; }).join('/'), store: VEG.map(function(k){ return state.store[k]; }).join('/') }; },
      debugFurniture: function(){ return { pieces: state.furniture.map(function(f){ return f.key + (f.placed ? '@' + f.x.toFixed(2) + ',' + f.z.toFixed(2) : ' waiting'); }), ghost: ghost ? { x: +ghost.x.toFixed(2), z: +ghost.z.toFixed(2), ok: ghost.ok } : null, walls: state.decor.walls, floor: state.decor.floor, bigroom: !!state.owned.bigroom }; },
      debugShop: function(){ return { owned: Object.keys(state.owned), mood: +mood().toFixed(2), bowls: state.bowls, money: state.money }; },
      debugReviews: function(){ return { stars: +reputation().toFixed(2), list: state.reviews.map(function(r){ return r.stars + ' ' + r.who + ' (food ' + r.food + ' wait ' + r.wait + ' clean ' + r.clean + '): ' + r.text; }) }; },
      debugSupplies: function(){ var o = {}; GOODS.forEach(function(k){ o[k] = oneDec(stockOf(k)) + ' room ' + room(k) + ' coming ' + coming(k); }); o.orders = state.orders.map(function(x){ return goodsText(x.goods) + ' in ' + Math.ceil(x.left); }); o.boxes = parcels().map(function(p){ return p.at + ': ' + goodsText(p.goods); }); return o; },
      debugDay: function(){ return JSON.parse(JSON.stringify(state.day)); },
      debugTime: function(minutes){ state.day.time = minutes; },
      debugSave: saveNow, debugPause: function(on){ if (on) showPause(); else resume(); return !!pauseEl; }, debugSnapshot: snapshot, debugBegin: begin, debugHold: function(){ return hold; },
      debugLoad: function(text){ var d = readSave(text); if (d) applySave(d); return !!d; },
      debugCheck: function(text){ return !!readSave(text); },
      // ---- for tests only ----
      debugState: function(){
        var it = carried();
        return { money: state.money, served: state.served, lost: state.lost, carry: it ? it.kind : null,
                 day: state.day.n + ' ' + state.day.phase + ' ' + Math.floor(state.day.time / 60) + ':' + ('0' + Math.floor(state.day.time % 60)).slice(-2),
                 crates: VEG.map(function(k){ return state.crates[k]; }).join('/'), bowls: state.bowls,
                 pot: state.pot.phase + ' x' + state.pot.portions + ' has ' + FOOD.map(function(k){ return state.pot.has[k]; }).join('') +
                      ' broth ' + state.pot.broth.toFixed(2) + ' spice ' + state.pot.spice + ' heat ' + state.pot.heat + ' ' + Math.round(state.pot.temp) + 'deg cooked ' +
                      state.pot.cooked.toFixed(2) + ' stick ' + state.pot.stick.toFixed(2) + ' burn ' + state.pot.burn.toFixed(2),
                 mode: cutting ? 'cut' : pouring ? 'pour ' + pouring.tilt.toFixed(2) : stirring ? 'stir' : '',
                 items: Object.keys(state.items).map(function(id){ return state.items[id].kind + '@' + state.items[id].at; }).join(' '),
                 guests: state.guests.map(function(g){ return g.id + ':' + g.phase + (g.phase === 'waiting' ? ' ' + g.patience.toFixed(2) : ''); }).join(' '),
                 board: (function(){ var o = state.board && state.items[state.board]; return o ? o.kind + ' ' + (o.cut ? o.cut.a.length + '+' + o.cut.b.length + (o.cut.done ? ' done q=' + o.cut.q.toFixed(2) : '') : 'whole') : null; })(),
                 knife: state.items[state.knife].at, quality: +state.pot.quality.toFixed(2),
                 cutting: cutting ? { x: +cutting.x.toFixed(3), h: +cutting.h.toFixed(2), cool: +cutting.cool.toFixed(2) } : null, note: note.t > 0 ? note.text : '',
                 ready: !!place.pot, aim: aim ? [+aim.x.toFixed(2), +aim.z.toFixed(2)] : null };
      },
      debugStock: function(){ return { open: state.open, broth: +state.broth.toFixed(2), jug: +state.items[state.tools.broth].left.toFixed(2) }; },
      // for tests: this guest sits at the table right now and has ordered
      debugOrder: function(id){
        var g = guest(id), v = views[id];
        if (!g || !v) return false;
        v.info.seatNow(); g.phase = 'waiting'; g.patience = 1; return true;
      },
      debugPatience: function(id, left){ var g = guest(id); if (g) g.patience = left; },
      debugPhase: function(id, phase){ var g = guest(id); if (g){ g.phase = phase; g.t = 0; } },
      debugGuests: function(){ return state.guests.map(function(g){ return g.id + ':' + g.phase + '/' + views[g.id].info.where(); }).join(' '); },
      debugMoney: function(n){ state.money = n; },
      debugPhys: function(){ if (!phys) return null; var out = { statics: phys.statics.length, sig: phys.sig.length, falling: Object.keys(falling).map(function(id){ var b = falling[id].body; return [id, +b.position.x.toFixed(2), +b.position.y.toFixed(2), +b.position.z.toFixed(2)]; }) }; out.near = phys.statics.filter(function(b){ return Math.abs(b.position.x + 7.5) < 1 && Math.abs(b.position.z + 2.33) < 1; }).map(function(b){ return [b.position.x, b.position.y, b.position.z, b.shapes[0].halfExtents.y]; }); return out; },
      debugChair: function(){ return movingChair && { x: +movingChair.x.toFixed(2), z: +movingChair.z.toFixed(2), rot: +movingChair.rot.toFixed(2), ok: movingChair.ok }; },
      debugSeats: function(){ return freeSeats(); },
      debugWheel: function(s){ wheelTurn(s); },
      debugLetGo: letGo, debugTables: function(){ return ctx.tables ? ctx.tables.list().map(function(t){ return [t.x, t.z]; }) : null; },
      debugMoveTable: function(i){ var t = ctx.tables.list()[i]; if (t) startTable(t); return !!movingTable; }, debugPutTable: function(){ putTable(false); return !movingTable; }, debugProps: function(){ return { props: state.props, held: heldProp && heldProp.key, moving: movingProp && movingProp.key, movables: (ctx.getMovables ? ctx.getMovables() : []).map(function(m){ return m.key; }) }; },
      debugGrabProp: function(k){ var m = (ctx.getMovables() || []).filter(function(x){ return x.key === k; })[0]; if (m){ if (m.big) startMoving(m); else grabProp(m); } return !!m; }, debugPutMoving: function(){ putMoving(); return !movingProp; }, debugFalling: function(){ return Object.keys(falling).length; },
      // for tests of throwing (tests/carry): see docs/carry-system/SPEZIFIKATION.md, section 6
      debugReset: function(){
        cancelCharge(); sounds = null; scrub = null; winWipe = null; if (pc) closePC();
        var cc = carried(); if (cc && HOME[cc.kind] && cc.kind !== 'bag') act('putHome');
        if (ghost){ root.remove(ghost.obj); ghost = null; } state.furniture = state.furniture.filter(function(f){ return f.placed; }); furnWas = null;
        var bg0 = state.items[state.tools.bag]; if (bg0){ if (state.carry === bg0.id) state.carry = null; if (falling[bg0.id]){ phys.world.removeBody(falling[bg0.id].body); delete falling[bg0.id]; } bg0.at = 'home'; bg0.load = 0; delete bg0.x; delete bg0.y; delete bg0.z; if (objs[bg0.id]) objs[bg0.id].placed = false; }
        if (movingTable) putTable(true); if (movingChair) putChair(true); if (movingProp) cancelMoving(); if (heldProp) dropProp();
        Object.keys(propFalling).forEach(function(k){ var f = propFalling[k]; phys.world.removeBody(f.body); delete propFalling[k]; putProp(f.m, f.m.holder.position.clone(), f.m.holder.quaternion.clone()); });
        var KILL = ['potato', 'carrot', 'onion', 'sausage', 'bowl', 'dirty', 'stew', 'parcel', 'paint', 'boards', 'tiles'];
        Object.keys(state.items).forEach(function(id){
          var o = state.items[id]; if (KILL.indexOf(o.kind) < 0 || ['hand', 'falling', 'surface'].indexOf(o.at) < 0) return;
          if (falling[id]){ phys.world.removeBody(falling[id].body); delete falling[id]; }
          if (objs[id]){ if (objs[id].obj.parent) objs[id].obj.parent.remove(objs[id].obj); delete objs[id]; }
          dropItem(o);
        });
        if (phys){ syncResting(); syncFigures(false); }
        state.bowls = RULES.bowls + (state.owned.bowls ? SHOP_EFFECT.bowls : 0);
        lastThrow = -1e9; lastHit = null; play.setCarry(null); shown.carry = null; note.t = 0; delete state.floorPick;
        return true;
      },
      debugGive: function(kind){
        var c = carried(); if (c) dropItem(c);
        var it = newItem(kind);
        if (kind === 'parcel'){ it.goods = {}; GOODS.forEach(function(k){ it.goods[k] = 0; }); }
        if (kind === 'paint'){ it.color = 'sage'; it.left = PAINT_COVERS; }
        if (kind === 'boards'){ it.floor = 'planks'; it.left = FLOOR_COVERS; }
        if (kind === 'stew'){ it.dish = 'stew'; it.q = 0.8; }
        return it.id;
      },
      debugGiveCut: function(kind){
        var id = this.debugGive(kind), it = state.items[id], p = CUTS[kind], a = [], b = [];
        for (var i = 0; i < p.a; i++) a.push(0); for (var j = 0; j < p.b; j++) b.push(0);
        it.cut = { a: a, b: b, done: true, q: 0.8 }; return id;
      },
      debugCarry: function(){ var it = carried(); return it ? { kind: it.kind, throwable: canThrow(it) } : null; },
      debugXp: function(n){ if (num(n)) state.xp = n; return { xp: state.xp, level: level(), craft: craftSpeed(), mood: +mood().toFixed(3) }; },
      debugNet: function(cmd, a, b){
        if (cmd === 'host'){ mpHost(function(res){ mp.debug = res; }, a || '1234'); return true; }
        if (cmd === 'join'){ mpJoin(a || '127.0.0.1', b === undefined ? '1234' : b, function(res){ mp.debug = res; }); return true; }
        if (cmd === 'raw'){ mpSend(null, a); return true; }   // (a test sends any message as one who joined)
        return { role: mp.role, me: mp.me, live: mp.live, seq: mp.seq, res: mp.debug || null, staff: mp.role === 'host' ? mpStaffNow() : mp.staff, lost: mp.lost, others: mpOthers(), carry: state.carry, players: Object.keys(mp.players).map(function(k){ var P = mp.players[k]; return { id: k, ready: P.ready, carry: P.carry, x: P.x, z: P.z, ack: P.ack }; }) };
      },
      debugThrow: function(c){ return throwNow(c); },
      debugFlying: function(){ return Object.keys(falling).map(function(id){ var b = falling[id].body; return { id: +id, v: [b.velocity.x, b.velocity.y, b.velocity.z], p: [b.position.x, b.position.y, b.position.z] }; }); },
      debugPreview: function(c){ return preview(c); },
      debugCharge: function(on){ if (on) return startCharge(); var c = chargeNow(); cancelCharge(); return c; },
      debugAmbience: function(){ return { bubble: +ambNow.bubble.toFixed(2), murmur: +ambNow.murmur.toFixed(2), crackle: +ambNow.crackle.toFixed(2), playing: Object.keys(loops), pots: (place.pots || []).map(function(p){ return [+p.pos.x.toFixed(2), +p.pos.z.toFixed(2)]; }) }; },
      debugSounds: function(on){ if (on){ sounds = []; return true; } var s = sounds || []; sounds = null; return s; },
      debugHitGuest: function(){   // a guest waits at a table; something is thrown at him from 2 m (see section 6)
        state.open = true; if (state.day.phase !== 'open' && act('open') === false) state.day.phase = 'open';
        var g = null;
        for (var i = 0; i < 2400 && !g; i++){ state.nextGuest = 0; update(1 / 60); g = state.guests.filter(function(x){ return views[x.id] && views[x.id].info.group; })[0] || null; }
        if (!g || !this.debugOrder(g.id)) return null;
        update(1 / 60);
        var gp = views[g.id].info.group.getWorldPosition(V()), tl = (ctx.tables ? ctx.tables.list() : []).map(function(t){ return { x: t.x, z: t.z, d: Math.hypot(t.x - gp.x, t.z - gp.z) }; }).sort(function(a, b){ return a.d - b.d; })[0];
        var ax = tl ? gp.x - tl.x : 1, az = tl ? gp.z - tl.z : 0, al = Math.hypot(ax, az) || 1; ax /= al; az /= al;   // (from behind him, over his chair's back)
        this.debugGive('potato'); update(1 / 60); update(1 / 60);
        var v = objs[carried().id], me = ctx.getChef(), was = me.position.clone();
        me.position.set(gp.x + ax * 2.4, 0, gp.z + az * 2.4);   // (he stands there; it is held in front of him)
        v.obj.position.set(gp.x + ax * 2, 1.6, gp.z + az * 2); v.obj.updateMatrixWorld(true);
        var dl = Math.hypot(2, 0.15), d = [-ax * 2 / dl, -0.15 / dl, -az * 2 / dl];   // (at his head, a little down)
        lastThrow = -1e9; lastHit = null;
        if (!act('throw', { dir: d, charge: 1 })) return { err: 'throw refused', carry: carried() && carried().kind };
        letFall(carried(), throwVel(d, 1));
        for (var k = 0; k < 600 && Object.keys(falling).length; k++) update(1 / 60);
        me.position.copy(was);
        return lastHit ? { before: lastHit.before, after: lastHit.after, landed: !Object.keys(falling).length } : { before: null, after: null, landed: !Object.keys(falling).length };
      },
      debugFigs: function(){ return Object.keys(figures).map(function(k){ return [k, figures[k].position.x, figures[k].position.z]; }); },
      // for tests of restoring (tests/restore)
      debugRestore: function(){ var w = {}; WIN.list.forEach(function(x){ w[x.id] = +windowDirt(x.id).toFixed(3); }); var bg = state.items[state.tools.bag];
        return { restored: state.restored, grime: state.grime.length, wallGrime: state.grime.filter(function(g){ return !!g.wall; }).length, floorGrime: state.grime.filter(function(g){ return !g.wall; }).length,
                 trash: state.trash.length, windows: w, bag: bg && { at: bg.at, load: bg.load }, scrub: !!scrub, winWipe: !!winWipe, dirt: +restoreDirt().toFixed(3) }; },
      debugGrime: function(id){ var o = null; state.grime.forEach(function(g){ if (g.id === id) o = g; }); return o; },
      debugGrimeAtAim: function(){ var pw = lookedAt('wall'); if (!pw) return null; var p = wallPoint(pw, hit.c, hit.y), g = { id: state.nextId++, wall: pw.id, x: p.x, y: p.y, z: p.z, size: 0.6, rot: 0, kind: 1, left: 1 }; state.grime.push(g); return g.id; },
      debugTrashAtAim: function(){ aimRay(); if (AIM.dir.y > -0.05) return null; var t0 = (0.05 - AIM.from.y) / AIM.dir.y, t = { id: state.nextId++, type: 1, x: AIM.from.x + AIM.dir.x * t0, z: AIM.from.z + AIM.dir.z * t0, rot: 0 }; state.trash.push(t); return t.id; },
      debugTakeTool: function(kind){ var c = carried(); if (c && !HOME[c.kind]) dropItem(c); else if (c) act('putHome'); var o = state.items[state.tools[kind]]; if (o.at !== 'hand') act('pickUp', o.id); return !!carried() && carried().kind === kind; },
      debugFocus: function(key){ var f = play.focusNow ? play.focusNow()[key] : null; return f ? f.label : null; },
      debugUse: function(key){ var f = play.focusNow ? play.focusNow()[key] : null; if (!f || !f.use) return false; f.use(); return true; },
      debugBagLoad: function(n){ var b = state.items[state.tools.bag]; b.load = n; return true; },
      debugWipeSweep: function(id){ var nx = RS.windowCells[0], ny = RS.windowCells[1], w = WIN.list.filter(function(x){ return x.id === id; })[0]; if (!w) return false;
        winWipe = { id: id }; for (var i = 0; i < nx; i++) for (var j = 0; j < ny; j++){ act('wipeWindow', { id: id, cells: cellsAt({ w: w, u: (i + 0.5) / nx, v: (j + 0.5) / ny }) }); if (windowDirt(id) === 0) break; }
        if (windowDirt(id) === 0){ winWipe = null; dingSound(0.4); heard('clean'); } return windowDirt(id); },
      debugClean: function(){ var W = RULES.review, st = play.getStains ? play.getStains().length : 0; return +clamp(1 - W.dirt * (st + restoreDirt()) - W.dishes * dirtyOnTables() - W.spills * state.spills.length).toFixed(3); },
      debugClearMess: function(){ state.grime = []; state.trash = []; WIN.list.forEach(function(w){ state.windows[w.id] = dirtyCells(0); }); if (play.setStains) play.setStains([]); return true; },
      debugTablet: function(){ return { open: !!pc, tablet: !!(pc && pc.tablet), page: pc && pc.page, hud: !tabEl.classList.contains('off'), hudText: tabEl.textContent }; },
      debugTabletDo: function(cmd){ if (!pc) return null; pcDo(cmd); return pc && pc.said; },
      debugGhost: function(){ return !!ghost; },
      debugPanel: function(id){ var p = ctx.surfaces.panels.filter(function(x){ return x.id === id; })[0]; return p ? { decor: state.decor.walls[id] || null, visible: p.mesh.visible, map: !!p.mesh.material.map, color: p.mesh.material.color.getHexString(), area: p.area } : null; },
      debugSquare: function(id){ var q = ctx.surfaces.squares.filter(function(x){ return x.id === id; })[0]; return q ? { decor: state.decor.floor[id] || null, visible: q.mesh.visible, map: !!q.mesh.material.map, area: q.area } : null; },
      debugAimSquare: function(){ var q = lookedAt('floor'); return q ? q.id : null; },
      debugPaintHere: function(){ var pw = lookedAt('wall'); if (!pw) return false; startRolling(pw); return !!rolling && pw.id; },
      debugTiling: function(){ return tiling ? { rows: tiling.rows, t: +tiling.t.toFixed(2) } : null; },
      debugPart: function(id){ var pt = state.decor.part[id]; if (!pt) return null; var p = surfaceOf('panels', id), g = paintGrid(p), on = 0;
        for (var i = 0; i < g.cols; i++) for (var j = 0; j < g.rows; j++){ if (pt.cells[i * g.rows + j] === '1') on++; }
        return { color: pt.color, on: on, n: g.n }; },
      debugPaintAll: function(id){ var p = surfaceOf('panels', id), g = paintGrid(p), cells = []; for (var i = 0; i < g.n; i++) cells.push(i); var it = carried(); if (it) it.load = 9; return act('paintCells', { id: id, cells: cells }); },
      debugRollerBig: function(){ return bigRoller; },
      debugAimPanel: function(){ var pw = lookedAt('wall'); return pw ? pw.id : null; },
      debugRoller: function(color){ var r = state.items[state.tools.roller]; r.color = color; r.load = 1; return true; },
      debugNextDay: function(){ state.day.phase = 'done'; return act('nextDay'); },
      debugOldSave: function(){ var d = JSON.parse(snapshot()); var s = d.state; delete s.restored; delete s.grime; delete s.trash; delete s.windows; var bid = s.tools.bag; delete s.items[bid]; delete s.tools.bag;
        var r = readSave(JSON.stringify(d)); if (!r) return null; var bg = r.state.items[r.state.tools.bag];
        return { restored: r.state.restored, grime: r.state.grime.length, trash: r.state.trash.length, windows: Object.keys(r.state.windows).map(function(k){ return r.state.windows[k].indexOf('1') < 0; }), bag: !!bg && bg.kind === 'bag' && bg.load === 0 }; },
      debugSaveLoad: function(){ var d = readSave(snapshot()); if (!d) return false; applySave(d); return true; },
      debugAct: act, debugPot: function(){ return state.pot; }, debugPots: function(){ return state.pots.map(function(p){ return p.phase + ' ' + p.dish + ' x' + p.portions + ' has ' + FOOD.map(function(k){ return p.has[k]; }).join('') + ' heat ' + p.heat + ' ' + Math.round(p.temp); }).join(' / ') + ' at ' + state.potAt; }, debugCookRules: COOK,
      debugTools: function(){ return { ids: state.tools, jug: MODELS.broth.tool, home: place.home, left: state.items[state.tools.broth].left }; },
      debugCut: { start: startCutting, stop: stopCutting, limits: function(){ var o = state.items[state.board]; return o && cutAxis(o) ? cutLimits(o, cutAxis(o)) : null; },
                  ranges: function(kind){ return MODELS[kind].range; }, knife: function(){ return MODELS.knife.tool; }, sizes: function(){ var o = {}; Object.keys(MODELS).forEach(function(k){ if (MODELS[k].size) o[k] = MODELS[k].size.toArray().map(function(x){ return +x.toFixed(3); }); }); return o; } },
      debugEat: function(){ Object.keys(state.items).forEach(function(id){ var o = state.items[id]; if (o.kind === 'stew' && o.at === 'surface'){ delete state.items[id]; state.bowls++; } }); },
      debugIds: function(kind){ return Object.keys(state.items).filter(function(id){ return state.items[id].kind === kind; }).map(Number); },
      debugTool: function(k){ var t = MODELS[k] && MODELS[k].tool; return t ? { grip: t.grip.toArray(), grip2: t.grip2 && t.grip2.toArray(), head: t.head.toArray(), axis: t.axis.toArray(), long: t.long, thick: t.thick, size: MODELS[k].size.toArray() } : null; },      debugAim: function(){ var q = lookedAt('floor', 3); return { q: q && q.id, hit: [hit.x, hit.z], from: rayFrom.toArray(), dir: rayDir.toArray(), free: ctx.floorFree(hit.x, hit.z, 0.3) }; },
      debugSlices: function(k){ var md = MODELS[k], p = md.pts, n = p.length / 3, hx = md.size.x / 2, out = []; for (var x0 = hx - 0.3; x0 < hx; x0 += 0.03){ var lo = [9, 9], hi = [-9, -9], c = 0; for (var i = 0; i < n; i++){ var x = p[i * 3]; if (x < x0 || x >= x0 + 0.03) continue; c++; lo[0] = Math.min(lo[0], p[i * 3 + 1]); hi[0] = Math.max(hi[0], p[i * 3 + 1]); lo[1] = Math.min(lo[1], p[i * 3 + 2]); hi[1] = Math.max(hi[1], p[i * 3 + 2]); } out.push([+x0.toFixed(2), c, +lo[0].toFixed(3), +hi[0].toFixed(3), +lo[1].toFixed(3), +hi[1].toFixed(3)]); } return { hx: hx, end: md.tool.end.toArray().map(function(v){ return +v.toFixed(3); }), endR: md.tool.endR, slices: out }; },
      debugPaint: function(){ return { rolling: rolling && { c: +rolling.c.toFixed(2), y: +rolling.y.toFixed(2) }, dipping: !!dipping, laying: laying && { rows: laying.rows, h: +laying.h.toFixed(2) }, partial: Object.keys(partial).map(function(k){ return k + ':' + partial[k].n + '/' + partial[k].cells.length; }), roller: state.items[state.tools.roller] }; },
      debugRules: RULES, debugRecipe: RECIPES, debugMenu: function(){ return { menu: menu(), pot: state.pot.dish, becoming: potDish(), wants: state.guests.filter(function(g){ return g.phase === 'waiting'; }).map(function(g){ return g.want; }) }; },
      debugEating: function(id){ var v = views[id]; return v && v.info.eating ? v.info.eating() : null; },
      debugGuest: function(id){ var v = views[id]; return v ? { spot: [v.info.spot.x, v.info.spot.z], bowlAt: v.bowlAt.toArray() } : null; },
      debugPlaces: function(){
        if (!place.pot) return null;
        var k = ctx.getKitchen(), r = function(v){ return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; };
        return { pot: r(place.pot.pos), potSize: r(place.pot.size), bowls: r(place.stacks.pos), surfaces: k.surfaces,
                 crates: VEG.map(function(kind){ return r(place.crates[kind].pos); }), sink: k.sinkAt ? r(k.sinkAt) : null };
      }
    };
  }

  window.HotPotRestaurant = { build: build };
})();
