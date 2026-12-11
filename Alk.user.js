// ==UserScript==
// @name         Chess Bot (Safari Userscripts)
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Gợi ý nước đi tốt nhất trên Chess.com bằng Stockfish
// @match        https://www.chess.com/*
// @grant        GM_getResourceText
// @resource     stockfish.js https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/9.0.0/stockfish.js
// @require      https://cdn.jsdelivr.net/npm/chess.js@0.10.3/chess.min.js
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    // 1. Khởi tạo Stockfish từ resource (tránh lỗi CORS trên Safari)
    const stockfishCode = GM_getResourceText("stockfish.js");
    const stockfish = new Worker(URL.createObjectURL(
        new Blob([stockfishCode], { type: 'application/javascript' })
    ));

    let currentFen = '';
    let isThinking = false;

    // 2. Hàm lấy FEN từ bàn cờ Chess.com
    function getFenFromBoard() {
        const board = document.querySelector('chess-board');
        return board ? board.getAttribute('data-fen') : null;
    }

    // 3. Gửi FEN đến Stockfish và nhận nước đi tốt nhất
    function analyzePosition(fen) {
        if (!fen || isThinking) return;
        isThinking = true;
        currentFen = fen;

        stockfish.postMessage('uci');
        stockfish.postMessage('setoption name Skill Level value 20'); // Độ mạnh tối đa
        stockfish.postMessage(`position fen ${fen}`);
        stockfish.postMessage('go depth 15'); // Độ sâu phân tích (tăng giảm tùy nhu cầu)
    }

    // 4. Lắng nghe kết quả từ Stockfish
    stockfish.onmessage = function (event) {
        const msg = event.data;
        if (typeof msg === 'string' && msg.startsWith('bestmove')) {
            const bestMove = msg.split(' ')[1];
            console.log('[ChessBot] Nước đi tốt nhất:', bestMove);
            highlightMove(bestMove);
            isThinking = false;
        }
    };

    // 5. Hiển thị nước đi gợi ý (đơn giản bằng console; có thể vẽ mũi tên nếu muốn)
    function highlightMove(move) {
        if (!move || move === '(none)') return;
        console.log(`%c♟️ Gợi ý: ${move}`, 'color: #00ff00; font-weight: bold;');
        // Bạn có thể thêm code vẽ mũi tên lên bàn cờ tại đây
    }

    // 6. Theo dõi thay đổi bàn cờ và tự động phân tích
    const observer = new MutationObserver(() => {
        const fen = getFenFromBoard();
        if (fen && fen !== currentFen) {
            analyzePosition(fen);
        }
    });

    // Bắt đầu quan sát khi DOM sẵn sàng
    window.addEventListener('load', () => {
        const board = document.querySelector('chess-board');
        if (board) {
            observer.observe(board, { attributes: true, attributeFilter: ['data-fen'] });
            // Phân tích ngay ván hiện tại
            const fen = getFenFromBoard();
            if (fen) analyzePosition(fen);
        }
    });
})();
