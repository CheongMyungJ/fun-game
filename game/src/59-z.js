/* 해무리뎐 · 고을 틀 마무리: 아직 이어지지 않은 동쪽 길을 막아 둔다 */
(function () {
  const last = REGIONS[REGIONS.length - 1], d = MAPDEFS[last.id + '1'];
  d.portals.push({ x: 43, y: 14, to: last.id + '1', tx: 42, ty: 14, dir: 'left', need: 'road_closed', deny: '길이 끊겨 있다. 아직은 더 갈 수 없다.' });
  normMaps();
})();
