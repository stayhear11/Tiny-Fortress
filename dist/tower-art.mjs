import {redesignedTower,readyRedesign,redesignedMarkup,drawRedesignedTower} from './tower-redesign.mjs?v=0.16.16';
import {TIER_SIX_ART} from './tier-six-art.mjs?v=0.16.16';
import {TOWERS,ELEMENT_TYPES,RANKED_TYPES} from './towers.mjs?v=0.16.16';

export const ATLAS_GRID=9;
export const ATLAS_FRAME=160;
export const TOWER_ART=[
  {type:'arrow',tier:1},
  ...ELEMENT_TYPES.map(type=>({type,tier:2})),
  ...[3,4,5].flatMap(tier=>RANKED_TYPES.map(type=>({type,tier}))),
];
const keyOf=tower=>(tower.tier===6?5:tower.tier)+':'+(TOWERS[tower.type]?.artType??tower.type);
const fusionColumns={water:0,steam:1,storm:2,plasma:3};
const fusionArt=load('./art/elemental-fusion.webp');
function fusionAppearance(tower){
  const column=fusionColumns[TOWERS[tower.type]?.reaction];
  if(column===undefined)return null;
  const fixed=towerArtMode(tower)==='fixed';
  return {column,fixed,scale:fixed?.82:.38+(tower.tier-3)*.027,offset:fixed?0:.19};
}
function drawFusionCore(ctx,appearance,x,y,size){
  if(!appearance||!ready(fusionArt))return;
  const {column,scale,offset}=appearance;
  const width=size*scale;
  ctx.drawImage(fusionArt,column*160,0,160,160,x-width/2,y-width/2+size*offset,width,width);
}
const frameIndex=new Map(TOWER_ART.map((tower,index)=>[tower.tier+':'+tower.type,index]));
// All 81 towers use AI-derived art; legacy atlas is loading/error fallback.
export const AI_TOWER_ART=Object.freeze({
  "1:arrow": {
    "type": "arrow",
    "tier": 1,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "base": "./art/towers/arrow-t01-base.webp",
    "head": "./art/towers/arrow-t01-head.webp",
    "muzzles": [
      [
        0.5,
        0.07083333333333336
      ]
    ],
    "recoil": {
      "distance": 0.025,
      "durationMs": 150
    }
  },
  "2:bow": {
    "type": "bow",
    "tier": 2,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "base": "./art/towers/bow-t02-base.webp",
    "head": "./art/towers/bow-t02-head.webp",
    "muzzles": [
      [
        0.5,
        0.05263157894736842
      ]
    ],
    "recoil": {
      "distance": 0.025,
      "durationMs": 150
    }
  },
  "2:frost": {
    "type": "frost",
    "tier": 2,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "body": "./art/towers/frost-t02-body.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "2:lightning": {
    "type": "lightning",
    "tier": 2,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "body": "./art/towers/lightning-t02-body.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "2:flame": {
    "type": "flame",
    "tier": 2,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "body": "./art/towers/flame-t02-body.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "2:cannon": {
    "type": "cannon",
    "tier": 2,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "muzzles": [
      [
        0.5,
        0.09837962962962965
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    },
    "base": "./art/towers/cannon-t02-base.webp",
    "head": "./art/towers/cannon-t02-head.webp"
  },
  "3:bow-bow": {
    "type": "bow-bow",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "base": "./art/towers/t03-bow-bases.webp",
    "head": "./art/towers/t03-bow-head.webp",
    "muzzles": [
      [
        0.5,
        0.09667500000000001
      ]
    ],
    "recoil": {
      "distance": 0.027,
      "durationMs": 150
    }
  },
  "3:bow-frost": {
    "type": "bow-frost",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "base": "./art/towers/t03-bow-bases.webp",
    "head": "./art/towers/t03-bow-head.webp",
    "muzzles": [
      [
        0.5,
        0.09667500000000001
      ]
    ],
    "recoil": {
      "distance": 0.027,
      "durationMs": 150
    }
  },
  "3:bow-cannon": {
    "type": "bow-cannon",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "base": "./art/towers/t03-bow-bases.webp",
    "head": "./art/towers/rapid-cannon-t03-head.webp",
    "muzzles": [
      [
        0.3951,
        0.1466
      ],
      [
        0.5964,
        0.1466
      ]
    ],
    "recoil": {
      "distance": 0.023,
      "durationMs": 80
    }
  },
  "3:bow-lightning": {
    "type": "bow-lightning",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "base": "./art/towers/t03-bow-bases.webp",
    "head": "./art/towers/t03-bow-head.webp",
    "muzzles": [
      [
        0.5,
        0.09667500000000001
      ]
    ],
    "recoil": {
      "distance": 0.027,
      "durationMs": 150
    }
  },
  "3:bow-flame": {
    "type": "bow-flame",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "base": "./art/towers/t03-bow-bases.webp",
    "head": "./art/towers/t03-bow-head.webp",
    "muzzles": [
      [
        0.5,
        0.09667500000000001
      ]
    ],
    "recoil": {
      "distance": 0.027,
      "durationMs": 150
    }
  },
  "3:frost-bow": {
    "type": "frost-bow",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t03-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:frost-frost": {
    "type": "frost-frost",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t03-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:frost-cannon": {
    "type": "frost-cannon",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t03-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:frost-lightning": {
    "type": "frost-lightning",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t03-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:frost-flame": {
    "type": "frost-flame",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t03-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:cannon-bow": {
    "type": "cannon-bow",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "base": "./art/towers/t03-cannon-bases.webp",
    "head": "./art/towers/t03-cannon-head.webp",
    "muzzles": [
      [
        0.375,
        0.0875
      ],
      [
        0.625,
        0.0875
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    }
  },
  "3:cannon-frost": {
    "type": "cannon-frost",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "base": "./art/towers/t03-cannon-bases.webp",
    "head": "./art/towers/t03-cannon-head.webp",
    "muzzles": [
      [
        0.375,
        0.0875
      ],
      [
        0.625,
        0.0875
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    }
  },
  "3:cannon-cannon": {
    "type": "cannon-cannon",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "base": "./art/towers/t03-cannon-bases.webp",
    "head": "./art/towers/t03-cannon-head.webp",
    "muzzles": [
      [
        0.375,
        0.0875
      ],
      [
        0.625,
        0.0875
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    }
  },
  "3:cannon-lightning": {
    "type": "cannon-lightning",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "base": "./art/towers/t03-cannon-bases.webp",
    "head": "./art/towers/t03-cannon-head.webp",
    "muzzles": [
      [
        0.375,
        0.0875
      ],
      [
        0.625,
        0.0875
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    }
  },
  "3:cannon-flame": {
    "type": "cannon-flame",
    "tier": 3,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "base": "./art/towers/t03-cannon-bases.webp",
    "head": "./art/towers/t03-cannon-head.webp",
    "muzzles": [
      [
        0.375,
        0.0875
      ],
      [
        0.625,
        0.0875
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    }
  },
  "3:lightning-bow": {
    "type": "lightning-bow",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t03-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:lightning-frost": {
    "type": "lightning-frost",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t03-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:lightning-cannon": {
    "type": "lightning-cannon",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t03-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:lightning-lightning": {
    "type": "lightning-lightning",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t03-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:lightning-flame": {
    "type": "lightning-flame",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t03-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:flame-bow": {
    "type": "flame-bow",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t03-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:flame-frost": {
    "type": "flame-frost",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t03-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:flame-cannon": {
    "type": "flame-cannon",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t03-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:flame-lightning": {
    "type": "flame-lightning",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t03-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "3:flame-flame": {
    "type": "flame-flame",
    "tier": 3,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t03-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:bow-bow": {
    "type": "bow-bow",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "base": "./art/towers/t04-bow-bases.webp",
    "head": "./art/towers/t04-bow-head.webp",
    "muzzles": [
      [
        0.4486,
        0.08398125000000001
      ],
      [
        0.54979375,
        0.08398125000000001
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "4:bow-frost": {
    "type": "bow-frost",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "base": "./art/towers/t04-bow-bases.webp",
    "head": "./art/towers/t04-bow-head.webp",
    "muzzles": [
      [
        0.4486,
        0.08398125000000001
      ],
      [
        0.54979375,
        0.08398125000000001
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "4:bow-cannon": {
    "type": "bow-cannon",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "base": "./art/towers/t04-bow-bases.webp",
    "head": "./art/towers/rapid-cannon-t04-head.webp",
    "muzzles": [
      [
        0.3576,
        0.2452
      ],
      [
        0.5,
        0.1628
      ],
      [
        0.6405,
        0.2452
      ]
    ],
    "recoil": {
      "distance": 0.025,
      "durationMs": 75
    }
  },
  "4:bow-lightning": {
    "type": "bow-lightning",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "base": "./art/towers/t04-bow-bases.webp",
    "head": "./art/towers/t04-bow-head.webp",
    "muzzles": [
      [
        0.4486,
        0.08398125000000001
      ],
      [
        0.54979375,
        0.08398125000000001
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "4:bow-flame": {
    "type": "bow-flame",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "base": "./art/towers/t04-bow-bases.webp",
    "head": "./art/towers/t04-bow-head.webp",
    "muzzles": [
      [
        0.4486,
        0.08398125000000001
      ],
      [
        0.54979375,
        0.08398125000000001
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "4:frost-bow": {
    "type": "frost-bow",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t04-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:frost-frost": {
    "type": "frost-frost",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t04-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:frost-cannon": {
    "type": "frost-cannon",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t04-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:frost-lightning": {
    "type": "frost-lightning",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t04-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:frost-flame": {
    "type": "frost-flame",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t04-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:cannon-bow": {
    "type": "cannon-bow",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "base": "./art/towers/t04-cannon-bases.webp",
    "head": "./art/towers/t04-cannon-head.webp",
    "muzzles": [
      [
        0.37109375,
        0.14421874999999995
      ],
      [
        0.50859375,
        0.09781249999999997
      ],
      [
        0.65125,
        0.14421874999999995
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "4:cannon-frost": {
    "type": "cannon-frost",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "base": "./art/towers/t04-cannon-bases.webp",
    "head": "./art/towers/t04-cannon-head.webp",
    "muzzles": [
      [
        0.37109375,
        0.14421874999999995
      ],
      [
        0.50859375,
        0.09781249999999997
      ],
      [
        0.65125,
        0.14421874999999995
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "4:cannon-cannon": {
    "type": "cannon-cannon",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "base": "./art/towers/t04-cannon-bases.webp",
    "head": "./art/towers/t04-cannon-head.webp",
    "muzzles": [
      [
        0.37109375,
        0.14421874999999995
      ],
      [
        0.50859375,
        0.09781249999999997
      ],
      [
        0.65125,
        0.14421874999999995
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "4:cannon-lightning": {
    "type": "cannon-lightning",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "base": "./art/towers/t04-cannon-bases.webp",
    "head": "./art/towers/t04-cannon-head.webp",
    "muzzles": [
      [
        0.37109375,
        0.14421874999999995
      ],
      [
        0.50859375,
        0.09781249999999997
      ],
      [
        0.65125,
        0.14421874999999995
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "4:cannon-flame": {
    "type": "cannon-flame",
    "tier": 4,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "base": "./art/towers/t04-cannon-bases.webp",
    "head": "./art/towers/t04-cannon-head.webp",
    "muzzles": [
      [
        0.37109375,
        0.14421874999999995
      ],
      [
        0.50859375,
        0.09781249999999997
      ],
      [
        0.65125,
        0.14421874999999995
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "4:lightning-bow": {
    "type": "lightning-bow",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t04-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:lightning-frost": {
    "type": "lightning-frost",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t04-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:lightning-cannon": {
    "type": "lightning-cannon",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t04-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:lightning-lightning": {
    "type": "lightning-lightning",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t04-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:lightning-flame": {
    "type": "lightning-flame",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t04-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:flame-bow": {
    "type": "flame-bow",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t04-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:flame-frost": {
    "type": "flame-frost",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t04-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:flame-cannon": {
    "type": "flame-cannon",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t04-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:flame-lightning": {
    "type": "flame-lightning",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t04-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "4:flame-flame": {
    "type": "flame-flame",
    "tier": 4,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t04-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:bow-bow": {
    "type": "bow-bow",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "base": "./art/towers/t05-bow-bases.webp",
    "head": "./art/towers/t05-bow-head.webp",
    "muzzles": [
      [
        0.449375,
        0.09125000000000005
      ],
      [
        0.543125,
        0.09125000000000005
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "5:bow-frost": {
    "type": "bow-frost",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "base": "./art/towers/t05-bow-bases.webp",
    "head": "./art/towers/t05-bow-head.webp",
    "muzzles": [
      [
        0.449375,
        0.09125000000000005
      ],
      [
        0.543125,
        0.09125000000000005
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "5:bow-cannon": {
    "type": "bow-cannon",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "base": "./art/towers/t05-bow-bases.webp",
    "head": "./art/towers/rapid-cannon-t05-head.webp",
    "muzzles": [
      [
        0.2867,
        0.1715
      ],
      [
        0.4264,
        0.1526
      ],
      [
        0.5717,
        0.1526
      ],
      [
        0.7152,
        0.1715
      ]
    ],
    "recoil": {
      "distance": 0.027,
      "durationMs": 70
    }
  },
  "5:bow-lightning": {
    "type": "bow-lightning",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "base": "./art/towers/t05-bow-bases.webp",
    "head": "./art/towers/t05-bow-head.webp",
    "muzzles": [
      [
        0.449375,
        0.09125000000000005
      ],
      [
        0.543125,
        0.09125000000000005
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "5:bow-flame": {
    "type": "bow-flame",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "base": "./art/towers/t05-bow-bases.webp",
    "head": "./art/towers/t05-bow-head.webp",
    "muzzles": [
      [
        0.449375,
        0.09125000000000005
      ],
      [
        0.543125,
        0.09125000000000005
      ]
    ],
    "recoil": {
      "distance": 0.03,
      "durationMs": 150
    }
  },
  "5:frost-bow": {
    "type": "frost-bow",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t05-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:frost-frost": {
    "type": "frost-frost",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t05-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:frost-cannon": {
    "type": "frost-cannon",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t05-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:frost-lightning": {
    "type": "frost-lightning",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t05-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:frost-flame": {
    "type": "frost-flame",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t05-frost-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:cannon-bow": {
    "type": "cannon-bow",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "base": "./art/towers/t05-cannon-bases.webp",
    "head": "./art/towers/t05-cannon-head.webp",
    "muzzles": [
      [
        0.326,
        0.17375000000000002
      ],
      [
        0.4474375,
        0.12843750000000004
      ],
      [
        0.5670625,
        0.12843750000000004
      ],
      [
        0.6758124999999999,
        0.17375000000000002
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "5:cannon-frost": {
    "type": "cannon-frost",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "base": "./art/towers/t05-cannon-bases.webp",
    "head": "./art/towers/t05-cannon-head.webp",
    "muzzles": [
      [
        0.326,
        0.17375000000000002
      ],
      [
        0.4474375,
        0.12843750000000004
      ],
      [
        0.5670625,
        0.12843750000000004
      ],
      [
        0.6758124999999999,
        0.17375000000000002
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "5:cannon-cannon": {
    "type": "cannon-cannon",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "base": "./art/towers/t05-cannon-bases.webp",
    "head": "./art/towers/t05-cannon-head.webp",
    "muzzles": [
      [
        0.326,
        0.17375000000000002
      ],
      [
        0.4474375,
        0.12843750000000004
      ],
      [
        0.5670625,
        0.12843750000000004
      ],
      [
        0.6758124999999999,
        0.17375000000000002
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "5:cannon-lightning": {
    "type": "cannon-lightning",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "base": "./art/towers/t05-cannon-bases.webp",
    "head": "./art/towers/t05-cannon-head.webp",
    "muzzles": [
      [
        0.326,
        0.17375000000000002
      ],
      [
        0.4474375,
        0.12843750000000004
      ],
      [
        0.5670625,
        0.12843750000000004
      ],
      [
        0.6758124999999999,
        0.17375000000000002
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "5:cannon-flame": {
    "type": "cannon-flame",
    "tier": 5,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "base": "./art/towers/t05-cannon-bases.webp",
    "head": "./art/towers/t05-cannon-head.webp",
    "muzzles": [
      [
        0.326,
        0.17375000000000002
      ],
      [
        0.4474375,
        0.12843750000000004
      ],
      [
        0.5670625,
        0.12843750000000004
      ],
      [
        0.6758124999999999,
        0.17375000000000002
      ]
    ],
    "recoil": {
      "distance": 0.044,
      "durationMs": 150
    }
  },
  "5:lightning-bow": {
    "type": "lightning-bow",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t05-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:lightning-frost": {
    "type": "lightning-frost",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t05-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:lightning-cannon": {
    "type": "lightning-cannon",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t05-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:lightning-lightning": {
    "type": "lightning-lightning",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t05-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:lightning-flame": {
    "type": "lightning-flame",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t05-lightning-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:flame-bow": {
    "type": "flame-bow",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 0,
    "body": "./art/towers/t05-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:flame-frost": {
    "type": "flame-frost",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 1,
    "body": "./art/towers/t05-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:flame-cannon": {
    "type": "flame-cannon",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 2,
    "body": "./art/towers/t05-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:flame-lightning": {
    "type": "flame-lightning",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 3,
    "body": "./art/towers/t05-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "5:flame-flame": {
    "type": "flame-flame",
    "tier": 5,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "atlasCols": 5,
    "atlasCol": 4,
    "body": "./art/towers/t05-flame-bases.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  }
});
export const CANNON_ART=AI_TOWER_ART['2:cannon'];
const FIXED_TYPES=new Set(['frost','flame','lightning']);
// Only explicitly approved directional coil designs should be added here.
const AIMED_OVERRIDES=new Set();
export function towerArtMode(tower){
  return redesignedTower(tower)?.mode??legacyArtMode(tower);
}
function legacyArtMode(tower){
  const key=keyOf(tower);
  return (tower.tier===6?TIER_SIX_ART[tower.type]?.mode:undefined)??AI_TOWER_ART[key]?.mode??(!AIMED_OVERRIDES.has(key)&&FIXED_TYPES.has(tower.type.split('-')[0])?'fixed':'aimed');
}
function load(src){
  if(typeof Image==='undefined')return null;
  const img=new Image();img.src=src;return img;
}
const baseImage=load('./art/tower-bases-2x.webp');
const headImage=load('./art/tower-heads-2x.webp');
const images=new Map([...Object.values(AI_TOWER_ART),...Object.values(TIER_SIX_ART)].flatMap(art=>[art.body,art.base,art.head].filter(Boolean)).map(src=>[src,load(src)]));
const ready=img=>Boolean(img?.naturalWidth);
function readyArt(tower){
  const custom=tower.tier===6?TIER_SIX_ART[tower.type]:null;
  if(custom&&(custom.mode==='fixed'?ready(images.get(custom.body)):ready(images.get(custom.base))&&ready(images.get(custom.head))))return custom;
  const art=AI_TOWER_ART[keyOf(tower)];
  if(!art)return null;
  return (art.mode==='fixed'?ready(images.get(art.body)):ready(images.get(art.base))&&ready(images.get(art.head)))?art:null;
}
function frame(tower){
  const index=frameIndex.get(keyOf(tower));
  return [index%ATLAS_GRID,Math.floor(index/ATLAS_GRID)];
}
const idleAppearances=new Map();
export function towerIdleAppearance(tower){
  const key=tower.tier+':'+tower.type;
  if(idleAppearances.has(key))return idleAppearances.get(key);
  const profile=TOWERS[tower.type];
  const primary=profile.properties?.[0]??tower.type;
  const kind=profile.reaction??(profile.burn?'flame':profile.frost?'frost':profile.chain?'lightning':null);
  const fusion=fusionAppearance(tower);
  let vents=[[0,0]];
  if(kind==='steam'){
    vents=[[-.22,-.19],[.22,-.19]].map(([x,y])=>[x*fusion.scale,y*fusion.scale+fusion.offset]);
  }else if(kind==='flame'&&primary!=='flame'){
    vents=[[-.26,.18],[.26,.18]];
  }else if(fusion){
    vents=[[0,fusion.offset]];
  }
  const appearance=kind?{kind,vents,strength:vents.length>1?.70:1}:null;
  idleAppearances.set(key,appearance);
  return appearance;
}

export function towerArtMarkup(tower){
 const redesign=redesignedTower(tower);
 if(redesign)return redesignedMarkup(redesign);
 const custom=tower.tier===6?TIER_SIX_ART[tower.type]:null;
 if(custom){
  const fixed=custom.mode==='fixed';
  return `<span class="tower-art tower-art--ai tower-art--tier-six${fixed?' tower-art--fixed':''}" aria-hidden="true" style="--six-base:url('${fixed?custom.body:custom.base}');--six-head:${fixed?'none':"url('"+custom.head+"')"}"></span>`;
 }
 const [col,row]=frame(tower);
  const art=AI_TOWER_ART[keyOf(tower)];
  const extra=art?' tower-art--ai tower-art--'+art.type+'-t'+String(art.tier).padStart(2,'0')+(art.mode==='fixed'?' tower-art--fixed':'')+(art.atlasCols?' tower-art--atlas':''):'';
  const fusion=fusionAppearance(tower);
  const core=fusion?'<i class="tower-fusion-core" style="--fusion-x:'+fusion.column*100/3+
    '%;--fusion-size:'+fusion.scale*100+'%;--fusion-offset:'+fusion.offset*100+'%"></i>':'';
  return '<span class="tower-art'+extra+(tower.tier===6?' tower-art--ascension-prototype':'')+'" aria-hidden="true" style="--art-x:'+col*12.5+'%;--art-y:'+row*12.5+'%'+(art?.atlasCols?';--atlas-x:'+art.atlasCol*100/(art.atlasCols-1)+'%':'')+'">'+core+'</span>';
}
export function towerRecoil(tower,size,age){
  if(towerArtMode(tower)==='fixed'||!Number.isFinite(age)||age<0)return 0;
  if(readyRedesign(tower))return size*.025*Math.max(0,1-age/160);
  const art=readyArt(tower);
  return Math.max(0,1-age/(art?.recoil?.durationMs??150))*(art?size*art.recoil.distance:5);
}
export function towerShotOrigin(tower,x,y,size,angle,recoil=0,muzzleIndex=0){
  const redesign=readyRedesign(tower);
  if(redesign){
    const [u,v]=redesign.muzzle;
    const lx=(u-.5)*size,ly=(v-.5)*size+(redesign.mode==='aimed'?recoil:0);
    const a=redesign.mode==='fixed'?0:angle;
    return {x:x+lx*Math.cos(a)-ly*Math.sin(a),y:y+lx*Math.sin(a)+ly*Math.cos(a)};
  }
  const art=readyArt(tower);
  const index=Number.isFinite(muzzleIndex)?Math.abs(Math.trunc(muzzleIndex)):0;
  if(legacyArtMode(tower)==='fixed'){
    const emitters=art?.emitters??[[.5,.5]];
    const [u,v]=emitters[index%emitters.length];
    return {x:x+(u-.5)*size,y:y+(v-.5)*size};
  }
  if(!art)return {x:x+Math.sin(angle)*22,y:y-Math.cos(angle)*22};
  const [u,v]=art.muzzles[index%art.muzzles.length], [px,py]=art.pivot;
  const lx=(u-px)*size,ly=(v-py)*size+recoil;
  return {x:x+lx*Math.cos(angle)-ly*Math.sin(angle),y:y+lx*Math.sin(angle)+ly*Math.cos(angle)};
}
function drawAIBase(ctx,art,src,x,y,size){
  const image=images.get(src);
  if(art.atlasCols){
    const f=art.frameSize;
    ctx.drawImage(image,art.atlasCol*f,0,f,f,x,y,size,size);
  }else ctx.drawImage(image,x,y,size,size);
}
export function drawTower(ctx,tower,x,y,size,angle=0,recoil=0,motion){
  const redesign=readyRedesign(tower);
  if(redesign){
    drawRedesignedTower(ctx,redesign,x,y,size,angle,recoil,motion);
    return;
  }
  const art=readyArt(tower);
  const fusion=art===TIER_SIX_ART[tower.type]?null:fusionAppearance(tower);
  if(art){
    if(art.mode==='fixed'){
      drawAIBase(ctx,art,art.body,x-size/2,y-size/2,size);
      drawFusionCore(ctx,fusion,x,y,size);
      return;
    }
    const [px,py]=art.pivot;
    drawAIBase(ctx,art,art.base,x-px*size,y-py*size,size);
    drawFusionCore(ctx,fusion,x,y,size);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.drawImage(images.get(art.head),-px*size,-py*size+recoil,size,size);
    ctx.restore();
    return;
  }
  // Preserve the original 81-frame atlas for loading/error fallback.
  if(!ready(baseImage)||!ready(headImage))return;
  const [col,row]=frame(tower);
  const source=[col*ATLAS_FRAME,row*ATLAS_FRAME,ATLAS_FRAME,ATLAS_FRAME];
  ctx.drawImage(baseImage,...source,x-size/2,y-size/2,size,size);
  if(legacyArtMode(tower)==='fixed'){
    ctx.drawImage(headImage,...source,x-size/2,y-size/2,size,size);
    drawFusionCore(ctx,fusion,x,y,size);
    return;
  }
  drawFusionCore(ctx,fusion,x,y,size);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(headImage,...source,-size/2,-size/2+recoil,size,size);
  ctx.restore();
}

export function towerShotOrigins(tower,x,y,size,angle,recoil=0){if(readyRedesign(tower))return [towerShotOrigin(tower,x,y,size,angle,recoil)];const art=readyArt(tower);const count=towerArtMode(tower)==='fixed'?(art?.emitters?.length??1):(art?.muzzles?.length??1);return Array.from({length:Math.max(1,count)},(_,i)=>towerShotOrigin(tower,x,y,size,angle,recoil,i));}
