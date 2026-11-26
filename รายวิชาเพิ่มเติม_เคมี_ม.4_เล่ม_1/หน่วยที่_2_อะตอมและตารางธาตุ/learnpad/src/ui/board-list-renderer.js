/**
 * LearnPad Board List Renderer
 * Shared rendering component for displaying board lists in TOC and Import modals
 * 
 * Provides consistent UI for:
 * - Grouping boards by slide
 * - Rendering board cards with folder thumbnails
 * - Pagination
 * - Search filtering
 * 
 * Usage:
 * const renderer = new LearnpadBoardListRenderer({
 *     boards: [...],
 *     onCardClick: (board) => {},
 *     onCheckboxChange: (boardId, checked) => {},
 *     selectedBoards: new Set([...]),
 *     searchText: '',
 *     currentLanguage: 'th'
 * });
 * renderer.render(containerElement);
 */

(function(window) {
    'use strict';

    class LearnpadBoardListRenderer {
        /**
         * @param {Object} options
         * @param {Array} options.boards - Array of board objects
         * @param {Function} options.onCardClick - Callback when card is clicked (board, event)
         * @param {Function} options.onCheckboxChange - Callback when checkbox is changed (boardId, checked)
         * @param {Set|Array} options.selectedBoards - Set or Array of selected board IDs
         * @param {string} options.searchText - Current search text for filtering
         * @param {string} options.currentLanguage - Current language ('th' or 'en')
         * @param {number} options.itemsPerPage - Items per page for pagination (default: 4)
         * @param {boolean} options.useCurrentDate - If true, show current date instead of board.timestamp (for import preview)
         */
        constructor(options) {
            this.boards = options.boards || [];
            this.onCardClick = options.onCardClick || (() => {});
            this.onCheckboxChange = options.onCheckboxChange || (() => {});
            this.onPageChange = options.onPageChange || (() => {});
            this.selectedBoards = options.selectedBoards instanceof Set 
                ? options.selectedBoards 
                : new Set(options.selectedBoards || []);
            this.searchText = options.searchText || '';
            this.currentLanguage = options.currentLanguage || 'th';
            this.itemsPerPage = options.itemsPerPage || 4;
            this.useCurrentDate = options.useCurrentDate || false; // Import modal uses current date
            
            // Pagination state (per group) - use external state if provided
            this.pageByGroup = options.pageByGroup || {};
            
            // Store container reference for re-rendering during pagination
            this.container = null;
            
            // Labels function (for i18n)
            // Use parent's getLabels or fallback to shared function with English defaults
            this.getLabels = options.getLabels || (() => {
                if (window.LearnpadLabels?.getLabels) {
                    return window.LearnpadLabels.getLabels('en'); // Default to English fallback
                }
                // Ultimate fallback if shared function not available
                return {
                    slide: 'Slide',
                    pages: 'pages',
                    items: 'items',
                    ungrouped: 'Ungrouped',
                    noResults: 'No results found',
                    emptyState: 'No LearnPad boards yet'
                };
            });
        }

        /**
         * Main render method
         * @param {HTMLElement} container - Container element to render into
         */
        render(container) {
            if (!container) return;
            
            // Store container reference for pagination re-rendering
            this.container = container;

            // Clear existing content
            container.innerHTML = '';

            // Filter by search
            const filteredBoards = this.filterBoardsBySearch(this.boards);

            // If no results
            if (filteredBoards.length === 0) {
                if (this.searchText.trim()) {
                    this.renderNotFoundState(container);
                } else {
                    this.renderEmptyState(container);
                }
                return;
            }

            // Group by slide
            const grouped = this.groupBoardsBySlide(filteredBoards);

            // Sort by slide index
            const sortedGroups = Object.entries(grouped).sort(([keyA], [keyB]) => {
                return this.getSlideIndex(keyA) - this.getSlideIndex(keyB);
            });

            // Render each group
            sortedGroups.forEach(([slideKey, boards]) => {
                const groupElement = this.createGroupElement(slideKey, boards);
                container.appendChild(groupElement);
            });
        }

        /**
         * Filter boards by search text
         * @param {Array} boards
         * @returns {Array}
         */
        filterBoardsBySearch(boards) {
            if (!this.searchText || !this.searchText.trim()) {
                return boards;
            }

            const searchLower = this.searchText.toLowerCase().trim();

            return boards.filter(board => {
                const boardName = board.whiteboardName || board.boardNameList?.[0] || '';
                return boardName.toLowerCase().includes(searchLower);
            });
        }

        /**
         * Group boards by slide
         * @param {Array} boards
         * @returns {Object}
         */
        groupBoardsBySlide(boards) {
            const grouped = {};

            boards.forEach(board => {
                const slideKey = board.keyPage || '_ungrouped';
                if (!grouped[slideKey]) {
                    grouped[slideKey] = [];
                }
                grouped[slideKey].push(board);
            });

            return grouped;
        }

        /**
         * Create group element (collapsible section)
         * @param {string} slideKey
         * @param {Array} boards
         * @returns {HTMLElement}
         */
        createGroupElement(slideKey, boards) {
            const group = document.createElement('div');
            group.className = 'learnpad-board-group';
            Object.assign(group.style, {
                marginBottom: '4px',
                border: 'none',
                borderRadius: '0',
                overflow: 'visible'
            });

            // Header
            const header = this.createGroupHeader(slideKey, boards);
            group.appendChild(header);

            // Body
            const body = this.createGroupBody(slideKey, boards);
            group.appendChild(body);

            return group;
        }

        /**
         * Create group header
         * @param {string} slideKey
         * @param {Array} boards
         * @returns {HTMLElement}
         */
        createGroupHeader(slideKey, boards) {
            const header = document.createElement('div');
            header.className = 'learnpad-board-group-header';
            Object.assign(header.style, {
                padding: '4px 0',
                backgroundColor: 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                userSelect: 'none'
            });

            // Left: Slide pill + count
            const left = document.createElement('div');
            left.style.display = 'flex';
            left.style.alignItems = 'center';
            left.style.gap = '8px';

            // Slide pill
            const slidePill = document.createElement('div');
            slidePill.textContent = this.getSlideName(slideKey);
            Object.assign(slidePill.style, {
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#F99D34',
                color: '#FFFFFF',
                fontSize: '14px',
                fontWeight: '700',
                borderRadius: '999px',
                width: '106px',
                height: '32px',
                lineHeight: '1.2',
                letterSpacing: '0.5px'
            });
            left.appendChild(slidePill);

            // Count
            const count = document.createElement('span');
            count.textContent = `${boards.length} ${this.getLabels().items}`;
            Object.assign(count.style, {
                color: '#5C5E70',
                fontSize: '14px',
                fontWeight: '400'
            });
            left.appendChild(count);

            header.appendChild(left);

            // Right: Collapse icon
            const icon = document.createElement('img');
            icon.src = './learnpad/images/assets-in-whiteboard.svg';
            icon.width = 40;
            icon.height = 40;
            icon.alt = 'collapse';
            icon.style.transition = 'transform 0.2s';
            icon.style.cursor = 'pointer';
            header.appendChild(icon);

            // Toggle collapse - ONLY on icon click
            icon.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent bubbling
                const bodyElement = header.nextElementSibling;
                if (bodyElement) {
                    const isExpanded = bodyElement.style.display !== 'none';
                    bodyElement.style.display = isExpanded ? 'none' : 'block';
                    icon.src = isExpanded
                        ? './learnpad/images/assets-out-whiteboard.svg'
                        : './learnpad/images/assets-in-whiteboard.svg';
                }
            });

            return header;
        }

        /**
         * Create group body
         * @param {string} slideKey
         * @param {Array} boards
         * @returns {HTMLElement}
         */
        createGroupBody(slideKey, boards) {
            const body = document.createElement('div');
            body.className = 'learnpad-board-group-body';
            Object.assign(body.style, {
                padding: '16px',
                backgroundColor: '#fff'
            });

            // Pagination
            const currentPage = this.pageByGroup[slideKey] || 1;
            const totalPages = Math.ceil(boards.length / this.itemsPerPage);
            const start = (currentPage - 1) * this.itemsPerPage;
            const end = start + this.itemsPerPage;
            const pagedBoards = boards.slice(start, end);

            // Cards grid
            const grid = this.createCardsGrid(pagedBoards, slideKey);
            body.appendChild(grid);

            // Pagination
            if (totalPages > 1) {
                const pagination = this.createPagination(slideKey, currentPage, totalPages, boards);
                body.appendChild(pagination);
            }

            return body;
        }

        /**
         * Create cards grid
         * @param {Array} boards
         * @param {string} slideKey
         * @returns {HTMLElement}
         */
        createCardsGrid(boards, slideKey) {
            const grid = document.createElement('div');
            // Add fullscreen class if itemsPerPage is 8
            const isFullscreen = this.itemsPerPage === 8;
            grid.className = isFullscreen ? 'learnpad-board-cards-grid fullscreen-grid' : 'learnpad-board-cards-grid';
            // CRITICAL: Don't use inline styles - let CSS handle responsive grid
            // Only set marginBottom for spacing between groups
            grid.style.marginBottom = '16px';

            boards.forEach(board => {
                const card = this.createBoardCard(board, slideKey);
                grid.appendChild(card);
            });

            return grid;
        }

        /**
         * Create board card
         * @param {Object} board
         * @param {string} slideKey
         * @returns {HTMLElement}
         */
        createBoardCard(board, slideKey) {
            // Card
            const card = document.createElement('div');
            card.className = 'learnpad-board-card';
            Object.assign(card.style, {
                background: '#fff',
                borderRadius: '8px',
                overflow: 'hidden',
                cursor: 'pointer',
                transition: 'all 0.2s',
                border: '1px solid #f0f0f0', // Normal solid border
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                position: 'relative'
            });

            // Hover effect - lift animation with larger shadow
            card.addEventListener('mouseenter', () => {
                card.style.transform = 'translateY(-2px)'; // Lift card slightly
                card.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)'; // Larger shadow on hover
            });
            card.addEventListener('mouseleave', () => {
                card.style.transform = 'translateY(0)'; // Reset position
                card.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)'; // Reset shadow
            });

            // Checkbox wrapper - at card level, inside border
            const checkboxWrapper = document.createElement('div');
            checkboxWrapper.className = 'learnpad-checkbox-wrapper';
            Object.assign(checkboxWrapper.style, {
                position: 'absolute',
                top: '20px',
                left: '20px',
                zIndex: '20',
                background: 'rgba(255, 255, 255, 0.95)',
                padding: '2px',
                borderRadius: '4px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            });

            // Checkbox
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'learnpad-board-checkbox';
            checkbox.dataset.boardId = board.boardId;
            // Check if board is in selectedBoards array
            checkbox.checked = this.selectedBoards && Array.isArray(this.selectedBoards) 
                ? this.selectedBoards.includes(board.boardId) 
                : false;
            Object.assign(checkbox.style, {
                width: '18px',
                height: '18px',
                cursor: 'pointer',
                margin: '0',
                accentColor: '#1890ff',
                appearance: 'checkbox',
                WebkitAppearance: 'checkbox',
                pointerEvents: 'auto'
            });

            // Don't manually toggle - let browser handle it, just call callback
            checkbox.addEventListener('change', (e) => {
                e.stopPropagation();
                this.onCheckboxChange(board.boardId, checkbox.checked);
            });

            // CRITICAL: Prevent click events from bubbling to card
            checkboxWrapper.addEventListener('click', (e) => {
                e.stopPropagation();
            });
            
            checkboxWrapper.addEventListener('mousedown', (e) => {
                e.stopPropagation();
            });
            
            checkboxWrapper.addEventListener('mouseup', (e) => {
                e.stopPropagation();
            });

            checkboxWrapper.appendChild(checkbox);
            card.appendChild(checkboxWrapper);

            card.addEventListener('click', (e) => {
                if (!e.target.closest('.learnpad-board-checkbox')) {
                    this.onCardClick(board, slideKey);
                }
            });

            // Thumbnail
            const thumbnail = this.createCardThumbnail();
            card.appendChild(thumbnail);

            // Info
            const info = this.createCardInfo(board);
            card.appendChild(info);

            return card;
        }

        /**
         * Create card thumbnail (folder icon) - matches aksorn-tool design
         * @returns {HTMLElement}
         */
        createCardThumbnail() {
            const thumbnail = document.createElement('div');
            thumbnail.className = 'whiteboard-card-thumbnail';
            Object.assign(thumbnail.style, {
                width: '100%',
                height: '132px',
                padding: '12px 12px 8px',
                background: '#fff',
                position: 'relative'
            });

            // Inner box with dashed border - มี margin auto เพื่อสร้าง spacing
            const innerBox = document.createElement('div');
            Object.assign(innerBox.style, {
                position: 'relative',
                height: '100%',
                margin: '0 auto',
                overflow: 'hidden',
                borderRadius: '4px',
                background: '#FFECD6',
                border: '2px dashed #FFD8A8' // Dashed border อยู่ที่ innerBox
            });

            // Overlay with white semi-transparent background
            const overlay = document.createElement('div');
            Object.assign(overlay.style, {
                position: 'absolute',
                inset: '0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                background: 'rgba(255, 255, 255, 0.6)',
                margin: '0 auto'
            });

            // Folder icon
            const icon = document.createElement('img');
            icon.src = './learnpad/images/assets-folder-board.svg';
            icon.alt = 'folder';
            icon.width = 36;
            icon.height = 40;
            
            overlay.appendChild(icon);
            innerBox.appendChild(overlay);
            thumbnail.appendChild(innerBox);

            return thumbnail;
        }

        /**
         * Create card info section - matches aksorn-tool design
         * @param {Object} board
         * @returns {HTMLElement}
         */
        createCardInfo(board) {
            const info = document.createElement('div');
            Object.assign(info.style, {
                padding: '8px 16px 16px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
            });

            // Page count pill (Card.Meta title style)
            const pageCount = board.pageOrder?.length || Object.keys(board.pages || {}).length;
            const pagePill = document.createElement('div');
            pagePill.textContent = `${pageCount} ${this.getLabels().pages}`;
            Object.assign(pagePill.style, {
                display: 'inline-block',
                background: '#FFE7BA', // สีเข้มขึ้น
                color: '#D46B08', // สีส้มเข้ม
                fontSize: '14px',
                fontWeight: 'bold', // ตัวหนา
                padding: '4px 12px',
                borderRadius: '16px',
                marginBottom: '0',
                alignSelf: 'flex-start'
            });
            info.appendChild(pagePill);

            // Board name with folder icon
            const nameContainer = document.createElement('div');
            Object.assign(nameContainer.style, {
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '4px'
            });

            const folderIcon = document.createElement('img');
            folderIcon.src = './learnpad/images/assets-folder-board.svg';
            folderIcon.alt = 'folder';
            folderIcon.width = 16;
            folderIcon.height = 16;
            nameContainer.appendChild(folderIcon);

            const name = document.createElement('span');
            name.textContent = board.whiteboardName || board.boardNameList?.[0] || 'Untitled Board';
            Object.assign(name.style, {
                fontSize: '14px',
                fontWeight: '600',
                color: '#222',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: '1'
            });
            nameContainer.appendChild(name);
            info.appendChild(nameContainer);

            // Timestamp with calendar icon
            const timestampContainer = document.createElement('div');
            Object.assign(timestampContainer.style, {
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
            });

            const calendarIcon = document.createElement('img');
            calendarIcon.src = './learnpad/images/assets-calendar-whiteboard.svg';
            calendarIcon.alt = 'calendar';
            calendarIcon.width = 14;
            calendarIcon.height = 14;
            Object.assign(calendarIcon.style, {
                flexShrink: '0',
                verticalAlign: 'middle'
            });
            timestampContainer.appendChild(calendarIcon);

            const timestamp = document.createElement('span');
            // Use current date for import preview, or original board.timestamp for TOC
            const timestampValue = this.useCurrentDate ? Date.now() : board.timestamp;
            timestamp.textContent = this.formatTimestamp(timestampValue);
            Object.assign(timestamp.style, {
                color: '#999',
                fontSize: '12px'
            });
            timestampContainer.appendChild(timestamp);
            info.appendChild(timestampContainer);

            return info;
        }

        /**
         * Format timestamp with language support
         * @param {number} ts - Timestamp
         * @param {object} options - Format options
         * @param {string} options.format - 'thai' (default) or 'numeric'
         * @returns {string}
         * 
         * Thai: "6 ม.ค. 2569 11.33 น." (Buddhist year, Thai month abbr, with "น.")
         * English: "Jan 6, 2026 11:33" (Christian year, English month abbr, no "น.")
         */
        formatTimestamp(ts, options = {}) {
            if (!ts) return 'N/A';
            
            const format = options.format || 'thai';
            const date = new Date(ts);
            const day = date.getDate();
            const hours = date.getHours().toString().padStart(2, '0');
            const minutes = date.getMinutes().toString().padStart(2, '0');
            
            if (format === 'numeric') {
                // Numeric format: 30/12/2568 10:06 (Thai uses BE year)
                const year = this.currentLanguage === 'th' ? date.getFullYear() + 543 : date.getFullYear();
                const month = date.getMonth() + 1;
                return `${day}/${month}/${year} ${hours}:${minutes}`;
            }
            
            // Default format with language support
            if (this.currentLanguage === 'en') {
                // English: "Jan 6, 2026 11:33" (CE year, no "น.")
                const monthsEn = [
                    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
                ];
                const month = monthsEn[date.getMonth()];
                const year = date.getFullYear(); // CE year
                return `${month} ${day}, ${year} ${hours}:${minutes}`;
            } else {
                // Thai: "6 ม.ค. 2569 11.33 น." (BE year, Thai month abbr, with "น.")
                const monthsTh = [
                    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
                    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
                ];
                const month = monthsTh[date.getMonth()];
                const buddhistYear = date.getFullYear() + 543; // BE year
                return `${day} ${month} ${buddhistYear} ${hours}.${minutes} น.`;
            }
        }

        /**
         * Create pagination controls
         * @param {string} slideKey
         * @param {number} currentPage
         * @param {number} totalPages
         * @param {Array} allBoards - All boards in this group (for re-rendering)
         * @returns {HTMLElement}
         */
        createPagination(slideKey, currentPage, totalPages, allBoards) {
            const pagination = document.createElement('div');
            Object.assign(pagination.style, {
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
                marginTop: '12px'
            });

            // Previous button
            const prevBtn = document.createElement('button');
            prevBtn.textContent = '‹';
            prevBtn.disabled = currentPage === 1;
            Object.assign(prevBtn.style, {
                padding: '6px 12px',
                border: '1px solid #d9d9d9',
                borderRadius: '4px',
                background: currentPage === 1 ? '#f5f5f5' : 'white',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                fontSize: '16px'
            });

            prevBtn.addEventListener('click', () => {
                if (currentPage > 1) {
                    this.onPageChange(slideKey, currentPage - 1);
                    // Re-render to show new page
                    this.render(this.container);
                }
            });

            pagination.appendChild(prevBtn);

            // Page info
            const pageInfo = document.createElement('span');
            pageInfo.textContent = `${currentPage} / ${totalPages}`;
            pageInfo.style.fontSize = '14px';
            pageInfo.style.color = '#666';
            pagination.appendChild(pageInfo);

            // Next button
            const nextBtn = document.createElement('button');
            nextBtn.textContent = '›';
            nextBtn.disabled = currentPage === totalPages;
            Object.assign(nextBtn.style, {
                padding: '6px 12px',
                border: '1px solid #d9d9d9',
                borderRadius: '4px',
                background: currentPage === totalPages ? '#f5f5f5' : 'white',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                fontSize: '16px'
            });

            nextBtn.addEventListener('click', () => {
                if (currentPage < totalPages) {
                    this.onPageChange(slideKey, currentPage + 1);
                    // Re-render to show new page
                    this.render(this.container);
                }
            });

            pagination.appendChild(nextBtn);

            return pagination;
        }

        /**
         * Render not found state
         * @param {HTMLElement} container
         */
        renderNotFoundState(container) {
            const notFound = document.createElement('div');
            Object.assign(notFound.style, {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '60px 20px',
                color: '#999',
                fontSize: '16px'
            });

            const text = document.createElement('div');
            text.textContent = this.getLabels().noResults || 'No results found';
            notFound.appendChild(text);

            container.appendChild(notFound);
        }

        /**
         * Render empty state
         * @param {HTMLElement} container
         */
        renderEmptyState(container) {
            const empty = document.createElement('div');
            Object.assign(empty.style, {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '60px 20px',
                color: '#999',
                fontSize: '16px'
            });

            const icon = document.createElement('div');
            icon.innerHTML = '📋';
            icon.style.fontSize = '48px';
            icon.style.marginBottom = '16px';
            empty.appendChild(icon);

            const text = document.createElement('div');
            text.textContent = this.getLabels().emptyState || 'No LearnPad boards yet';
            empty.appendChild(text);

            container.appendChild(empty);
        }

        /**
         * Update all checkboxes state based on selectedBoards array
         * @param {Array} selectedBoards - Array of selected board IDs
         */
        updateCheckboxes(selectedBoards) {
            this.selectedBoards = selectedBoards;
            // CRITICAL: Query checkboxes within the rendered container only
            // Don't use document.querySelectorAll to avoid conflicts with other modals
            const checkboxes = this.container 
                ? this.container.querySelectorAll('.learnpad-board-checkbox')
                : document.querySelectorAll('.learnpad-board-checkbox');
            
            checkboxes.forEach(checkbox => {
                const boardId = checkbox.dataset.boardId;
                if (boardId) {
                    checkbox.checked = selectedBoards.includes(boardId);
                }
            });
        }

        // ==================== Helper Methods ====================

        /**
         * Get slide name from key
         * @param {string} slideKey
         * @returns {string}
         */
        getSlideName(slideKey) {
            const labels = this.getLabels();
            if (!slideKey || slideKey === '_ungrouped') {
                return labels.ungrouped;
            }
            const slideIndex = this.getSlideIndex(slideKey);
            return `${labels.slide} ${slideIndex}`;
        }

        /**
         * Get slide index from key
         * @param {string} slideKey
         * @returns {number}
         */
        getSlideIndex(slideKey) {
            if (!slideKey || slideKey === '_ungrouped') return 999999;
            const match = slideKey.match(/\d+/);
            return match ? parseInt(match[0]) : 999999;
        }

        /**
         * Update selected boards
         * @param {Set|Array} selectedBoards
         */
        updateSelectedBoards(selectedBoards) {
            this.selectedBoards = selectedBoards instanceof Set 
                ? selectedBoards 
                : new Set(selectedBoards || []);
        }

        /**
         * Update search text
         * @param {string} searchText
         */
        updateSearchText(searchText) {
            this.searchText = searchText || '';
        }

        /**
         * Reset pagination
         */
        /**
         * Reset pagination
         */
        resetPagination() {
            this.pageByGroup = {};
        }
    }

    // Export to window
    window.LearnpadBoardListRenderer = LearnpadBoardListRenderer;

})(window);
