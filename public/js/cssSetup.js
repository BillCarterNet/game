import {gameConfig} from './gameConfig.js?v=20261228-1610';

function addRule(selector, rule) {

    // The stylesheet link carries a cache-busting ?v= stamp, so find
    // it by id, not by href suffix.
    let stylesheet = document.getElementById('gameCss');
  
    if (stylesheet) {
        stylesheet = stylesheet.sheet;
    
        if (stylesheet.addRule) {
          stylesheet.addRule(selector, rule);
        } else if (stylesheet.insertRule) {
          stylesheet.insertRule(selector + ' { ' + rule + ' }', stylesheet.cssRules.length);
        }
      }
          
}

function editElementCSS(id, property, value) {

    let element = document.getElementById(id);
    element.style[property] = value;

}
       
function addCanvas() {

    addRule('canvas', 'display: block;');
    addRule('canvas', 'width: 100%;');
    addRule('canvas', 'height: 100%;');

}

function addGameArea() {

    addRule('div.gameArea', 'position: relative;');
    addRule('div.gameArea', `width: min(${gameConfig.window.width}px, 100vw);`);
    addRule('div.gameArea', `height: min(${gameConfig.window.height}px, 100vh);`);
    addRule('div.gameArea', 'margin: 0 auto;');
    addRule('div.gameArea', 'overflow: hidden;');
    addRule('div.gameArea', 'background-image: url("../images/background.jpg");');
    // Portrait phones are taller than the 720px desktop cap, which
    // left a dead strip under the game view; use the full height.
    const stylesheet = document.getElementById('gameCss');
    if (stylesheet && stylesheet.sheet && stylesheet.sheet.insertRule) {
        stylesheet.sheet.insertRule(
            '@media (orientation: portrait) { div.gameArea { height: 100dvh; } }',
            stylesheet.sheet.cssRules.length
        );
    }

}

function addHudClass() {

    addRule('.hud', 'position: absolute;');
    addRule('.hud', 'border: 2px solid #d3d3d3;');
    addRule('.hud', 'color: white;');
    addRule('.hud', 'text-align: center;');
    addRule('.hud', 'background: rgba(0, 0, 0, 0.5);');

}

function addTableClass() {

    addRule('.table', 'align: center');
    addRule('.table', 'width: 100%;');
    addRule('.table', 'text-align: center;');
    addRule('h2', 'margin-top: 2px;');
    addRule('h2', 'margin-bottom: 5px;');

}

function addPlayerHud() {

    addRule('#playerHud', 'top: 0;')
    addRule('#playerHud', 'left: 0;')
    addRule('#playerHud', 'width: 170px;')
    addRule('#playerHud p', 'margin: 4px 0;')

}

function addMessageArea() {

    addRule('#messageArea', 'top: 7%;');
    addRule('#messageArea', 'left: 50%;');
    addRule('#messageArea', 'transform: translateX(-50%);');
    addRule('#messageArea', 'width: min(520px, 92vw);');
    addRule('#messageArea', 'box-sizing: border-box;');
    addRule('#messageArea', 'padding: 12px 20px;');
    addRule('#messageArea', 'cursor: pointer;');
    addRule('#messageArea', 'z-index: 3;');

}

function addDebugHud() {

    addRule('#debugHud', 'top: 0;');
    addRule('#debugHud', 'right: 0;');
    addRule('#debugHud', 'width: min(300px, 70vw);');
    addRule('#debugHud', 'font-size: 10px;');
    addRule('#debugHud', 'z-index: 4;');
    addRule('#debugHud', 'max-height: calc(100% - 96px);');
    addRule('#debugHud', 'overflow-y: auto;');
    addRule('#debugHud', 'box-sizing: border-box;');
    addRule('#tableContainer', 'margin: 5px;');
    addRule('#tableContainer', 'text-align: center;');
    addRule('h1', 'margin: 5px;');
    addRule('#fpsGraphContainer', 'height: 100px;');
    addRule('#fpsGraphContainer', 'margin: 5px;');
    addRule('#fpsGraphContainer', 'border: 1px solid #d3d3d3;')
    addRule('.bar', 'position:absolute;');
    addRule('.bar', 'list-style:none;');
    addRule('.bar', 'width: 3px;');
    addRule('.bar', 'text-align: center;');
    addRule('.bar', 'border: 1px solid #d3d3d3;');

}

function addPlayerThrustBarContainer() {

    // Container layout lives in game.css (.thrustIndicator, tracking
    // below the player). Activation ticks are set dynamically in
    // displayThrust.

}

function addPlayerThrustBar() {

    addRule('#thrustBar', 'background-color: rgba(0, 200, 0, 0.65)');
    addRule('#thrustBar', 'height: 100%;');
    addRule('#thrustBar', 'width: 100%;');

}

let cssSetup = {

    addCss: function() {

        addCanvas();
        addGameArea();
        addHudClass();
        addTableClass();
        addPlayerHud();
        addMessageArea();
        addDebugHud();
        addPlayerThrustBarContainer();
        addPlayerThrustBar();

    },

    displayThrust: function (x, activationCost) {

        if (x <= 0) {x = 0};
        if (x >= 100) {x = 100};
        editElementCSS('thrustBar', 'width', `${x}%`);
        // One tick segment per tap from a full meter, all segments the
        // same width: at cost 16 there are six taps, so six even
        // segments of 100/6% rather than 16% segments plus a narrow
        // 4% remainder notch at the right end (Bill, 28 Dec 2026).
        const tapsFromFull = activationCost > 0 ?
            Math.max(1, Math.floor(100 / activationCost)) : 1;
        editElementCSS(
            'thrustBarContainer',
            'background-image',
            'linear-gradient(to right, transparent calc(100% - 1px), ' +
                'rgba(255,255,255,0.65) calc(100% - 1px))'
        );
        editElementCSS(
            'thrustBarContainer',
            'background-size',
            `${100 / tapsFromFull}% 100%`
        );
        // Below one activation the meter cannot thrust: show it red.
        editElementCSS(
            'thrustBar',
            'background-color',
            x < activationCost ?
                'rgba(220, 40, 40, 0.65)' : 'rgba(0, 200, 0, 0.5)'
        );

    },

    setBarFpsValue: function (bar, value) {

        if (value > 100) {value = 100;} // Extends outside the box otherwise
        editElementCSS(`bar${bar}`, 'height', `${value}px`)

    },

};

export {cssSetup};

