/* Ready-made rooms and chores. Each chore: [title, drawing, repeat, size, note]
   repeat: a number = every so many days; 'w0'…'w6' = weekly, Monday…Sunday; 'm' = monthly */
export const ROOMS = [
  { name: 'Kitchen', art: 'stove', first: 4, chores: [
    ['Wash the dishes', 'dishes', 1, 2], ['Wipe the counters', 'spray', 1, 1], ['Take out the rubbish', 'bin', 2, 1], ['Mop the kitchen floor', 'mop', 'w5', 2],
    ['Clean the cooker', 'stove', 'w6', 2, 'Let it cool down first.'], ['Clear out the fridge', 'fridge', 'w3', 2, 'Throw out what has gone off, then wipe the shelves.'], ['Wash the kitchen cloths', 'cloth', 'w2', 1], ['Descale the kettle', 'bucket', 'm', 1]] },
  { name: 'Bathroom', art: 'tub', first: 3, chores: [
    ['Clean the toilet', 'toilet', 'w5', 2, 'Never mix bleach with other cleaners.'], ['Scrub the shower and bath', 'brush', 'w5', 2], ['Wipe the sink and mirror', 'sponge', 'w2', 1], ['Change the towels', 'cloth', 'w6', 1], ['Mop the bathroom floor', 'mop', 'w5', 1]] },
  { name: 'Bedroom', art: 'bed', first: 2, chores: [
    ['Make the bed', 'bed', 1, 1], ['Change the sheets', 'bed', 'w6', 2], ['Put clothes away', 'hanger', 'w3', 1], ['Dust the shelves', 'duster', 'w4', 1]] },
  { name: 'Living room', art: 'sofa', first: 2, chores: [
    ['Vacuum the floor', 'vacuum', 'w5', 2], ['Tidy up the toys', 'toys', 1, 1], ['Dust the living room', 'duster', 'w5', 1], ['Wash the windows', 'squeegee', 'm', 3], ['Shake out the cushions', 'sofa', 'w6', 1]] },
  { name: 'Laundry', art: 'washer', first: 2, chores: [
    ['Do a load of laundry', 'washer', 'w2', 2], ['Fold and put away', 'basket', 'w3', 2], ['Iron the clothes', 'iron', 'w6', 2], ['Clean the washing machine', 'detergent', 'm', 1]] },
  { name: 'Outside', art: 'plant', first: 2, chores: [
    ['Sweep the front step', 'broom', 'w5', 1], ['Water the plants', 'plant', 2, 1], ['Wash the bins', 'bucket', 'm', 2]] },
  { name: 'Everything else', art: 'bag', first: 1, chores: [
    ['Buy the groceries', 'bag', 'w5', 2], ['Feed the pet', 'petbowl', 1, 1], ['Tidy the desk', 'books', 'w4', 1], ['Wash the car', 'sponge', 'm', 3]] }
];
export const COLORS = ['#c8563f', '#e2b04e', '#587a66', '#86a3bd', '#a9805d', '#d98b7c', '#8b7aa3', '#5f9c96'];
export const SIZES = { 1: ['Quick', 5], 2: ['Medium', 10], 3: ['Big job', 20] };
export function ideaToChore([title, art, rep, size, note = ''], room, start, who = []) {
  const r = typeof rep === 'number' ? { t: 'days', n: rep } : rep === 'm' ? { t: 'month', day: Math.min(28, +start.slice(8)) } : { t: 'week', n: 1, days: [+rep[1]] };
  return { title, art, room, rep: r, size, note, start, who };
}

/* things the house runs out of: [name, drawing] */
export const SUPPLIES = [
  ['Washing-up liquid', 'soap'], ['Bin bags', 'binbags'], ['Laundry powder', 'detergent'], ['Toilet paper', 'toiletroll'], ['Sponges', 'sponge'],
  ['Surface spray', 'spray'], ['Bleach', 'bottle'], ['Floor cleaner', 'mop'], ['Hand soap', 'soap'], ['Kitchen roll', 'toiletroll'],
  ['Rubber gloves', 'gloves'], ['Cloths', 'cloth'], ['Glass cleaner', 'squeegee'], ['Dishwasher tablets', 'dishes']
];

