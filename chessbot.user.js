// ==UserScript==
// @name         Chess Bot (Safari iOS - Arrow Version)
// @namespace    http://tampermonkey.net/
// @version      4.0
// @description  Gợi ý nước đi bằng mũi tên trên Chess.com
// @match        https://www.chess.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // 1. Tạo bảng hiển thị gợi ý (Overlay UI)
    const ui = document.createElement('div');
    ui.style.cssText = `
        position: fixed; bottom: 20px; left: 20px;
        background: rgba(0, 0, 0, 0.85); color: #00ff00;
        padding: 12px 20px; border-radius: 8px; z-index: 99999;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 16px; font-weight: bold; pointer-events: none;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3); transition: all 0.3s ease;
    `;
    ui.innerText = '🤖 ChessBot: Đang khởi động...';
    document.body.appendChild(ui);

    let stockfish = null;
    let currentFen = "";
    let isThinking = false;

    // 2. Hàm khởi tạo Stockfish
    async function initStockfish() {
        try {
            ui.innerText = '🤖 Đang tải Engine...';
            const response = await fetch('https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js');
            const scriptText = await response.text();
            const blob = new Blob([scriptText], { type: 'application/javascript' });
            stockfish = new Worker(URL.createObjectURL(blob));

            stockfish.onmessage = function (event) {
                const msg = event.data;
                if (typeof msg === 'string' && msg.startsWith('bestmove')) {
                    const bestMove = msg.split(' ')[1];
                    if (bestMove && bestMove !== '(none)') {
                        ui.innerText = `💡 Gợi ý: ${bestMove}`;
                        ui.style.color = '#00ff00';
                        // GỌI HÀM VẼ MŨI TÊN Ở ĐÂY
                        drawArrow(bestMove.substring(0, 2), bestMove.substring(2, 4)); 
                    } else {
                        ui.innerText = `💡 Hết nước đi!`;
                        ui.style.color = '#ff9900';
                    }
                    isThinking = false;
                }
            };
            stockfish.postMessage('uci');
            ui.innerText = '🤖 ChessBot: Sẵn sàng!';
            ui.style.color = '#ffffff';
        } catch (error) {
            ui.innerText = '❌ Lỗi tải Engine!';
            ui.style.color = '#ff0000';
        }
    }

    // 3. Hàm vẽ mũi tên lên bàn cờ
    function drawArrow(from, to) {
        const board = document.querySelector('wc-chess-board');
        if (!board) return;

        // Xóa mũi tên cũ (nếu có)
        const oldSvg = document.getElementById('chessbot-arrow');
        if (oldSvg) oldSvg.remove();

        // Tạo lớp SVG phủ lên bàn cờ
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.id = 'chessbot-arrow';
        svg.style.cssText = "position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:99;";
        
        // Kiểm tra xem bàn cờ có bị lật không (khi chơi quân Đen)
        const isFlipped = board.classList.contains('flipped');
        
        // Tính toán tọa độ
        function getCoords(square) {
            const file = square.charCodeAt(0) - 97; // a=0, b=1...
            const rank = parseInt(square[1]) - 1; // 1=0, 2=1...
            return {
                x: isFlipped ? 7 - file : file,
                y: isFlipped ? rank : 7 - rank
            };
        }

        const fromC = getCoords(from);
        const toC = getCoords(to);
        const size = board.clientWidth / 8;
        
        // Tâm của ô cờ
        const fromX = (fromC.x * size) + (size / 2);
        const fromY = (fromC.y * size) + (size / 2);
        const toX = (toC.x * size) + (size / 2);
        const toY = (toC.y * size) + (size / 2);

        // Vẽ đường thẳng
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", fromX); line.setAttribute("y1", fromY);
        line.setAttribute("x2", toX); line.setAttribute("y2", toY);
        line.setAttribute("stroke", "rgba(0, 255, 0, 0.7)"); // Màu xanh lá trong suốt
        line.setAttribute("stroke-width", size * 0.2);
        line.setAttribute("stroke-linecap", "round");

        // Vẽ đầu mũi tên (hình tròn)
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", toX); circle.setAttribute("cy", toY);
        circle.setAttribute("r", size * 0.2);
        circle.setAttribute("fill", "rgba(0, 255, 0, 0.7)");

        svg.appendChild(line);
        svg.appendChild(circle);
        board.appendChild(svg);
    }

    // 4. Lấy FEN từ bàn cờ
    function getFen() {
        const board = document.querySelector('wc-chess-board');
        if (board && board.game && typeof board.game.getFEN === 'function') {
            return board.game.getFEN();
        }
        return null;
    }

    // 5. Gửi FEN cho Stockfish tính toán
    function analyze(fen) {
        // Xóa mũi tên cũ mỗi khi có nước đi mới
        const oldSvg = document.getElementById('chessbot-arrow');
        if (oldSvg) oldSvg.remove();

        if (!stockfish || isThinking || !fen || fen === currentFen) return;
        currentFen = fen;
        isThinking = true;
        ui.innerText = '⏳ Đang tính toán...';
        ui.style.color = '#ffff00';
        stockfish.postMessage('setoption name Skill Level value 20');
        stockfish.postMessage(`position fen ${fen}`);
        stockfish.postMessage('go depth 15'); 
    }

    // 6. Theo dõi sự thay đổi của bàn cờ
    function startObserver() {
        const board = document.querySelector('wc-chess-board');
        if (!board) return;

        const observer = new MutationObserver(() => {
            const fen = getFen();
            if (fen) analyze(fen);
        });

        observer.observe(board, { attributes: true, childList: true, subtree: true });
        const initialFen = getFen();
        if (initialFen) analyze(initialFen);
    }

    // 7. Khởi chạy
    window.addEventListener('load', () => {
        initStockfish();
        setTimeout(startObserver, 2000);
    });

})();
