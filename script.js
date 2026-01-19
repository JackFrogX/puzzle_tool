class LevelEditor {
    constructor() {
        this.state = {
            cellSize: 40,
            mode: 'paint', // 'paint', 'shape', 'erase'
            selectedColor: '#ef4444',
            columns: [], // Array of Arrays. [[board1, board2], [board3]]
            inventory: { rows: 3, cols: 8, grid: [], doors: [] },
            isDragging: false, // New state for drag tracking
            rowLinks: {}, // { [levelIndex:number]: true }
            doorDraft: null, // { type, colIndex, boardIndex, r0, c0, r1, c1 }
            timeLimit: 5,
            isInfiniteTime: false,
            level: 1
        };

        this.initDOM();
        this.bindEvents();
        this.initInventory();

        // Initialize with one column and one board
        this.state.columns.push([]); // Create first column
        this.addBoard(0); // Add first board to first column (this calls renderBoards)
        this.updateToolHints(this.state.mode);
    }

    initDOM() {
        // Elements
        this.el = {
            boardsContainer: document.getElementById('boards-container'),
            workspace: document.querySelector('.workspace'),
            inventoryGrid: document.getElementById('inventory-grid'),
            cellSizeInput: document.getElementById('cellSize'),
            toolBtns: document.querySelectorAll('.tool-btn'),
            colors: document.querySelectorAll('.color-swatch'),
            addColumnBtn: document.getElementById('addColumnBtn'), // New
            addBoardBtn: document.getElementById('addBoardBtn'),
            exportBtn: document.getElementById('exportBtn'),
            importBtn: document.getElementById('importBtn'),
            importBtnVisible: document.getElementById('importBtnVisible'),
            invRows: document.getElementById('invRows'),
            invCols: document.getElementById('invCols'),
            updateInvBtn: document.getElementById('updateInvBtn'),
            paletteSection: document.getElementById('palette'),
            toolHints: document.getElementById('tool-hints'),
            timeLimitInput: document.getElementById('timeLimit'),
            isInfiniteTimeInput: document.getElementById('isInfiniteTime'),
            levelInput: document.getElementById('levelNumber'),
            newLevelBtn: document.getElementById('newLevelBtn'),
            keyCheckbox: document.getElementById('keyCheckbox'),
            colorPickerModal: document.getElementById('colorPickerModal'),
            colorPickerPalette: document.getElementById('colorPickerPalette'),
            closeColorPickerBtn: document.getElementById('closeColorPickerBtn'),
            clearBoardLockBtn: document.getElementById('clearBoardLockBtn'),
            selectLayerColorBtn: document.getElementById('selectLayerColorBtn'),
            layerColorPreview: document.getElementById('layerColorPreview')
        };
    }

    bindEvents() {
        // Global Mouse Up to stop dragging
        document.addEventListener('mouseup', () => {
            if (this.handleGlobalMouseUp) this.handleGlobalMouseUp();
            else this.state.isDragging = false; // Fallback if method not ready
        });

        window.addEventListener('resize', () => {
            this.renderRowLinks();
        });

        if (this.el.workspace) {
            this.el.workspace.addEventListener('scroll', () => {
                this.renderRowLinks();
            });
        }

        // Global Config
        this.el.levelInput.addEventListener('change', (e) => {
            let val = parseInt(e.target.value);
            if (isNaN(val) || val < 1) {
                val = 1;
                e.target.value = 1;
            }
            this.state.level = val;
        });

        this.el.cellSizeInput.addEventListener('change', (e) => {
            this.state.cellSize = parseInt(e.target.value);
            this.renderAll();
        });

        this.el.timeLimitInput.addEventListener('change', (e) => {
            let val = parseFloat(e.target.value);
            if (!this.state.isInfiniteTime && (isNaN(val) || val <= 0)) {
                val = 0.5;
                e.target.value = 0.5;
            }
            this.state.timeLimit = val;
        });

        this.el.isInfiniteTimeInput.addEventListener('change', (e) => {
            this.state.isInfiniteTime = e.target.checked;
            this.el.timeLimitInput.disabled = this.state.isInfiniteTime;

            if (this.state.isInfiniteTime) {
                this.state.timeLimit = 0;
                this.el.timeLimitInput.value = 0;
            } else {
                if (this.state.timeLimit <= 0) {
                    this.state.timeLimit = 5; // Default to 5 minutes
                    this.el.timeLimitInput.value = 5;
                }
            }
        });

        this.el.closeColorPickerBtn.onclick = () => {
            this.el.colorPickerModal.style.display = 'none';
        };

        this.el.newLevelBtn.addEventListener('click', () => {
            if (confirm('Bạn có chắc chắn muốn sang màn mới không? Toàn bộ dữ liệu hiện tại sẽ bị xóa.')) {
                this.createNewLevel();
            }
        });

        // Tools
        this.el.toolBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.setMode(btn.dataset.mode);
                this.el.toolBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // Colors
        this.el.paletteSection.addEventListener('click', (e) => {
            if (e.target.classList.contains('color-swatch')) {
                this.setColor(e.target.dataset.color);
                // this.el.colors.forEach(c => c.classList.remove('active')); // Note: this query might need refresh if dynamic
                // Better: just remove from all children
                Array.from(this.el.paletteSection.children).forEach(c => c.classList.remove('active'));
                e.target.classList.add('active');
            }
        });

        // Actions
        // Replace Add Column logic with Toggle
        const toggle = document.getElementById('twoColumnsToggle');
        toggle.addEventListener('change', (e) => {
            this.setColumnCount(e.target.checked ? 2 : 1);
        });

        // Initialize state check
        if (this.state.columns.length > 1) {
            toggle.checked = true;
        }

        // this.el.addBoardBtn.addEventListener('click', () => {
        //     // Add to the LAST column by default for now
        //     if (this.state.columns.length === 0) this.addColumn();
        //     this.addBoard(this.state.columns.length - 1);
        // });

        this.el.updateInvBtn.addEventListener('click', () => {
            const rows = parseInt(this.el.invRows.value);
            const cols = parseInt(this.el.invCols.value);
            this.resizeInventory(rows, cols);
        });

        this.el.exportBtn.addEventListener('click', () => this.exportData());

        this.el.importBtnVisible.addEventListener('click', () => {
            this.el.importBtn.click();
        });

        this.el.importBtn.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.importData(file);
            }
        });
    }

    setMode(mode) {
        this.state.mode = mode;
        console.log('Chế độ được đặt thành:', mode);
        this.updateToolHints(mode);
    }

    updateToolHints(mode) {
        if (!this.el.toolHints) return;

        const hints = {
            'paint': '🖱️ <b>Chuột trái:</b> Vẽ mảnh ghép<br>🖱️ <b>Chuột phải:</b> Xóa mảnh',
            'shape': '🖱️ <b>Chuột trái:</b> Bật ô<br>🖱️ <b>Chuột phải:</b> Tắt ô',
            'door': '🖱️ <b>Chuột trái:</b> Kéo để tạo cửa<br>🖱️ <b>Chuột phải:</b> Xóa cửa'
        };

        if (hints[mode]) {
            this.el.toolHints.innerHTML = hints[mode];
            this.el.toolHints.style.display = 'block';
        } else {
            this.el.toolHints.style.display = 'none';
        }
    }

    setColor(color) {
        this.state.selectedColor = color;
        this.setMode('paint'); // Auto switch to paint
        // Update UI tools
        this.el.toolBtns.forEach(b => b.classList.remove('active'));
        document.querySelector('[data-mode="paint"]').classList.add('active');
    }

    // --- Inventory Logic ---
    initInventory() {
        // Initialize empty grid data
        this.resizeInventory(3, 8, false);
    }

    resizeInventory(rows, cols, retainData = true) {
        // Simple resize: destructive for now if shrinking, try to keep if growing?
        // Let's just reset for MVP simplification or copy over.
        // For now: Clean slate or rudimentary copy.
        const newGrid = [];
        for (let r = 0; r < rows; r++) {
            const rowArr = [];
            for (let c = 0; c < cols; c++) {
                // If existing
                if (retainData && this.state.inventory.grid[r] && this.state.inventory.grid[r][c]) {
                    rowArr.push(this.state.inventory.grid[r][c]);
                } else {
                    rowArr.push({ color: null, active: true }); // Inventory always active shape
                }
            }
            newGrid.push(rowArr);
        }

        const existingDoors = (retainData && this.state.inventory && Array.isArray(this.state.inventory.doors))
            ? this.state.inventory.doors
            : [];

        const prunedDoors = existingDoors.filter(d => {
            if (!d) return false;
            const r0 = d.r;
            const c0 = d.c;
            const h = d.h;
            const w = d.w;
            if (![r0, c0, h, w].every(Number.isFinite)) return false;
            return r0 >= 0 && c0 >= 0 && (r0 + h) <= rows && (c0 + w) <= cols;
        });

        this.state.inventory = { rows, cols, grid: newGrid, doors: prunedDoors };
        this.renderGrid(this.el.inventoryGrid, this.state.inventory.grid, 'inventory', 0, 0);
    }

    // --- Board/Column Logic ---
    // --- Board/Column Logic ---
    setColumnCount(count) {
        const currentCount = this.state.columns.length;
        if (count > currentCount) {
            // Add columns
            for (let i = currentCount; i < count; i++) {
                this.state.columns.push([]); // Empty stack

                // Copy logic: If multiple columns, usually we copy from 1st column (index 0)
                if (this.state.columns.length > 1 && this.state.columns[0].length > 0) {
                    const sourceCol = this.state.columns[0];
                    sourceCol.forEach(sourceBoard => {
                        this.addBoard(i, sourceBoard);
                    });
                } else {
                    this.addBoard(i); // Fallback default
                }
            }
        } else if (count < currentCount) {
            // Remove columns from end
            this.state.columns.length = count;
        }

        if (this.state.columns.length < 2) {
            this.state.rowLinks = {};
        } else {
            this.pruneRowLinks();
        }
        this.renderBoards();
    }

    addBoard(colIndex, sourceBoard = null) {
        if (colIndex < 0 || colIndex >= this.state.columns.length) return;

        const id = Date.now() + Math.random();

        let rows = 5;
        let cols = 5;
        let grid = [];

        // Determine source for shape
        let templateGrid = null;

        // Priority 1: Explicit source (from Column Copy)
        if (sourceBoard) {
            rows = sourceBoard.rows;
            cols = sourceBoard.cols;
            templateGrid = sourceBoard.grid;
        }
        // Priority 2: Board below (from Add Level)
        else if (this.state.columns[colIndex].length > 0) {
            const boardBelow = this.state.columns[colIndex][this.state.columns[colIndex].length - 1];
            rows = boardBelow.rows;
            cols = boardBelow.cols;
            templateGrid = boardBelow.grid;
        }
        // Priority 3: If Empty Column (e.g. C1), Copy from C0-L0
        else if (this.state.columns.length > 0 && this.state.columns[0].length > 0) {
            const c0l0 = this.state.columns[0][0];
            rows = c0l0.rows;
            cols = c0l0.cols;
            templateGrid = c0l0.grid;
        }

        // Generate Grid
        for (let r = 0; r < rows; r++) {
            const row = [];
            for (let c = 0; c < cols; c++) {
                // Default props
                let isActive = true;

                // Copy active state if template exists
                if (templateGrid && templateGrid[r] && templateGrid[r][c]) {
                    isActive = templateGrid[r][c].active;
                }

                row.push({ color: null, active: isActive });
            }
            grid.push(row);
        }

        this.state.columns[colIndex].push({ id, rows, cols, grid, doors: [], lockColor: null });
        this.renderBoards();
    }

    removeBoard(colIndex, boardIndex) {
        this.state.columns[colIndex].splice(boardIndex, 1);

        // Check if this column is now empty and we have 2 columns
        if (this.state.columns[colIndex].length === 0 && this.state.columns.length === 2) {
            // Determine which column has content
            const otherColIndex = colIndex === 0 ? 1 : 0;
            const otherCol = this.state.columns[otherColIndex];

            if (otherCol.length > 0) {
                // Keep only the column with content as column 0
                this.state.columns = [otherCol];

                // Update toggle to unchecked
                const toggle = document.getElementById('twoColumnsToggle');
                if (toggle) toggle.checked = false;
            } else {
                // Both columns empty, just remove the empty one
                this.state.columns.splice(colIndex, 1);
            }
        }

        this.renderBoards();
    }

    // --- Rendering ---
    renderAll() {
        this.renderBoards();
        this.renderGrid(this.el.inventoryGrid, this.state.inventory.grid, 'inventory', 0, 0);
    }

    renderBoards() {
        this.el.boardsContainer.innerHTML = '';

        const rowLinksOverlay = document.createElement('div');
        rowLinksOverlay.className = 'row-links-overlay';

        this.state.columns.forEach((column, colIndex) => {
            const colDiv = document.createElement('div');
            colDiv.className = 'board-column';

            column.forEach((board, boardIndex) => {
                const wrapper = document.createElement('div');
                wrapper.className = 'board-container';
                wrapper.dataset.colIndex = String(colIndex);
                wrapper.dataset.boardIndex = String(boardIndex);

                const label = document.createElement('div');
                label.className = 'board-label';
                label.innerText = `L${boardIndex + 1}`;
                wrapper.appendChild(label);

                if (this.state.columns.length === 2 && colIndex === 0) {
                    const otherCol = this.state.columns[1];
                    if (otherCol && otherCol[boardIndex]) {
                        const linkBtn = document.createElement('button');
                        linkBtn.className = 'row-link-btn';
                        if (this.state.rowLinks[boardIndex]) linkBtn.classList.add('active');
                        linkBtn.type = 'button';
                        linkBtn.innerText = '—';
                        linkBtn.title = 'Bật/tắt bảng ngăn cách giữa 2 bảng cùng hàng';
                        linkBtn.onclick = (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (this.state.rowLinks[boardIndex]) delete this.state.rowLinks[boardIndex];
                            else this.state.rowLinks[boardIndex] = true;
                            this.renderBoards();
                        };
                        wrapper.appendChild(linkBtn);
                    }
                }

                // Board Lock UI
                const lockBtn = document.createElement('button');
                lockBtn.className = 'board-lock-btn';
                lockBtn.innerHTML = board.lockColor ? `🔒` : `🔓`;
                if (board.lockColor) {
                    lockBtn.style.color = board.lockColor;
                    lockBtn.style.borderColor = board.lockColor;
                    lockBtn.title = `Bảng bị khóa bằng ổ khóa màu ${board.lockColor}. Click để đổi/xóa.`;
                } else {
                    lockBtn.style.color = '#555';
                    lockBtn.title = 'Bảng không bị khóa. Click để đặt ổ khóa.';
                }

                lockBtn.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.openColorPicker(
                        board.lockColor,
                        (color) => { board.lockColor = color; this.renderBoards(); },
                        () => { board.lockColor = null; this.renderBoards(); },
                        "Chọn màu khóa bảng"
                    );
                };
                wrapper.appendChild(lockBtn);

                const delBtn = document.createElement('div');
                delBtn.className = 'delete-board-btn';
                delBtn.innerText = '🗑️';
                delBtn.onclick = () => this.removeBoard(colIndex, boardIndex);
                wrapper.appendChild(delBtn);

                const gridDiv = document.createElement('div');
                gridDiv.className = 'grid-container';
                this.renderGrid(gridDiv, board.grid, 'board', colIndex, boardIndex);
                wrapper.appendChild(gridDiv);

                if (board.lockColor) {
                    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                    svg.setAttribute("class", "lock-lines-overlay");
                    svg.setAttribute("width", "100%");
                    svg.setAttribute("height", "100%");
                    svg.style.position = "absolute";
                    svg.style.top = "0";
                    svg.style.left = "0";
                    svg.style.pointerEvents = "none";
                    svg.style.zIndex = "15";

                    const line1 = document.createElementNS("http://www.w3.org/2000/svg", "line");
                    line1.setAttribute("x1", "0");
                    line1.setAttribute("y1", "0");
                    line1.setAttribute("x2", "100%");
                    line1.setAttribute("y2", "100%");
                    line1.setAttribute("stroke", board.lockColor);
                    line1.setAttribute("stroke-width", "4");

                    const line2 = document.createElementNS("http://www.w3.org/2000/svg", "line");
                    line2.setAttribute("x1", "100%");
                    line2.setAttribute("y1", "0");
                    line2.setAttribute("x2", "0");
                    line2.setAttribute("y2", "100%");
                    line2.setAttribute("stroke", board.lockColor);
                    line2.setAttribute("stroke-width", "4");

                    svg.appendChild(line1);
                    svg.appendChild(line2);
                    wrapper.appendChild(svg);
                }

                colDiv.appendChild(wrapper);
            });

            // Add "Add Level" Button at top of stack
            const addBtn = document.createElement('button');
            addBtn.className = 'secondary-btn';
            addBtn.style.marginTop = '10px';
            addBtn.style.width = 'fit-content';
            addBtn.innerText = '+ Add Level';
            addBtn.onclick = () => this.addBoard(colIndex);
            colDiv.appendChild(addBtn);

            this.el.boardsContainer.appendChild(colDiv);
        });

        this.el.boardsContainer.appendChild(rowLinksOverlay);
        this.pruneRowLinks();
        this.renderRowLinks();
    }

    pruneRowLinks() {
        if (!this.state.rowLinks) this.state.rowLinks = {};
        if (this.state.columns.length !== 2) {
            this.state.rowLinks = {};
            return;
        }

        const c0 = this.state.columns[0] || [];
        const c1 = this.state.columns[1] || [];

        for (const key of Object.keys(this.state.rowLinks)) {
            const idx = parseInt(key);
            if (!Number.isFinite(idx) || idx < 0 || !c0[idx] || !c1[idx]) {
                delete this.state.rowLinks[key];
            }
        }
    }

    renderRowLinks() {
        if (!this.el || !this.el.boardsContainer) return;
        const overlay = this.el.boardsContainer.querySelector('.row-links-overlay');
        if (!overlay) return;

        overlay.innerHTML = '';

        if (this.state.columns.length !== 2) return;

        const containerRect = this.el.boardsContainer.getBoundingClientRect();

        for (const key of Object.keys(this.state.rowLinks)) {
            if (!this.state.rowLinks[key]) continue;
            const levelIndex = parseInt(key);
            if (!Number.isFinite(levelIndex)) continue;

            const left = this.el.boardsContainer.querySelector(`.board-container[data-col-index="0"][data-board-index="${levelIndex}"]`);
            const right = this.el.boardsContainer.querySelector(`.board-container[data-col-index="1"][data-board-index="${levelIndex}"]`);
            if (!left || !right) continue;

            const leftRect = left.getBoundingClientRect();
            const rightRect = right.getBoundingClientRect();

            const leftCenterY = (leftRect.top + leftRect.bottom) / 2;
            const rightCenterY = (rightRect.top + rightRect.bottom) / 2;
            const y = ((leftCenterY + rightCenterY) / 2) - containerRect.top;

            const x1 = leftRect.right - containerRect.left;
            const x2 = rightRect.left - containerRect.left;
            const width = Math.max(0, x2 - x1);

            const line = document.createElement('div');
            line.className = 'row-link-line';
            line.style.left = `${x1}px`;
            line.style.top = `${y}px`;
            line.style.width = `${width}px`;
            overlay.appendChild(line);
        }
    }

    renderGrid(container, gridData, type, colIndex, boardIndex) {
        container.innerHTML = '';
        const rows = gridData.length;
        const cols = gridData[0].length;

        container.style.gridTemplateColumns = `repeat(${cols}, ${this.state.cellSize}px)`;
        container.style.gridTemplateRows = `repeat(${rows}, ${this.state.cellSize}px)`;

        gridData.forEach((row, r) => {
            row.forEach((cell, c) => {
                const cellDiv = document.createElement('div');
                cellDiv.className = 'cell';
                if (!cell.active) cellDiv.classList.add('disabled');
                // Borders, Locked, Frozen Shadows
                const shadow = this._calculatePieceBorders(cell, gridData, r, c);
                if (shadow) cellDiv.style.boxShadow = shadow;

                if (cell.pConfirmed) cellDiv.classList.add('confirmed');
                if (cell.pLocked) cellDiv.classList.add('locked');
                if (cell.pFrozen) {
                    cellDiv.classList.add('frozen');
                    cellDiv.setAttribute('data-freeze-level', cell.pFreezeLevel || 1);
                }

                if (cell.color && cell.active) cellDiv.style.backgroundColor = cell.color;

                // Key Rendering
                if (cell.pHasKey && cell.pId) {
                    const parts = cell.pId.split('_');
                    const anchorR = parseInt(parts[parts.length - 2]);
                    const anchorC = parseInt(parts[parts.length - 1]);

                    if (r === anchorR && c === anchorC) {
                        const keyIcon = document.createElement('div');
                        keyIcon.className = 'key-icon';
                        keyIcon.innerHTML = '🔑';
                        if (cell.color) {
                            keyIcon.style.color = cell.color;
                            keyIcon.style.textShadow = `0 0 3px ${cell.color}`;
                        }
                        cellDiv.appendChild(keyIcon);
                    }
                }

                if (cell.pLayered && cell.active) {
                    const layerOverlay = document.createElement('div');
                    layerOverlay.className = 'layer-overlay';
                    layerOverlay.style.backgroundColor = cell.pLayerColor || '#ffffff';

                    // Connect neighbors of the same piece
                    const pId = cell.pId;
                    if (pId) {
                        const hasUp = r > 0 && gridData[r - 1][c].pId === pId && gridData[r - 1][c].pLayered;
                        const hasDown = r < rows - 1 && gridData[r + 1][c].pId === pId && gridData[r + 1][c].pLayered;
                        const hasLeft = c > 0 && gridData[r][c - 1].pId === pId && gridData[r][c - 1].pLayered;
                        const hasRight = c < cols - 1 && gridData[r][c + 1].pId === pId && gridData[r][c + 1].pLayered;

                        if (hasUp) {
                            layerOverlay.style.top = '0';
                            layerOverlay.style.borderTop = 'none';
                        }
                        if (hasDown) {
                            layerOverlay.style.bottom = '0';
                            layerOverlay.style.borderBottom = 'none';
                        }
                        if (hasLeft) {
                            layerOverlay.style.left = '0';
                            layerOverlay.style.borderLeft = 'none';
                        }
                        if (hasRight) {
                            layerOverlay.style.right = '0';
                            layerOverlay.style.borderRight = 'none';
                        }
                    }

                    cellDiv.appendChild(layerOverlay);
                }

                cellDiv.style.width = `${this.state.cellSize}px`;
                cellDiv.style.height = `${this.state.cellSize}px`;

                // Prevent default context menu on grid cells
                cellDiv.addEventListener('contextmenu', (e) => e.preventDefault());

                // Events for drag interaction
                cellDiv.addEventListener('mousedown', (e) => {
                    this.state.isDragging = true;
                    this.state.dragButton = e.button; // 0: Left, 2: Right

                    const isRightClick = e.button === 2;

                    if (this.state.mode === 'door') {
                        if (isRightClick) {
                            // Right-click to erase door
                            this.handleCellInteraction(type, colIndex, boardIndex, r, c, cellDiv, true);
                        } else {
                            // Left-click to start door draft
                            this.handleDoorStart(type, colIndex, boardIndex, r, c);
                        }
                        return;
                    }

                    this.handleCellInteraction(type, colIndex, boardIndex, r, c, cellDiv, isRightClick);
                });

                cellDiv.addEventListener('mouseenter', (e) => {
                    if (this.state.isDragging) {
                        const isRightClick = this.state.dragButton === 2;

                        if (this.state.mode === 'door') {
                            if (!isRightClick) {
                                this.handleDoorUpdate(type, colIndex, boardIndex, r, c);
                            }
                            return;
                        }

                        this.handleCellInteraction(type, colIndex, boardIndex, r, c, cellDiv, isRightClick);
                    }
                });

                container.appendChild(cellDiv);
            });
        });

        this.renderDoorsOverlay(container, type, colIndex, boardIndex);
    }

    getDoorsForTarget(type, colIndex, boardIndex) {
        if (type === 'inventory') {
            return (this.state.inventory && Array.isArray(this.state.inventory.doors)) ? this.state.inventory.doors : [];
        }

        const board = this.state.columns?.[colIndex]?.[boardIndex];
        return (board && Array.isArray(board.doors)) ? board.doors : [];
    }

    renderDoorsOverlay(container, type, colIndex, boardIndex) {
        const doors = this.getDoorsForTarget(type, colIndex, boardIndex);

        const overlay = document.createElement('div');
        overlay.className = 'doors-overlay';
        container.appendChild(overlay);

        const cellSize = this.state.cellSize;

        doors.forEach(d => {
            if (!d) return;
            const r = d.r;
            const c = d.c;
            const h = d.h;
            const w = d.w;
            const number = d.number;
            if (![r, c, h, w].every(Number.isFinite)) return;

            const el = document.createElement('div');
            el.className = 'door-overlay';
            el.style.left = `${c * cellSize}px`;
            el.style.top = `${r * cellSize}px`;
            el.style.width = `${w * cellSize}px`;
            el.style.height = `${h * cellSize}px`;

            const badge = document.createElement('div');
            badge.className = 'door-number';
            badge.innerText = String(number ?? '');
            el.appendChild(badge);

            overlay.appendChild(el);
        });

        const draft = this.state.doorDraft;
        if (
            draft &&
            draft.type === type &&
            draft.colIndex === colIndex &&
            draft.boardIndex === boardIndex
        ) {
            const r0 = Math.min(draft.r0, draft.r1);
            const c0 = Math.min(draft.c0, draft.c1);
            const r1 = Math.max(draft.r0, draft.r1);
            const c1 = Math.max(draft.c0, draft.c1);
            const h = (r1 - r0) + 1;
            const w = (c1 - c0) + 1;

            const el = document.createElement('div');
            el.className = 'door-overlay preview';
            el.style.left = `${c0 * cellSize}px`;
            el.style.top = `${r0 * cellSize}px`;
            el.style.width = `${w * cellSize}px`;
            el.style.height = `${h * cellSize}px`;
            overlay.appendChild(el);
        }
    }

    handleDoorStart(type, colIndex, boardIndex, r, c) {
        this.state.doorDraft = { type, colIndex, boardIndex, r0: r, c0: c, r1: r, c1: c };
        this.renderAll();
    }

    handleDoorUpdate(type, colIndex, boardIndex, r, c) {
        const draft = this.state.doorDraft;
        if (!draft) return;
        if (draft.type !== type || draft.colIndex !== colIndex || draft.boardIndex !== boardIndex) return;

        draft.r1 = r;
        draft.c1 = c;
        this.renderAll();
    }

    finalizeDoorDraft() {
        const draft = this.state.doorDraft;
        if (!draft) return;

        const r = Math.min(draft.r0, draft.r1);
        const c = Math.min(draft.c0, draft.c1);
        const rMax = Math.max(draft.r0, draft.r1);
        const cMax = Math.max(draft.c0, draft.c1);
        const h = (rMax - r) + 1;
        const w = (cMax - c) + 1;

        const input = prompt('Nhập số trên cánh cửa (số nguyên dương):', '1');
        const number = parseInt(input);
        if (!Number.isFinite(number) || number <= 0) {
            this.state.doorDraft = null;
            this.renderAll();
            return;
        }

        const door = { r, c, w, h, number };

        if (draft.type === 'inventory') {
            if (!Array.isArray(this.state.inventory.doors)) this.state.inventory.doors = [];
            this.state.inventory.doors.push(door);
        } else {
            const board = this.state.columns?.[draft.colIndex]?.[draft.boardIndex];
            if (board) {
                if (!Array.isArray(board.doors)) board.doors = [];
                board.doors.push(door);
            }
        }

        this.state.doorDraft = null;
        this.renderAll();
    }

    handleCellInteraction(type, colIndex, boardIndex, r, c, cellDiv, isErase = false) {
        const grid = this._getGridForTarget(type, colIndex, boardIndex);
        if (!grid) return;

        const cell = grid[r][c];
        let changed = false;

        if (isErase) {
            // Handle Door Erase if in door mode
            if (this.state.mode === 'door') {
                const target = (type === 'inventory') ? this.state.inventory : this.state.columns[colIndex][boardIndex];
                const doorIdx = target?.doors?.findIndex(d => r >= d.r && r < d.r + d.h && c >= d.c && c < d.c + d.w);
                if (doorIdx !== -1 && doorIdx !== undefined) {
                    target.doors.splice(doorIdx, 1);
                    this.renderAll();
                    return;
                }
            }
            changed = this._handleEraseAction(grid, cell, r, c, type, colIndex, boardIndex);
        } else {
            if (this.state.mode === 'shape') {
                changed = this._handleShapeAction(cell, false);
            } else if (this.state.mode === 'paint') {
                changed = this._handlePaintAction(cell, r, c);
            }
        }

        if (changed) {
            const container = this._getContainerForTarget(type, cellDiv);
            if (container) this.renderGrid(container, grid, type, colIndex, boardIndex);
        }

        // Track last interaction for piece recognition
        if (this.state.mode === 'paint' || this.state.mode === 'erase') {
            this.state.lastInteract = { type, colIndex, boardIndex, r, c };
        }
    }

    // --- Export ---
    async exportData() {
        try {
            let filename = prompt("Nhập tên file để lưu:", `level ${this.state.level}.json`);
            if (!filename) return;
            if (!filename.endsWith('.json')) filename += '.json';

            const inventoryPiecesRaw = this.processGridPieces(this.state.inventory.grid, 'inventory');
            const inventoryPieces = inventoryPiecesRaw.map(p => {
                const rootCell = this.state.inventory.grid[p.cells[0].r][p.cells[0].c];
                return {
                    ...p,
                    id: rootCell.pId || (p.cells[0]?.r + '_' + p.cells[0]?.c),
                    type: rootCell.pType || "Unknown",
                    variant: rootCell.pVariant !== undefined ? rootCell.pVariant : 0,
                    confirmed: rootCell.pConfirmed || false,
                    locked: rootCell.pLocked || false,
                    frozen: rootCell.pFrozen || false,
                    freezeLevel: rootCell.pFrozen ? (rootCell.pFreezeLevel || 1) : undefined,
                    layered: rootCell.pLayered || false,
                    layerColor: (rootCell.pLayered ? (rootCell.pLayerColor || '#ffffff') : undefined),
                    hasKey: rootCell.pHasKey || false
                };
            });

            const data = {
                metadata: {
                    createdAt: new Date().toISOString(),
                    level: this.state.level,
                    inventorySize: { rows: this.state.inventory.rows, cols: this.state.inventory.cols },
                    timeLimit: this.state.timeLimit,
                    isInfiniteTime: this.state.isInfiniteTime
                },
                inventory: inventoryPieces,
                inventoryDoors: (this.state.inventory && Array.isArray(this.state.inventory.doors)) ? this.state.inventory.doors : [],
                rowLinks: Object.keys(this.state.rowLinks || {}).filter(k => this.state.rowLinks[k]).map(k => parseInt(k)),
                columns: this.state.columns.map((col, cIndex) => ({
                    id: cIndex,
                    boards: col.map((b, bIndex) => {
                        const rawPieces = this.processGridPieces(b.grid, `c${cIndex}_b${bIndex}`);
                        return this.getOptimizedBoardData(b.grid, rawPieces, bIndex, (b && Array.isArray(b.doors)) ? b.doors : [], b.lockColor);
                    })
                }))
            };

            const jsonString = JSON.stringify(data, null, 2);

            // Try File System Access API
            if (window.showSaveFilePicker) {
                // ... (rest is same, but let's cut short to fit if needed or just replace block)
                try {
                    const handle = await window.showSaveFilePicker({
                        suggestedName: filename,
                        types: [{
                            description: 'JSON File',
                            accept: { 'application/json': ['.json'] },
                        }],
                    });
                    const writable = await handle.createWritable();
                    await writable.write(jsonString);
                    await writable.close();
                    return; // Success
                } catch (err) {
                    if (err.name === 'AbortError') return;
                    console.warn('FS API failed, trying fallback...', err);
                }
            }

            // Fallback
            const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = filename;

            document.body.appendChild(a);
            a.click();

            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 100);

            console.log('Export Success via Download');
        } catch (err) {
            console.error('Export Error:', err);
            alert('Có lỗi: ' + err.message);
        }
    }

    async importData(file) {
        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (!data.metadata || !data.columns) {
                alert('❌ File JSON không hợp lệ!');
                return;
            }

            // Restore inventory size
            if (data.metadata.inventorySize) {
                this.state.inventory.rows = data.metadata.inventorySize.rows;
                this.state.inventory.cols = data.metadata.inventorySize.cols;
                this.el.invRows.value = data.metadata.inventorySize.rows;
                this.el.invCols.value = data.metadata.inventorySize.cols;
            }

            // Restore time limit
            if (data.metadata.timeLimit !== undefined) {
                this.state.timeLimit = data.metadata.timeLimit;
                this.el.timeLimitInput.value = data.metadata.timeLimit;
            }

            if (data.metadata.isInfiniteTime !== undefined) {
                this.state.isInfiniteTime = data.metadata.isInfiniteTime;
                this.el.isInfiniteTimeInput.checked = this.state.isInfiniteTime;
                this.el.timeLimitInput.disabled = this.state.isInfiniteTime;
            }

            if (data.metadata.level !== undefined) {
                this.state.level = data.metadata.level;
                this.el.levelInput.value = data.metadata.level;
            }

            // Restore columns
            this.state.columns = [];
            data.columns.forEach((colData, colIndex) => {
                this.state.columns[colIndex] = [];
                colData.boards.forEach((boardData, boardIndex) => {
                    const board = {
                        id: Date.now() + Math.random(),
                        rows: boardData.rows,
                        cols: boardData.cols,
                        grid: this.reconstructGrid(boardData),
                        doors: (boardData.doors && Array.isArray(boardData.doors)) ? boardData.doors : [],
                        lockColor: boardData.lockColor || null
                    };
                    this.state.columns[colIndex][boardIndex] = board;
                });
            });

            this.state.rowLinks = {};
            if (data.rowLinks && Array.isArray(data.rowLinks)) {
                data.rowLinks.forEach(idx => {
                    const n = parseInt(idx);
                    if (Number.isFinite(n)) this.state.rowLinks[n] = true;
                });
            }
            this.pruneRowLinks();

            // Restore inventory
            if (data.inventory && Array.isArray(data.inventory) && data.inventory.length > 0) {
                this.state.inventory.grid = this.reconstructGrid({
                    rows: this.state.inventory.rows,
                    cols: this.state.inventory.cols,
                    pieces: data.inventory
                });
            } else {
                this.resizeInventory(this.state.inventory.rows, this.state.inventory.cols, false);
            }

            this.state.inventory.doors = (data.inventoryDoors && Array.isArray(data.inventoryDoors)) ? data.inventoryDoors : [];

            // Update 2-column toggle
            const toggle = document.getElementById('twoColumnsToggle');
            toggle.checked = this.state.columns.length > 1;

            // Render
            this.renderBoards();
            this.renderGrid(this.el.inventoryGrid, this.state.inventory.grid, 'inventory', 0, 0);

            // Reset file input
            this.el.importBtn.value = '';

            alert('✅ Tải file thành công!');
            console.log('Import Success', data);
        } catch (err) {
            console.error('Import Error:', err);
            alert('❌ Lỗi tải file: ' + err.message);
        }
    }

    reconstructGrid(boardData) {
        // Create empty grid
        const grid = [];
        for (let r = 0; r < boardData.rows; r++) {
            const row = [];
            for (let c = 0; c < boardData.cols; c++) {
                row.push({ color: null, active: true });
            }
            grid.push(row);
        }

        // Restore holes (disabled cells)
        const holes = (boardData.holes && Array.isArray(boardData.holes))
            ? boardData.holes
            : ((boardData.mask && Array.isArray(boardData.mask)) ? boardData.mask : null);

        if (holes) {
            holes.forEach(hole => {
                if (grid[hole.r] && grid[hole.r][hole.c]) {
                    grid[hole.r][hole.c].active = false;
                    grid[hole.r][hole.c].color = null;
                }
            });
        }

        // Restore pieces
        if (boardData.pieces && Array.isArray(boardData.pieces)) {
            boardData.pieces.forEach(piece => {
                const pieceId = piece.id || (piece.cells[0]?.r + '_' + piece.cells[0]?.c);
                const color = piece.color;
                const pType = piece.type;
                const pVariant = piece.variant;
                const isConfirmed = piece.confirmed || false;
                const isLocked = piece.locked || false;
                const isFrozen = piece.frozen || false;
                const freezeLevel = piece.freezeLevel || 1;
                const isLayered = piece.layered || false;
                const layerColor = piece.layerColor || '#ffffff';

                piece.cells.forEach(cell => {
                    if (grid[cell.r] && grid[cell.r][cell.c]) {
                        grid[cell.r][cell.c].color = color;
                        grid[cell.r][cell.c].pId = pieceId;
                        grid[cell.r][cell.c].pType = pType;
                        grid[cell.r][cell.c].pVariant = pVariant;
                        grid[cell.r][cell.c].pConfirmed = isConfirmed;
                        grid[cell.r][cell.c].pLocked = isLocked;
                        grid[cell.r][cell.c].pFrozen = isFrozen;
                        grid[cell.r][cell.c].pFreezeLevel = isFrozen ? freezeLevel : undefined;
                        grid[cell.r][cell.c].pLayered = isLayered;
                        grid[cell.r][cell.c].pLayerColor = isLayered ? layerColor : undefined;
                        grid[cell.r][cell.c].pHasKey = piece.hasKey || false;
                    }
                });
            });
        }

        return grid;
    }

    getOptimizedBoardData(grid, rawPieces, levelIndex) {
        let minR = Infinity, maxR = -Infinity;
        let minC = Infinity, maxC = -Infinity;
        let hasActive = false;

        const doors = arguments.length >= 4 && Array.isArray(arguments[3]) ? arguments[3] : [];

        // 1. Find Bounding Box
        for (let r = 0; r < grid.length; r++) {
            for (let c = 0; c < grid[0].length; c++) {
                if (grid[r][c].active) {
                    hasActive = true;
                    if (r < minR) minR = r;
                    if (r > maxR) maxR = r;
                    if (c < minC) minC = c;
                    if (c > maxC) maxC = c;
                }
            }
        }

        let hasDoor = false;
        doors.forEach(d => {
            if (!d) return;
            const r0 = d.r;
            const c0 = d.c;
            const h = d.h;
            const w = d.w;
            if (![r0, c0, h, w].every(Number.isFinite)) return;
            hasDoor = true;
            const r1 = r0 + h - 1;
            const c1 = c0 + w - 1;
            if (r0 < minR) minR = r0;
            if (r1 > maxR) maxR = r1;
            if (c0 < minC) minC = c0;
            if (c1 > maxC) maxC = c1;
        });

        if (!hasActive && !hasDoor) {
            // Empty board
            return {
                levelIndex,
                rows: 0,
                cols: 0,
                pieces: [],
                doors: []
            };
        }

        const rows = maxR - minR + 1;
        const cols = maxC - minC + 1;

        // 2. Find Holes (Mask)
        const mask = [];
        for (let r = minR; r <= maxR; r++) {
            for (let c = minC; c <= maxC; c++) {
                if (!grid[r][c].active) {
                    mask.push({ r: r - minR, c: c - minC });
                }
            }
        }

        // 3. Shift Pieces
        const pieces = rawPieces.map(p => ({
            ...p,
            cells: p.cells.map(cell => ({
                r: cell.r - minR,
                c: cell.c - minC
            }))
        }));

        // 4. Extract Confirmed Metadata (Type, Variant, Relative Coords)
        // Check if pieces have pType/pVariant on their cells.
        // We assume all cells in a piece share the same ID/Type/Variant if set.
        const enhancedPieces = pieces.map(p => {
            const firstCell = grid[p.cells[0].r + minR][p.cells[0].c + minC];

            // Calculate piece relative top-left (x, y)
            // Note: p.cells are already shifted to (0,0) of the Board Bounding Box?
            // Yes, step 3 shifted them.
            // But we need the piece's own bounding box relative to the board bounding box.

            const cellRows = p.cells.map(c => c.r);
            const cellCols = p.cells.map(c => c.c);
            const pMinR = Math.min(...cellRows);
            const pMinC = Math.min(...cellCols);

            return {
                // Original props
                // ...p, // Don't mistakenly spread unnecessary things if we want clean output

                id: firstCell.pId,
                type: firstCell.pType || "Unknown",
                variant: firstCell.pVariant !== undefined ? firstCell.pVariant : 0,
                color: p.color,
                confirmed: firstCell.pConfirmed || false,
                locked: firstCell.pLocked || false,
                frozen: firstCell.pFrozen || false,
                freezeLevel: firstCell.pFrozen ? (firstCell.pFreezeLevel || 1) : undefined,
                layered: firstCell.pLayered || false,
                layerColor: (firstCell.pLayered ? (firstCell.pLayerColor || '#ffffff') : undefined),
                hasKey: firstCell.pHasKey || false,
                x: pMinC, // Col index relative to Board BBox
                y: pMinR, // Row index relative to Board BBox

                // Debug info if needed, but per requirement just type, variant, x, y.
                // Maybe keep 'cells' for visual debugging? The user requested:
                // "identify type... store... coordinates (x, y)"
                // "Include mask... Shift piece coordinates"

                // If the user wants to reconstruction the shape, 'cells' are needed OR 'type' is sufficient if it's a known shape.
                // Let's keep 'cells' just in case, but maybe not needed if type is known.
                // However, for "Unknown" shapes, 'cells' is critical.
                cells: p.cells
            };
        });

        const result = {
            levelIndex,
            rows,
            cols,
            lockColor: arguments.length >= 5 ? arguments[4] : null,
            pieces: enhancedPieces,
            doors: doors.map(d => ({
                r: d.r - minR,
                c: d.c - minC,
                w: d.w,
                h: d.h,
                number: d.number
            }))
        };

        if (mask.length > 0) {
            result.holes = mask;
            result.mask = mask;
        }

        return result;
    }



    getBoardShape(grid) {
        // Return 2D array of 0/1 for active/inactive
        return grid.map(row => row.map(cell => cell.active ? 1 : 0));
    }

    processGridPieces(grid, sourceId) {
        // Flood fill to find connected components of same color
        const visited = new Set();
        const pieces = [];

        const rows = grid.length;
        const cols = grid[0].length;

        const getKey = (r, c) => `${r},${c}`;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = grid[r][c];
                if (!cell.active || !cell.color || visited.has(getKey(r, c))) continue;

                // Start new piece
                const color = cell.color;
                const isConfirmed = !!cell.pConfirmed;
                const pId = cell.pId;

                const pieceCells = [];
                const queue = [[r, c]];
                visited.add(getKey(r, c));

                while (queue.length > 0) {
                    const [currR, currC] = queue.shift();
                    pieceCells.push({ r: currR, c: currC });

                    // Neighbors (Up, Down, Left, Right)
                    const neighbors = [
                        [currR - 1, currC], [currR + 1, currC],
                        [currR, currC - 1], [currR, currC + 1]
                    ];

                    for (const [nR, nC] of neighbors) {
                        if (nR >= 0 && nR < rows && nC >= 0 && nC < cols) {
                            const nCell = grid[nR][nC];
                            const nKey = getKey(nR, nC);
                            if (nCell.active && nCell.color === color && !visited.has(nKey)) {
                                // Must have same confirmation status
                                if (!!nCell.pConfirmed !== isConfirmed) continue;
                                // If confirmed, must have same pId
                                if (isConfirmed && nCell.pId !== pId) continue;

                                visited.add(nKey);
                                queue.push([nR, nC]);
                            }
                        }
                    }
                }

                // Add defined piece
                pieces.push({
                    color: color,
                    location: sourceId,
                    cells: pieceCells
                });
            }
        }
        return pieces;
    }
    // --- Shape Recognition ---

    matchPiece(grid, piece) {
        // 1. Extract boolean matrix of the piece
        const rows = piece.cells.map(c => c.r);
        const cols = piece.cells.map(c => c.c);
        const minR = Math.min(...rows);
        const maxR = Math.max(...rows);
        const minC = Math.min(...cols);
        const maxC = Math.max(...cols);

        const h = maxR - minR + 1;
        const w = maxC - minC + 1;

        // Create normalized matrix (0/1)
        const matrix = [];
        for (let r = 0; r < h; r++) {
            const row = [];
            for (let c = 0; c < w; c++) {
                // Check if (r+minR, c+minC) is in piece.cells
                const exists = piece.cells.some(cell => cell.r === r + minR && cell.c === c + minC);
                row.push(exists ? 1 : 0);
            }
            matrix.push(row);
        }

        // 2. Compare against Library (Rotation invariant currently done by checking all 4 rots)
        const shapes = this.getShapeLibrary();

        for (const [type, variants] of Object.entries(shapes)) {
            for (let v = 0; v < variants.length; v++) {
                if (this.matricesEqual(matrix, variants[v])) {
                    return { type, variant: v };
                }
            }
        }

        return { type: 'Unknown', variant: 0 };
    }

    matricesEqual(m1, m2) {
        if (m1.length !== m2.length) return false;
        if (m1[0].length !== m2[0].length) return false;
        for (let r = 0; r < m1.length; r++) {
            for (let c = 0; c < m1[0].length; c++) {
                if (m1[r][c] !== m2[r][c]) return false;
            }
        }
        return true;
    }

    getShapeLibrary() {
        // Defines matrices for 0, 1, 2, 3 rotations
        // Helper to rotate matrix 90 deg clockwise
        const rot = (m) => {
            const h = m.length;
            const w = m[0].length;
            const newM = [];
            for (let c = 0; c < w; c++) {
                const row = [];
                for (let r = h - 1; r >= 0; r--) {
                    row.push(m[r][c]);
                }
                newM.push(row);
            }
            return newM;
        };

        const genVariants = (base) => {
            const v0 = base;
            const v1 = rot(v0);
            const v2 = rot(v1);
            const v3 = rot(v2);
            return [v0, v1, v2, v3];
        };

        // Generate 8 variants (4 rotations + 4 reflections)
        const genVariants8 = (base) => {
            const v0 = base;
            const v1 = rot(v0);
            const v2 = rot(v1);
            const v3 = rot(v2);

            // Flip horizontally
            const flip = (m) => {
                return m.map(row => [...row].reverse());
            };

            const baseFlipped = flip(v0);
            const v4 = baseFlipped;
            const v5 = rot(v4);
            const v6 = rot(v5);
            const v7 = rot(v6);

            return [v0, v1, v2, v3, v4, v5, v6, v7];
        };

        return {
            "1x1": genVariants([[1]]), // Mảnh đơn lẻ 1 ô
            "1x2": genVariants([[1, 1]]),
            "1x3": genVariants([[1, 1, 1]]),
            "1x4": genVariants([[1, 1, 1, 1]]),
            "2x2": genVariants([[1, 1], [1, 1]]),
            "2x3": genVariants([[1, 1, 1], [1, 1, 1]]),
            "2x4": genVariants([[1, 1, 1, 1], [1, 1, 1, 1]]),

            "L 2x2": genVariants([[1, 0], [1, 1]]), // "L" shape 2x2 bounding box? Actually L 2x2 usually means 3 cells. 
            // Wait, standard polyomino naming:
            // L-tromino is 2x2 box. 

            // Let's assume standard tetris/pentomino definitions adapted to sizes.
            // User req: L 2x2 (3 cells usually), L 2x3 (could be 4 or 5 cells), etc.
            // I'll define them based on common sense for these names.

            "L 2x2": genVariants([[1, 0], [1, 1]]), // 3 cells corner
            "L 2x3": genVariants8([[1, 0], [1, 0], [1, 1]]), // L shape tall (8 biến thể)
            "L 3x3": genVariants([[1, 0, 0], [1, 0, 0], [1, 1, 1]]), // Big L
            "L 3x4": genVariants8([[1, 0, 0, 0], [1, 0, 0, 0], [1, 1, 1, 1]]), // Very tall L (8 biến thể)

            "T 2x3": genVariants([[1, 1, 1], [0, 1, 0]]), // T shape
            "T 3x3": genVariants([[1, 1, 1], [0, 1, 0], [0, 1, 0]]), // Tall T? 

            "U 2x3": genVariants([[1, 0, 1], [1, 1, 1]]), // U shape
            "U 3x3": genVariants([[1, 0, 1], [1, 0, 1], [1, 1, 1]]), // Tall U
            "2x3 corner": genVariants8([[1, 1, 1], [1, 1, 0]]) // 2x3 mất góc (8 biến thể)
        };
    }

    // --- Board Color Picker ---

    openColorPicker(currentColor, onSelect, onClear, title = "Chọn màu") {
        const modal = this.el.colorPickerModal;
        const palette = this.el.colorPickerPalette;
        const clearBtn = this.el.clearBoardLockBtn;
        const titleEl = modal.querySelector('h3');

        if (titleEl) titleEl.innerText = title;

        palette.innerHTML = '';
        const paletteEl = document.getElementById('palette');
        const swatches = paletteEl ? Array.from(paletteEl.querySelectorAll('.color-swatch')) : [];

        swatches.forEach(s => {
            const color = s.dataset.color;
            if (!color || color.toLowerCase() === '#808080') return;

            const swatch = document.createElement('div');
            swatch.className = 'color-swatch';
            if (color === currentColor) swatch.classList.add('active');
            swatch.style.backgroundColor = color;
            swatch.onclick = () => {
                onSelect(color);
                modal.style.display = 'none';
            };
            palette.appendChild(swatch);
        });

        if (onClear) {
            clearBtn.style.display = 'block';
            clearBtn.onclick = () => {
                onClear();
                modal.style.display = 'none';
            };
        } else {
            clearBtn.style.display = 'none';
        }

        modal.style.display = 'flex';
    }

    // --- Piece Inspection UI ---

    openInspector(piece, grid) {
        const inspector = document.getElementById('pieceInspector');
        inspector.style.display = 'block';

        const typeDiv = document.getElementById('inspectorType');
        const varDiv = document.getElementById('inspectorVariant');
        const coordsDiv = document.getElementById('inspectorCoords');
        const previewDiv = document.getElementById('piecePreview');
        const rejectMsg = document.getElementById('rejectMessage');
        const lockCheckbox = document.getElementById('lockCheckbox');
        const freezeCheckbox = document.getElementById('freezeCheckbox');
        const freezeLevelControl = document.getElementById('freezeLevelControl');
        const freezeLevelInput = document.getElementById('freezeLevelInput');
        const layerCheckbox = document.getElementById('layerCheckbox');
        const layerColorControl = document.getElementById('layerColorControl');

        // Hide reject message initially
        rejectMsg.style.display = 'none';

        // Find if cells already have locked data
        const firstR = piece.cells[0].r;
        const firstC = piece.cells[0].c;
        const rootCell = grid[firstR][firstC];

        // Coords: Find top-left of bounding box
        const rowsArr = piece.cells.map(c => c.r);
        const colsArr = piece.cells.map(c => c.c);
        const minR = Math.min(...rowsArr);
        const minC = Math.min(...colsArr);
        const maxR = Math.max(...rowsArr);
        const maxC = Math.max(...colsArr);

        // Update lock/freeze checkbox state
        lockCheckbox.checked = rootCell.pLocked || false;
        freezeCheckbox.checked = rootCell.pFrozen || false;
        freezeLevelInput.value = rootCell.pFreezeLevel || 1;
        freezeLevelControl.style.display = freezeCheckbox.checked ? 'block' : 'none';

        layerCheckbox.checked = rootCell.pLayered || false;

        const paletteEl = document.getElementById('palette');
        const paletteSwatches = paletteEl ? Array.from(paletteEl.querySelectorAll('.color-swatch')) : [];
        const paletteColors = paletteSwatches.map(s => s.dataset.color).filter(Boolean);

        let currentLayerColor = rootCell.pLayerColor || paletteColors[0] || '#ffffff';
        if (this.el.layerColorPreview) {
            this.el.layerColorPreview.style.backgroundColor = currentLayerColor;
        }

        const updatePreview = () => {
            this.renderPiecePreview(
                previewDiv,
                piece,
                minR, maxR, minC, maxC,
                rootCell.color || piece.color,
                layerCheckbox.checked,
                currentLayerColor
            );
        };

        if (this.el.selectLayerColorBtn) {
            this.el.selectLayerColorBtn.onclick = () => {
                this.openColorPicker(
                    currentLayerColor,
                    (color) => {
                        currentLayerColor = color;
                        this.el.layerColorPreview.style.backgroundColor = color;
                        updatePreview();
                    },
                    null,
                    "Chọn màu lớp"
                );
            };
        }
        layerColorControl.style.display = layerCheckbox.checked ? 'block' : 'none';
        layerCheckbox.addEventListener('change', () => {
            layerColorControl.style.display = layerCheckbox.checked ? 'block' : 'none';
            updatePreview();
        });

        // Key Logic
        const keyCheckbox = this.el.keyCheckbox;

        if (keyCheckbox) {
            keyCheckbox.checked = rootCell.pHasKey || false;





        }

        // Mutual exclusive: lock and freeze cannot be both true
        lockCheckbox.addEventListener('change', () => {
            if (lockCheckbox.checked && freezeCheckbox.checked) {
                freezeCheckbox.checked = false;
                freezeLevelControl.style.display = 'none';
            }
        });

        freezeCheckbox.addEventListener('change', () => {
            if (freezeCheckbox.checked && lockCheckbox.checked) {
                lockCheckbox.checked = false;
            }
            freezeLevelControl.style.display = freezeCheckbox.checked ? 'block' : 'none';
        });





        // Recognition
        const match = this.matchPiece(grid, piece);

        // Use confirmed data if exists, else use match
        const detectedType = rootCell.pConfirmed ? rootCell.pType : match.type;
        const detectedVar = rootCell.pConfirmed ? rootCell.pVariant : match.variant;

        // Check if shape is Unknown
        const isUnknown = detectedType === 'Unknown';

        // Display detected info (read-only)
        typeDiv.innerText = detectedType;
        if (isUnknown) {
            typeDiv.style.color = '#ef4444'; // Red for unknown
        } else {
            typeDiv.style.color = '#4ade80'; // Green for recognized
        }

        const variantLabels = ['0° (Gốc)', '90°', '180°', '270°'];
        varDiv.innerText = `Variant ${detectedVar} - ${variantLabels[detectedVar] || ''}`;

        coordsDiv.innerText = `R:${minR}, C:${minC}`;

        // Render Visual Preview
        updatePreview();

        // Bind Confirm (only if NOT Unknown)
        const confirmBtn = document.getElementById('confirmPieceBtn');
        if (isUnknown) {
            confirmBtn.disabled = true;
            confirmBtn.style.opacity = '0.3';
            confirmBtn.style.cursor = 'not-allowed';
            confirmBtn.innerText = "❌ Không thể xác nhận";
        } else {
            confirmBtn.disabled = false;
            confirmBtn.style.opacity = '1';
            confirmBtn.style.cursor = 'pointer';
            confirmBtn.innerText = "✔ Đúng rồi, Xác nhận";

            confirmBtn.onclick = () => {
                // Get lock and freeze states
                const lockCheckbox = document.getElementById('lockCheckbox');
                const freezeCheckbox = document.getElementById('freezeCheckbox');
                const freezeLevelInput = document.getElementById('freezeLevelInput');
                const layerCheckbox = document.getElementById('layerCheckbox');

                const keyCheckbox = document.getElementById('keyCheckbox');

                const shouldLock = lockCheckbox.checked;
                const shouldFreeze = freezeCheckbox.checked;
                const freezeLevel = parseInt(freezeLevelInput.value) || 1;
                const shouldLayer = layerCheckbox.checked;
                const layerColor = currentLayerColor;
                const hasKey = keyCheckbox.checked;

                piece.cells.forEach(p => {
                    const cell = grid[p.r][p.c];
                    cell.pType = detectedType;
                    cell.pVariant = detectedVar;
                    cell.pConfirmed = true;
                    cell.pLocked = shouldLock;
                    cell.pFrozen = shouldFreeze;
                    cell.pFreezeLevel = shouldFreeze ? freezeLevel : undefined;
                    cell.pLayered = shouldLayer;
                    cell.pLayerColor = shouldLayer ? layerColor : undefined;
                    cell.pHasKey = hasKey;
                    cell.pId = piece.location + "_" + minR + "_" + minC;
                });

                // Clear pending piece state
                this.state.pendingPiece = null;

                // Always re-render to update the piece borders (edge detection)
                if (piece.location === 'inventory') {
                    this.renderGrid(this.el.inventoryGrid, this.state.inventory.grid, 'inventory', 0, 0);
                } else {
                    const match = piece.location.match(/c(\d+)_b(\d+)/);
                    if (match) {
                        const colIndex = parseInt(match[1]);
                        const boardIndex = parseInt(match[2]);
                        const boardGrid = this.state.columns[colIndex][boardIndex].grid;
                        const boardContainer = this.el.boardsContainer.querySelector(`.board-container[data-col-index="${colIndex}"][data-board-index="${boardIndex}"]`);
                        const gridDiv = boardContainer?.querySelector('.grid-container');
                        if (gridDiv) {
                            this.renderGrid(gridDiv, boardGrid, 'board', colIndex, boardIndex);
                        }
                    }
                }

                // Visual feedback
                confirmBtn.innerText = "✅ Đã lưu!";
                setTimeout(() => {
                    confirmBtn.innerText = "✔ Đúng rồi, Xác nhận";
                    inspector.style.display = 'none'; // Hide after confirm
                }, 800);
            };
        }

        // Change Reject to Delete
        const rejectBtn = document.getElementById('rejectPieceBtn');
        rejectBtn.innerText = "🗑️ Xóa hình này";
        rejectBtn.onclick = () => {
            // Erase all cells of this piece
            this._clearPieceCells(grid, piece);

            // Clear pending piece state
            this.state.pendingPiece = null;

            // Re-render the grid
            if (piece.location === 'inventory') {
                this.renderGrid(this.el.inventoryGrid, this.state.inventory.grid, 'inventory', 0, 0);
            } else {
                // Extract colIndex and boardIndex from location
                const match = piece.location.match(/c(\d+)_b(\d+)/);
                if (match) {
                    const colIndex = parseInt(match[1]);
                    const boardIndex = parseInt(match[2]);
                    const boardGrid = this.state.columns[colIndex][boardIndex].grid;
                    const gridDiv = document.querySelector(`.board-column:nth-child(${colIndex + 1}) .board-container:nth-child(${boardIndex + 1}) .grid-container`);
                    if (gridDiv) {
                        this.renderGrid(gridDiv, boardGrid, 'board', colIndex, boardIndex);
                    }
                }
            }

            // Visual feedback
            rejectBtn.innerText = "✅ Đã xóa!";
            setTimeout(() => {
                inspector.style.display = 'none';
                rejectBtn.innerText = "🗑️ Xóa hình này";
            }, 500);
        };

        // Store pending piece to block new painting
        this.state.pendingPiece = piece;

        // Show warning if Unknown
        if (isUnknown) {
            rejectMsg.style.display = 'block';
            rejectMsg.innerHTML = '⚠ Hình vẽ không khớp với bất kỳ dạng nào. Vui lòng xóa và vẽ lại.';
        }
    }

    renderPiecePreview(container, piece, minR, maxR, minC, maxC, color, isLayered = false, layerColor = '#ffffff') {
        const h = maxR - minR + 1;
        const w = maxC - minC + 1;

        // Create a 2D grid
        const cellSize = 20; // Small preview cells
        container.innerHTML = '';
        container.style.gridTemplateColumns = `repeat(${w}, ${cellSize}px)`;
        container.style.gridTemplateRows = `repeat(${h}, ${cellSize}px)`;

        const isPartMap = {};
        piece.cells.forEach(p => {
            isPartMap[`${p.r}_${p.c}`] = true;
        });

        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const cellDiv = document.createElement('div');
                cellDiv.style.width = `${cellSize}px`;
                cellDiv.style.height = `${cellSize}px`;
                cellDiv.style.position = 'relative';
                cellDiv.style.border = '1px solid #444';

                const cellR = minR + r;
                const cellC = minC + c;
                const isPart = isPartMap[`${cellR}_${cellC}`];

                if (isPart) {
                    cellDiv.style.backgroundColor = color || '#666';

                    if (isLayered) {
                        const layerOverlay = document.createElement('div');
                        layerOverlay.className = 'layer-overlay-preview';
                        layerOverlay.style.position = 'absolute';
                        layerOverlay.style.backgroundColor = layerColor;
                        layerOverlay.style.top = '25%';
                        layerOverlay.style.left = '25%';
                        layerOverlay.style.right = '25%';
                        layerOverlay.style.bottom = '25%';
                        layerOverlay.style.border = '1px solid rgba(0,0,0,0.5)';
                        layerOverlay.style.pointerEvents = 'none';

                        const hasUp = isPartMap[`${cellR - 1}_${cellC}`];
                        const hasDown = isPartMap[`${cellR + 1}_${cellC}`];
                        const hasLeft = isPartMap[`${cellR}_${cellC - 1}`];
                        const hasRight = isPartMap[`${cellR}_${cellC + 1}`];

                        if (hasUp) { layerOverlay.style.top = '0'; layerOverlay.style.borderTop = 'none'; }
                        if (hasDown) { layerOverlay.style.bottom = '0'; layerOverlay.style.borderBottom = 'none'; }
                        if (hasLeft) { layerOverlay.style.left = '0'; layerOverlay.style.borderLeft = 'none'; }
                        if (hasRight) { layerOverlay.style.right = '0'; layerOverlay.style.borderRight = 'none'; }

                        cellDiv.appendChild(layerOverlay);
                    }
                } else {
                    cellDiv.style.backgroundColor = '#0a0a0a';
                }

                container.appendChild(cellDiv);
            }
        }
    }

    // Capture mouseup to trigger inspection
    handleGlobalMouseUp() {
        this.state.isDragging = false;

        if (this.state.mode === 'door') {
            this.finalizeDoorDraft();
            return;
        }

        // If we were painting/erasing, we might have selected a piece.
        // Let's identify the piece under the LAST mouse position? 
        // Or just let user CLICK to inspect.
        // Requirement: "vẽ xong hình thì design sẽ confirm". 
        // So on mouseup, if we just painted, we should inspect that piece.

        if (this.state.lastInteract) {
            const { type, colIndex, boardIndex, r, c } = this.state.lastInteract;

            let grid;
            let idPrefix;
            if (type === 'inventory') {
                grid = this.state.inventory.grid;
                idPrefix = 'inventory';
            } else {
                grid = this.state.columns[colIndex][boardIndex].grid;
                idPrefix = `c${colIndex}_b${boardIndex}`;
            }

            // Find piece at (r,c)
            const pieces = this.processGridPieces(grid, idPrefix);
            const piece = pieces.find(p => p.cells.some(cell => cell.r === r && cell.c === c));

            if (piece) {
                this.openInspector(piece, grid);
                this.state.lastInteract = null; // Consume
            }
        }
    }

    createNewLevel() {
        // 1. Increment Level
        this.state.level++;
        this.el.levelInput.value = this.state.level;

        // 2. Reset Time to min
        this.state.isInfiniteTime = false;
        this.el.isInfiniteTimeInput.checked = false;
        this.el.timeLimitInput.disabled = false;
        this.state.timeLimit = 0.5;
        this.el.timeLimitInput.value = 0.5;

        // 3. Clear Boards
        this.state.columns = [[]]; // Reset to 1 column, 0 boards
        this.state.rowLinks = {};
        this.addBoard(0); // Add first board

        // 4. Clear Inventory
        this.resizeInventory(this.state.inventory.rows, this.state.inventory.cols, false);

        // 5. Render All
        this.renderAll();
    }

    // --- Internal Helpers ---
    _getGridForTarget(type, colIndex, boardIndex) {
        if (type === 'inventory') return this.state.inventory.grid;
        return this.state.columns[colIndex]?.[boardIndex]?.grid;
    }

    _getContainerForTarget(type, cellDiv) {
        return (type === 'inventory') ? this.el.inventoryGrid : cellDiv.closest('.grid-container');
    }

    _calculatePieceBorders(cell, gridData, r, c) {
        if (!cell.pConfirmed || !cell.pId) return '';

        const pId = cell.pId;
        const rows = gridData.length;
        const cols = gridData[0].length;
        const b = 3; // border width
        const shadows = [];
        const edgeColor = 'rgba(0, 0, 0, 0.5)';
        const highlightColor = 'rgba(255, 255, 255, 0.15)';

        // Up
        if (r === 0 || gridData[r - 1][c].pId !== pId) {
            shadows.push(`inset 0 ${b}px 0 0 ${edgeColor}`, `inset 0 ${b + 1}px 0 0 ${highlightColor}`);
        }
        // Down
        if (r === rows - 1 || gridData[r + 1][c].pId !== pId) {
            shadows.push(`inset 0 -${b}px 0 0 ${edgeColor}`, `inset 0 -${b + 1}px 0 0 ${highlightColor}`);
        }
        // Left
        if (c === 0 || gridData[r][c - 1].pId !== pId) {
            shadows.push(`inset ${b}px 0 0 0 ${edgeColor}`, `inset ${b + 1}px 0 0 0 ${highlightColor}`);
        }
        // Right
        if (c === cols - 1 || gridData[r][c + 1].pId !== pId) {
            shadows.push(`inset -${b}px 0 0 0 ${edgeColor}`, `inset -${b + 1}px 0 0 0 ${highlightColor}`);
        }


        if (cell.pFrozen) {
            shadows.push('inset 0 0 0 1px #3b82f6', 'inset 0 0 8px rgba(59, 130, 246, 0.3)');
        }

        return shadows.join(', ');
    }
    _clearPieceCells(grid, cellsOrPieceId) {
        const pId = (typeof cellsOrPieceId === 'string') ? cellsOrPieceId : null;
        const cells = Array.isArray(cellsOrPieceId) ? cellsOrPieceId : (cellsOrPieceId.cells || null);

        if (pId) {
            for (let row of grid) {
                for (let cell of row) {
                    if (cell.pId === pId) this._resetCellProps(cell);
                }
            }
        } else if (cells) {
            cells.forEach(p => this._resetCellProps(grid[p.r][p.c]));
        }
    }

    _resetCellProps(cell) {
        cell.color = null;
        cell.pType = undefined;
        cell.pVariant = undefined;
        cell.pConfirmed = false;
        cell.pLocked = false;
        cell.pFrozen = false;
        cell.pFreezeLevel = undefined;
        cell.pLayered = false;
        cell.pLayerColor = undefined;
        cell.pHasKey = false;
        cell.pId = undefined;
    }

    _handleEraseAction(grid, cell, r, c, type, colIndex, boardIndex) {
        if (cell.color === null && !cell.pConfirmed) {
            if (this.state.mode === 'shape' && cell.active) {
                cell.active = false;
                cell.color = null;
                return true;
            }
            return false;
        }

        // 1. Confirmed Piece Erase
        if (cell.pConfirmed && cell.pId) {
            if (this.state.pendingPiece) {
                if (!this.state.confirmedEraseWarningShown) {
                    alert('⚠ Vui lòng xác nhận hoặc xóa mảnh đang vẽ dở trước khi xóa mảnh đã confirm!');
                    this.state.confirmedEraseWarningShown = true;
                    setTimeout(() => this.state.confirmedEraseWarningShown = false, 2000);
                }
                return false;
            }

            this._clearPieceCells(grid, cell.pId);
            this.renderAll();
            const inspector = document.getElementById('pieceInspector');
            if (inspector) inspector.style.display = 'none';
            return false;
        }

        // 2. Unconfirmed Erase
        cell.color = null;
        if (this.state.pendingPiece) {
            const isPartOfPending = this.state.pendingPiece.cells.some(p => p.r === r && p.c === c);
            if (isPartOfPending) {
                this.state.pendingPiece = null;
                setTimeout(() => {
                    let idPrefix = (type === 'inventory') ? 'inventory' : `c${colIndex}_b${boardIndex}`;
                    const pieces = this.processGridPieces(grid, idPrefix);
                    const remainingPiece = pieces.find(p => p.cells.some(cp => Math.abs(cp.r - r) <= 1 && Math.abs(cp.c - c) <= 1));
                    if (remainingPiece) this.openInspector(remainingPiece, grid);
                    else {
                        const inspector = document.getElementById('pieceInspector');
                        if (inspector) inspector.style.display = 'none';
                    }
                }, 10);
            }
        }
        return true;
    }

    _handlePaintAction(cell, r, c) {
        if (cell.pConfirmed) {
            if (!this.state.confirmedWarningShown) {
                alert('⚠ Không thể vẽ đè lên mảnh đã xác nhận! Hãy xóa mảnh đó trước.');
                this.state.confirmedWarningShown = true;
                setTimeout(() => this.state.confirmedWarningShown = false, 2000);
            }
            return false;
        }

        if (this.state.pendingPiece) {
            if (this.state.pendingPiece.color !== this.state.selectedColor) {
                if (!this.state.paintWarningShown) {
                    alert('⚠ Vui lòng xác nhận hoặc xóa mảnh hiện tại trước khi vẽ màu mới!');
                    this.state.paintWarningShown = true;
                    setTimeout(() => this.state.paintWarningShown = false, 2000);
                }
                return false;
            }

            const isAdjacent = this.state.pendingPiece.cells.some(p => (Math.abs(p.r - r) === 1 && p.c === c) || (Math.abs(p.c - c) === 1 && p.r === r));
            if (!isAdjacent) {
                if (!this.state.paintWarningShown) {
                    alert('⚠ Vui lòng xác nhận hoặc xóa mảnh hiện tại trước khi vẽ mảnh mới!');
                    this.state.paintWarningShown = true;
                    setTimeout(() => this.state.paintWarningShown = false, 2000);
                }
                return false;
            }
            this.state.pendingPiece = null;
        }

        if (cell.active && cell.color !== this.state.selectedColor) {
            cell.color = this.state.selectedColor;
            return true;
        }
        return false;
    }

    _handleShapeAction(cell, isErase) {
        if (isErase) {
            if (cell.active) {
                cell.active = false;
                cell.color = null;
                return true;
            }
        } else {
            if (!cell.active) {
                cell.active = true;
                return true;
            }
        }
        return false;
    }
}

// Init
window.addEventListener('DOMContentLoaded', () => {
    window.app = new LevelEditor();
});
