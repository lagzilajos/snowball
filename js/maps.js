// The maps. Only the left side is written down; the right side is its mirror image, or with `turn`
// the whole field turned around, so the bases are in opposite corners.
// Shapes: '#' is one brick (8x8 game units). Hideouts open toward home.
(function (root) {
  const post = n => Array(n).fill('###');
  const FORT = ['#########', '#########', ...Array(10).fill('......###'), '#########', '#########'];
  const CRATE = Array(5).fill('#####');
  const BAR = Array(3).fill('############');
  const STALL = ['############', '############', ...Array(6).fill('##........##')];
  const MAPS = [
    { id: 'camp', name: 'Pine camp', ice: [{ x: 330, y: 610, rx: 90, ry: 46 }],
      hideouts: [{ x: 400, y: 390, mat: 'snow', shape: FORT }, { x: 520, y: 215, mat: 'wood', shape: post(12) }, { x: 520, y: 575, mat: 'wood', shape: post(12) }] },
    { id: 'lake', name: 'Frozen lake', ice: [{ x: 340, y: 400, rx: 200, ry: 120 }],
      hideouts: [{ x: 460, y: 210, mat: 'ice', shape: FORT }, { x: 460, y: 590, mat: 'ice', shape: FORT }, { x: 560, y: 400, mat: 'snow', shape: post(10) }] },
    { id: 'village', name: 'Snow village', ice: [],
      hideouts: [{ x: 370, y: 250, mat: 'snow', shape: FORT }, { x: 370, y: 540, mat: 'snow', shape: FORT }, { x: 530, y: 330, mat: 'wood', shape: CRATE }, { x: 530, y: 470, mat: 'wood', shape: CRATE }] },
    { id: 'cave', name: 'Crystal cave', ice: [{ x: 440, y: 190, rx: 80, ry: 40 }, { x: 440, y: 600, rx: 80, ry: 40 }],
      hideouts: [{ x: 340, y: 270, mat: 'ice', shape: post(9) }, { x: 340, y: 515, mat: 'ice', shape: post(9) }, { x: 440, y: 390, mat: 'ice', shape: FORT }, { x: 560, y: 235, mat: 'ice', shape: post(14) }, { x: 560, y: 550, mat: 'ice', shape: post(14) }] },
    { id: 'farm', name: 'Snowy farm', ice: [{ x: 330, y: 400, rx: 62, ry: 40 }],
      hideouts: [{ x: 370, y: 215, mat: 'wood', shape: BAR }, { x: 370, y: 590, mat: 'wood', shape: BAR }, { x: 460, y: 310, mat: 'wood', shape: post(8) }, { x: 460, y: 495, mat: 'wood', shape: post(8) }, { x: 560, y: 400, mat: 'wood', shape: CRATE }, { x: 560, y: 200, mat: 'snow', shape: post(9) }, { x: 560, y: 610, mat: 'snow', shape: post(9) }] },
    { id: 'peak', name: 'Mountain top', ice: [{ x: 420, y: 250, rx: 120, ry: 44 }, { x: 420, y: 550, rx: 120, ry: 44 }],
      hideouts: [{ x: 350, y: 400, mat: 'snow', shape: FORT }, { x: 540, y: 190, mat: 'snow', shape: FORT }, { x: 540, y: 610, mat: 'snow', shape: FORT }, { x: 550, y: 400, mat: 'ice', shape: post(12) }] },
    { id: 'fair', name: 'Winter fair', ice: [{ x: 440, y: 400, rx: 130, ry: 78 }],
      hideouts: [{ x: 380, y: 210, mat: 'wood', shape: STALL }, { x: 380, y: 585, mat: 'wood', shape: STALL }, { x: 540, y: 260, mat: 'snow', shape: post(10) }, { x: 540, y: 545, mat: 'snow', shape: post(10) }] },
  ];
  // Only for capture the flag. `base` is where the flag stands.
  const FLAG_MAPS = [
    { id: 'river', name: 'Icy river', base: { x: 92, y: 390 },
      ice: [{ x: 605, y: 160, rx: 105, ry: 76 }, { x: 570, y: 300, rx: 105, ry: 90 }, { x: 615, y: 450, rx: 105, ry: 90 }, { x: 580, y: 610, rx: 105, ry: 88 }],
      hideouts: [{ x: 390, y: 240, mat: 'snow', shape: FORT }, { x: 390, y: 560, mat: 'snow', shape: FORT }, { x: 555, y: 390, mat: 'wood', shape: CRATE }, { x: 500, y: 150, mat: 'wood', shape: CRATE }, { x: 500, y: 645, mat: 'wood', shape: CRATE }] },
    { id: 'castle', name: 'Two castles', base: { x: 92, y: 390 }, ice: [{ x: 345, y: 390, rx: 46, ry: 170 }],
      hideouts: [{ x: 270, y: 245, mat: 'ice', shape: post(16) }, { x: 270, y: 535, mat: 'ice', shape: post(16) }, { x: 234, y: 169, mat: 'ice', shape: BAR }, { x: 234, y: 611, mat: 'ice', shape: BAR },
        { x: 470, y: 390, mat: 'snow', shape: FORT }, { x: 540, y: 210, mat: 'wood', shape: CRATE }, { x: 540, y: 570, mat: 'wood', shape: CRATE }] },
    { id: 'corners', name: 'Far corners', turn: true, base: { x: 100, y: 190 }, ice: [{ x: 300, y: 590, rx: 130, ry: 62 }],
      hideouts: [{ x: 330, y: 230, mat: 'snow', shape: FORT }, { x: 160, y: 430, mat: 'snow', shape: BAR }, { x: 350, y: 440, mat: 'wood', shape: post(12) }, { x: 520, y: 330, mat: 'ice', shape: BAR }, { x: 500, y: 560, mat: 'snow', shape: FORT }, { x: 560, y: 180, mat: 'wood', shape: CRATE }] },
    { id: 'maze', name: 'Snow maze', base: { x: 92, y: 390 }, ice: [],
      hideouts: [{ x: 300, y: 180, mat: 'snow', shape: post(14) }, { x: 300, y: 600, mat: 'snow', shape: post(14) }, { x: 330, y: 390, mat: 'wood', shape: post(12) }, { x: 420, y: 285, mat: 'snow', shape: BAR }, { x: 420, y: 495, mat: 'snow', shape: BAR },
        { x: 480, y: 170, mat: 'snow', shape: post(12) }, { x: 480, y: 610, mat: 'snow', shape: post(12) }, { x: 520, y: 390, mat: 'snow', shape: post(14) }, { x: 580, y: 250, mat: 'wood', shape: CRATE }, { x: 580, y: 530, mat: 'wood', shape: CRATE }] },
  ];
  if (typeof module !== 'undefined') module.exports = { MAPS, FLAG_MAPS }; else root.Maps = { MAPS, FLAG_MAPS };
})(this);
