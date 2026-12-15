// Level definitions are deliberately plain data. A block's `top` is the
// height of its upper surface at its centre, which makes designing steps
// easier than working with the centre of each box. Optional rotationX and
// rotationZ values are in degrees; start, checkpoint and finish stay flat.

const levelOne = {
    number: 1,
    name: 'First Steps',
    timeLimitSeconds: 75,
    spawn: {x: 0, y: 2, z: 0},
    blocks: [
        {x: 0,   z: 0,   width: 9, depth: 9, top: 0, type: 'start'},
        {x: 0,   z: -11, width: 7, depth: 7, top: 0, type: 'normal', rotationX: -5},
        {x: 5,   z: -20, width: 6, depth: 6, top: 1, type: 'step', rotationZ: -7},
        {x: 10,  z: -28, width: 6, depth: 6, top: 2, type: 'step'},
        {x: 5,   z: -37, width: 5, depth: 5, top: 2, type: 'narrow', rotationX: 8},
        {x: -2,  z: -45, width: 6, depth: 6, top: 3, type: 'checkpoint'},
        {x: -8,  z: -53, width: 5, depth: 5, top: 3, type: 'slippery', rotationZ: 9},
        {x: -3,  z: -62, width: 6, depth: 6, top: 4, type: 'step', rotationX: -6},
        {x: 4,   z: -70, width: 5, depth: 5, top: 4, type: 'narrow', rotationZ: -8},
        {x: 9,   z: -78, width: 6, depth: 6, top: 5, type: 'bouncy', rotationX: 7},
        {x: 4,   z: -87, width: 6, depth: 6, top: 5, type: 'normal', rotationZ: 5},
        {x: 0,   z: -96, width: 9, depth: 9, top: 6, type: 'finish'},
    ],
};

let levels = {

    getLevel: function(level) {

        switch (level) {
            case 1:
                return levelOne;
            default:
                return levelOne;
        }

    },

    eMapNameForLevel: function(level) {

        switch (level) {

            case 1:
                return 'arid';
            case 2:
                return 'wood';
            case 3:
                return 'space';

        }

    },

    eMapFormatForLevel: function(level) {

        switch (level) {

            case 1:
                return 'png';
            case 2:
                return 'jpg';
            case 3:
                return 'png';

        }

    },

};

export {levels, levelOne};