/* bigger jobs that come round each season (every 3 months) or once a year: [title, drawing, months apart, size, note] */
export const DEEP = [
  ['Wash the curtains', 'curtain', 3, 3, 'Check the label first; some only want a gentle wash.'],
  ['Clean the ceiling fans', 'fan', 3, 2, 'Switch them off at the wall. A pillowcase over each blade catches the dust.'],
  ['Deep-clean the fridge', 'fridge', 3, 2, 'Empty it, wash the shelves in warm soapy water, then dry before filling.'],
  ['Clean inside the oven', 'stove', 3, 3, 'Only when it is cold. Open a window.'],
  ['Wash the pillows and duvets', 'bed', 6, 3],
  ['Turn the mattress', 'bed', 6, 2, 'Two people make this much easier.'],
  ['Clean behind the furniture', 'vacuum', 6, 3],
  ['Scrub the tile grout', 'brush', 6, 3],
  ['Sort the wardrobe', 'hanger', 6, 2, 'Put aside what nobody wears to give away.'],
  ['Wash the windows outside', 'squeegee', 6, 3],
  ['Clear the gutters', 'bucket', 12, 3, 'Use a steady ladder and have someone hold it.'],
  ['Clean the water tank', 'bucket', 12, 3, 'Ask someone who knows how if you have not done it before.']
];

/* ready-made lists for one big day: [name, drawing, why, [chores]] each chore: [title, drawing, size] */
export const CHECKLISTS = [
  ['Before a festival', 'lantern', 'Avurudu, Deepavali, Christmas, Eid: get the house ready.', [
    ['Wash the curtains', 'curtain', 3], ['Wipe the walls and doors', 'cloth', 2], ['Clean the windows', 'squeegee', 3], ['Clear out the cupboards', 'books', 2],
    ['Polish the brass and glass', 'duster', 2], ['Sweep the garden and front step', 'broom', 2], ['Wash the floor mats', 'bucket', 2], ['Put out fresh towels and sheets', 'basket', 1]]],
  ['Visitors coming', 'sofa', 'Someone is staying over or popping round.', [
    ['Make up the spare bed', 'bed', 2], ['Clean the bathroom', 'tub', 2], ['Put out fresh towels', 'cloth', 1], ['Tidy the living room', 'sofa', 1],
    ['Vacuum the floors', 'vacuum', 2], ['Take out the rubbish', 'bin', 1], ['Wipe the kitchen', 'spray', 1]]],
  ['Back from a trip', 'suitcase', 'Home again: get back to normal fast.', [
    ['Unpack the bags', 'suitcase', 1], ['Do the travel laundry', 'washer', 2], ['Clear out old food in the fridge', 'fridge', 1], ['Water the plants', 'plant', 1], ['Buy fresh groceries', 'bag', 2]]],
  ['Moving out', 'basket', 'Leave the place sparkling.', [
    ['Empty and wipe every cupboard', 'cloth', 3], ['Clean the oven and hob', 'stove', 3], ['Defrost and clean the fridge', 'fridge', 2], ['Scrub the bathroom', 'brush', 3],
    ['Wash the windows', 'squeegee', 3], ['Wipe the skirting boards', 'sponge', 2], ['Mop every floor', 'mop', 2], ['Take the last rubbish out', 'bin', 1]]]
];

/* quick things for a tidy sprint when nothing is due */
export const QUICK = [
  ['Put ten things back where they belong', 'toys'], ['Wipe the kitchen counters', 'spray'], ['Clear the dining table', 'dishes'], ['Empty the bins', 'bin'],
  ['Fold one basket of clothes', 'basket'], ['Shake out the cushions', 'sofa'], ['Wipe the bathroom sink', 'sponge'], ['Sweep the front step', 'broom']
];
