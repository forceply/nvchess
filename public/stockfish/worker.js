// Pre-fetch the WASM and provide it to Stockfish
// This bypasses the filename derivation issue entirely

var xhr = new XMLHttpRequest();
xhr.open('GET', '/stockfish/stockfish.wasm', false); // Synchronous request
xhr.responseType = 'arraybuffer';
xhr.send();

// Configure Module with the binary data BEFORE importing stockfish
self.Module = {
    wasmBinary: xhr.response,
    locateFile: function (path) {
        return '/stockfish/' + path;
    }
};

// Now import stockfish.js with the WASM already loaded
importScripts('/stockfish/stockfish.js');
