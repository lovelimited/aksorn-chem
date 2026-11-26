/**
 * Undo/Redo History Utilities
 * Manages history stack for undo/redo operations
 * Matches WhiteboardStore history logic from Aksorn Tool reference implementation
 */

(function() {
    'use strict';

    window.LearnpadHistoryUtils = {
        
        /**
         * Get history for specific page
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID
         * @returns {Array} History array for the page
         */
        getPageHistory(boardId, pageId) {
            if (!this.historyWhiteboard[boardId]) {
                return [];
            }
            return this.historyWhiteboard[boardId][pageId] || [];
        },

        /**
         * Set history for specific page
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID
         * @param {Array} shapes - Shapes array
         */
        setHistoryWhiteboard(boardId, pageId, shapes) {
            if (!this.historyWhiteboard[boardId]) {
                this.historyWhiteboard[boardId] = {};
            }
            this.historyWhiteboard[boardId][pageId] = shapes;
        },

        /**
         * Undo - Remove last shape from current page and add to history
         * Matches WhiteboardStore.handleUndo logic
         */
        undo() {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;

            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;

            const shapes = currentPage.shapes;
            if (shapes.length > 0) {
                const lastShape = shapes[shapes.length - 1];

                // Deselect any selected shape to hide context menu and handles
                this.deselectText();

                // Remove last shape
                const newShapes = shapes.slice(0, -1);
                currentPage.shapes = newShapes;
                this.storage.saveToLocalStorage();

                // Add to history for this page
                const pageHistory = this.getPageHistory(boardId, board.currentPageId);
                this.setHistoryWhiteboard(boardId, board.currentPageId, [
                    ...pageHistory,
                    lastShape
                ]);

                // Re-render canvas
                this.redrawCanvas();
                
                // Update button states
                this.updateUndoRedoButtons();
            }
        },

        /**
         * Redo - Restore last shape from history
         * Matches WhiteboardStore.handleRedo logic
         */
        redo() {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;

            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;

            const pageHistory = this.getPageHistory(boardId, board.currentPageId);
            if (pageHistory.length > 0) {
                const shapeToRestore = pageHistory[pageHistory.length - 1];

                // Deselect any selected shape to hide context menu and handles
                this.deselectText();

                // Add shape back
                currentPage.shapes.push(shapeToRestore);
                this.storage.saveToLocalStorage();

                // Remove from history for this page
                this.setHistoryWhiteboard(
                    boardId,
                    board.currentPageId,
                    pageHistory.slice(0, -1)
                );

                // Re-render canvas
                this.redrawCanvas();
                
                // Update button states
                this.updateUndoRedoButtons();
            }
        },

        /**
         * Check if undo is available
         * Matches WhiteboardStore.canUndo logic
         * @returns {boolean}
         */
        canUndo() {
            if (!this.activeBoard) return false;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return false;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return false;
            
            // Undo is available only if there is at least one shape
            return currentPage.shapes.length > 0;
        },

        /**
         * Check if redo is available
         * Matches WhiteboardStore.canRedo logic
         * @returns {boolean}
         */
        canRedo() {
            if (!this.activeBoard) return false;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return false;
            
            const pageHistory = this.getPageHistory(boardId, board.currentPageId);
            // Redo is available only if there is at least one item in history
            return pageHistory.length > 0;
        },

        /**
         * Update undo/redo button states
         */
        updateUndoRedoButtons() {
            if (!this.modal) return;
            
            const undoButtons = this.modal.querySelectorAll('button[data-action="undo"]');
            const redoButtons = this.modal.querySelectorAll('button[data-action="redo"]');
            
            const canUndoNow = this.canUndo();
            const canRedoNow = this.canRedo();
            
            undoButtons.forEach(btn => {
                btn.disabled = !canUndoNow;
                btn.style.opacity = canUndoNow ? '1' : '0.5';
                btn.style.cursor = canUndoNow ? 'pointer' : 'not-allowed';
            });
            
            redoButtons.forEach(btn => {
                btn.disabled = !canRedoNow;
                btn.style.opacity = canRedoNow ? '1' : '0.5';
                btn.style.cursor = canRedoNow ? 'pointer' : 'not-allowed';
            });
        }
        
    };
    
})();
