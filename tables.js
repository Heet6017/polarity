// Polarity: the three demonstration tables. Millimetres and grams.
// x runs left to right, z runs back to front (the user sits at the front), H is the height of the top.
// pair: two magnets in the coaster, for the heaviest object. fluid: inner radius, liquid depth and free height to the rim. fixed: things without a coaster, which the planner avoids.
const TABLES = {
  dining: {
    name: 'Dining table', W: 1000, D: 700, H: 740, hand: { x: 500, z: 560 },
    objects: [
      { id: 'water', name: 'glass of water', g: 420, x: 200, z: 180, fluid: { R: 32, h: 73, free: 5 } },
      { id: 'tea', name: 'glass of tea', g: 260, x: 360, z: 160, fluid: { R: 24, h: 52, free: 8 } },
      { id: 'pills', name: 'medicine organiser', g: 160, x: 520, z: 180 },
      { id: 'specs', name: 'spectacles', g: 150, x: 680, z: 160 },
      { id: 'bowl', name: 'serving bowl', g: 650, x: 830, z: 190, pair: true },
      { id: 'book', name: 'book', g: 500, x: 840, z: 520 }],
    fixed: []
  },
  bench: {
    name: 'Workbench', W: 1200, D: 600, H: 750, hand: { x: 1015, z: 400 },
    objects: [
      { id: 'mug', name: 'coffee mug', g: 480, x: 422, z: 125, fluid: { R: 37, h: 78, free: 10 } },
      { id: 'meter', name: 'multimeter', g: 380, x: 840, z: 125 },
      { id: 'tools', name: 'screwdriver stand', g: 450, x: 960, z: 125 },
      { id: 'phone', name: 'phone', g: 220, x: 1080, z: 125 }],
    fixed: [
      { id: 'monitor', name: 'monitor', x0: 490, x1: 710, z0: 20, z1: 150, kg: 3.6 },
      { id: 'laptop', name: 'laptop', x0: 45, x1: 355, z0: 255, z1: 490, kg: 1.5 },
      { id: 'keyboard', name: 'keyboard', x0: 430, x1: 790, z0: 425, z1: 555, kg: 0.7 },
      { id: 'mouse', name: 'mouse', x0: 830, x1: 895, z0: 435, z1: 545, kg: 0.1 }]
  },
  tea: {
    name: 'Tea table', W: 900, D: 550, H: 430, hand: { x: 450, z: 430 },
    objects: [
      { id: 'cup', name: 'cup of tea', g: 340, x: 180, z: 150, fluid: { R: 36, h: 42, free: 8 } },
      { id: 'plate', name: 'biscuit plate', g: 380, x: 360, z: 140 },
      { id: 'remote', name: 'TV remote', g: 170, x: 550, z: 140 },
      { id: 'specs', name: 'spectacles', g: 150, x: 720, z: 150 }],
    fixed: []
  }
};
if (typeof module !== 'undefined') module.exports = TABLES;
