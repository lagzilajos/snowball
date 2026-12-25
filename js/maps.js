// The three maps. Only the left side is written down; the right side is its mirror image.
// Shapes: '#' is one brick (8x8 game units). Hideouts open toward home.
(function (root) {
  const post = n => Array(n).fill('###');
  const FORT = ['#########', '#########', ...Array(10).fill('......###'), '#########', '#########'];
  const CRATE = Array(5).fill('#####');
  const MAPS = [
    { id: 'camp', name: 'Pine camp', ice: [{ x: 330, y: 610, rx: 90, ry: 46 }],
      hideouts: [{ x: 400, y: 390, mat: 'snow', shape: FORT }, { x: 520, y: 215, mat: 'wood', shape: post(12) }, { x: 520, y: 575, mat: 'wood', shape: post(12) }] },
    { id: 'lake', name: 'Frozen lake', ice: [{ x: 340, y: 400, rx: 200, ry: 120 }],
      hideouts: [{ x: 460, y: 210, mat: 'ice', shape: FORT }, { x: 460, y: 590, mat: 'ice', shape: FORT }, { x: 560, y: 400, mat: 'snow', shape: post(10) }] },
    { id: 'village', name: 'Snow village', ice: [],
      hideouts: [{ x: 370, y: 250, mat: 'snow', shape: FORT }, { x: 370, y: 540, mat: 'snow', shape: FORT }, { x: 530, y: 330, mat: 'wood', shape: CRATE }, { x: 530, y: 470, mat: 'wood', shape: CRATE }] },
  ];
  if (typeof module !== 'undefined') module.exports = { MAPS }; else root.Maps = { MAPS };
})(this);
