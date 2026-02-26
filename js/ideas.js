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
