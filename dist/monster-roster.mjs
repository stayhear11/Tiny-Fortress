export const MONSTER_STAGES = [
  {
    species: '슬라임',
    monsters: [
      {"id": "s01-01-slime", "name": "슬라임", "role": "normal", "hp": 20, "armor": 0, "gold": 5, "gateDamage": 1, "elementalResistancePct": {}, "size": 36},
      {"id": "s01-02-blue-slime", "name": "블루 슬라임", "role": "normal", "hp": 26, "armor": 0, "gold": 5, "gateDamage": 1, "elementalResistancePct": {"frost": 10}, "size": 34},
      {"id": "s01-03-poison-slime", "name": "포이즌 슬라임", "role": "normal", "hp": 45, "armor": 2, "gold": 6, "gateDamage": 1, "elementalResistancePct": {}, "size": 40},
      {"id": "s01-04-giant-slime", "name": "자이언트 슬라임", "role": "elite", "hp": 100, "armor": 4, "gold": 12, "gateDamage": 2, "elementalResistancePct": {}, "size": 49},
      {"id": "s01-05-slime-king", "name": "슬라임 킹", "role": "boss", "hp": 245, "armor": 6, "gold": 45, "gateDamage": 3, "elementalResistancePct": {}, "size": 69},
    ],
  },
  {
    species: '거미',
    monsters: [
      {"id": "s02-01-forest-spider", "name": "숲 거미", "role": "normal", "hp": 69, "armor": 0, "gold": 6, "gateDamage": 1, "elementalResistancePct": {}, "size": 35},
      {"id": "s02-02-cave-spider", "name": "동굴 거미", "role": "normal", "hp": 95, "armor": 9, "gold": 6, "gateDamage": 1, "elementalResistancePct": {}, "size": 41},
      {"id": "s02-03-venom-spider", "name": "독거미", "role": "normal", "hp": 102, "armor": 3, "gold": 7, "gateDamage": 1, "elementalResistancePct": {}, "size": 40},
      {"id": "s02-04-giant-spider", "name": "자이언트 스파이더", "role": "elite", "hp": 228, "armor": 15, "gold": 14, "gateDamage": 2, "elementalResistancePct": {}, "size": 49},
      {"id": "s02-05-spider-queen", "name": "스파이더 퀸", "role": "boss", "hp": 630, "armor": 12, "gold": 65, "gateDamage": 3, "elementalResistancePct": {}, "size": 72},
    ],
  },
  {
    species: '늑대',
    monsters: [
      {"id": "s03-01-wolf", "name": "울프", "role": "normal", "hp": 119, "armor": 0, "gold": 7, "gateDamage": 1, "elementalResistancePct": {}, "size": 35},
      {"id": "s03-02-grey-wolf", "name": "그레이 울프", "role": "normal", "hp": 155, "armor": 2, "gold": 7, "gateDamage": 1, "elementalResistancePct": {}, "size": 41},
      {"id": "s03-03-black-wolf", "name": "블랙 울프", "role": "normal", "hp": 197, "armor": 4, "gold": 8, "gateDamage": 1, "elementalResistancePct": {}, "size": 43},
      {"id": "s03-04-dire-wolf", "name": "다이어 울프", "role": "elite", "hp": 350, "armor": 8, "gold": 16, "gateDamage": 2, "elementalResistancePct": {}, "size": 52},
      {"id": "s03-05-wolf-king", "name": "울프 킹", "role": "boss", "hp": 1041, "armor": 12, "gold": 85, "gateDamage": 3, "elementalResistancePct": {"frost": 12}, "size": 74},
    ],
  },
  {
    species: '코볼트',
    monsters: [
      {"id": "s04-01-kobold", "name": "코볼트", "role": "normal", "hp": 182, "armor": 8, "gold": 8, "gateDamage": 1, "elementalResistancePct": {}, "size": 40},
      {"id": "s04-02-kobold-warrior", "name": "코볼트 전사", "role": "normal", "hp": 280, "armor": 24, "gold": 9, "gateDamage": 1, "elementalResistancePct": {}, "size": 44},
      {"id": "s04-03-kobold-archer", "name": "코볼트 궁수", "role": "normal", "hp": 161, "armor": 5, "gold": 8, "gateDamage": 1, "elementalResistancePct": {}, "size": 38},
      {"id": "s04-04-kobold-elite", "name": "코볼트 정예병", "role": "elite", "hp": 497, "armor": 29, "gold": 18, "gateDamage": 2, "elementalResistancePct": {}, "size": 55},
      {"id": "s04-05-kobold-chief", "name": "코볼트 대장", "role": "boss", "hp": 1563, "armor": 37, "gold": 105, "gateDamage": 3, "elementalResistancePct": {}, "size": 76},
    ],
  },
  {
    species: '고블린',
    monsters: [
      {"id": "s05-01-goblin", "name": "고블린", "role": "normal", "hp": 600, "armor": 4, "gold": 10, "gateDamage": 1, "elementalResistancePct": {}, "size": 39},
      {"id": "s05-02-goblin-warrior", "name": "고블린 전사", "role": "normal", "hp": 740, "armor": 34, "gold": 12, "gateDamage": 1, "elementalResistancePct": {}, "size": 46},
      {"id": "s05-03-goblin-archer", "name": "고블린 궁수", "role": "normal", "hp": 650, "armor": 6, "gold": 11, "gateDamage": 1, "elementalResistancePct": {}, "size": 40},
      {"id": "s05-04-hobgoblin", "name": "홉고블린", "role": "elite", "hp": 1080, "armor": 25, "gold": 20, "gateDamage": 2, "elementalResistancePct": {}, "size": 55},
      {"id": "s05-05-goblin-lord", "name": "고블린 로드", "role": "boss", "hp": 2373, "armor": 38, "gold": 130, "gateDamage": 3, "elementalResistancePct": {}, "size": 78},
    ],
  },
  {
    species: '오크',
    monsters: [
      {"id": "s06-01-orc", "name": "오크", "role": "normal", "hp": 1150, "armor": 18, "gold": 12, "gateDamage": 1, "elementalResistancePct": {}, "size": 44},
      {"id": "s06-02-orc-warrior", "name": "오크 전사", "role": "normal", "hp": 1340, "armor": 42, "gold": 13, "gateDamage": 1, "elementalResistancePct": {}, "size": 47},
      {"id": "s06-03-orc-shaman", "name": "오크 주술사", "role": "normal", "hp": 1050, "armor": 10, "gold": 13, "gateDamage": 1, "elementalResistancePct": {"lightning": 15}, "size": 43},
      {"id": "s06-04-high-orc", "name": "하이 오크", "role": "elite", "hp": 1850, "armor": 48, "gold": 22, "gateDamage": 2, "elementalResistancePct": {}, "size": 57},
      {"id": "s06-05-orc-chieftain", "name": "오크 족장", "role": "boss", "hp": 3267, "armor": 51, "gold": 155, "gateDamage": 3, "elementalResistancePct": {}, "size": 79},
    ],
  },
  {
    species: '스켈레톤',
    monsters: [
      {"id": "s07-01-skeleton", "name": "스켈레톤", "role": "normal", "hp": 1850, "armor": 5, "gold": 15, "gateDamage": 1, "elementalResistancePct": {}, "size": 42},
      {"id": "s07-02-skeleton-warrior", "name": "스켈레톤 워리어", "role": "normal", "hp": 2200, "armor": 33, "gold": 16, "gateDamage": 1, "elementalResistancePct": {}, "size": 46},
      {"id": "s07-03-skeleton-archer", "name": "스켈레톤 아처", "role": "normal", "hp": 2000, "armor": 8, "gold": 16, "gateDamage": 1, "elementalResistancePct": {}, "size": 44},
      {"id": "s07-04-skeleton-knight", "name": "스켈레톤 나이트", "role": "elite", "hp": 2950, "armor": 54, "gold": 24, "gateDamage": 2, "elementalResistancePct": {}, "size": 60},
      {"id": "s07-05-skeleton-king", "name": "스켈레톤 킹", "role": "boss", "hp": 4423, "armor": 43, "gold": 185, "gateDamage": 3, "elementalResistancePct": {"frost": 15}, "size": 80},
    ],
  },
  {
    species: '트롤',
    monsters: [
      {"id": "s08-01-troll", "name": "트롤", "role": "normal", "hp": 2600, "armor": 16, "gold": 18, "gateDamage": 1, "elementalResistancePct": {}, "size": 48},
      {"id": "s08-02-forest-troll", "name": "포레스트 트롤", "role": "normal", "hp": 2850, "armor": 24, "gold": 19, "gateDamage": 1, "elementalResistancePct": {}, "size": 49},
      {"id": "s08-03-cave-troll", "name": "케이브 트롤", "role": "normal", "hp": 3100, "armor": 49, "gold": 19, "gateDamage": 1, "elementalResistancePct": {}, "size": 51},
      {"id": "s08-04-war-troll", "name": "워 트롤", "role": "elite", "hp": 4100, "armor": 52, "gold": 27, "gateDamage": 2, "elementalResistancePct": {}, "size": 63},
      {"id": "s08-05-troll-lord", "name": "트롤 로드", "role": "boss", "hp": 5807, "armor": 41, "gold": 220, "gateDamage": 3, "elementalResistancePct": {}, "size": 82},
    ],
  },
  {
    species: '그리핀',
    monsters: [
      {"id": "s09-01-griffin", "name": "그리핀", "role": "normal", "hp": 3500, "armor": 13, "gold": 21, "gateDamage": 1, "elementalResistancePct": {}, "size": 50},
      {"id": "s09-02-brown-griffin", "name": "브라운 그리핀", "role": "normal", "hp": 3300, "armor": 9, "gold": 22, "gateDamage": 1, "elementalResistancePct": {}, "size": 49},
      {"id": "s09-03-black-griffin", "name": "블랙 그리핀", "role": "normal", "hp": 3900, "armor": 18, "gold": 23, "gateDamage": 1, "elementalResistancePct": {"lightning": 12}, "size": 52},
      {"id": "s09-04-giant-griffin", "name": "자이언트 그리핀", "role": "elite", "hp": 5100, "armor": 24, "gold": 30, "gateDamage": 2, "elementalResistancePct": {}, "size": 65},
      {"id": "s09-05-griffin-captain", "name": "그리핀 대장", "role": "boss", "hp": 7473, "armor": 53, "gold": 260, "gateDamage": 3, "elementalResistancePct": {}, "size": 85},
    ],
  },
  {
    species: '오우거',
    monsters: [
      {"id": "s10-01-ogre", "name": "오우거", "role": "normal", "hp": 4200, "armor": 21, "gold": 25, "gateDamage": 1, "elementalResistancePct": {}, "size": 52},
      {"id": "s10-02-ogre-warrior", "name": "오우거 워리어", "role": "normal", "hp": 4750, "armor": 40, "gold": 26, "gateDamage": 1, "elementalResistancePct": {}, "size": 55},
      {"id": "s10-03-ogre-guard", "name": "오우거 가드", "role": "normal", "hp": 4500, "armor": 61, "gold": 26, "gateDamage": 1, "elementalResistancePct": {}, "size": 55},
      {"id": "s10-04-ogre-berserker", "name": "오우거 버서커", "role": "elite", "hp": 6300, "armor": 26, "gold": 34, "gateDamage": 2, "elementalResistancePct": {}, "size": 68},
      {"id": "s10-05-ogre-lord", "name": "오우거 로드", "role": "boss", "hp": 9680, "armor": 62, "gold": 320, "gateDamage": 3, "elementalResistancePct": {"flame": 15}, "size": 88},
    ],
  },
  {
    species: '미노타우로스',
    monsters: [
      {"id":"s11-01-minotaur","name":"미노타우로스","role":"normal","hp":6480,"armor":40,"gold":30,"gateDamage":1,"elementalResistancePct":{},"size":54},
      {"id":"s11-02-minotaur-warrior","name":"미노타우로스 전사","role":"normal","hp":7320,"armor":63,"gold":32,"gateDamage":1,"elementalResistancePct":{},"size":57},
      {"id":"s11-03-minotaur-guardian","name":"미노타우로스 수호병","role":"normal","hp":6960,"armor":98,"gold":32,"gateDamage":1,"elementalResistancePct":{},"size":58},
      {"id":"s11-04-elite-minotaur","name":"정예 미노타우로스","role":"elite","hp":9840,"armor":81,"gold":42,"gateDamage":2,"elementalResistancePct":{},"size":70},
      {"id":"s11-05-minotaur-king","name":"미노타우로스 킹","role":"boss","hp":15600,"armor":104,"gold":400,"gateDamage":3,"elementalResistancePct":{"flame":15},"size":90},
    ],
  },
  {
    species: '골렘',
    monsters: [
      {"id":"s12-01-stone-golem","name":"스톤 골렘","role":"normal","hp":8750,"armor":81,"gold":36,"gateDamage":1,"elementalResistancePct":{},"size":56},
      {"id":"s12-02-iron-golem","name":"아이언 골렘","role":"normal","hp":9500,"armor":138,"gold":38,"gateDamage":1,"elementalResistancePct":{},"size":58},
      {"id":"s12-03-crystal-golem","name":"크리스탈 골렘","role":"normal","hp":8125,"armor":52,"gold":38,"gateDamage":1,"elementalResistancePct":{"lightning":30},"size":57},
      {"id":"s12-04-titan-golem","name":"타이탄 골렘","role":"elite","hp":13125,"armor":161,"gold":50,"gateDamage":2,"elementalResistancePct":{},"size":72},
      {"id":"s12-05-ancient-golem","name":"에이션트 골렘","role":"boss","hp":21875,"armor":184,"gold":500,"gateDamage":3,"elementalResistancePct":{"flame":20},"size":92},
    ],
  },
  {
    species: '리치',
    monsters: [
      {"id":"s13-01-lich","name":"리치","role":"normal","hp":11440,"armor":17,"gold":43,"gateDamage":1,"elementalResistancePct":{"frost":35},"size":54},
      {"id":"s13-02-frost-lich","name":"프로스트 리치","role":"normal","hp":12350,"armor":29,"gold":45,"gateDamage":1,"elementalResistancePct":{"frost":55},"size":56},
      {"id":"s13-03-arc-lich","name":"아크 리치","role":"normal","hp":11960,"armor":35,"gold":45,"gateDamage":1,"elementalResistancePct":{"lightning":50},"size":57},
      {"id":"s13-04-elder-lich","name":"엘더 리치","role":"elite","hp":17550,"armor":46,"gold":60,"gateDamage":2,"elementalResistancePct":{"frost":30,"lightning":30,"flame":30},"size":72},
      {"id":"s13-05-lich-king","name":"리치 킹","role":"boss","hp":29900,"armor":58,"gold":650,"gateDamage":3,"elementalResistancePct":{"frost":40,"lightning":40,"flame":40},"size":94},
    ],
  },
  {
    species: '데몬',
    monsters: [
      {"id":"s14-01-flame-demon","name":"플레임 데몬","role":"normal","hp":14850,"armor":63,"gold":52,"gateDamage":1,"elementalResistancePct":{"flame":55},"size":58},
      {"id":"s14-02-frost-demon","name":"프로스트 데몬","role":"normal","hp":15525,"armor":69,"gold":54,"gateDamage":1,"elementalResistancePct":{"frost":55},"size":59},
      {"id":"s14-03-thunder-demon","name":"썬더 데몬","role":"normal","hp":16200,"armor":75,"gold":54,"gateDamage":1,"elementalResistancePct":{"lightning":55},"size":60},
      {"id":"s14-04-greater-demon","name":"그레이터 데몬","role":"elite","hp":23625,"armor":127,"gold":75,"gateDamage":2,"elementalResistancePct":{"frost":30,"lightning":30,"flame":30},"size":76},
      {"id":"s14-05-demon-lord","name":"데몬 로드","role":"boss","hp":41850,"armor":150,"gold":800,"gateDamage":3,"elementalResistancePct":{"frost":35,"lightning":35,"flame":35},"size":96},
    ],
  },
  {
    species: '드래곤',
    monsters: [
      {"id":"s15-01-red-dragon","name":"레드 드래곤","role":"normal","hp":19600,"armor":104,"gold":65,"gateDamage":1,"elementalResistancePct":{"flame":65},"size":60},
      {"id":"s15-02-blue-dragon","name":"블루 드래곤","role":"normal","hp":20300,"armor":109,"gold":68,"gateDamage":1,"elementalResistancePct":{"frost":65},"size":61},
      {"id":"s15-03-storm-dragon","name":"스톰 드래곤","role":"normal","hp":21000,"armor":115,"gold":68,"gateDamage":1,"elementalResistancePct":{"lightning":65},"size":62},
      {"id":"s15-04-ancient-dragon","name":"에이션트 드래곤","role":"elite","hp":30800,"armor":173,"gold":95,"gateDamage":2,"elementalResistancePct":{"frost":35,"lightning":35,"flame":35},"size":78},
      {"id":"s15-05-dragon-lord","name":"드래곤 로드","role":"boss","hp":63000,"armor":207,"gold":1200,"gateDamage":3,"elementalResistancePct":{"frost":45,"lightning":45,"flame":45},"size":100},
    ],
  },
];

export const monsterArt = (stage, slot) => 'monsters/' + (stage + 1) + '-' + (slot + 1);
export const MONSTER_ELEMENTS = {frost: '냉기', lightning: '전격', flame: '화염'};
